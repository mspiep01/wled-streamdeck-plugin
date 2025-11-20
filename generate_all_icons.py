#!/usr/bin/env python3
"""
Generate modern PNG icons for WLED Controller StreamDeck plugin
Creates state-aware icons with professional visual feedback
"""

from PIL import Image, ImageDraw
import os

def create_base_image(size=144):
    """Create base transparent image"""
    return Image.new('RGBA', (size, size), (0, 0, 0, 0))

def resize_for_stream_deck(img, target_size):
    """Resize maintaining aspect ratio and quality"""
    return img.resize((target_size, target_size), Image.LANCZOS)

# POWER ICONS
def create_power_off_icon():
    """Power button - OFF state (red)"""
    img = create_base_image()
    draw = ImageDraw.Draw(img)
    
    # Outer ring (dark red)
    draw.ellipse([20, 20, 124, 124], outline=(180, 50, 50, 255), fill=None, width=8)
    
    # Inner circle (darker)
    draw.ellipse([35, 35, 109, 109], fill=(80, 30, 30, 255))
    
    # Power symbol line (vertical)
    draw.line([72, 45, 72, 85], fill=(220, 80, 80, 255), width=6)
    
    # Power symbol arc (partial circle)
    draw.arc([52, 52, 92, 92], 200, 340, fill=(220, 80, 80, 255), width=4)
    
    return img

def create_power_on_icon():
    """Power button - ON state (green)"""
    img = create_base_image()
    draw = ImageDraw.Draw(img)
    
    # Outer ring (bright green)
    draw.ellipse([20, 20, 124, 124], outline=(50, 200, 50, 255), fill=None, width=8)
    
    # Inner circle (glowing green)
    draw.ellipse([35, 35, 109, 109], fill=(30, 120, 30, 255))
    
    # Power symbol line (vertical)
    draw.line([72, 45, 72, 85], fill=(80, 255, 80, 255), width=6)
    
    # Power symbol arc (partial circle) 
    draw.arc([52, 52, 92, 92], 200, 340, fill=(80, 255, 80, 255), width=4)
    
    # Add glow effect
    draw.ellipse([60, 60, 84, 84], fill=(80, 255, 80, 100))
    
    return img

def create_power_error_icon():
    """Power button - ERROR state (orange)"""
    img = create_base_image()
    draw = ImageDraw.Draw(img)
    
    # Outer ring (orange)
    draw.ellipse([20, 20, 124, 124], outline=(255, 150, 50, 255), fill=None, width=8)
    
    # Inner circle (dark orange)
    draw.ellipse([35, 35, 109, 109], fill=(120, 60, 20, 255))
    
    # Warning exclamation mark
    draw.line([72, 45, 72, 80], fill=(255, 200, 80, 255), width=6)
    draw.ellipse([68, 85, 76, 93], fill=(255, 200, 80, 255))
    
    return img

# SEGMENT ICONS
def create_segment_off_icon():
    """Segment control - OFF state (dark gray)"""
    img = create_base_image()
    draw = ImageDraw.Draw(img)
    
    # Three segment bars (inactive)
    segments = [
        [30, 40, 114, 50],   # Top segment
        [30, 67, 114, 77],   # Middle segment  
        [30, 94, 114, 104]   # Bottom segment
    ]
    
    for segment in segments:
        draw.rectangle(segment, fill=(80, 80, 80, 255))
        draw.rectangle([segment[0]+2, segment[1]+2, segment[2]-2, segment[3]-2], 
                      fill=(50, 50, 50, 255))
    
    return img

def create_segment_on_icon():
    """Segment control - ON state (colorful)"""
    img = create_base_image()
    draw = ImageDraw.Draw(img)
    
    # Three segment bars (active with different colors)
    segments = [
        ([30, 40, 114, 50], (255, 100, 100, 255)),   # Red
        ([30, 67, 114, 77], (100, 255, 100, 255)),   # Green
        ([30, 94, 114, 104], (100, 100, 255, 255))   # Blue
    ]
    
    for segment, color in segments:
        draw.rectangle(segment, fill=color)
        # Add glow effect
        draw.rectangle([segment[0]+4, segment[1]+2, segment[2]-4, segment[3]-2], 
                      fill=(*color[:3], 150))
    
    return img

