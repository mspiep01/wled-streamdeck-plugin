/**
 * WLED Segment Types and Interfaces
 */

/**
 * WLED segment configuration for API requests
 */
export interface WledSegmentUpdate {
	/** Segment ID */
	id: number;
	/** Segment on/off state */
	on?: boolean;
	/** Segment brightness (0-255) */
	bri?: number;
	/** Color array [[R,G,B], [R,G,B], [R,G,B]] for primary, secondary, tertiary */
	col?: number[][];
	/** Effect ID */
	fx?: number;
	/** Effect speed (0-255) */
	sx?: number;
	/** Effect intensity (0-255) */
	ix?: number;
	/** Palette ID */
	pal?: number;
	/** Reverse direction */
	rev?: boolean;
	/** Mirror effect */
	mi?: boolean;
	/** Selected for editing */
	sel?: boolean;
}

/**
 * Settings for WLED segment control action
 */
export interface WledSegmentSettings {
	/** WLED device URL (e.g., "http://192.168.1.100") */
	wledUrl?: string;
	/** Segment ID to control */
	segmentId?: number;
	/** Segment name for display */
	segmentName?: string;
	/** Request timeout in milliseconds */
	timeout?: number;
	/** Last known segment state for offline display */
	lastKnownState?: boolean;
	/** Last known brightness for restoration */
	lastKnownBrightness?: number;
	/** Control mode: 'toggle', 'brightness', 'color', 'effect' */
	controlMode?: 'toggle' | 'brightness' | 'color' | 'effect';
	/** Target brightness for brightness control mode (0-255) */
	targetBrightness?: number;
	/** Primary color for color control mode (hex string) */
	primaryColor?: string;
	/** Target effect ID for effect control mode */
	targetEffect?: number;
	/** Effect speed for effect control mode (0-255) */
	effectSpeed?: number;
	/** Index signature for StreamDeck JsonObject compatibility */
	[key: string]: any;
}

/**
 * WLED segment state update payload
 */
export interface WledSegmentStateUpdate {
	/** Segment updates array */
	seg: WledSegmentUpdate[];
	/** Transition time in ms */
	transition?: number;
}