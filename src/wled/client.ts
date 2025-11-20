import streamDeck from '@elgato/streamdeck';
import { WledState, WledResponse, WledStateUpdate, WledError, WledErrorType } from './types.js';
import { WledSegmentUpdate, WledSegmentStateUpdate } from './segment-types.js';

/**
 * WLED JSON API Client
 * Handles communication with WLED devices via HTTP JSON API
 * Includes rate limiting and caching to prevent ESP32 crashes
 */
export class WledClient {
	private readonly baseUrl: string;
	private readonly timeout: number;
	private lastRequest: number = 0;
	private readonly MIN_REQUEST_INTERVAL = 250; // Minimum 250ms between requests
	private cachedState: WledState | null = null;
	private cacheTimestamp: number = 0;
	private readonly CACHE_DURATION = 2000; // Cache for 2 seconds
	private pendingRequests = new Map<string, Promise<any>>();

	constructor(baseUrl: string, timeout: number = 5000) {
		this.baseUrl = this.normalizeUrl(baseUrl);
		this.timeout = timeout;
	}

	/**
	 * Normalize and validate WLED device URL
	 */
	private normalizeUrl(url: string): string {
		if (!url) {
			throw new WledError(WledErrorType.INVALID_URL, 'WLED URL is required');
		}

		// Add protocol if missing
		if (!url.match(/^https?:\/\//)) {
			url = `http://${url}`;
		}

		// Validate URL format
		try {
			const parsedUrl = new URL(url);
			if (!parsedUrl.hostname) {
				throw new WledError(WledErrorType.INVALID_URL, 'Invalid WLED URL format');
			}
			// Remove trailing slash
			return url.replace(/\/$/, '');
		} catch (error) {
			throw new WledError(WledErrorType.INVALID_URL, `Invalid WLED URL: ${url}`);
		}
	}

	/**
	 * Make HTTP request to WLED device with timeout, rate limiting, and error handling
	 */
	private async makeRequest(endpoint: string, method: 'GET' | 'POST' = 'GET', body?: any): Promise<any> {
		// Create unique key for request deduplication
		const requestKey = `${method}-${endpoint}-${body ? JSON.stringify(body) : ''}`;
		
		// Check if identical request is already in progress
		if (this.pendingRequests.has(requestKey)) {
			streamDeck.logger.debug(`WLED Request: Deduplicating ${method} ${endpoint}`);
			return await this.pendingRequests.get(requestKey)!;
		}

		// Rate limiting: ensure minimum time between requests
		const now = Date.now();
		const timeSinceLastRequest = now - this.lastRequest;
		if (timeSinceLastRequest < this.MIN_REQUEST_INTERVAL) {
			const delay = this.MIN_REQUEST_INTERVAL - timeSinceLastRequest;
			streamDeck.logger.debug(`WLED Rate Limit: Delaying request by ${delay}ms`);
			await new Promise(resolve => setTimeout(resolve, delay));
		}

		this.lastRequest = Date.now();

		const requestPromise = this.executeRequest(endpoint, method, body);
		this.pendingRequests.set(requestKey, requestPromise);

		try {
			const result = await requestPromise;
			return result;
		} finally {
			this.pendingRequests.delete(requestKey);
		}
	}

	/**
	 * Execute the actual HTTP request
	 */
	private async executeRequest(endpoint: string, method: 'GET' | 'POST' = 'GET', body?: any): Promise<any> {
		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), this.timeout);

