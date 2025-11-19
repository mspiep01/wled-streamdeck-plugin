import { action, KeyDownEvent, SingletonAction, WillAppearEvent, WillDisappearEvent } from "@elgato/streamdeck";
import streamDeck from "@elgato/streamdeck";
import { WledClient } from "../wled/client.js";
import { WledPowerSettings, WledError } from "../wled/types.js";

/**
 * WLED Power Toggle Action
 * Controls power on/off state of WLED devices with visual feedback and error handling
 */
@action({ UUID: "com.right-sized-tech.wled-controller.power-toggle" })
export class WledPowerToggle extends SingletonAction<WledPowerSettings> {
	private clients = new Map<string, WledClient>();
	private pollIntervals = new Map<string, NodeJS.Timeout>();
	private readonly POLL_INTERVAL = 5 * 60 * 1000; // 5 minutes in milliseconds

	/**
	 * Visual states for the button
	 */
	private readonly STATES = {
		OFF: 0,
		ON: 1,
		ERROR: 2
	} as const;

	/**
	 * Initialize action when it becomes visible
	 */
	override async onWillAppear(ev: WillAppearEvent<WledPowerSettings>): Promise<void> {
		const { settings } = ev.payload;
		const context = ev.action.id;
		streamDeck.logger.info(`WLED Power Toggle: Action appeared for context ${context}`);

		// Set default settings if missing
		const defaultSettings: WledPowerSettings = {
			timeout: 5000,
			...settings
		};

		if (JSON.stringify(settings) !== JSON.stringify(defaultSettings)) {
			await ev.action.setSettings(defaultSettings);
			streamDeck.logger.debug(`WLED Power Toggle: Updated default settings for ${defaultSettings.wledUrl || 'unconfigured device'}`);
		}

		// Update initial button state
		await this.updateButtonState(ev.action, defaultSettings, context);

		// Start polling if URL is configured
		if (defaultSettings.wledUrl) {
			streamDeck.logger.info(`WLED Power Toggle: Starting polling for ${defaultSettings.wledUrl}`);
			this.startPolling(ev.action, defaultSettings, context);
		} else {
			streamDeck.logger.info(`WLED Power Toggle: No URL configured, skipping polling`);
		}
	}

	/**
	 * Cleanup when action disappears
	 */
	override async onWillDisappear(ev: WillDisappearEvent<WledPowerSettings>): Promise<void> {
		const context = ev.action.id;
		streamDeck.logger.info(`WLED Power Toggle: Action disappeared for context ${context}`);
		this.stopPolling(context);
		this.clients.delete(context);
	}

	/**
	 * Handle button press to toggle power
	 */
	override async onKeyDown(ev: KeyDownEvent<WledPowerSettings>): Promise<void> {
		const { settings } = ev.payload;
		const context = ev.action.id;

		// Validate URL is configured
		if (!settings.wledUrl?.trim()) {
			streamDeck.logger.info(`WLED Power Toggle: No URL configured for context ${context}`);
			await this.showError(ev.action, "Configure URL", "No WLED URL configured");
			return;
		}

		// Get or create client
		const client = this.getClient(context, settings);
		streamDeck.logger.info(`WLED Power Toggle: Attempting toggle for ${settings.wledUrl}`);

		try {
			// Toggle power state - this will now return the current state after toggle
			const newState = await client.togglePower();
			streamDeck.logger.info(`WLED Power Toggle: Success - new state: ${newState.on ? 'ON' : 'OFF'} (brightness: ${newState.bri})`);
			
			// Update button state immediately with the returned state
			await ev.action.setState(newState.on ? this.STATES.ON : this.STATES.OFF);
			await ev.action.setTitle(newState.on ? "ON" : "OFF");

			// Cache the new state
			const updatedSettings: WledPowerSettings = {
				...settings,
				lastKnownState: newState.on
			};
			await ev.action.setSettings(updatedSettings);

			// Restart polling to sync state
			this.startPolling(ev.action, updatedSettings, context);

		} catch (error) {
			streamDeck.logger.error(`WLED Power Toggle: Failed for ${settings.wledUrl}`, error);
			await this.showError(ev.action, "Toggle Failed", WledClient.getErrorMessage(error));
		}
	}

	/**
	 * Update button visual state based on WLED device state
	 */
	private async updateButtonState(action: any, settings: WledPowerSettings, context: string): Promise<void> {
		if (!settings.wledUrl?.trim()) {
			await action.setState(this.STATES.ERROR);
			await action.setTitle("Configure");
			return;
		}

		try {
			const client = this.getClient(context, settings);
			const state = await client.getState();
			streamDeck.logger.debug(`WLED State Update: ${settings.wledUrl} - Power: ${state.on ? 'ON' : 'OFF'}, Brightness: ${state.bri}`);

			// Update button state and title
			await action.setState(state.on ? this.STATES.ON : this.STATES.OFF);
			await action.setTitle(state.on ? "ON" : "OFF");

			// Cache state for offline display
			const updatedSettings: WledPowerSettings = {
				...settings,
				lastKnownState: state.on
			};
			await action.setSettings(updatedSettings);

		} catch (error) {
			streamDeck.logger.warn(`WLED State Update Failed: ${settings.wledUrl} - ${WledClient.getErrorMessage(error)}`);
			await this.showError(action, "Offline", WledClient.getErrorMessage(error));
		}
	}

	/**
	 * Show error state on button
	 */
	private async showError(action: any, title: string, message: string): Promise<void> {
		await action.setState(this.STATES.ERROR);
		await action.setTitle(title);
		streamDeck.logger.warn(`WLED Error: ${title} - ${message}`);
	}

	/**
	 * Get or create WLED client for action context
	 */
	private getClient(context: string, settings: WledPowerSettings): WledClient {
		const key = `${context}-${settings.wledUrl}`;
		
		if (!this.clients.has(key)) {
			this.clients.set(key, new WledClient(settings.wledUrl!, settings.timeout || 5000));
		}
		
		return this.clients.get(key)!;
	}

	/**
	 * Start periodic state polling
	 */
	private startPolling(action: any, settings: WledPowerSettings, context: string): void {
		// Clear existing interval
		this.stopPolling(context);

		// Start new polling interval
		const interval = setInterval(async () => {
			try {
				await this.updateButtonState(action, settings, context);
			} catch (error) {
				// Polling errors are logged but don't interrupt the interval
				streamDeck.logger.debug(`WLED Polling Error: ${settings.wledUrl} - ${WledClient.getErrorMessage(error)}`);
			}
		}, this.POLL_INTERVAL);

		this.pollIntervals.set(context, interval);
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