#!/usr/bin/env python3
"""
Generate modern PNG icons for WLED Controller Stream Deck plugin
"""

from PIL import Image, ImageDraw
import os

def create_power_off_icon():
    """Create power off icon - red with dark background"""
    img = Image.new('RGBA', (144, 144), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Background circle
    draw.ellipse([12, 12, 132, 132], fill=(42, 42, 42, 255), outline=(68, 68, 68, 255), width=2)
    
    # Power symbol - red
    # Vertical line
    draw.line([72, 42, 72, 72], fill=(255, 68, 68, 255), width=4)
    # Arc (approximated with lines)
    draw.arc([52, 52, 92, 92], 200, 340, fill=(255, 68, 68, 255), width=4)
    
    # Center dot
    draw.ellipse([64, 64, 80, 80], fill=(255, 68, 68, 255))
    
    return img

def create_power_on_icon():
    """Create power on icon - green with glow effect"""
    img = Image.new('RGBA', (144, 144), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Background with glow
    draw.ellipse([12, 12, 132, 132], fill=(68, 255, 68, 77), outline=(68, 255, 68, 255), width=2)
    
    # Power symbol - green
    # Vertical line
    draw.line([72, 42, 72, 72], fill=(68, 255, 68, 255), width=4)
    # Arc
    draw.arc([52, 52, 92, 92], 200, 340, fill=(68, 255, 68, 255), width=4)
    
    # Center dot
    draw.ellipse([64, 64, 80, 80], fill=(68, 255, 68, 255))
    
    # Light rays
    rays = [(72, 20, 72, 30), (72, 114, 72, 124), (20, 72, 30, 72), (114, 72, 124, 72)]
    for ray in rays:
        draw.line(ray, fill=(68, 255, 68, 153), width=2)
    
    return img

def create_power_error_icon():
    """Create power error icon - orange with warning"""
    img = Image.new('RGBA', (144, 144), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Background circle
    draw.ellipse([12, 12, 132, 132], fill=(42, 42, 42, 255), outline=(255, 136, 0, 255), width=2)
    
    # Power symbol - orange
    draw.line([72, 42, 72, 72], fill=(255, 136, 0, 179), width=4)
    draw.arc([52, 52, 92, 92], 200, 340, fill=(255, 136, 0, 179), width=4)
    
    # Warning triangle
    draw.polygon([(72, 45), (85, 70), (59, 70)], fill=(255, 136, 0, 204))
    
    # Center dot
    draw.ellipse([64, 64, 80, 80], fill=(255, 136, 0, 204))
    
    return img

def create_segment_off_icon():
    """Create segment off icon - dark LED grid"""
    img = Image.new('RGBA', (144, 144), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Background
    draw.rounded_rectangle([12, 12, 132, 132], radius=20, fill=(42, 42, 42, 255), outline=(68, 68, 68, 255), width=2)
    
    # LED segments (dark)
    segments = [
        (24, 36, 48, 44), (60, 36, 84, 44), (96, 36, 120, 44),
        (24, 56, 48, 64), (60, 56, 84, 64), (96, 56, 120, 64),
        (24, 76, 48, 84), (60, 76, 84, 84), (96, 76, 120, 84),
        (24, 96, 48, 104), (60, 96, 84, 104), (96, 96, 120, 104)
    ]
    
    for seg in segments:
        draw.rounded_rectangle(seg, radius=2, fill=(85, 85, 85, 255), outline=(102, 102, 102, 255))
    
    # OFF indicator
    draw.ellipse([68, 116, 76, 124], fill=(255, 68, 68, 255))
    
    return img

def create_segment_on_icon():
    """Create segment on icon - colorful LED grid"""
    img = Image.new('RGBA', (144, 144), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Background with glow
    draw.rounded_rectangle([12, 12, 132, 132], radius=20, fill=(42, 42, 42, 255), outline=(68, 255, 68, 255), width=2)
    
    # LED segments with colors
    colors = [
        (68, 68, 255), (102, 102, 255), (136, 136, 255),
        (255, 68, 255), (255, 102, 255), (255, 136, 255),
        (68, 255, 68), (102, 255, 102), (136, 255, 136),
        (255, 255, 68), (255, 255, 102), (255, 255, 136)
    ]
    
    segments = [
        (24, 36, 48, 44), (60, 36, 84, 44), (96, 36, 120, 44),
        (24, 56, 48, 64), (60, 56, 84, 64), (96, 56, 120, 64),
        (24, 76, 48, 84), (60, 76, 84, 84), (96, 76, 120, 84),
        (24, 96, 48, 104), (60, 96, 84, 104), (96, 96, 120, 104)
    ]
    
    for i, seg in enumerate(segments):
        draw.rounded_rectangle(seg, radius=2, fill=colors[i], outline=(255, 255, 255, 255))
    
    # ON indicator
    draw.ellipse([68, 116, 76, 124], fill=(68, 255, 68, 255))
    
    return img

def create_segment_error_icon():
    """Create segment error icon - broken segments"""
    img = Image.new('RGBA', (144, 144), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Background
    draw.rounded_rectangle([12, 12, 132, 132], radius=20, fill=(42, 42, 42, 255), outline=(255, 136, 0, 255), width=2)
    
    # LED segments (dark with error indicators)
    segments = [
        (24, 36, 48, 44), (60, 36, 84, 44), (96, 36, 120, 44),
        (24, 56, 48, 64), (60, 56, 84, 64), (96, 56, 120, 64),
        (24, 76, 48, 84), (60, 76, 84, 84), (96, 76, 120, 84),
        (24, 96, 48, 104), (60, 96, 84, 104), (96, 96, 120, 104)
    ]
    
    for seg in segments:
        draw.rounded_rectangle(seg, radius=2, fill=(85, 85, 85, 179), outline=(255, 136, 0, 179))
    
    # Large X over segments
    draw.line([35, 48, 109, 102], fill=(255, 136, 0, 204), width=3)
    draw.line([109, 48, 35, 102], fill=(255, 136, 0, 204), width=3)
    
    # Warning triangle
    draw.polygon([(72, 112), (79, 124), (65, 124)], fill=(255, 136, 0, 255))
    
    return img

def resize_for_stream_deck(img, size=72):
    """Resize image for Stream Deck (72x72 standard, 144x144 for @2x)"""
    return img.resize((size, size), Image.Resampling.LANCZOS)

def main():
    # Create output directories
    power_dir = "/Users/matt.pieper/code/wled-controller/com.right-sized-tech.wled-controller.sdPlugin/imgs/actions/wled-power"
    segment_dir = "/Users/matt.pieper/code/wled-controller/com.right-sized-tech.wled-controller.sdPlugin/imgs/actions/wled-segment"
    
    print("Generating modern WLED Controller icons...")
    
    # Power icons
    print("Creating power icons...")
    power_off = create_power_off_icon()
    power_on = create_power_on_icon()
    power_error = create_power_error_icon()
    
    # Save power icons
    resize_for_stream_deck(power_off, 72).save(f"{power_dir}/off.png")
    resize_for_stream_deck(power_off, 144).save(f"{power_dir}/off@2x.png")
    resize_for_stream_deck(power_on, 72).save(f"{power_dir}/on.png")
    resize_for_stream_deck(power_on, 144).save(f"{power_dir}/on@2x.png")
    resize_for_stream_deck(power_error, 72).save(f"{power_dir}/error.png")
    resize_for_stream_deck(power_error, 144).save(f"{power_dir}/error@2x.png")
    resize_for_stream_deck(create_power_off_icon(), 72).save(f"{power_dir}/icon.png")  # Use off state as default
    resize_for_stream_deck(create_power_off_icon(), 144).save(f"{power_dir}/icon@2x.png")
    
    # Segment icons
    print("Creating segment icons...")
    segment_off = create_segment_off_icon()
    segment_on = create_segment_on_icon()
    segment_error = create_segment_error_icon()
    
    # Save segment icons
    resize_for_stream_deck(segment_off, 72).save(f"{segment_dir}/off.png")
    resize_for_stream_deck(segment_off, 144).save(f"{segment_dir}/off@2x.png")
    resize_for_stream_deck(segment_on, 72).save(f"{segment_dir}/on.png")
    resize_for_stream_deck(segment_on, 144).save(f"{segment_dir}/on@2x.png")
    resize_for_stream_deck(segment_error, 72).save(f"{segment_dir}/error.png")
    resize_for_stream_deck(segment_error, 144).save(f"{segment_dir}/error@2x.png")
    resize_for_stream_deck(segment_off, 72).save(f"{segment_dir}/icon.png")
    resize_for_stream_deck(segment_off, 144).save(f"{segment_dir}/icon@2x.png")
    
    print("✅ Modern icons generated successfully!")
    print("Icons created:")
    print("  - Power: off, on, error states")
    print("  - Segments: off, on, error states")
    print("  - Both standard (72x72) and @2x (144x144) versions")

if __name__ == "__main__":
    main()