		try {
			const url = `${this.baseUrl}${endpoint}`;
			streamDeck.logger.debug(`WLED Request: ${method} ${url}${body ? ` with body: ${JSON.stringify(body)}` : ''}`);
			
			const options: RequestInit = {
				method,
				signal: controller.signal,
				headers: {
					'Accept': 'application/json',
					...(body && { 'Content-Type': 'application/json' })
				},
				...(body && { body: JSON.stringify(body) })
			};

			const response = await fetch(url, options);
			clearTimeout(timeoutId);

			streamDeck.logger.debug(`WLED Response: ${response.status} ${response.statusText}`);

			if (!response.ok) {
				if (response.status === 404) {
					throw new WledError(WledErrorType.DEVICE_OFFLINE, `WLED device not found at ${this.baseUrl}`, response.status);
				}
				throw new WledError(WledErrorType.HTTP_ERROR, `HTTP ${response.status}: ${response.statusText}`, response.status);
			}

			const contentType = response.headers.get('content-type');
			if (!contentType?.includes('application/json')) {
				throw new WledError(WledErrorType.PARSE_ERROR, 'Invalid response format - expected JSON');
			}

			const responseData = await response.json();
			streamDeck.logger.debug(`WLED Response Data: ${JSON.stringify(responseData)}`);
			return responseData;
		} catch (error) {
			clearTimeout(timeoutId);

			if (error instanceof WledError) {
				streamDeck.logger.warn(`WLED Error: ${error.type} - ${error.message}`);
				throw error;
			}

			if (error instanceof Error && error.name === 'AbortError') {
				const timeoutError = new WledError(WledErrorType.TIMEOUT_ERROR, `Request timeout after ${this.timeout}ms`);
				streamDeck.logger.warn(`WLED Timeout: ${this.baseUrl} after ${this.timeout}ms`);
				throw timeoutError;
			}

			// Network errors (DNS, connection refused, etc.)
			const message = error instanceof Error ? error.message : 'Unknown network error';
			const networkError = new WledError(WledErrorType.NETWORK_ERROR, `Network error: ${message}`);
			streamDeck.logger.error(`WLED Network Error: ${this.baseUrl} - ${message}`);
			throw networkError;
		}
	}

	/**
	 * Get current WLED device state with caching
	 */
	async getState(forceRefresh: boolean = false): Promise<WledState> {
		// Return cached state if available and fresh
		if (!forceRefresh && this.cachedState && (Date.now() - this.cacheTimestamp) < this.CACHE_DURATION) {
			streamDeck.logger.debug('WLED State: Using cached state');
			return this.cachedState;
		}

		try {
			const response = await this.makeRequest('/json/state');
			
			if (!response || typeof response.on !== 'boolean') {
				throw new WledError(WledErrorType.PARSE_ERROR, 'Invalid state response format');
			}

			// Update cache
			this.cachedState = response as WledState;
			this.cacheTimestamp = Date.now();
			streamDeck.logger.debug(`WLED State: Cached new state (power: ${this.cachedState.on}, brightness: ${this.cachedState.bri})`);

			return this.cachedState;
		} catch (error) {
			if (error instanceof WledError) {
				throw error;
			}
			const message = error instanceof Error ? error.message : 'Unknown error';
			throw new WledError(WledErrorType.PARSE_ERROR, `Failed to parse state response: ${message}`);
		}
	}

	/**
	 * Update WLED device state with optimized caching
	 */
	async setState(update: WledStateUpdate): Promise<WledState> {
		try {
			// Invalidate cache since we're changing state
			this.invalidateCache();

			const response = await this.makeRequest('/json/state', 'POST', update);
			
			// WLED often returns {"success": true} for POST requests instead of full state
			if (response && response.success === true) {
				streamDeck.logger.debug('WLED setState: Success response received, fetching current state');
				// Make a separate GET request to get the current state
				return await this.getState(true); // Force refresh to get updated state
			}
			
			// If we got a full state response, validate, cache, and return it
			if (response && typeof response.on === 'boolean') {
				this.cachedState = response as WledState;
				this.cacheTimestamp = Date.now();
				return response as WledState;
			}

			throw new WledError(WledErrorType.PARSE_ERROR, 'Invalid state update response - no success or state data');
		} catch (error) {
			if (error instanceof WledError) {
				throw error;
			}
			const message = error instanceof Error ? error.message : 'Unknown error';
			throw new WledError(WledErrorType.PARSE_ERROR, `Failed to update state: ${message}`);
		}
	}

	/**
	 * Invalidate cached state
	 */
	private invalidateCache(): void {
		this.cachedState = null;
		this.cacheTimestamp = 0;
		streamDeck.logger.debug('WLED Cache: Invalidated');
	}

	/**
	 * Toggle power state (convenience method)
	 */
	async togglePower(): Promise<WledState> {
		return this.setState({ on: 't' });
	}

	/**
	 * Set power state
	 */
	async setPower(on: boolean): Promise<WledState> {
		return this.setState({ on });
	}

	/**
	 * Set brightness (0-255)
	 */
	async setBrightness(brightness: number): Promise<WledState> {
		if (brightness < 0 || brightness > 255) {
			throw new WledError(WledErrorType.PARSE_ERROR, 'Brightness must be between 0 and 255');
		}
		return this.setState({ bri: brightness });
	}

	/**
	 * Get device info
	 */
	async getInfo(): Promise<any> {
		try {
			return await this.makeRequest('/json/info');
		} catch (error) {
			if (error instanceof WledError) {
				throw error;
			}
			const message = error instanceof Error ? error.message : 'Unknown error';
			throw new WledError(WledErrorType.PARSE_ERROR, `Failed to get device info: ${message}`);
		}
	}

	/**
	 * Test connection to WLED device
	 */
	async testConnection(): Promise<boolean> {
		try {
			await this.getState();
			return true;
		} catch (error) {
			return false;
		}
	}

	/**
	 * Get user-friendly error message for display
	 */
	static getErrorMessage(error: unknown): string {
		if (error instanceof WledError) {
			switch (error.type) {
				case WledErrorType.NETWORK_ERROR:
					return 'Device unreachable';
				case WledErrorType.TIMEOUT_ERROR:
					return 'Connection timeout';
				case WledErrorType.HTTP_ERROR:
					return `HTTP error ${error.statusCode || ''}`;
				case WledErrorType.DEVICE_OFFLINE:
					return 'Device offline';
				case WledErrorType.INVALID_URL:
					return 'Invalid URL';
				case WledErrorType.PARSE_ERROR:
					return 'Invalid response';
				default:
					return 'Unknown error';
			}
		}
		return 'Connection failed';
	}

	/**
	 * Update WLED segment state
	 */
	async setSegmentState(segmentUpdate: WledSegmentUpdate): Promise<WledState> {
		const payload: WledSegmentStateUpdate = {
			seg: [segmentUpdate]
		};
		return this.setState(payload as any);
	}

	/**
	 * Toggle segment on/off state
	 */
	async toggleSegment(segmentId: number): Promise<WledState> {
		try {
			// First get current state to determine segment status
			const currentState = await this.getState();
			const segment = currentState.seg?.find(s => s.id === segmentId);
			
			if (!segment) {
				throw new WledError(WledErrorType.PARSE_ERROR, `Segment ${segmentId} not found`);
			}
			
			// Toggle the segment state
			const newState = !segment.on;
			streamDeck.logger.debug(`WLED Segment Toggle: Segment ${segmentId} from ${segment.on ? 'ON' : 'OFF'} to ${newState ? 'ON' : 'OFF'}`);
			
			return await this.setSegmentState({ id: segmentId, on: newState });
		} catch (error) {
			if (error instanceof WledError) {
				throw error;
			}
			const message = error instanceof Error ? error.message : 'Unknown error';
			throw new WledError(WledErrorType.PARSE_ERROR, `Failed to toggle segment: ${message}`);
		}
	}

	/**
	 * Set segment brightness (0-255)
	 */
	async setSegmentBrightness(segmentId: number, brightness: number): Promise<WledState> {
		if (brightness < 0 || brightness > 255) {
			throw new WledError(WledErrorType.PARSE_ERROR, 'Segment brightness must be between 0 and 255');
		}
		return await this.setSegmentState({ id: segmentId, bri: brightness });
	}

	/**
	 * Set segment color
	 */
	async setSegmentColor(segmentId: number, color: number[][]): Promise<WledState> {
		return await this.setSegmentState({ id: segmentId, col: color });
	}

	/**
	 * Set segment effect
	 */
	async setSegmentEffect(segmentId: number, effectId: number, speed?: number, intensity?: number): Promise<WledState> {
		const update: WledSegmentUpdate = { id: segmentId, fx: effectId };
		if (speed !== undefined) update.sx = speed;
		if (intensity !== undefined) update.ix = intensity;
		return await this.setSegmentState(update);
	}

	/**
	 * Set WLED preset
	 */
	async setPreset(presetId: number): Promise<WledState> {
		if (presetId < 1 || presetId > 250) {
			throw new WledError(WledErrorType.PARSE_ERROR, 'Preset ID must be between 1 and 250');
		}
		return await this.setState({ ps: presetId });
	}

	/**
	 * Get segment by ID from current state
	 */
	async getSegment(segmentId: number): Promise<any> {
		const state = await this.getState();
		const segment = state.seg?.find(s => s.id === segmentId);
		if (!segment) {
			throw new WledError(WledErrorType.PARSE_ERROR, `Segment ${segmentId} not found`);
		}
		return segment;
	}
}