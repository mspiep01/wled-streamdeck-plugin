/**
 * WLED API Types and Interfaces
 */

/**
 * WLED device state response from /json/state endpoint
 */
export interface WledState {
	/** Power on/off state */
	on: boolean;
	/** Brightness (0-255) */
	bri: number;
	/** Transition time in ms */
	transition?: number;
	/** Preset slot (-1 = none) */
	ps?: number;
	/** Playlist settings */
	pl?: number;
	/** Nightlight settings */
	nl?: {
		on: boolean;
		dur: number;
		mode: number;
		tbri: number;
	};
	/** UDP sync settings */
	udpn?: {
		send: boolean;
		recv: boolean;
	};
	/** Live data override */
	lor?: number;
	/** Main segment array */
	seg?: WledSegment[];
}

/**
 * WLED segment configuration
 */
export interface WledSegment {
	/** Segment ID */
	id: number;
	/** Start LED */
	start: number;
	/** Stop LED */
	stop: number;
	/** Length */
	len: number;
	/** Color array [R, G, B, W] */
	col: number[][];
	/** Effect ID */
	fx: number;
	/** Effect speed */
	sx: number;
	/** Effect intensity */
	ix: number;
	/** Color palette */
	pal: number;
	/** Selected colors */
	sel: boolean;
	/** Reverse direction */
	rev: boolean;
	/** Mirror effect */
	mi: boolean;
	/** On/off state */
	on: boolean;
	/** Brightness */
	bri: number;
}

/**
 * WLED device info from /json/info endpoint
 */
export interface WledInfo {
	/** Device version */
	ver: string;
	/** Build ID */
	vid: number;
	/** LED info */
	leds: {
		count: number;
		rgbw: boolean;
		wv: number;
		cct: boolean;
		seglock: boolean;
	};
	/** Device name */
	name: string;
	/** UDP port */
	udpport: number;
	/** Live data */
	live: boolean;
	/** Live data override */
	lm: string;
	/** Sync settings */
	lip: string;
	/** WebSocket connections */
	ws: number;
	/** Effect count */
	fxcount: number;
	/** Palette count */
	palcount: number;
	/** CPU architecture */
	arch: string;
	/** Core version */
	core: string;
	/** Free heap */
	freeheap: number;
	/** Uptime in seconds */
	uptime: number;
	/** WiFi settings */
	wifi?: {
		bssid: string;
		rssi: number;
		signal: number;
		channel: number;
	};
	/** Filesystem info */
	fs?: {
		u: number;
		t: number;
		pmt: number;
	};
	/** Brand/board */
	brand: string;
	product: string;
	/** MAC address */
	mac: string;
	/** IP address */
	ip: string;
}

/**
 * WLED API response wrapper
 */
export interface WledResponse {
	/** Success indicator */
	success?: boolean;
	/** Current state */
	state?: WledState;
	/** Device info */
	info?: WledInfo;
	/** Error message */
	error?: string;
}

/**
 * Settings for WLED power toggle action
 */
export interface WledPowerSettings {
	/** WLED device URL (e.g., "http://192.168.1.100") */
	wledUrl?: string;
	/** Request timeout in milliseconds */
	timeout?: number;
	/** Last known power state for offline display */
	lastKnownState?: boolean;
	/** Device name for display purposes */
	deviceName?: string;
	/** Index signature for StreamDeck JsonObject compatibility */
	[key: string]: any;
}

/**
 * Settings for WLED segment control action
 */
export interface WledSegmentSettings {
	/** WLED device URL (e.g., "http://192.168.1.100") */
	wledUrl?: string;
	/** Request timeout in milliseconds */
	timeout?: number;
	/** Segment ID to control (0-based) */
	segmentId?: number;
	/** Control mode: toggle, brightness, color, effect */
	controlMode?: 'toggle' | 'brightness' | 'color' | 'effect';
	/** Target brightness for brightness mode (0-255) */
	targetBrightness?: number;
	/** Target color for color mode [R, G, B] or [R, G, B, W] */
	targetColor?: number[];
	/** Target effect ID for effect mode */
	targetEffect?: number;
	/** Effect speed (0-255) */
	effectSpeed?: number;
	/** Effect intensity (0-255) */
	effectIntensity?: number;
	/** Last known segment state for offline display */
	lastKnownSegment?: Partial<WledSegment>;
	/** Device name for display purposes */
	deviceName?: string;
	/** Index signature for StreamDeck JsonObject compatibility */
	[key: string]: any;
}

/**
 * Settings for WLED preset control action
 */
export interface WledPresetSettings {
	/** WLED device URL (e.g., "http://192.168.1.100") */
	wledUrl?: string;
	/** Request timeout in milliseconds */
	timeout?: number;
	/** Preset ID to activate (1-based, as shown in WLED UI) */
	presetId?: number;
	/** Last known preset state for offline display */
	lastKnownPreset?: number;
	/** Device name for display purposes */
	deviceName?: string;
	/** Preset name for display purposes */
	presetName?: string;
	/** Index signature for StreamDeck JsonObject compatibility */
	[key: string]: any;
}

/**
 * Settings for WLED brightness dial action
 */
export interface WledBrightnessDialSettings {
	/** WLED device URL (e.g., "http://192.168.1.100") */
	wledUrl?: string;
	/** Request timeout in milliseconds */
	timeout?: number;
	/** Brightness adjustment step size (1-50) */
	brightnessStep?: number;
	/** Last known power state for offline display */
	lastKnownState?: boolean;
	/** Last known brightness for display */
	lastKnownBrightness?: number;
	/** Device name for display purposes */
	deviceName?: string;
	/** Index signature for StreamDeck JsonObject compatibility */
	[key: string]: any;
}

/**
 * WLED API error types
 */
export enum WledErrorType {
	NETWORK_ERROR = 'network_error',
	TIMEOUT_ERROR = 'timeout_error',
	HTTP_ERROR = 'http_error',
	PARSE_ERROR = 'parse_error',
	INVALID_URL = 'invalid_url',
	DEVICE_OFFLINE = 'device_offline'
}

/**
 * WLED API error class
 */
export class WledError extends Error {
	constructor(
		public type: WledErrorType,
		message: string,
		public statusCode?: number
	) {
		super(message);
		this.name = 'WledError';
	}
}

/**
 * WLED state update payload for POST requests
 */
export interface WledStateUpdate {
	/** Power on/off/toggle */
	on?: boolean | 't';
	/** Brightness (0-255) */
	bri?: number;
	/** Transition time in ms */
	transition?: number;
	/** Preset slot to activate */
	ps?: number;
	/** Segment updates */
	seg?: Partial<WledSegment>[];
}