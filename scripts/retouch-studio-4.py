import os
from PIL import Image, ImageEnhance, ImageFilter, ImageDraw

SRC = r"C:\Users\kumar\.gemini\antigravity\brain\a839e4be-aba7-4466-bb23-8d3bc384a49a\.user_uploaded\media_1797613871342_69299b8a.jpg"
OUT_DIR = r"C:\Users\kumar\.gemini\antigravity\brain\a839e4be-aba7-4466-bb23-8d3bc384a49a"

src = Image.open(SRC).convert("RGB")
W, H = src.size

def make_canvas(size=1024):
    canvas = Image.new("RGB", (size, size), (238, 240, 243))
    return canvas

def render_card(name, rx, ry, rw, rh, contrast=1.10, brightness=1.02, sat=1.08):
    box = (int(W * rx), int(H * ry), int(W * (rx + rw)), int(H * (ry + rh)))
    crop = src.crop(box)

    # Keep crop moderately sized on a crisp editorial white studio card (avoids extreme pixel blur!)
    target_w = 720
    scale = target_w / crop.width
    target_h = int(crop.height * scale)
    up = crop.resize((target_w, target_h), Image.Resampling.LANCZOS)

    # Gentle white-balance neutralizing green shelf cast (without blowing out highlights!)
    up_px = up.load()
    samples = []
    for sx in list(range(4, 24)) + list(range(target_w - 24, target_w - 4)):
        for sy in range(2, min(14, target_h)):
            samples.append(up_px[sx, sy])
    bg_r = sorted(s[0] for s in samples)[len(samples) // 2]
    bg_g = sorted(s[1] for s in samples)[len(samples) // 2]
    bg_b = sorted(s[2] for s in samples)[len(samples) // 2]
    avg_bg = (bg_r + bg_g + bg_b) / 3.0

    # Blend 65% toward neutral grey balance so natural colors stay authentic
    fr = 1.0 + ((avg_bg / max(1, bg_r)) - 1.0) * 0.65
    fg = 1.0 + ((avg_bg / max(1, bg_g)) - 1.0) * 0.65
    fb = 1.0 + ((avg_bg / max(1, bg_b)) - 1.0) * 0.65

    out = Image.new("RGB", (target_w, target_h))
    opx = out.load()
    for y in range(target_h):
        for x in range(target_w):
            r, g, b = up_px[x, y]
            opx[x, y] = (
                max(0, min(255, int(r * fr))),
                max(0, min(255, int(g * fg))),
                max(0, min(255, int(b * fb))),
            )

    out = ImageEnhance.Brightness(out).enhance(brightness)
    out = ImageEnhance.Contrast(out).enhance(contrast)
    out = ImageEnhance.Color(out).enhance(sat)
    out = out.filter(ImageFilter.UnsharpMask(radius=1.2, percent=95, threshold=3))

    canvas = make_canvas(1024).convert("RGBA")
    cx = (1024 - target_w) // 2
    cy = (1024 - target_h) // 2

    shadow = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(
        [cx - 18, cy - 12, cx + target_w + 18, cy + target_h + 24],
        radius=26,
        fill=(15, 23, 42, 24),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=20))
    canvas = Image.alpha_composite(canvas, shadow)

    mat = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    ImageDraw.Draw(mat).rounded_rectangle(
        [cx - 18, cy - 18, cx + target_w + 18, cy + target_h + 18],
        radius=24,
        fill=(255, 255, 255, 255),
        outline=(226, 232, 240, 255),
        width=2,
    )
    canvas = Image.alpha_composite(canvas, mat)

    mask = Image.new("L", (target_w, target_h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, target_w - 1, target_h - 1], radius=14, fill=255)
    canvas.paste(out.convert("RGBA"), (cx, cy), mask)

    out_path = os.path.join(OUT_DIR, f"{name}.jpg")
    canvas.convert("RGB").save(out_path, "JPEG", quality=93, optimize=True)
    print(f"Saved {out_path} ({os.path.getsize(out_path)//1024} KB)")

# Full uncropped vertical height so top AND bottom rims are 100% intact!
render_card("ko_sg_012_v2", 0.362, 0.168, 0.088, 0.072, contrast=1.12, brightness=1.04, sat=1.16)
render_card("ko_fr_001_v2", 0.048, 0.388, 0.098, 0.074, contrast=1.12, brightness=1.03, sat=1.04)
render_card("ko_fr_002_v2", 0.484, 0.264, 0.100, 0.076, contrast=1.18, brightness=0.98, sat=1.02)
render_card("ko_fr_003_v2", 0.618, 0.396, 0.094, 0.070, contrast=1.14, brightness=1.03, sat=1.04)
