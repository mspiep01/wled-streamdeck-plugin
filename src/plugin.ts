import streamDeck, { LogLevel } from "@elgato/streamdeck";

import { WledPowerToggle } from "./actions/wled-power-toggle";
import { WledSegmentControl } from "./actions/wled-segment-control";
import { WledPresetControl } from "./actions/wled-preset-control";
import { WledBrightnessDial } from "./actions/wled-brightness-dial";

// We can enable "trace" logging so that all messages between the Stream Deck, and the plugin are recorded. When storing sensitive information
streamDeck.logger.setLevel(LogLevel.TRACE);

// Register the WLED power toggle action.
streamDeck.actions.registerAction(new WledPowerToggle());

// Register the WLED segment control action.
streamDeck.actions.registerAction(new WledSegmentControl());

// Register the WLED preset control action.
streamDeck.actions.registerAction(new WledPresetControl());

// Register the WLED brightness dial action.
streamDeck.actions.registerAction(new WledBrightnessDial());

// Finally, connect to the Stream Deck.
streamDeck.connect();
