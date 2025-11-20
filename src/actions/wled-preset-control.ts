import { action, KeyDownEvent, SingletonAction, WillAppearEvent, WillDisappearEvent, DidReceiveSettingsEvent, SendToPluginEvent, type JsonValue } from "@elgato/streamdeck";
import streamDeck from "@elgato/streamdeck";
import { WledClient } from "../wled/client.js";
import { WledPresetSettings, WledError } from "../wled/types.js";
import type { DataSourcePayload, DataSourceResult } from "../types/sdpi.js";

/**
 * WLED Preset Control Action
 * Controls WLED presets to apply predefined lighting configurations
 */
@action({ UUID: "com.right-sized-tech.wled-controller.preset-control" })
export class WledPresetControl extends SingletonAction<WledPresetSettings> {
	private clients = new Map<string, WledClient>();
	private pollIntervals = new Map<string, NodeJS.Timeout>();
	private readonly POLL_INTERVAL = 5 * 60 * 1000; // 5 minutes in milliseconds

	/**
	 * Visual states for the button
	 */
	private readonly STATES = {
		INACTIVE: 0,
		ACTIVE: 1,
		ERROR: 2
	} as const;

	/**
	 * Initialize action when it becomes visible
	 */
	override async onWillAppear(ev: WillAppearEvent<WledPresetSettings>): Promise<void> {
		const { settings } = ev.payload;
		const context = ev.action.id;
		streamDeck.logger.info(`WLED Preset Control: Action appeared for context ${context}`);

		// Set default settings if missing
		const defaultSettings: WledPresetSettings = {
			timeout: 5000,
			presetId: 1,
			...settings
		};

		if (JSON.stringify(settings) !== JSON.stringify(defaultSettings)) {
			await ev.action.setSettings(defaultSettings);
			streamDeck.logger.debug(`WLED Preset Control: Updated default settings for ${defaultSettings.wledUrl || 'unconfigured device'}`);
		}

		// Update initial button state
		await this.updateButtonState(ev.action, defaultSettings, context);

		// Start polling if URL is configured
		if (defaultSettings.wledUrl) {
			streamDeck.logger.info(`WLED Preset Control: Starting polling for ${defaultSettings.wledUrl} preset ${defaultSettings.presetId}`);
			this.startPolling(ev.action, defaultSettings, context);
		} else {
			streamDeck.logger.info(`WLED Preset Control: No URL configured, skipping polling`);
		}
	}

