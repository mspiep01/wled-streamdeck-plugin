import { action, DialDownEvent, DialRotateEvent, SingletonAction, WillAppearEvent, WillDisappearEvent, DidReceiveSettingsEvent } from "@elgato/streamdeck";
import streamDeck from "@elgato/streamdeck";
import { WledClient } from "../wled/client.js";
import { WledBrightnessDialSettings, WledError } from "../wled/types.js";

/**
 * WLED Brightness Dial Action
 * Controls overall WLED device brightness via dial rotation and power via dial press
 */
@action({ UUID: "com.right-sized-tech.wled-controller.brightness-dial" })
export class WledBrightnessDial extends SingletonAction<WledBrightnessDialSettings> {
	private clients = new Map<string, WledClient>();
	private pollIntervals = new Map<string, NodeJS.Timeout>();
	private readonly POLL_INTERVAL = 5 * 60 * 1000; // 5 minutes in milliseconds
	
	// Debouncing for brightness changes
	private brightnessDebounceTimers = new Map<string, NodeJS.Timeout>();
	private pendingBrightnessChanges = new Map<string, { brightness: number, action: any, settings: WledBrightnessDialSettings }>();
	private readonly DEBOUNCE_DELAY = 150; // 150ms debounce

	/**
	 * Initialize action when it becomes visible
	 */
	override async onWillAppear(ev: WillAppearEvent<WledBrightnessDialSettings>): Promise<void> {
		const { settings } = ev.payload;
		const context = ev.action.id;
		streamDeck.logger.info(`WLED Brightness Dial: Action appeared for context ${context}`);

		// Set default settings if missing
		const defaultSettings: WledBrightnessDialSettings = {
			timeout: 5000,
			brightnessStep: 10, // 10% increments by default
			...settings
		};

		if (JSON.stringify(settings) !== JSON.stringify(defaultSettings)) {
			await ev.action.setSettings(defaultSettings);
			streamDeck.logger.debug(`WLED Brightness Dial: Updated default settings for ${defaultSettings.wledUrl || 'unconfigured device'}`);
		}

		// Update initial dial state
		await this.updateDialState(ev.action, defaultSettings, context);

		// Start polling if URL is configured
		if (defaultSettings.wledUrl) {
			streamDeck.logger.info(`WLED Brightness Dial: Starting polling for ${defaultSettings.wledUrl}`);
			this.startPolling(ev.action, defaultSettings, context);
		} else {
			streamDeck.logger.info(`WLED Brightness Dial: No URL configured, skipping polling`);
		}
	}

