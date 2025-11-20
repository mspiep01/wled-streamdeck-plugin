# Changelog

All notable changes to the WLED Controller plugin will be documented in this file.

## [0.1.0] - 2025-11-20

### 🎉 Initial Release

#### Added
- **Power Toggle Action**: Turn WLED devices on/off with visual feedback
- **Brightness Dial Action**: Control brightness via dial rotation and power via dial press
- **Segment Control Action**: Control individual LED segments (toggle, brightness, color, effects)
- **Load Preset Action**: Activate saved WLED presets instantly
- **Professional UI**: Clean, consistent property inspector interfaces
- **Performance Optimizations**: Rate limiting, caching, and debouncing for ESP32 stability

#### Features
- **Multi-device Support**: Each action can control different WLED devices
- **Smart Caching**: 1-second state cache reduces unnecessary API calls  
- **Rate Limiting**: 250ms minimum between requests prevents device crashes
- **Request Deduplication**: Eliminates redundant concurrent API calls
- **Dial Debouncing**: Batches rapid dial rotations for smooth control
- **Visual Feedback**: Real-time status indicators for all actions
- **Error Handling**: Graceful handling of offline devices and network issues

#### Technical
- **Stream Deck SDK**: Compatible with Stream Deck Software 6.5+
- **WLED API**: Full JSON API integration with WLED devices
- **TypeScript**: Modern, type-safe codebase
- **SVG Icons**: Scalable vector graphics for crisp display at any size
- **High DPI**: Support for high-resolution displays

### 🛠️ Development

#### Performance Optimizations
- **ESP32 Stability**: Extensive optimizations prevent device crashes
- **Network Efficiency**: Minimized API calls while maintaining responsiveness  
- **Memory Management**: Proper cleanup prevents memory leaks
- **Background Polling**: Periodic state updates without overwhelming devices

#### Code Quality
- **Stream Deck Guidelines**: Follows all official Stream Deck plugin best practices
- **Consistent Naming**: Clean, human-readable action names
- **Professional UI**: Simplified property inspectors without test buttons
- **Documentation**: Comprehensive README and inline code documentation

### 🎨 Design

#### User Experience
- **Intuitive Controls**: Natural dial and button interactions
- **Clear Feedback**: Immediate visual response to all actions
- **Helpful Setup**: Built-in help sections in property inspectors
- **Error Recovery**: Clear error messages and recovery guidance

#### Visual Design
- **Modern Icons**: Clean, monochromatic SVG icons with white stroke
- **Consistent Branding**: Professional WLED Controller category
- **Responsive Design**: Optimized for all Stream Deck sizes and layouts
- **Accessibility**: High contrast icons and readable text

### 📱 Compatibility

#### Supported Devices
- **Stream Deck**: All models (Classic, Mini, XL, MK.2, Plus, Pedal)
- **Stream Deck+**: Full dial support for Brightness Dial action
- **Operating Systems**: macOS 12+, Windows 10+

#### WLED Compatibility  
- **WLED Firmware**: 0.13.0 and newer (0.14.0+ recommended)
- **Hardware**: ESP32, ESP8266 with sufficient memory
- **Network**: HTTP/HTTPS JSON API access required

---

### 🔜 Upcoming Features

#### Planned for v0.2.0
- **Multi-device Scenes**: Control multiple WLED devices simultaneously
- **Color Palette Management**: Easy access to saved color schemes
- **Advanced Effect Controls**: More granular effect parameter control
- **Audio Sync Integration**: Sync lighting with music/microphone input

#### Future Roadmap
- **WLED Discovery**: Automatic device discovery on network
- **Backup/Restore**: Save and restore device configurations
- **Scheduling**: Time-based lighting automation
- **Group Management**: Create and control device groups

---

*For detailed technical documentation, see [OPTIMIZATIONS.md](OPTIMIZATIONS.md)*