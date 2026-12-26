"""Draw the 1200x630 link preview image for Mute Point. Run: python3 scripts/make-preview-image.py"""
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
img = Image.new("RGB", (W, H), "#d4f3fc")
d = ImageDraw.Draw(img)

# Eased sky gradient, matching the site background.
top, bottom = (0xBF, 0xEA, 0xFB), (0xE9, 0xFB, 0xFF)
for y in range(H):
    t = y / (H - 1)
    e = t * t * (3 - 2 * t)
    d.line([(0, y), (W, y)], fill=tuple(round(a + (b - a) * e) for a, b in zip(top, bottom)))
for x in range(0, W, 96):
    d.rectangle([x, 0, x + 48, H], fill=None, outline=None)
    overlay = Image.new("RGBA", (48, H), (255, 255, 255, 46))
    img.paste(overlay, (x, 0), overlay)

def font(paths, size):
    for p in paths:
        try:
            return ImageFont.truetype(p, size)
        except OSError:
            pass
    return ImageFont.load_default()

display = font(["/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf", "/Library/Fonts/Arial Rounded Bold.ttf"], 118)
text = font(["/System/Library/Fonts/Supplemental/Arial Bold.ttf"], 44)

# Microphone mark.
cx, cy = 250, 300
d.rounded_rectangle([cx - 70, cy - 150, cx + 70, cy + 60], radius=70, fill="#ffffff", outline="#2aa8d8", width=12)
for i, y in enumerate(range(cy - 100, cy + 20, 40)):
    d.line([cx - 35, y, cx + 35, y], fill="#2aa8d8", width=10)
d.arc([cx - 115, cy - 60, cx + 115, cy + 150], 0, 180, fill="#0f3444", width=12)
d.line([cx, cy + 150, cx, cy + 200], fill="#0f3444", width=12)
d.line([cx - 60, cy + 200, cx + 60, cy + 200], fill="#0f3444", width=12)
d.line([cx + 95, cy - 170, cx + 165, cy - 100], fill="#e5484d", width=14)
d.line([cx + 165, cy - 170, cx + 95, cy - 100], fill="#e5484d", width=14)

# Outlined title lettering.
title = "Mute Point"
tx, ty = 470, 225
for dx in range(-6, 7, 2):
    for dy in range(-6, 7, 2):
        d.text((tx + dx, ty + dy), title, font=display, fill="#2aa8d8")
d.text((tx, ty), title, font=display, fill="#ffffff")
d.text((tx + 6, ty + 165), "Dub a Clip with your friends,", font=text, fill="#0f3444")
d.text((tx + 6, ty + 220), "then watch it together.", font=text, fill="#0f3444")

img.save("public/preview.png", optimize=True)
img.resize((180, 180)).save("public/icon.png", optimize=True)
print("wrote public/preview.png and public/icon.png")
