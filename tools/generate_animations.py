"""
Pixel-Art Animation Generator for Code-Caster: Bubble Duel.
Creates:
  1. Horizontal spritesheets in assets/spritesheets/ (*_sheet.png + manifest.json)
  2. Lossless animated WebP files in assets/animated/ (*.webp)
All shifts and particles snap strictly to the pixel grid using NEAREST resampling.
"""

import json
import math
import os
from PIL import Image

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHEET_DIR = os.path.join(BASE_DIR, "assets", "spritesheets")
ANIM_DIR = os.path.join(BASE_DIR, "assets", "animated")
os.makedirs(SHEET_DIR, exist_ok=True)
os.makedirs(ANIM_DIR, exist_ok=True)


def clamp(v: float) -> int:
    return max(0, min(255, int(round(v))))


def draw_pixel_block(px, w: int, h: int, cx: int, cy: int, size: int, color: tuple[int, int, int, int]) -> None:
    """Draw a crisp pixel-art square block snapped to `size`."""
    r, g, b, a = color
    for dy in range(size):
        for dx in range(size):
            x, y = cx + dx, cy + dy
            if 0 <= x < w and 0 <= y < h:
                if a == 255:
                    px[x, y] = (r, g, b, 255)
                else:
                    or_, og, ob, oa = px[x, y]
                    fa = a / 255.0
                    if oa == 0:
                        px[x, y] = (r, g, b, a)
                    else:
                        nr = clamp(or_ * (1 - fa) + r * fa)
                        ng = clamp(og * (1 - fa) + g * fa)
                        nb = clamp(ob * (1 - fa) + b * fa)
                        na = clamp(max(oa, a))
                        px[x, y] = (nr, ng, nb, na)


