# WLED Controller for Stream Deck

Professional control of WLED devices directly from your Stream Deck with power management, brightness control, segment control, and preset loading.

## Features

### 🔌 Power Toggle
- Turn your WLED devices on/off with a single button press
- Visual feedback shows current power state
- Instant response with status indicators

### 🎛️ Brightness Dial *(Encoder/Dial devices)*
- Rotate dial to adjust overall brightness (0-100%)
- Press dial to toggle power on/off
- Real-time brightness percentage display
- Configurable brightness step size

### 🎨 Segment Control
- Control individual LED segments
- Toggle segment power independently
- Adjust segment brightness
- Change segment colors
- Apply effects to specific segments

### ⭐ Load Preset
- Activate saved WLED presets instantly
- Visual feedback when preset is loaded
- Support for all 250 WLED preset slots
- Custom button names for easy identification

## Installation

1. Download the latest release from the [Stream Deck Marketplace](https://marketplace.elgato.com/stream-deck/plugins)
2. Double-click the `.streamDeckPlugin` file to install
3. The WLED Controller actions will appear in your action list

## Quick Setup

### 1. Find Your WLED Device IP
1. Open your WLED device web interface in a browser
2. Note the IP address (e.g., `192.168.1.100`)
3. This is what you'll enter in the device URL field

### 2. Configure Actions
1. Drag any WLED Controller action to a button/dial
2. Enter your device URL: `http://192.168.1.100`
3. Configure action-specific settings
4. Test by pressing the button/rotating the dial

## Action Reference

### Power Toggle
**Best for**: Main power control, emergency shutoff
- **Device URL**: Your WLED device IP address
- **Device Name**: Optional display name
- **Connection Timeout**: How long to wait for device response

### Brightness Dial *(Requires Stream Deck with dial)*
**Best for**: Frequent brightness adjustments
- **Device URL**: Your WLED device IP address  
- **Device Name**: Optional display name
- **Brightness Step**: How much each dial tick changes brightness (1-50%)
- **Connection Timeout**: Device response timeout

### Segment Control
**Best for**: Zone-based lighting control
- **Device URL**: Your WLED device IP address
- **Segment ID**: Which segment to control (0-31)
- **Segment Name**: Optional display name
- **Control Mode**: 
  - **Toggle**: Turn segment on/off
  - **Brightness**: Set specific brightness level
  - **Color**: Set segment color
  - **Effect**: Apply lighting effect

### Load Preset
**Best for**: Scene activation, mood lighting
- **Device URL**: Your WLED device IP address
- **Preset ID**: WLED preset number (1-250)
- **Preset Name**: Optional custom name
- **Connection Timeout**: Device response timeout

## Network Configuration

### Supported URL Formats
```
http://192.168.1.100          # Standard IP
http://192.168.1.100:80       # With port
http://wled-device.local      # Hostname
https://wled.example.com      # HTTPS (if configured)
```

### Firewall & Network
- WLED devices must be accessible on your network
- Default WLED port is 80 (HTTP)
- Plugin communicates via WLED's JSON API
- No special ports or protocols required

## Performance & Optimization

### Built-in Optimizations
- **Rate Limiting**: Automatic 250ms minimum between requests to prevent ESP32 overload
- **Request Deduplication**: Eliminates duplicate concurrent requests
- **Smart Caching**: Reduces unnecessary API calls with 1-second state cache
- **Dial Debouncing**: Batches rapid dial rotations into single API calls

### Device Stability
- Designed specifically for ESP32-based WLED devices
- Prevents device crashes from API flooding
- Graceful error handling for offline devices
- Automatic retry logic for network hiccups

## Troubleshooting

### Connection Issues
- **"Device offline"**: Check IP address and network connectivity
- **"Connection timeout"**: Device may be overloaded, wait a moment and try again
- **"HTTP error"**: Verify device is running WLED firmware with JSON API enabled

### Performance Issues
- **Slow response**: Check network latency to device
- **Dial lag**: Reduce brightness step size for more granular control
- **Device reboot**: Plugin includes safeguards, but very old WLED versions may be unstable

### Configuration Issues
- **Preset not working**: Verify preset exists in WLED device (IDs 1-250)
- **Segment not found**: Check segment ID exists in your WLED configuration
- **Wrong colors**: Ensure WLED device color order matches your LED strip

## Advanced Configuration

### Multiple Devices
Each action can control a different WLED device by configuring unique IP addresses. Perfect for:
- Room-by-room control
- Indoor/outdoor lighting
- Different zones or floors

### Preset Management
Create presets in WLED web interface, then use Stream Deck to activate them:
1. Design lighting in WLED web interface
2. Save as preset (remember the number)
3. Configure Load Preset action with that number
4. Instant scene activation from Stream Deck

### Segment Setup
Configure segments in WLED for zone control:
1. Set up segments in WLED web interface
2. Note segment IDs (usually 0, 1, 2, etc.)
3. Configure Segment Control actions for each zone
4. Independent control of different areas

## Technical Details

### API Communication
- Uses WLED JSON API over HTTP/HTTPS
- RESTful GET/POST requests
- Automatic error handling and retries
- Performance optimized for ESP32 devices

### Security
- Local network communication only
- No cloud services or external dependencies
- Your WLED device data stays on your network
- Standard HTTP(S) protocols

### Compatibility
- **WLED Versions**: 0.13.0 and newer recommended
- **Stream Deck**: Software 6.5+, Hardware: All models
- **Operating Systems**: macOS 12+, Windows 10+
- **Devices**: ESP32, ESP8266 with WLED firmware

## Support & Community

### Getting Help
- Check [WLED Documentation](https://kno.wled.ge/) for device setup
- Visit [WLED Discord](https://discord.gg/QAh7wJHrRM) for community support
- Report plugin issues on [GitHub](https://github.com/right-sized-tech/wled-controller)

### Feature Requests
We're actively developing new features! Current roadmap includes:
- Multi-device scenes
- Color palette management  
- Advanced effect controls
- Sync with music/audio

---

**Made with ❤️ by Right Sized Tech**

*Control your lights like a pro with the power of Stream Deck and WLED*