def create_segment_error_icon():
    """Segment control - ERROR state (broken pattern)"""
    img = create_base_image()
    draw = ImageDraw.Draw(img)
    
    # Three segment bars (some broken/disconnected)
    segments = [
        ([30, 40, 70, 50], (255, 150, 50, 255)),     # Partial top
        ([74, 40, 114, 50], (80, 80, 80, 150)),      # Disconnected top
        ([30, 67, 114, 77], (80, 80, 80, 150)),      # Inactive middle
        ([30, 94, 85, 104], (255, 150, 50, 255)),    # Partial bottom
    ]
    
    for segment, color in segments:
        draw.rectangle(segment, fill=color)
    
    # Add warning indicators
    draw.line([76, 30, 88, 42], fill=(255, 200, 0, 255), width=3)
    draw.line([88, 30, 76, 42], fill=(255, 200, 0, 255), width=3)
    
    return img

# PRESET ICONS
def create_preset_inactive_icon():
    """Preset control - INACTIVE state"""
    img = create_base_image()
    draw = ImageDraw.Draw(img)
    
    # Folder/preset icon (inactive gray)
    draw.rectangle([25, 35, 119, 100], fill=(100, 100, 100, 255))
    draw.rectangle([27, 37, 117, 98], fill=(60, 60, 60, 255))
    
    # Tab on folder
    draw.rectangle([25, 30, 60, 38], fill=(100, 100, 100, 255))
    
    # Dots indicating saved presets (inactive)
    dots = [(40, 55), (60, 55), (80, 55), (40, 75), (60, 75), (80, 75)]
    for x, y in dots:
        draw.ellipse([x-3, y-3, x+3, y+3], fill=(120, 120, 120, 255))
    
    return img

def create_preset_active_icon():
    """Preset control - ACTIVE state"""
    img = create_base_image()
    draw = ImageDraw.Draw(img)
    
    # Folder/preset icon (glowing blue)
    draw.rectangle([25, 35, 119, 100], fill=(0, 150, 255, 255))
    draw.rectangle([27, 37, 117, 98], fill=(0, 100, 200, 255))
    
    # Tab on folder
    draw.rectangle([25, 30, 60, 38], fill=(0, 150, 255, 255))
    
    # Dots indicating active preset (bright)
    dots = [(40, 55), (60, 55), (80, 55), (40, 75), (60, 75), (80, 75)]
    for x, y in dots:
        draw.ellipse([x-4, y-4, x+4, y+4], fill=(100, 200, 255, 255))
        # Add glow
        draw.ellipse([x-2, y-2, x+2, y+2], fill=(200, 240, 255, 200))
    
    return img

def create_preset_error_icon():
    """Preset control - ERROR state"""
    img = create_base_image()
    draw = ImageDraw.Draw(img)
    
    # Folder/preset icon (orange error)
    draw.rectangle([25, 35, 119, 100], fill=(255, 150, 50, 255))
    draw.rectangle([27, 37, 117, 98], fill=(200, 100, 30, 255))
    
    # Tab on folder
    draw.rectangle([25, 30, 60, 38], fill=(255, 150, 50, 255))
    
    # Error X mark
    draw.line([50, 60, 90, 80], fill=(255, 255, 255, 255), width=4)
    draw.line([90, 60, 50, 80], fill=(255, 255, 255, 255), width=4)
    
    return img

# BRIGHTNESS DIAL ICON
def create_brightness_icon():
    """Brightness dial icon"""
    img = create_base_image()
    draw = ImageDraw.Draw(img)
    
    # Sun/brightness symbol
    center = 72
    
    # Outer rays
    rays = [
        # Cardinal directions (longer)
        (center, 25, center, 35),     # North
        (center, 109, center, 119),   # South  
        (25, center, 35, center),     # West
        (109, center, 119, center),   # East
        
        # Diagonal directions
        (40, 40, 47, 47),             # NW
        (97, 97, 104, 104),           # SE
        (97, 47, 104, 40),            # NE
        (40, 104, 47, 97),            # SW
    ]
    
    for ray in rays:
        draw.line(ray, fill=(255, 200, 50, 255), width=4)
    
    # Central circle (sun)
    draw.ellipse([52, 52, 92, 92], fill=(255, 220, 80, 255))
    draw.ellipse([57, 57, 87, 87], fill=(255, 240, 120, 255))
    
    # Inner highlight
    draw.ellipse([62, 62, 75, 75], fill=(255, 255, 200, 200))
    
    return img