	/**
	 * Handle settings changes from property inspector
	 */
	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<WledBrightnessDialSettings>): Promise<void> {
		const { settings } = ev.payload;
		const context = ev.action.id;
		streamDeck.logger.info(`WLED Brightness Dial: Settings received for context ${context}`);

		// Parse brightnessStep from string if needed (UI sends as string)
		const brightnessStep = typeof settings.brightnessStep === 'string' ? parseInt(settings.brightnessStep) : settings.brightnessStep;
		if (brightnessStep !== undefined && !isNaN(brightnessStep) && brightnessStep >= 1 && brightnessStep <= 50) {
			settings.brightnessStep = brightnessStep;
		}

		// Update dial state based on new settings
		await this.updateDialState(ev.action, settings, context);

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
	override async onWillDisappear(ev: WillDisappearEvent<WledBrightnessDialSettings>): Promise<void> {
		const context = ev.action.id;
		streamDeck.logger.info(`WLED Brightness Dial: Action disappeared for context ${context}`);
		this.stopPolling(context);
		this.clearBrightnessDebounce(context);
		this.clients.delete(context);
	}

	/**
	 * Handle dial press to toggle power
	 */
	override async onDialDown(ev: DialDownEvent<WledBrightnessDialSettings>): Promise<void> {
		const { settings } = ev.payload;
		const context = ev.action.id;

		if (!settings.wledUrl) {
			streamDeck.logger.warn(`WLED Brightness Dial: No URL configured for context ${context}`);
			await this.showError(ev.action, "No URL");
			return;
		}

		try {
			streamDeck.logger.info(`WLED Brightness Dial: Toggling power for ${settings.wledUrl}`);
			
			const client = this.getClient(settings.wledUrl, settings.timeout || 5000, context);
			const newState = await client.togglePower();

			// Update settings with new state
			const updatedSettings = { 
				...settings, 
				lastKnownState: newState.on,
				lastKnownBrightness: newState.bri
			};
			await ev.action.setSettings(updatedSettings);

			// Update dial display
			await this.updateDialState(ev.action, updatedSettings, context);
			
			streamDeck.logger.info(`WLED Brightness Dial: Power toggled - new state: ${newState.on ? 'ON' : 'OFF'}, brightness: ${newState.bri}`);

		} catch (error) {
			streamDeck.logger.error(`WLED Brightness Dial: Failed to toggle power: ${error instanceof Error ? error.message : 'Unknown error'}`);
			await this.showError(ev.action, "Toggle Failed");
		}
	}

	/**
	 * Handle dial rotation to adjust brightness with debouncing
	 */
	override async onDialRotate(ev: DialRotateEvent<WledBrightnessDialSettings>): Promise<void> {
		const { settings, ticks } = ev.payload;
		const context = ev.action.id;

		streamDeck.logger.debug(`WLED Brightness Dial: Rotation event - URL: ${settings.wledUrl}, ticks: ${ticks}`);

		if (!settings.wledUrl) {
			streamDeck.logger.warn(`WLED Brightness Dial: No URL configured for context ${context}`);
			await this.showError(ev.action, "No URL");
			return;
		}

		try {
			const client = this.getClient(settings.wledUrl, settings.timeout || 5000, context);
			
			// Get current brightness from pending change or device state
			let currentBrightness: number;
			const pendingChange = this.pendingBrightnessChanges.get(context);
			if (pendingChange) {
				currentBrightness = pendingChange.brightness;
			} else {
				// Get from cached state first, then device if needed
				const currentState = await client.getState();
				currentBrightness = currentState.bri;
			}
			
			// Calculate brightness step size (default 10, which gives ~25 steps from 0-255)
			const stepSize = Math.max(1, Math.floor(255 * ((settings.brightnessStep || 10) / 100)));
			
			// Calculate new brightness based on dial rotation
			let newBrightness = currentBrightness + (ticks * stepSize);
			newBrightness = Math.max(0, Math.min(255, newBrightness));

			streamDeck.logger.debug(`WLED Brightness Dial: Pending brightness change from ${currentBrightness} to ${newBrightness} (ticks: ${ticks}, stepSize: ${stepSize})`);
			
			// Update pending change
			this.pendingBrightnessChanges.set(context, {
				brightness: newBrightness,
				action: ev.action,
				settings
			});

			// Update dial display immediately for responsiveness
			await this.updateDialDisplayOnly(ev.action, newBrightness, true);

			// Clear existing debounce timer
			const existingTimer = this.brightnessDebounceTimers.get(context);
			if (existingTimer) {
				clearTimeout(existingTimer);
			}

			// Set new debounce timer to actually apply the brightness change
			const timer = setTimeout(async () => {
				await this.applyPendingBrightnessChange(context);
			}, this.DEBOUNCE_DELAY);
			
			this.brightnessDebounceTimers.set(context, timer);

		} catch (error) {
			streamDeck.logger.error(`WLED Brightness Dial: Failed to process brightness rotation: ${error instanceof Error ? error.message : 'Unknown error'}`);
			await this.showError(ev.action, "Brightness Failed");
		}
	}

	/**
	 * Get or create WLED client for this context
	 */
	private getClient(wledUrl: string, timeout: number, context: string): WledClient {
		const clientKey = `${context}-${wledUrl}`;
		const existing = this.clients.get(clientKey);
		if (existing) {
			return existing;
		}

		// Clean up any old clients for this context with different URLs
		for (const [key, client] of this.clients.entries()) {
			if (key.startsWith(`${context}-`)) {
				this.clients.delete(key);
			}
		}

		const client = new WledClient(wledUrl, timeout);
		this.clients.set(clientKey, client);
		return client;
	}

	/**
	 * Start polling WLED device state
	 */
	private startPolling(action: any, settings: WledBrightnessDialSettings, context: string): void {
		// Stop existing polling
		this.stopPolling(context);

		if (!settings.wledUrl) return;

		const pollFn = async () => {
			try {
				const client = this.getClient(settings.wledUrl!, settings.timeout || 5000, context);
				const state = await client.getState();

				// Update settings if state has changed
				if (state.on !== settings.lastKnownState || state.bri !== settings.lastKnownBrightness) {
					const updatedSettings = { 
						...settings, 
						lastKnownState: state.on,
						lastKnownBrightness: state.bri
					};
					await action.setSettings(updatedSettings);
					await this.updateDialState(action, updatedSettings, context);
					streamDeck.logger.debug(`WLED Brightness Dial: State changed - Power: ${state.on}, Brightness: ${state.bri}`);
				}
			} catch (error) {
				streamDeck.logger.debug(`WLED Brightness Dial: Polling failed for ${settings.wledUrl}: ${error instanceof Error ? error.message : 'Unknown error'}`);
				await this.showError(action, "Offline");
			}
		};

		// Initial poll
		pollFn();

		// Schedule regular polling
		const interval = setInterval(pollFn, this.POLL_INTERVAL);
		this.pollIntervals.set(context, interval);

		streamDeck.logger.debug(`WLED Brightness Dial: Started polling for ${settings.wledUrl} (every ${this.POLL_INTERVAL}ms)`);
	}

	/**
	 * Stop polling for a context
	 */
	private stopPolling(context: string): void {
		const interval = this.pollIntervals.get(context);
		if (interval) {
			clearInterval(interval);
			this.pollIntervals.delete(context);
			streamDeck.logger.debug(`WLED Brightness Dial: Stopped polling for context ${context}`);
		}
	}

	/**
	 * Update dial visual state and feedback
	 */
	private async updateDialState(action: any, settings: WledBrightnessDialSettings, context: string): Promise<void> {
		if (!settings.wledUrl) {
			await this.showError(action, "Configure");
			return;
		}

		try {
			const client = this.getClient(settings.wledUrl, settings.timeout || 5000, context);
			const state = await client.getState();

			// Calculate brightness percentage for display
			const brightnessPercent = Math.round((state.bri / 255) * 100);

			// First set the built-in gradient layout
			if (action.isDial && action.isDial()) {
				await action.setFeedbackLayout("$B2");

				// Then update the feedback values using the standard layout keys
				const feedback = {
					title: "WLED Brightness",
					icon: "imgs/actions/wled-brightness-dial/icon.png",
					value: `${brightnessPercent}%`,
					indicator: brightnessPercent
				};

				await action.setFeedback(feedback);
			}

			streamDeck.logger.debug(`WLED Brightness Dial: Updated touch display - Power: ${state.on ? 'ON' : 'OFF'}, Brightness: ${state.bri} (${brightnessPercent}%)`);

		} catch (error) {
			streamDeck.logger.debug(`WLED Brightness Dial: Failed to update state: ${error instanceof Error ? error.message : 'Unknown error'}`);
			await this.showError(action, "Offline");
		}
	}

	/**
	 * Show error state on dial
	 */
	private async showError(action: any, title: string): Promise<void> {
		if (action.isDial && action.isDial()) {
			await action.setFeedbackLayout("$B2");

			const feedback = {
				title: "WLED Brightness",
				icon: "imgs/actions/wled-brightness-dial/icon.png",
				value: title,
				indicator: 0
			};
			
			await action.setFeedback(feedback);
		}
		streamDeck.logger.warn(`WLED Brightness Dial: Error - ${title}`);
	}

	/**
	 * Update dial display only (for immediate feedback during rotation)
	 */
	private async updateDialDisplayOnly(action: any, brightness: number, isPowerOn: boolean): Promise<void> {
		const brightnessPercent = Math.round((brightness / 255) * 100);

		const feedback = {
			title: "WLED Brightness",
			icon: "imgs/actions/wled-brightness-dial/icon.png",
			value: `${brightnessPercent}%`,
			indicator: brightnessPercent
		};

		await action.setFeedback(feedback);
		streamDeck.logger.debug(`WLED Brightness Dial: Updated display - Brightness: ${brightness} (${brightnessPercent}%)`);
	}

	/**
	 * Apply pending brightness change to device
	 */
	private async applyPendingBrightnessChange(context: string): Promise<void> {
		const pendingChange = this.pendingBrightnessChanges.get(context);
		if (!pendingChange) {
			streamDeck.logger.debug(`WLED Brightness Dial: No pending brightness change for context ${context}`);
			return;
		}

		try {
			const client = this.getClient(pendingChange.settings.wledUrl!, pendingChange.settings.timeout || 5000, context);
			
			streamDeck.logger.info(`WLED Brightness Dial: Applying brightness change to ${pendingChange.brightness}`);
			const newState = await client.setBrightness(pendingChange.brightness);

			// Update settings with new state
			const updatedSettings = { 
				...pendingChange.settings, 
				lastKnownState: newState.on,
				lastKnownBrightness: newState.bri
			};
			await pendingChange.action.setSettings(updatedSettings);

			// Update dial display with actual device state
			await this.updateDialState(pendingChange.action, updatedSettings, context);
			
			streamDeck.logger.info(`WLED Brightness Dial: Brightness applied successfully - actual: ${newState.bri}`);

		} catch (error) {
			streamDeck.logger.error(`WLED Brightness Dial: Failed to apply brightness change: ${error instanceof Error ? error.message : 'Unknown error'}`);
			await this.showError(pendingChange.action, "Brightness Failed");
		} finally {
			// Clean up pending change
			this.clearBrightnessDebounce(context);
		}
	}

	/**
	 * Clear brightness debounce timer and pending change
	 */
	private clearBrightnessDebounce(context: string): void {
		const timer = this.brightnessDebounceTimers.get(context);
		if (timer) {
			clearTimeout(timer);
			this.brightnessDebounceTimers.delete(context);
		}
		this.pendingBrightnessChanges.delete(context);
		streamDeck.logger.debug(`WLED Brightness Dial: Cleared brightness debounce for context ${context}`);
	}
}