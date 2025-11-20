import { action, KeyDownEvent, SingletonAction, WillAppearEvent, WillDisappearEvent, DidReceiveSettingsEvent } from "@elgato/streamdeck";
import streamDeck from "@elgato/streamdeck";
import { WledClient } from "../wled/client.js";
import { WledSegmentSettings } from "../wled/segment-types.js";
import { WledError, WledErrorType, WledSegment } from "../wled/types.js";

/**
 * WLED Segment Control Action
 * Controls individual WLED segments with toggle, brightness, color, and effects
 */
@action({ UUID: "com.right-sized-tech.wled-controller.segment-control" })
export class WledSegmentControl extends SingletonAction<WledSegmentSettings> {
	private clients = new Map<string, WledClient>();
	private pollIntervals = new Map<string, NodeJS.Timeout>();
	private readonly POLL_INTERVAL = 5 * 60 * 1000; // 5 minutes in milliseconds

	/**
	 * Visual states for the button
	 */
	private readonly STATES = {
		OFF: 0,
		ON: 1,
		ERROR: 2,
		DIM: 3  // For low brightness
	} as const;

	/**
	 * Initialize action when it becomes visible
	 */
	override async onWillAppear(ev: WillAppearEvent<WledSegmentSettings>): Promise<void> {
		const { settings } = ev.payload;
		const context = ev.action.id;
		streamDeck.logger.info(`WLED Segment Control: Action appeared for context ${context}`);

		// Set default settings if missing
		const defaultSettings: WledSegmentSettings = {
			timeout: 5000,
			segmentId: 0,
			controlMode: 'toggle', // toggle, brightness, color, effect
			...settings
		};

		if (JSON.stringify(settings) !== JSON.stringify(defaultSettings)) {
			await ev.action.setSettings(defaultSettings);
			streamDeck.logger.debug(`WLED Segment Control: Updated default settings for ${defaultSettings.wledUrl || 'unconfigured device'}`);
		}

		// Update initial button state
		await this.updateButtonState(ev.action, defaultSettings, context);

		// Start polling if URL is configured
		if (defaultSettings.wledUrl) {
			streamDeck.logger.info(`WLED Segment Control: Starting polling for ${defaultSettings.wledUrl} segment ${defaultSettings.segmentId}`);
			this.startPolling(ev.action, defaultSettings, context);
		} else {
			streamDeck.logger.info(`WLED Segment Control: No URL configured, skipping polling`);
		}
	}