def main():
    """Generate all modern icons"""
    print("Generating comprehensive WLED Controller icons...")
    
    # Ensure directories exist
    base_path = "com.right-sized-tech.wled-controller.sdPlugin/imgs"
    action_dirs = [
        f"{base_path}/actions/wled-power",
        f"{base_path}/actions/wled-segment", 
        f"{base_path}/actions/wled-preset",
        f"{base_path}/actions/wled-brightness-dial"
    ]
    
    for dir_path in action_dirs:
        os.makedirs(dir_path, exist_ok=True)
    
    # Generate Power icons
    print("Creating power icons...")
    power_off = create_power_off_icon()
    power_on = create_power_on_icon() 
    power_error = create_power_error_icon()
    
    power_dir = action_dirs[0]
    resize_for_stream_deck(power_off, 72).save(f"{power_dir}/off.png")
    resize_for_stream_deck(power_off, 144).save(f"{power_dir}/off@2x.png")
    resize_for_stream_deck(power_on, 72).save(f"{power_dir}/on.png")
    resize_for_stream_deck(power_on, 144).save(f"{power_dir}/on@2x.png") 
    resize_for_stream_deck(power_error, 72).save(f"{power_dir}/error.png")
    resize_for_stream_deck(power_error, 144).save(f"{power_dir}/error@2x.png")
    resize_for_stream_deck(power_off, 72).save(f"{power_dir}/icon.png")
    resize_for_stream_deck(power_off, 144).save(f"{power_dir}/icon@2x.png")
    
    # Generate Segment icons
    print("Creating segment icons...")
    segment_off = create_segment_off_icon()
    segment_on = create_segment_on_icon()
    segment_error = create_segment_error_icon()
    
    segment_dir = action_dirs[1]
    resize_for_stream_deck(segment_off, 72).save(f"{segment_dir}/off.png")
    resize_for_stream_deck(segment_off, 144).save(f"{segment_dir}/off@2x.png")
    resize_for_stream_deck(segment_on, 72).save(f"{segment_dir}/on.png")
    resize_for_stream_deck(segment_on, 144).save(f"{segment_dir}/on@2x.png")
    resize_for_stream_deck(segment_error, 72).save(f"{segment_dir}/error.png")
    resize_for_stream_deck(segment_error, 144).save(f"{segment_dir}/error@2x.png")
    resize_for_stream_deck(segment_off, 72).save(f"{segment_dir}/icon.png")
    resize_for_stream_deck(segment_off, 144).save(f"{segment_dir}/icon@2x.png")
    
    # Generate Preset icons
    print("Creating preset icons...")
    preset_inactive = create_preset_inactive_icon()
    preset_active = create_preset_active_icon()
    preset_error = create_preset_error_icon()
    
    preset_dir = action_dirs[2]
    resize_for_stream_deck(preset_inactive, 72).save(f"{preset_dir}/inactive.png")
    resize_for_stream_deck(preset_inactive, 144).save(f"{preset_dir}/inactive@2x.png")
    resize_for_stream_deck(preset_active, 72).save(f"{preset_dir}/active.png") 
    resize_for_stream_deck(preset_active, 144).save(f"{preset_dir}/active@2x.png")
    resize_for_stream_deck(preset_error, 72).save(f"{preset_dir}/error.png")
    resize_for_stream_deck(preset_error, 144).save(f"{preset_dir}/error@2x.png")
    resize_for_stream_deck(preset_inactive, 72).save(f"{preset_dir}/icon.png")
    resize_for_stream_deck(preset_inactive, 144).save(f"{preset_dir}/icon@2x.png")
    
    # Generate Brightness icons
    print("Creating brightness icons...")
    brightness_icon = create_brightness_icon()
    
    brightness_dir = action_dirs[3]
    resize_for_stream_deck(brightness_icon, 72).save(f"{brightness_dir}/icon.png")
    resize_for_stream_deck(brightness_icon, 144).save(f"{brightness_dir}/icon@2x.png")
    
    print("✅ All modern icons generated successfully!")
    print("Icons created:")
    print("  - Power: off, on, error states") 
    print("  - Segments: off, on, error states")
    print("  - Presets: inactive, active, error states")
    print("  - Brightness: single state icon")
    print("  - All with standard (72x72) and @2x (144x144) versions")

if __name__ == "__main__":
    main()