	/**
	 * Handle settings changes from property inspector
	 */
	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<WledPresetSettings>): Promise<void> {
		const { settings } = ev.payload;
		const context = ev.action.id;
		streamDeck.logger.info(`WLED Preset Control: Settings received for context ${context}, preset: ${settings.presetId}`);

		// Parse presetId from string if needed (UI sends as string)
		const presetId = typeof settings.presetId === 'string' ? parseInt(settings.presetId) : settings.presetId;
		if (presetId !== undefined && !isNaN(presetId) && presetId >= 1 && presetId <= 250) {
			settings.presetId = presetId;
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
	override async onWillDisappear(ev: WillDisappearEvent<WledPresetSettings>): Promise<void> {
		const context = ev.action.id;
		streamDeck.logger.info(`WLED Preset Control: Action disappeared for context ${context}`);
		this.stopPolling(context);
		this.clients.delete(context);
	}

	/**
	 * Handle button press to activate preset
	 */
	override async onKeyDown(ev: KeyDownEvent<WledPresetSettings>): Promise<void> {
		const { settings } = ev.payload;
		const context = ev.action.id;

		if (!settings.wledUrl) {
			streamDeck.logger.warn(`WLED Preset Control: No URL configured for context ${context}`);
			await ev.action.setState(this.STATES.ERROR);
			await ev.action.setTitle("No URL");
			return;
		}

		if (!settings.presetId || settings.presetId < 1 || settings.presetId > 250) {
			streamDeck.logger.warn(`WLED Preset Control: Invalid preset ID ${settings.presetId} for context ${context}`);
			await ev.action.setState(this.STATES.ERROR);
			await ev.action.setTitle("Invalid\\nPreset");
			return;
		}

		try {
			streamDeck.logger.info(`WLED Preset Control: Activating preset ${settings.presetId} on ${settings.wledUrl}`);
			
			const client = this.getClient(settings.wledUrl, settings.timeout || 5000, context);
			const newState = await client.setPreset(settings.presetId);

			// Update settings with current preset
			const updatedSettings = { 
				...settings, 
				lastKnownPreset: newState.ps 
			};
			await ev.action.setSettings(updatedSettings);

			// Update visual state
			await this.updateButtonState(ev.action, updatedSettings, context);
			
			streamDeck.logger.info(`WLED Preset Control: Successfully activated preset ${settings.presetId}, current preset is now ${newState.ps}`);

		} catch (error) {
			streamDeck.logger.error(`WLED Preset Control: Failed to activate preset ${settings.presetId}: ${error instanceof Error ? error.message : 'Unknown error'}`);
			await ev.action.setState(this.STATES.ERROR);
			
			if (error instanceof WledError) {
				switch (error.type) {
					case 'timeout_error':
						await ev.action.setTitle("Timeout");
						break;
					case 'network_error':
					case 'device_offline':
						await ev.action.setTitle("Offline");
						break;
					default:
						await ev.action.setTitle("Error");
				}
			} else {
				await ev.action.setTitle("Error");
			}
		}
	}

	/**
	 * Get or create WLED client for this context
	 */
	private getClient(wledUrl: string, timeout: number, context: string): WledClient {
		const existing = this.clients.get(context);
		if (existing) {
			return existing;
		}

		const client = new WledClient(wledUrl, timeout);
		this.clients.set(context, client);
		return client;
	}

	/**
	 * Start polling WLED device state
	 */
	private startPolling(action: any, settings: WledPresetSettings, context: string): void {
		// Stop existing polling
		this.stopPolling(context);

		if (!settings.wledUrl) return;

		const pollFn = async () => {
			try {
				const client = this.getClient(settings.wledUrl!, settings.timeout || 5000, context);
				const state = await client.getState();

				// Update settings if preset has changed
				if (state.ps !== settings.lastKnownPreset) {
					const updatedSettings = { ...settings, lastKnownPreset: state.ps };
					await action.setSettings(updatedSettings);
					await this.updateButtonState(action, updatedSettings, context);
					streamDeck.logger.debug(`WLED Preset Control: Preset changed from ${settings.lastKnownPreset} to ${state.ps}`);
				}
			} catch (error) {
				streamDeck.logger.debug(`WLED Preset Control: Polling failed for ${settings.wledUrl}: ${error instanceof Error ? error.message : 'Unknown error'}`);
				await action.setState(this.STATES.ERROR);
				await action.setTitle("Offline");
			}
		};

		// Initial poll
		pollFn();

		// Schedule regular polling
		const interval = setInterval(pollFn, this.POLL_INTERVAL);
		this.pollIntervals.set(context, interval);

		streamDeck.logger.debug(`WLED Preset Control: Started polling for ${settings.wledUrl} (every ${this.POLL_INTERVAL}ms)`);
	}

	/**
	 * Stop polling for a context
	 */
	private stopPolling(context: string): void {
		const interval = this.pollIntervals.get(context);
		if (interval) {
			clearInterval(interval);
			this.pollIntervals.delete(context);
			streamDeck.logger.debug(`WLED Preset Control: Stopped polling for context ${context}`);
		}
	}

	/**
	 * Update button visual state based on current settings and WLED state
	 */
	private async updateButtonState(action: any, settings: WledPresetSettings, context: string): Promise<void> {
		if (!settings.wledUrl) {
			await action.setState(this.STATES.ERROR);
			await action.setTitle("No URL");
			return;
		}

		if (!settings.presetId || settings.presetId < 1 || settings.presetId > 250) {
			await action.setState(this.STATES.ERROR);
			await action.setTitle("No Preset");
			return;
		}

		try {
			const client = this.getClient(settings.wledUrl, settings.timeout || 5000, context);
			const state = await client.getState();

			// Check if this preset is currently active
			const isActive = state.ps === settings.presetId;

			if (isActive) {
				await action.setState(this.STATES.ACTIVE);
				await action.setTitle(`Preset ${settings.presetId}\\nActive`);
			} else {
				await action.setState(this.STATES.INACTIVE);
				const presetName = settings.presetName || `Preset ${settings.presetId}`;
				await action.setTitle(presetName);
			}

			streamDeck.logger.debug(`WLED Preset Control: Updated button state - Preset ${settings.presetId} is ${isActive ? 'ACTIVE' : 'INACTIVE'}`);

		} catch (error) {
			streamDeck.logger.debug(`WLED Preset Control: Failed to update button state: ${error instanceof Error ? error.message : 'Unknown error'}`);
			await action.setState(this.STATES.ERROR);
			
			if (error instanceof WledError) {
				switch (error.type) {
					case 'timeout_error':
						await action.setTitle("Timeout");
						break;
					case 'network_error':
					case 'device_offline':
						await action.setTitle("Offline");
						break;
					default:
						await action.setTitle("Error");
				}
			} else {
				await action.setTitle("Error");
			}
		}
	}

	/**
	 * Listen for messages from the property inspector - supports data sources for dynamic preset loading.
	 * @param ev Event information.
	 */
	override onSendToPlugin(ev: SendToPluginEvent<JsonValue, WledPresetSettings>): Promise<void> | void {
		// Check if the payload is requesting a data source for presets
		if (ev.payload instanceof Object && "event" in ev.payload && ev.payload.event === "getPresets") {
			// Get the current settings to extract the WLED URL
			ev.action.getSettings().then(settings => {
				this.sendPresetDataSource(settings.wledUrl, ev.action);
			}).catch(error => {
				streamDeck.logger.error(`WLED Preset Control: Failed to get settings for data source: ${error}`);
			});
		}
	}

	/**
	 * Fetches available presets from the WLED device and sends them to the property inspector
	 * @param wledUrl The WLED device URL
	 * @param action The action instance
	 */
	private async sendPresetDataSource(wledUrl: string | undefined, action: any): Promise<void> {
		if (!wledUrl) {
			// Send empty result if no URL configured
			streamDeck.ui.current?.sendToPropertyInspector({
				event: "getPresets",
				items: []
			} satisfies DataSourcePayload);
			return;
		}

		try {
			const client = this.getClient(wledUrl, 5000, action.id);
			const state = await client.getState();
			
			const presets: DataSourceResult = [];
			
			// Add presets from WLED device (if available in state)
			// Note: WLED API doesn't always provide preset names, so we'll use generic names
			for (let i = 1; i <= 16; i++) {
				presets.push({
					value: i.toString(),
					label: `Preset ${i}`
				});
			}

			// Send the presets to the property inspector
			streamDeck.ui.current?.sendToPropertyInspector({
				event: "getPresets",
				items: presets
			} satisfies DataSourcePayload);

			streamDeck.logger.debug(`WLED Preset Control: Sent ${presets.length} presets to property inspector`);

		} catch (error) {
			streamDeck.logger.error(`WLED Preset Control: Failed to fetch presets: ${error instanceof Error ? error.message : 'Unknown error'}`);
			
			// Send fallback preset options
			const fallbackPresets: DataSourceResult = [
				{ value: "1", label: "Preset 1" },
				{ value: "2", label: "Preset 2" },
				{ value: "3", label: "Preset 3" },
				{ value: "4", label: "Preset 4" }
			];

			streamDeck.ui.current?.sendToPropertyInspector({
				event: "getPresets",
				items: fallbackPresets
			} satisfies DataSourcePayload);
		}
	}
}