def draw_sparkle(px, w: int, h: int, cx: int, cy: int, psize: int, color: tuple[int, int, int, int], phase: int) -> None:
    """Draw a pixel-art star sparkle ('+', 'x', or dot) based on animation phase."""
    cx = (cx // psize) * psize
    cy = (cy // psize) * psize
    mode = phase % 4
    if mode == 0:
        return
    elif mode == 1:
        draw_pixel_block(px, w, h, cx, cy, psize, color)
    elif mode == 2:
        draw_pixel_block(px, w, h, cx, cy, psize, (255, 255, 255, 255))
        for ox, oy in ((-psize, 0), (psize, 0), (0, -psize), (0, psize)):
            draw_pixel_block(px, w, h, cx + ox, cy + oy, psize, color)
    else:
        draw_pixel_block(px, w, h, cx, cy, psize, color)
        for ox, oy in ((-psize, 0), (psize, 0), (0, -psize), (0, psize)):
            draw_pixel_block(px, w, h, cx + ox, cy + oy, psize, (color[0], color[1], color[2], 160))


def draw_pixel_bubble(px, w: int, h: int, cx: int, cy: int, psize: int, color: tuple[int, int, int, int]) -> None:
    """Draw a crisp 3x3 pixel-art mini bubble with a white highlight pixel."""
    cx = (cx // psize) * psize
    cy = (cy // psize) * psize
    rim = (color[0], color[1], color[2], 220)
    fill = (min(255, color[0] + 40), min(255, color[1] + 40), min(255, color[2] + 30), 140)
    # 3x3 ring
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            if dx == 0 and dy == 0:
                draw_pixel_block(px, w, h, cx, cy, psize, fill)
            elif abs(dx) + abs(dy) == 1:
                draw_pixel_block(px, w, h, cx + dx * psize, cy + dy * psize, psize, rim)
    draw_pixel_block(px, w, h, cx - psize, cy - psize, psize, (235, 255, 255, 240))


def boost_region(
    img: Image.Image,
    pred,
    add_rgb: tuple[float, float, float],
    mult: float = 1.0,
    bbox: tuple[int, int, int, int] | None = None,
) -> None:
    """Adjust brightness/color of pixels matching pred inside optional bbox."""
    w, h = img.size
    px = img.load()
    x0, y0, x1, y1 = bbox if bbox else (0, 0, w, h)
    for y in range(max(0, y0), min(h, y1)):
        for x in range(max(0, x0), min(w, x1)):
            r, g, b, a = px[x, y]
            if a > 100 and pred(r, g, b):
                nr = clamp(r * mult + add_rgb[0])
                ng = clamp(g * mult + add_rgb[1])
                nb = clamp(b * mult + add_rgb[2])
                px[x, y] = (nr, ng, nb, a)


def save_animation(name: str, frames: list[Image.Image], duration_ms: int, out_size: tuple[int, int] | None = None) -> dict:
    if out_size:
        frames = [f.resize(out_size, Image.Resampling.NEAREST) for f in frames]
    fw, fh = frames[0].size
    # 1. Horizontal spritesheet
    sheet = Image.new("RGBA", (fw * len(frames), fh), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        sheet.paste(f, (i * fw, 0))
    sheet_path = os.path.join(SHEET_DIR, f"{name}_sheet.png")
    sheet.save(sheet_path, "PNG", optimize=True)

    # 2. Lossless animated WebP
    anim_path = os.path.join(ANIM_DIR, f"{name}.webp")
    frames[0].save(
        anim_path,
        format="WEBP",
        save_all=True,
        append_images=frames[1:],
        duration=duration_ms,
        loop=0,
        lossless=True,
        disposal=2,
    )
    print(f"Animated {name}: {len(frames)} frames ({fw}x{fh}), {duration_ms}ms/f")
    return {
        "name": name,
        "frames": len(frames),
        "frameWidth": fw,
        "frameHeight": fh,
        "durationMs": duration_ms,
        "spritesheet": f"assets/spritesheets/{name}_sheet.png",
        "animated": f"assets/animated/{name}.webp",
    }


def animate_mage() -> dict:
    base = Image.open(os.path.join(BASE_DIR, "assets", "characters", "mage_guide.png")).convert("RGBA")
    w, h = base.size
    frames = []
    # Breathing offsets (upper torso & head shift subtly down 4px on exhale)
    breath = [0, 0, 4, 4, 4, 0, 0, 0]
    sparkles = [
        (32, 168, 0),
        (96, 180, 2),
        (56, 148, 1),
        (24, 212, 3),
        (100, 224, 1),
    ]
    for i in range(8):
        f = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        dy = breath[i]
        # Keep bottom hem anchored, shift top 86% subtly for breathing
        split_y = 436
        bottom = base.crop((0, split_y, w, h))
        top = base.crop((0, 0, w, split_y))
        f.paste(bottom, (0, split_y), bottom)
        f.paste(top, (0, dy), top)

        # Pulse cyan wand crystal glow
        pulse = math.sin(i * math.pi / 4.0)
        boost_region(
            f,
            lambda r, g, b: g > 170 and b > 190 and r < 140,
            (pulse * 22, pulse * 28, pulse * 24),
            1.0 + pulse * 0.08,
            bbox=(20, 155 + dy, 108, 270 + dy),
        )

        # Blink eyes naturally on frame 6
        px = f.load()
        if i == 6:
            # Left eye region ~(196..238, 206..234), right eye ~(262..302, 206..234)
            skin = (206, 134, 78, 255)
            lid_shadow = (165, 96, 52, 255)
            lash = (36, 20, 16, 255)
            for ex0, ex1 in ((198, 238), (264, 300)):
                for y in range(208 + dy, 232 + dy):
                    for x in range(ex0, ex1):
                        r, g, b, a = px[x, y]
                        if a > 128 and (
                            (r > 180 and g > 180 and b > 175)  # eye white
                            or (r < 110 and g < 75 and b < 60)  # pupil/iris
                            or (r < 155 and g < 95 and b < 65)  # brown iris
                        ):
                            if 218 + dy <= y <= 223 + dy:
                                px[x, y] = lash
                            elif y < 218 + dy:
                                px[x, y] = lid_shadow if y >= 214 + dy else skin
                            else:
                                px[x, y] = skin

        # Floating cyan sparkles around wand crystal
        for sx, sy, ph in sparkles:
            rise = ((i + ph) % 4) * 6
            draw_sparkle(px, w, h, sx, sy + dy - rise, 4, (90, 245, 255, 255), i + ph)

        frames.append(f)
    return save_animation("mage_guide", frames, duration_ms=175, out_size=(256, 256))


def animate_slime() -> dict:
    base = Image.open(os.path.join(BASE_DIR, "assets", "characters", "slime_anomaly.png")).convert("RGBA")
    w, h = base.size
    # Squash & stretch scale pairs (sx, sy) anchored to bottom y=396
    scales = [
        (1.00, 1.00),
        (1.04, 0.94),
        (1.07, 0.90),
        (1.03, 0.95),
        (0.97, 1.05),
        (0.94, 1.08),
        (0.97, 1.04),
        (1.00, 1.00),
    ]
    anchor_y = 396
    frames = []
    bubbles = [(96, 190, 0), (416, 172, 2), (76, 260, 1), (432, 248, 3)]
    for i, (sx, sy) in enumerate(scales):
        nw = (int(w * sx) // 4) * 4
        nh = (int(h * sy) // 4) * 4
        scaled = base.resize((nw, nh), Image.Resampling.NEAREST)
        f = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        ox = ((w - nw) // 2 // 4) * 4
        oy = ((anchor_y - int(anchor_y * sy)) // 4) * 4
        # Slightly lift at jump peak (frame 5)
        if i == 5:
            oy -= 8
        elif i in (4, 6):
            oy -= 4
        f.paste(scaled, (ox, oy), scaled)

        # Shimmer highlight + rising mini-bubbles
        pulse = math.sin(i * math.pi / 4.0)
        boost_region(
            f,
            lambda r, g, b: g > 200 and b > 220,
            (pulse * 12, pulse * 18, pulse * 14),
            1.0 + pulse * 0.04,
        )
        px = f.load()
        for bx, by, ph in bubbles:
            rise = ((i + ph) % 8) * 8
            if rise < 56:
                draw_pixel_bubble(px, w, h, bx, by - rise, 4, (80, 235, 255, 255))
        frames.append(f)
    return save_animation("slime_anomaly", frames, duration_ms=115, out_size=(256, 256))


def animate_wisp() -> dict:
    base = Image.open(os.path.join(BASE_DIR, "assets", "characters", "wisp_anomaly.png")).convert("RGBA")
    w, h = base.size
    hover_y = [0, -4, -8, -8, -4, 0, 4, 4]
    stars = [(118, 224, 0), (392, 212, 2), (144, 132, 1), (368, 310, 3)]
    # Exact row where purple tendrils emerge cleanly below the bottom golden lantern rim
    tendril_start_y = 304
    frames = []
    for i in range(8):
        f = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        dy = hover_y[i]
        # 1. Paste entire upper lantern body intact (0 .. tendril_start_y)
        top = base.crop((0, 0, w, tendril_start_y))
        f.paste(top, (0, dy), top)

        # 2. Paste bottom purple tendrils in 4px horizontal pixel strips with smooth zero-seam wave sway
        phase = i * math.pi / 4.0
        for row_y in range(tendril_start_y, h, 4):
            prog = (row_y - tendril_start_y) / max(1, (436 - tendril_start_y))  # 0 at rim -> 1 at tip
            sway_px = int(round(math.sin(phase - prog * 2.2) * prog * 2.2)) * 4
            strip = base.crop((0, row_y, w, min(h, row_y + 4)))
            dest_y = row_y + dy
            if 0 <= dest_y < h:
                f.paste(strip, (sway_px, dest_y), strip)

        # 3. Flicker warm gold inner core inside the glass lantern
        pulse = math.sin(i * math.pi / 2.0)
        boost_region(
            f,
            lambda r, g, b: r > 210 and g > 175 and b < 170,
            (pulse * 22, pulse * 18, pulse * 10),
            1.0 + pulse * 0.08,
            bbox=(170, 170 + dy, 330, 290 + dy),
        )
        px = f.load()
        for sx, sy, ph in stars:
            draw_sparkle(px, w, h, sx, sy + dy, 4, (255, 224, 110, 255), i + ph)
        frames.append(f)
    return save_animation("wisp_anomaly", frames, duration_ms=130, out_size=(256, 256))


def animate_golem() -> dict:
    base = Image.open(os.path.join(BASE_DIR, "assets", "characters", "golem_boss.png")).convert("RGBA")
    w, h = base.size
    # Heavy slow breath: torso lifts 4px on frames 2..5, legs stay grounded
    breath_y = [0, 0, -4, -4, -4, 0, 0, 0]
    motes = [(284, 172, 0), (316, 184, 2), (148, 128, 1), (396, 136, 3)]
    frames = []
    for i in range(8):
        f = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        dy = breath_y[i]
        split_y = 332
        legs = base.crop((0, split_y, w, h))
        torso = base.crop((0, 0, w, split_y))
        f.paste(legs, (0, split_y), legs)
        f.paste(torso, (0, dy), torso)

        # Pulsing golden chest crystal
        p_gold = math.sin(i * math.pi / 4.0)
        boost_region(
            f,
            lambda r, g, b: r > 200 and g > 130 and b < 110,
            (p_gold * 28, p_gold * 26, p_gold * 14),
            1.0 + p_gold * 0.12,
            bbox=(245, 165 + dy, 348, 275 + dy),
        )
        # Pulsing cyan shoulder runes (counter-phase)
        p_cyan = math.cos(i * math.pi / 4.0)
        boost_region(
            f,
            lambda r, g, b: g > 180 and b > 200 and r < 140,
            (p_cyan * 18, p_cyan * 28, p_cyan * 26),
            1.0 + p_cyan * 0.12,
            bbox=(90, 90 + dy, 415, 210 + dy),
        )
        # Subtle glowing orange eyes
        boost_region(
            f,
            lambda r, g, b: r > 200 and g > 110 and b < 80,
            (p_gold * 24, p_gold * 20, 0),
            1.0,
            bbox=(270, 80 + dy, 350, 130 + dy),
        )
        px = f.load()
        for mx, my, ph in motes:
            rise = ((i + ph) % 4) * 6
            col = (255, 220, 96, 255) if ph in (0, 2) else (90, 245, 255, 255)
            draw_sparkle(px, w, h, mx, my + dy - rise, 4, col, i + ph)
        frames.append(f)
    return save_animation("golem_boss", frames, duration_ms=170, out_size=(256, 256))


def animate_temp_chalice() -> dict:
    base = Image.open(os.path.join(BASE_DIR, "assets", "illustrations", "temp_chalice.png")).convert("RGBA")
    w, h = base.size
    # Clean rising bubbles & sparkles above rim
    bubbles = [(216, 156, 0), (260, 148, 3), (296, 160, 5), (240, 164, 2)]
    sparkles = [(192, 112, 0), (316, 108, 2), (256, 76, 1), (224, 92, 3), (288, 128, 1)]
    frames = []
    for i in range(8):
        f = base.copy()
        pulse = math.sin(i * math.pi / 4.0)
        # Shimmer turquoise magic liquid
        boost_region(
            f,
            lambda r, g, b: g > 175 and b > 165 and r < 140,
            (pulse * 18, pulse * 26, pulse * 24),
            1.0 + pulse * 0.08,
            bbox=(175, 45, 340, 345),
        )
        # Subtle warm glint on golden cup
        boost_region(
            f,
            lambda r, g, b: r > 220 and g > 175 and b < 130,
            (pulse * 12, pulse * 12, pulse * 8),
            1.0,
            bbox=(130, 150, 385, 445),
        )
        px = f.load()
        for bx, by, ph in bubbles:
            rise = ((i + ph) % 8) * 10
            if rise < 72:
                draw_pixel_bubble(px, w, h, bx, by - rise, 4, (75, 255, 235, 255))
        for sx, sy, ph in sparkles:
            draw_sparkle(px, w, h, sx, sy, 4, (125, 255, 245, 255), i + ph)
        frames.append(f)
    return save_animation("temp_chalice", frames, duration_ms=130, out_size=(256, 256))


def animate_spell_swap() -> dict:
    """
    True 16-frame 16-bit pixel-art orbiting swap animation (64x64 native grid -> 256x256).
    Two luminous arcane orbs (golden-amber & electric-cyan) physically swirl around each other,
    trading positions with curved pixel comet trails and twinkling cosmic sparkles.
    """
    W, H = 64, 64
    cx, cy = 31.5, 31.5
    rx, ry = 18.0, 14.5
    total_frames = 16

    # Deterministic starry deep-indigo cosmos backdrop
    bg_stars = [
        (7, 8, 0), (54, 10, 2), (12, 54, 1), (53, 52, 3),
        (28, 6, 2), (38, 58, 0), (6, 33, 3), (58, 29, 1),
        (19, 14, 1), (46, 48, 2), (16, 44, 0), (48, 17, 3),
    ]

    def paint_circle(px, ox: float, oy: float, rad: float, palette: list[tuple[int, int, int, int]]) -> None:
        x0, x1 = max(0, int(ox - rad - 1)), min(W - 1, int(ox + rad + 1))
        y0, y1 = max(0, int(oy - rad - 1)), min(H - 1, int(oy + rad + 1))
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                d = math.hypot(x - ox, y - oy)
                if d <= rad:
                    frac = d / max(rad, 0.01)
                    if frac < 0.34:
                        col = palette[0]  # white-hot core
                    elif frac < 0.64:
                        col = palette[1]  # bright body
                    elif frac < 0.86:
                        col = palette[2]  # saturated mid
                    else:
                        col = palette[3]  # outer rim glow
                    # Alpha blend onto canvas
                    r, g, b, a = col
                    if a == 255:
                        px[x, y] = col
                    else:
                        or_, og, ob, _ = px[x, y]
                        fa = a / 255.0
                        px[x, y] = (
                            clamp(or_ * (1 - fa) + r * fa),
                            clamp(og * (1 - fa) + g * fa),
                            clamp(ob * (1 - fa) + b * fa),
                            255,
                        )

    gold_orb = [
        (255, 254, 232, 255),
        (255, 224, 92, 255),
        (244, 144, 28, 255),
        (178, 68, 14, 235),
    ]
    gold_trail = [
        (255, 230, 118, 220),
        (246, 154, 34, 195),
        (208, 86, 18, 155),
        (132, 42, 16, 100),
    ]
    cyan_orb = [
        (238, 255, 255, 255),
        (104, 242, 255, 255),
        (22, 168, 246, 255),
        (14, 78, 178, 235),
    ]
    cyan_trail = [
        (136, 248, 255, 220),
        (38, 188, 248, 195),
        (18, 106, 214, 155),
        (16, 52, 140, 100),
    ]

    frames = []
    for fi in range(total_frames):
        im = Image.new("RGBA", (W, H), (16, 14, 42, 255))
        px = im.load()

        # Deep radial cosmic gradient with crisp pixel dither
        for y in range(H):
            for x in range(W):
                d = math.hypot(x - cx, y - cy) / 36.0
                dith = 4 if (x + y) % 2 == 0 else 0
                r = clamp(32 - d * 18 + dith * 0.4)
                g = clamp(24 - d * 13 + dith * 0.3)
                b = clamp(76 - d * 32 + dith)
                px[x, y] = (r, g, b, 255)

        # Subtle glowing orbital ring guide
        for deg in range(0, 360, 6):
            rad_a = math.radians(deg)
            gx = int(round(cx + math.cos(rad_a) * rx))
            gy = int(round(cy + math.sin(rad_a) * ry))
            if 0 <= gx < W and 0 <= gy < H:
                or_, og, ob, _ = px[gx, gy]
                px[gx, gy] = (clamp(or_ + 22), clamp(og + 22), clamp(ob + 42), 255)

        # Twinkling background stars
        for sx, sy, ph in bg_stars:
            mode = (fi // 2 + ph) % 4
            if mode == 1:
                px[sx, sy] = (180, 196, 255, 255)
            elif mode == 2:
                px[sx, sy] = (255, 255, 255, 255)
                for ox, oy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    if 0 <= sx + ox < W and 0 <= sy + oy < H:
                        px[sx + ox, sy + oy] = (140, 162, 240, 255)

        theta = (fi / total_frames) * 2.0 * math.pi

        # Draw swirling comet trails for both orbs (14 trailing samples each!)
        for trail_i in range(14, 0, -1):
            lag = trail_i * 0.145
            fade = 1.0 - (trail_i / 15.0)
            tr_rad = max(1.2, 4.6 * fade)

            # Gold trail (starts at theta)
            ga = theta - lag
            gx = cx + math.cos(ga) * rx
            gy = cy + math.sin(ga) * ry
            paint_circle(px, gx, gy, tr_rad, gold_trail)

            # Cyan trail (opposite at theta + pi)
            ca = theta + math.pi - lag
            cx2 = cx + math.cos(ca) * rx
            cy2 = cy + math.sin(ca) * ry
            paint_circle(px, cx2, cy2, tr_rad, cyan_trail)

            # Sparkle motes along mid-trail
            if trail_i in (4, 8, 12):
                sgx = int(round(gx + math.cos(ga + 1.5) * (2 if trail_i % 4 == 0 else -2)))
                sgy = int(round(gy + math.sin(ga + 1.5) * 2))
                if 0 <= sgx < W and 0 <= sgy < H:
                    px[sgx, sgy] = (255, 238, 145, 255)
                scx = int(round(cx2 + math.cos(ca + 1.5) * (-2 if trail_i % 4 == 0 else 2)))
                scy = int(round(cy2 + math.sin(ca + 1.5) * 2))
                if 0 <= scx < W and 0 <= scy < H:
                    px[scx, scy] = (165, 250, 255, 255)

        # Compute orb positions & depth (y-depth makes front orb slightly larger for true 3D swap feel!)
        gold_x = cx + math.cos(theta) * rx
        gold_y = cy + math.sin(theta) * ry
        gold_r = 6.2 + math.sin(theta) * 1.1

        cyan_x = cx + math.cos(theta + math.pi) * rx
        cyan_y = cy + math.sin(theta + math.pi) * ry
        cyan_r = 6.2 + math.sin(theta + math.pi) * 1.1

        # Draw back orb first, front orb second
        orbs = sorted(
            [
                (gold_y, gold_x, gold_r, gold_orb, (255, 235, 130, 255)),
                (cyan_y, cyan_x, cyan_r, cyan_orb, (150, 250, 255, 255)),
            ],
            key=lambda o: o[0],
        )
        for oy, ox, orad, pal, sp_col in orbs:
            # Soft outer halo
            paint_circle(px, ox, oy, orad + 2.0, [pal[2], pal[3], (pal[3][0], pal[3][1], pal[3][2], 120), (pal[3][0], pal[3][1], pal[3][2], 55)])
            # Crisp glowing orb
            paint_circle(px, ox, oy, orad, pal)
            # Specular highlight pixel
            hx, hy = int(round(ox - orad * 0.35)), int(round(oy - orad * 0.35))
            if 0 <= hx < W and 0 <= hy < H:
                px[hx, hy] = (255, 255, 255, 255)
            # Tiny cross sparkle on orb peak
            sx, sy = int(round(ox + orad * 0.7)), int(round(oy - orad * 0.7))
            if 1 <= sx < W - 1 and 1 <= sy < H - 1 and fi % 2 == 0:
                px[sx, sy] = (255, 255, 255, 255)
                for dx, dy2 in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    px[sx + dx, sy + dy2] = sp_col

        frames.append(im)

    # Also keep static PNG crisp & consistent with frame 0
    frames[0].resize((512, 512), Image.Resampling.NEAREST).save(
        os.path.join(BASE_DIR, "assets", "illustrations", "card_spell_swap.png"),
        "PNG",
        optimize=True,
    )
    return save_animation("card_spell_swap", frames, duration_ms=75, out_size=(256, 256))


def animate_spell_seal() -> dict:
    base = Image.open(os.path.join(BASE_DIR, "assets", "illustrations", "card_spell_seal.png")).convert("RGBA")
    w, h = base.size
    motes = [(148, 160, 0), (364, 164, 2), (156, 356, 1), (356, 348, 3), (256, 92, 2)]
    frames = []
    for i in range(8):
        f = base.copy()
        pulse = math.sin(i * math.pi / 4.0)
        # Pulse emerald checkmark rune
        boost_region(
            f,
            lambda r, g, b: g > 160 and r < 150 and b < 190,
            (pulse * 20, pulse * 30, pulse * 22),
            1.0 + pulse * 0.12,
        )
        # Pulse golden padlock sheen
        boost_region(
            f,
            lambda r, g, b: r > 200 and g > 150 and b < 120,
            (pulse * 16, pulse * 14, pulse * 8),
            1.0 + pulse * 0.06,
        )
        px = f.load()
        for mx, my, ph in motes:
            rise = ((i + ph) % 4) * 8
            draw_sparkle(px, w, h, mx, my - rise, 4, (130, 255, 195, 255), i + ph)
        frames.append(f)
    return save_animation("card_spell_seal", frames, duration_ms=140, out_size=(256, 256))


def animate_card_back() -> dict:
    base = Image.open(os.path.join(BASE_DIR, "assets", "illustrations", "card_back.png")).convert("RGBA")
    w, h = base.size
    stars = [(44, 44, 0), (372, 44, 2), (44, 580, 2), (372, 580, 0), (120, 240, 1), (296, 384, 3)]
    frames = []
    for i in range(8):
        f = base.copy()
        pulse = math.sin(i * math.pi / 4.0)
        # Pulse central cyan bubble emblem
        boost_region(
            f,
            lambda r, g, b: g > 180 and b > 200 and r < 160,
            (pulse * 18, pulse * 24, pulse * 22),
            1.0 + pulse * 0.08,
            bbox=(100, 190, 320, 440),
        )
        px = f.load()
        for sx, sy, ph in stars:
            draw_sparkle(px, w, h, sx, sy, 4, (255, 232, 130, 255), i + ph)
        frames.append(f)
    return save_animation("card_back", frames, duration_ms=165, out_size=(210, 315))


def animate_bg_arena() -> dict:
    # Work at 640x360 crisp pixel scale (keeps animation light & fast for self-hosting!)
    base = Image.open(os.path.join(BASE_DIR, "assets", "illustrations", "bg_arena.png")).convert("RGBA")
    base = base.resize((640, 360), Image.Resampling.NEAREST)
    w, h = base.size

    # 6 candle/torch centers in 640x360 coordinates
    flames = [
        (42, 26, 26),    # left wall torch
        (147, 36, 22),   # top-left candle 1
        (179, 33, 22),   # top-left candle 2
        (483, 34, 24),   # top-right candle
        (596, 25, 26),   # right wall torch
        (94, 259, 26),   # bottom-left candle
        (543, 260, 26),  # bottom-right candle
    ]
    frames = []
    for i in range(6):
        f = base.copy()
        px = f.load()
        # 1. Flickering candles & torches + warm radial glow
        for idx, (fx, fy, rad) in enumerate(flames):
            flicker = math.sin((i + idx * 1.3) * math.pi / 3.0)
            y0, y1 = max(0, fy - rad), min(h, fy + rad)
            x0, x1 = max(0, fx - rad), min(w, fx + rad)
            for y in range(y0, y1):
                for x in range(x0, x1):
                    d = math.hypot(x - fx, y - fy)
                    if d < rad:
                        falloff = (1.0 - d / rad) ** 1.6
                        r, g, b, a = px[x, y]
                        boost = flicker * 26.0 * falloff
                        px[x, y] = (clamp(r + boost * 1.15), clamp(g + boost * 0.85), clamp(b + boost * 0.25), a)
            # Tiny dancing flame tip pixel
            tip_dx = (-2 if (i + idx) % 3 == 0 else (2 if (i + idx) % 3 == 1 else 0))
            tip_dy = -2 if (i + idx) % 2 == 0 else 0
            draw_pixel_block(px, w, h, fx + tip_dx - 1, fy - 6 + tip_dy, 2, (255, 220, 110, 210))

        # 2. Gently breathing golden arcane circle on the wooden tabletop center (320, 180)
        circle_pulse = (math.sin(i * math.pi / 3.0) + 1.0) * 0.5  # 0..1
        cx, cy = 320, 182
        for y in range(118, 246):
            for x in range(230, 410):
                r, g, b, a = px[x, y]
                # Detect inlaid golden rune pixels (brighter warm gold on dark oak)
                if r > 86 and g > 64 and (r - b) > 34:
                    boost = circle_pulse * 42.0
                    px[x, y] = (clamp(r + boost), clamp(g + boost * 0.88), clamp(b + boost * 0.45), a)

        frames.append(f)
    return save_animation("bg_arena", frames, duration_ms=180)


def main() -> None:
    manifest = []
    manifest.append(animate_mage())
    manifest.append(animate_slime())
    manifest.append(animate_wisp())
    manifest.append(animate_golem())
    manifest.append(animate_temp_chalice())
    manifest.append(animate_spell_swap())
    manifest.append(animate_spell_seal())
    manifest.append(animate_card_back())
    manifest.append(animate_bg_arena())

    manifest_path = os.path.join(SHEET_DIR, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as mf:
        json.dump(manifest, mf, indent=2)
    print("Saved manifest:", manifest_path)


if __name__ == "__main__":
    main()