	/**
	 * Handle settings changes from property inspector
	 */
	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<WledSegmentSettings>): Promise<void> {
		const { settings } = ev.payload;
		const context = ev.action.id;
		streamDeck.logger.info(`WLED Segment Control: Settings received for context ${context}, controlMode: ${settings.controlMode}`);

		// Parse segmentId from string if needed (UI sends as string)
		const segmentId = typeof settings.segmentId === 'string' ? parseInt(settings.segmentId) : settings.segmentId;
		if (segmentId !== undefined && !isNaN(segmentId) && segmentId >= 0) {
			settings.segmentId = segmentId;
		}

		// Update button state based on new settings
		await this.updateButtonState(ev.action, settings, context);

		// Restart polling with new settings if URL is configured
		if (settings.wledUrl) {
			this.startPolling(ev.action, settings, context);
		} else {
			this.stopPolling(context);
		}
	}

	/**
	 * Cleanup when action disappears
	 */
	override async onWillDisappear(ev: WillDisappearEvent<WledSegmentSettings>): Promise<void> {
		const context = ev.action.id;
		streamDeck.logger.info(`WLED Segment Control: Action disappeared for context ${context}`);
		this.stopPolling(context);
		this.clients.delete(context);
	}

	/**
	 * Handle button press for segment control
	 */
	override async onKeyDown(ev: KeyDownEvent<WledSegmentSettings>): Promise<void> {
		const { settings } = ev.payload;
		const context = ev.action.id;

		// Validate configuration
		if (!settings.wledUrl?.trim()) {
			streamDeck.logger.info(`WLED Segment Control: No URL configured for context ${context}`);
			await this.showError(ev.action, "Configure URL", "No WLED URL configured");
			return;
		}

		// Parse segmentId from string if needed (UI sends as string)
		const segmentId = typeof settings.segmentId === 'string' ? parseInt(settings.segmentId) : settings.segmentId;
		if (segmentId === undefined || segmentId < 0 || isNaN(segmentId)) {
			await this.showError(ev.action, "Invalid Segment", "Segment ID must be 0 or greater");
			return;
		}

		// Update the parsed segmentId in settings
		settings.segmentId = segmentId;

		// Get or create client
		const client = this.getClient(context, settings);
		streamDeck.logger.info(`WLED Segment Control: ${settings.controlMode} for ${settings.wledUrl} segment ${settings.segmentId}`);

		try {
			switch (settings.controlMode) {
				case 'toggle':
					await this.handleToggle(ev.action, client, settings);
					break;
				case 'brightness':
					await this.handleBrightness(ev.action, client, settings);
					break;
				case 'color':
					await this.handleColor(ev.action, client, settings);
					break;
				case 'effect':
					await this.handleEffect(ev.action, client, settings);
					break;
				default:
					await this.showError(ev.action, "Unknown Mode", `Invalid control mode: ${settings.controlMode}`);
					return;
			}

			// Restart polling to sync state
			this.startPolling(ev.action, settings, context);

		} catch (error) {
			streamDeck.logger.error(`WLED Segment Control: Failed for ${settings.wledUrl} segment ${settings.segmentId}`, error);
			await this.showError(ev.action, "Control Failed", WledClient.getErrorMessage(error));
		}
	}

	/**
	 * Handle segment toggle (on/off)
	 */
	private async handleToggle(action: any, client: WledClient, settings: WledSegmentSettings): Promise<void> {
		// First get current state to know what to toggle to
		const currentState = await client.getState();
		const currentSegment = this.findSegment(currentState.seg, settings.segmentId!);
		
		// Determine new state - if segment doesn't exist or is off, turn on
		const newOnState = !currentSegment?.on;
		
		// Update segment state
		const segmentUpdate: Partial<WledSegment> = {
			id: settings.segmentId!,
			on: newOnState
		};

		// Apply the update
		await client.setState({ seg: [segmentUpdate] });
		
		// Get updated state to ensure we have the correct information
		const newState = await client.getState();
		const updatedSegment = this.findSegment(newState.seg, settings.segmentId!);
		
		streamDeck.logger.info(`WLED Segment Toggle: Segment ${settings.segmentId} ${newOnState ? 'ON' : 'OFF'}`);

		// Update button state
		await this.updateButtonStateFromSegment(action, updatedSegment, settings);

		// Cache the segment state
		await this.updateCachedSegmentState(action, settings, updatedSegment);
	}

	/**
	 * Handle brightness control
	 */
	private async handleBrightness(action: any, client: WledClient, settings: WledSegmentSettings): Promise<void> {
		if (!settings.targetBrightness || settings.targetBrightness < 0 || settings.targetBrightness > 255) {
			throw new WledError(WledErrorType.PARSE_ERROR, 'Target brightness must be between 0 and 255');
		}

		const segmentUpdate: Partial<WledSegment> = {
			id: settings.segmentId!,
			bri: settings.targetBrightness,
			on: true // Turn on when setting brightness
		};

		await client.setState({ seg: [segmentUpdate] });
		
		// Get updated state
		const newState = await client.getState();
		const updatedSegment = this.findSegment(newState.seg, settings.segmentId!);
		
		streamDeck.logger.info(`WLED Segment Brightness: Segment ${settings.segmentId} brightness ${settings.targetBrightness}`);

		await this.updateButtonStateFromSegment(action, updatedSegment, settings);
		await this.updateCachedSegmentState(action, settings, updatedSegment);
	}

	/**
	 * Handle color control
	 */
	private async handleColor(action: any, client: WledClient, settings: WledSegmentSettings): Promise<void> {
		// Handle color from primaryColor hex setting
		if (!settings.primaryColor) {
			throw new WledError(WledErrorType.PARSE_ERROR, 'Primary color must be specified');
		}

		// Convert hex to RGB array
		const rgbColor = this.hexToRgb(settings.primaryColor);

		const segmentUpdate: Partial<WledSegment> = {
			id: settings.segmentId!,
			col: [rgbColor], // WLED expects array of color arrays
			on: true // Turn on when setting color
		};

		await client.setState({ seg: [segmentUpdate] });
		
		// Get updated state
		const newState = await client.getState();
		const updatedSegment = this.findSegment(newState.seg, settings.segmentId!);
		
		streamDeck.logger.info(`WLED Segment Color: Segment ${settings.segmentId} color [${rgbColor.join(',')}] from hex ${settings.primaryColor}`);

		await this.updateButtonStateFromSegment(action, updatedSegment, settings);
		await this.updateCachedSegmentState(action, settings, updatedSegment);
	}

	/**
	 * Handle effect control
	 */
	private async handleEffect(action: any, client: WledClient, settings: WledSegmentSettings): Promise<void> {
		if (settings.targetEffect === undefined || settings.targetEffect < 0) {
			throw new WledError(WledErrorType.PARSE_ERROR, 'Target effect ID must be 0 or greater');
		}

		const segmentUpdate: Partial<WledSegment> = {
			id: settings.segmentId!,
			fx: settings.targetEffect,
			on: true // Turn on when setting effect
		};

		// Include speed and intensity if provided
		if (settings.effectSpeed !== undefined) {
			segmentUpdate.sx = settings.effectSpeed;
		}
		if (settings.effectIntensity !== undefined) {
			segmentUpdate.ix = settings.effectIntensity;
		}

		await client.setState({ seg: [segmentUpdate] });
		
		// Get updated state
		const newState = await client.getState();
		const updatedSegment = this.findSegment(newState.seg, settings.segmentId!);
		
		streamDeck.logger.info(`WLED Segment Effect: Segment ${settings.segmentId} effect ${settings.targetEffect}`);

		await this.updateButtonStateFromSegment(action, updatedSegment, settings);
		await this.updateCachedSegmentState(action, settings, updatedSegment);
	}

	/**
	 * Find segment by ID in segments array
	 */
	private findSegment(segments: WledSegment[] | undefined, segmentId: number): WledSegment | undefined {
		return segments?.find(seg => seg.id === segmentId);
	}

	/**
	 * Update button visual state based on WLED segment state
	 */
	private async updateButtonState(action: any, settings: WledSegmentSettings, context: string): Promise<void> {
		if (!settings.wledUrl?.trim()) {
			await action.setState(this.STATES.ERROR);
			await action.setTitle("Configure");
			return;
		}

		try {
			const client = this.getClient(context, settings);
			const state = await client.getState();
			const segment = this.findSegment(state.seg, settings.segmentId!);
			
			await this.updateButtonStateFromSegment(action, segment, settings);
			await this.updateCachedSegmentState(action, settings, segment);

		} catch (error) {
			streamDeck.logger.warn(`WLED Segment State Update Failed: ${settings.wledUrl} segment ${settings.segmentId} - ${WledClient.getErrorMessage(error)}`);
			await this.showError(action, "Offline", WledClient.getErrorMessage(error));
		}
	}

	/**
	 * Update button state from segment data
	 */
	private async updateButtonStateFromSegment(action: any, segment: WledSegment | undefined, settings: WledSegmentSettings): Promise<void> {
		if (!segment) {
			await action.setState(this.STATES.ERROR);
			await action.setTitle(`Seg ${settings.segmentId}\nNot Found`);
			return;
		}

		streamDeck.logger.debug(`WLED Segment State: ${settings.segmentId} - On: ${segment.on}, Brightness: ${segment.bri}, Mode: ${settings.controlMode}`);

		// Update button state based on control mode
		await this.updateButtonStateFromControlMode(action, segment, settings);
	}

	/**
	 * Cache segment state in settings
	 */
	private async updateCachedSegmentState(action: any, settings: WledSegmentSettings, segment: WledSegment | undefined): Promise<void> {
		const updatedSettings: WledSegmentSettings = {
			...settings,
			lastKnownSegment: segment ? {
				id: segment.id,
				on: segment.on,
				bri: segment.bri,
				col: segment.col,
				fx: segment.fx
			} : undefined
		};
		await action.setSettings(updatedSettings);
	}

	/**
	 * Show error state on button
	 */
	private async showError(action: any, title: string, message: string): Promise<void> {
		await action.setState(this.STATES.ERROR);
		await action.setTitle(title);
		streamDeck.logger.warn(`WLED Segment Error: ${title} - ${message}`);
	}

	/**
	 * Get or create WLED client for action context
	 */
	private getClient(context: string, settings: WledSegmentSettings): WledClient {
		const key = `${context}-${settings.wledUrl}`;
		
		if (!this.clients.has(key)) {
			this.clients.set(key, new WledClient(settings.wledUrl!, settings.timeout || 5000));
		}
		
		return this.clients.get(key)!;
	}

	/**
	 * Start periodic state polling
	 */
	private startPolling(action: any, settings: WledSegmentSettings, context: string): void {
		// Clear existing interval
		this.stopPolling(context);

		// Start new polling interval
		const interval = setInterval(async () => {
			try {
				await this.updateButtonState(action, settings, context);
			} catch (error) {
				// Polling errors are logged but don't interrupt the interval
				streamDeck.logger.debug(`WLED Segment Polling Error: ${settings.wledUrl} segment ${settings.segmentId} - ${WledClient.getErrorMessage(error)}`);
			}
		}, this.POLL_INTERVAL);

		this.pollIntervals.set(context, interval);
	}

	/**
	 * Convert hex color to RGB array for WLED
	 */
	private hexToRgb(hex: string): [number, number, number] {
		const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
		if (!result) {
			return [255, 0, 0]; // Default to red
		}
		return [
			parseInt(result[1], 16),
			parseInt(result[2], 16),
			parseInt(result[3], 16)
		];
	}

	/**
	 * Update button state based on control mode
	 */
	private async updateButtonStateFromControlMode(action: any, segment: WledSegment, settings: WledSegmentSettings): Promise<void> {
		const segmentId = settings.segmentId ?? 0;
		const controlMode = settings.controlMode || 'toggle';

		streamDeck.logger.debug(`WLED Segment Control: updateButtonStateFromControlMode - controlMode: "${controlMode}", segmentId: ${segmentId}, segment.on: ${segment.on}, segment.bri: ${segment.bri}, segment.fx: ${segment.fx}`);

		switch (controlMode) {
			case 'toggle':
			default:
				// Toggle mode shows on/off state with segment ID
				if (!segment.on) {
					await action.setState(this.STATES.OFF);
					await action.setTitle(`Seg ${segmentId}\nOFF`);
				} else if (segment.bri < 64) { // Low brightness threshold
					await action.setState(this.STATES.DIM);
					await action.setTitle(`Seg ${segmentId}\nDIM`);
				} else {
					await action.setState(this.STATES.ON);
					await action.setTitle(`Seg ${segmentId}\nON`);
				}
				break;
			
			case 'brightness':
				// Brightness mode shows brightness value
				if (!segment.on) {
					await action.setState(this.STATES.OFF);
					await action.setTitle(`Seg ${segmentId}\nOFF`);
				} else if (segment.bri < 64) {
					await action.setState(this.STATES.DIM);
					await action.setTitle(`Seg ${segmentId}\n${segment.bri}`);
				} else {
					await action.setState(this.STATES.ON);
					await action.setTitle(`Seg ${segmentId}\n${segment.bri}`);
				}
				break;
			
			case 'color':
				// Color mode shows color state
				if (!segment.on) {
					await action.setState(this.STATES.OFF);
					await action.setTitle(`Seg ${segmentId}\nOFF`);
				} else {
					await action.setState(this.STATES.ON);
					await action.setTitle(`Seg ${segmentId}\nCOLOR`);
				}
				break;
			
			case 'effect':
				// Effect mode shows effect info
				if (!segment.on) {
					await action.setState(this.STATES.OFF);
					await action.setTitle(`Seg ${segmentId}\nOFF`);
				} else {
					await action.setState(this.STATES.ON);
					await action.setTitle(`Seg ${segmentId}\nFX ${segment.fx ?? 0}`);
				}
				break;
		}
	}

	/**
	 * Stop periodic polling
	 */
	private stopPolling(context: string): void {
		const interval = this.pollIntervals.get(context);
		if (interval) {
			clearInterval(interval);
			this.pollIntervals.delete(context);
		}
	}
}