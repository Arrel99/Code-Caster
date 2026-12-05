"""
Processes newly generated pixel-art masterpieces (bg_library, card_front_frame, boss_dragon)
and hand-crafts crisp 16-bit pixel-art fantasy skill icons, campfire, and ornate UI textures
with full animated WebP + horizontal spritesheet outputs.
"""

from collections import deque
import json
import math
import os
import random
from PIL import Image

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = r"C:\Users\varre\.gemini\antigravity\brain\ad82f1b5-f932-422d-8498-faf205f38d6f"
CHAR_DIR = os.path.join(BASE_DIR, "assets", "characters")
ILLUST_DIR = os.path.join(BASE_DIR, "assets", "illustrations")
ANIM_DIR = os.path.join(BASE_DIR, "assets", "animated")
SHEET_DIR = os.path.join(BASE_DIR, "assets", "spritesheets")


def clamp(v: float) -> int:
    return max(0, min(255, int(round(v))))


def color_dist(c1: tuple[int, int, int], c2: tuple[int, int, int]) -> float:
    return ((c1[0] - c2[0]) ** 2 + (c1[1] - c2[1]) ** 2 + (c1[2] - c2[2]) ** 2) ** 0.5


def remove_outer_bg(img: Image.Image, tolerance: int = 20, inner_tol: int = 12) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    corners = [px[3, 3][:3], px[w - 4, 3][:3], px[3, h - 4][:3], px[w - 4, h - 4][:3]]
    bg = tuple(sum(c[i] for c in corners) // 4 for i in range(3))

    visited = [[False] * w for _ in range(h)]
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            if color_dist(px[x, y][:3], bg) <= tolerance:
                visited[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x] and color_dist(px[x, y][:3], bg) <= tolerance:
                visited[y][x] = True
                q.append((x, y))

    while q:
        x, y = q.popleft()
        px[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                if color_dist(px[nx, ny][:3], bg) <= tolerance:
                    visited[ny][nx] = True
                    q.append((nx, ny))

    if inner_tol > 0:
        for y in range(h):
            for x in range(w):
                if px[x, y][3] > 0 and color_dist(px[x, y][:3], bg) <= inner_tol:
                    px[x, y] = (0, 0, 0, 0)

    # Clean 1-pixel fringe
    fringe_tol = tolerance + 14
    to_clear = []
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = px[x, y]
            if a > 0 and color_dist((r, g, b), bg) <= fringe_tol:
                if (
                    px[x - 1, y][3] == 0
                    or px[x + 1, y][3] == 0
                    or px[x, y - 1][3] == 0
                    or px[x, y + 1][3] == 0
                ):
                    to_clear.append((x, y))
    for x, y in to_clear:
        px[x, y] = (0, 0, 0, 0)
    return rgba


def save_anim_and_sheet(
    name: str,
    frames: list[Image.Image],
    duration_ms: int,
    out_size: tuple[int, int] | None = None,
) -> dict:
    if out_size:
        frames = [f.resize(out_size, Image.Resampling.NEAREST) for f in frames]
    fw, fh = frames[0].size
    sheet = Image.new("RGBA", (fw * len(frames), fh), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        sheet.paste(f, (i * fw, 0))
    sheet.save(os.path.join(SHEET_DIR, f"{name}_sheet.png"), "PNG", optimize=True)
    frames[0].save(
        os.path.join(ANIM_DIR, f"{name}.webp"),
        format="WEBP",
        save_all=True,
        append_images=frames[1:],
        duration=duration_ms,
        loop=0,
        lossless=True,
        disposal=2,
    )
    print(f"Saved anim+sheet {name}: {len(frames)}f {fw}x{fh}")
    return {
        "name": name,
        "frames": len(frames),
        "frameWidth": fw,
        "frameHeight": fh,
        "durationMs": duration_ms,
        "spritesheet": f"assets/spritesheets/{name}_sheet.png",
        "animated": f"assets/animated/{name}.webp",
    }


def boost_region(img: Image.Image, pred, add_rgb: tuple[float, float, float], mult: float = 1.0, bbox=None) -> None:
    w, h = img.size
    px = img.load()
    x0, y0, x1, y1 = bbox if bbox else (0, 0, w, h)
    for y in range(max(0, y0), min(h, y1)):
        for x in range(max(0, x0), min(w, x1)):
            r, g, b, a = px[x, y]
            if a > 100 and pred(r, g, b):
                px[x, y] = (
                    clamp(r * mult + add_rgb[0]),
                    clamp(g * mult + add_rgb[1]),
                    clamp(b * mult + add_rgb[2]),
                    a,
                )


def draw_px(px, w: int, h: int, x: int, y: int, col: tuple[int, int, int, int]) -> None:
    if 0 <= x < w and 0 <= y < h:
        px[x, y] = col


def draw_sparkle_grid(px, w: int, h: int, cx: int, cy: int, col: tuple[int, int, int, int], phase: int) -> None:
    m = phase % 4
    if m == 0:
        return
    draw_px(px, w, h, cx, cy, (255, 255, 255, 255) if m == 2 else col)
    if m >= 2:
        for ox, oy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            draw_px(px, w, h, cx + ox, cy + oy, col)


# ---------------------------------------------------------------------------
# 1. Process & Animate the 3 newly generated masterpieces
# ---------------------------------------------------------------------------
def build_bg_library() -> dict:
    src = Image.open(os.path.join(SRC_DIR, "wizard_academy_library_bg_1796372981711.jpg")).convert("RGB")
    static = src.resize((1280, 720), Image.Resampling.NEAREST)
    static.save(os.path.join(ILLUST_DIR, "bg_library.png"), "PNG", optimize=True)

    base = src.resize((640, 360), Image.Resampling.NEAREST).convert("RGBA")
    w, h = base.size
    # Lantern/chandelier & candle light centers in 640x360 space
    lights = [
        (150, 56, 30),   # left hanging lantern
        (322, 54, 24),   # mid-left lantern
        (422, 68, 42),   # grand chandelier
        (512, 66, 32),   # right hanging lantern
        (445, 114, 28),  # back chandelier
        (280, 272, 24),  # table candles
        (102, 118, 18),  # balcony candle
    ]
    # Window stars in left arched windows
    stars = [(146, 110, 0), (192, 146, 2), (218, 108, 1), (132, 168, 3), (206, 188, 0), (186, 86, 2)]

    frames = []
    for i in range(6):
        f = base.copy()
        px = f.load()
        for idx, (lx, ly, rad) in enumerate(lights):
            flicker = math.sin((i + idx * 1.1) * math.pi / 3.0)
            for y in range(max(0, ly - rad), min(h, ly + rad)):
                for x in range(max(0, lx - rad), min(w, lx + rad)):
                    d = math.hypot(x - lx, y - ly)
                    if d < rad:
                        fall = (1.0 - d / rad) ** 1.7
                        r, g, b, a = px[x, y]
                        boost = flicker * 22.0 * fall
                        px[x, y] = (clamp(r + boost * 1.15), clamp(g + boost * 0.85), clamp(b + boost * 0.3), a)
        for sx, sy, ph in stars:
            draw_sparkle_grid(px, w, h, sx, sy, (190, 235, 255, 255), i + ph)
        frames.append(f)

    return save_anim_and_sheet("bg_library", frames, duration_ms=210)


def build_card_front_frame() -> dict:
    src = Image.open(os.path.join(SRC_DIR, "fantasy_card_front_template_1796372980419.jpg")).convert("RGBA")
    static = src.resize((420, 630), Image.Resampling.NEAREST)
    static.save(os.path.join(ILLUST_DIR, "card_front_frame.png"), "PNG", optimize=True)

    base = src.resize((210, 315), Image.Resampling.NEAREST)
    frames = []
    for i in range(6):
        f = base.copy()
        pulse = math.sin(i * math.pi / 3.0)
        # Shimmer emerald-cyan corner & border gems
        boost_region(
            f,
            lambda r, g, b: g > 140 and b > 110 and r < 120,
            (pulse * 18, pulse * 30, pulse * 26),
            1.0 + pulse * 0.1,
        )
        frames.append(f)
    return save_anim_and_sheet("card_front_frame", frames, duration_ms=190)


def build_boss_dragon() -> dict:
    src = Image.open(os.path.join(SRC_DIR, "crystal_arcane_dragon_boss_sprite_1796372987069.jpg"))
    cut = remove_outer_bg(src, tolerance=17, inner_tol=0).resize((512, 512), Image.Resampling.NEAREST)
    cut.save(os.path.join(CHAR_DIR, "boss_dragon.png"), "PNG", optimize=True)

    w, h = cut.size
    breath = [0, -4, -8, -8, -4, 0, 4, 0]
    motes = [(195, 235, 0), (242, 260, 2), (96, 148, 1), (412, 138, 3), (206, 152, 2)]
    frames = []
    for i in range(8):
        f = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        dy = breath[i]
        split_y = 385
        feet = cut.crop((0, split_y, w, h))
        upper = cut.crop((0, 0, w, split_y))
        f.paste(feet, (0, split_y), feet)
        f.paste(upper, (0, max(0, dy)), upper)

        pulse = math.sin(i * math.pi / 4.0)
        # Radiant cyan crystal wings + chest core pulse
        boost_region(
            f,
            lambda r, g, b: g > 175 and b > 205 and r < 170,
            (pulse * 18, pulse * 28, pulse * 26),
            1.0 + pulse * 0.09,
        )
        px = f.load()
        for mx, my, ph in motes:
            rise = ((i + ph) % 4) * 6
            for dx in range(4):
                for dy2 in range(4):
                    if (i + ph) % 4 >= 2:
                        draw_px(px, w, h, mx + dx, my + dy - rise + dy2, (165, 250, 255, 255))
        frames.append(f)

    return save_anim_and_sheet("boss_dragon", frames, duration_ms=145, out_size=(256, 256))


# ---------------------------------------------------------------------------
# 2. Hand-crafted crisp 16-bit pixel art sprites (32x32 native -> 256x256)
# ---------------------------------------------------------------------------
def build_skill_shield() -> dict:
    W, H = 32, 32
    frames = []
    for fi in range(8):
        im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        px = im.load()
        pulse = math.sin(fi * math.pi / 4.0)
        outline = (14, 16, 30, 255)
        gold_d = (142, 92, 28, 255)
        gold_m = (218, 162, 58, 255)
        gold_l = (255, 224, 128, 255)
        cyan_d = (18, 118, 162, 255)
        cyan_m = (clamp(44 + pulse * 18), clamp(198 + pulse * 22), clamp(238 + pulse * 16), 255)
        cyan_l = (clamp(150 + pulse * 24), clamp(244 + pulse * 11), 255, 255)

        # Kite shield silhouette
        for y in range(4, 29):
            if y < 9:
                half = 9 + (y - 4) // 2
            elif y < 18:
                half = 11
            else:
                half = max(0, 11 - (y - 17))
            for x in range(16 - half, 16 + half + 1):
                dist_edge = min(x - (16 - half), (16 + half) - x, y - 4)
                if dist_edge == 0 or (y == 4 and abs(x - 16) <= half) or (y >= 18 and abs(x - 16) == half):
                    px[x, y] = outline
                elif dist_edge <= 2 or y <= 6:
                    # Gold ornate rim
                    if (x + y) % 5 == 0 or y == 5:
                        px[x, y] = gold_l
                    elif x > 16 and y > 14:
                        px[x, y] = gold_d
                    else:
                        px[x, y] = gold_m
                else:
                    # Translucent cyan crystal face
                    if x < 16 and y < 15 and (x + y) % 3 == 0:
                        px[x, y] = cyan_l
                    elif x > 18 or y > 21:
                        px[x, y] = cyan_d
                    else:
                        px[x, y] = cyan_m

        # Diagonal specular shine & center bubble crest
        for k in range(5):
            draw_px(px, W, H, 10 + k, 13 - k, (235, 255, 255, 255))
            draw_px(px, W, H, 11 + k, 13 - k, cyan_l)
        # Center gold diamond rune
        for dx, dy in ((0, -2), (-1, -1), (0, -1), (1, -1), (-2, 0), (-1, 0), (0, 0), (1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (0, 2)):
            px[16 + dx, 15 + dy] = gold_l if dx <= 0 and dy <= 0 else gold_m
        px[16, 15] = (235, 255, 255, 255)

        # Orbiting sparkles
        for sx, sy, ph in ((4, 6, 0), (27, 7, 2), (5, 24, 1), (26, 23, 3)):
            draw_sparkle_grid(px, W, H, sx, sy, (125, 245, 255, 255), fi + ph)
        frames.append(im)

    frames[0].resize((256, 256), Image.Resampling.NEAREST).save(os.path.join(ILLUST_DIR, "skill_shield.png"), "PNG", optimize=True)
    return save_anim_and_sheet("skill_shield", frames, duration_ms=135, out_size=(256, 256))


def build_skill_oracle() -> dict:
    W, H = 32, 32
    frames = []
    for fi in range(8):
        im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        px = im.load()
        pulse = math.sin(fi * math.pi / 4.0)
        outline = (14, 16, 30, 255)
        gold_d = (140, 92, 28, 255)
        gold_m = (224, 170, 62, 255)
        gold_l = (255, 230, 136, 255)

        cx, cy = 14, 14
        # Handle bottom-right
        for t in range(8):
            hx, hy = 21 + t, 21 + t
            for ox, oy in ((-1, 0), (0, -1), (0, 0), (1, 0), (0, 1)):
                if abs(ox) + abs(oy) == 1:
                    draw_px(px, W, H, hx + ox, hy + oy, outline)
            draw_px(px, W, H, hx, hy, gold_m if t % 2 == 0 else gold_d)
            draw_px(px, W, H, hx - 1, hy, gold_l)

        # Circular monocle frame & glowing mystical eye inside
        blink = fi == 6
        for y in range(2, 27):
            for x in range(2, 27):
                d = math.hypot(x - cx, y - cy)
                if 10.2 <= d <= 11.4:
                    px[x, y] = outline
                elif 8.3 <= d < 10.2:
                    px[x, y] = gold_l if (x + y) < 24 else (gold_d if x > 18 else gold_m)
                elif 7.4 <= d < 8.3:
                    px[x, y] = outline
                elif d < 7.4:
                    # Mystical glass interior
                    px[x, y] = (18, 26, 56, 255)
                    # Almond eye shape
                    ex = (x - cx) / 6.2
                    ey = (y - cy) / (1.0 if blink else 3.6)
                    if ex * ex + ey * ey <= 1.0:
                        if blink:
                            px[x, y] = gold_l
                        else:
                            # Sclera / glowing emerald-cyan iris / slit pupil
                            idist = math.hypot(x - cx, y - cy)
                            if abs(x - cx) <= 0.8 and abs(y - cy) <= 2.4:
                                px[x, y] = (10, 16, 30, 255)
                            elif idist <= 3.3:
                                px[x, y] = (
                                    clamp(40 + pulse * 24),
                                    clamp(228 + pulse * 22),
                                    clamp(192 + pulse * 24),
                                    255,
                                )
                            else:
                                px[x, y] = (210, 248, 245, 255)
        if not blink:
            draw_px(px, W, H, cx - 2, cy - 1, (255, 255, 255, 255))

        for sx, sy, ph in ((5, 4, 0), (26, 6, 2), (4, 24, 1), (20, 27, 3)):
            draw_sparkle_grid(px, W, H, sx, sy, (255, 228, 120, 255), fi + ph)
        frames.append(im)

    frames[0].resize((256, 256), Image.Resampling.NEAREST).save(os.path.join(ILLUST_DIR, "skill_oracle.png"), "PNG", optimize=True)
    return save_anim_and_sheet("skill_oracle", frames, duration_ms=155, out_size=(256, 256))


def build_skill_blast() -> dict:
    src = Image.open(os.path.join(SRC_DIR, "arcane_nova_blast_icon_1796373018975.jpg"))
    cut = remove_outer_bg(src, tolerance=24, inner_tol=12).resize((512, 512), Image.Resampling.NEAREST)
    cut.save(os.path.join(ILLUST_DIR, "skill_blast.png"), "PNG", optimize=True)

    w, h = cut.size
    frames = []
    scales = [1.0, 1.03, 1.06, 1.03, 1.0, 0.97, 0.95, 0.98]
    for fi, sc in enumerate(scales):
        nw = (int(w * sc) // 4) * 4
        nh = (int(h * sc) // 4) * 4
        scaled = cut.resize((nw, nh), Image.Resampling.NEAREST)
        f = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        ox = ((w - nw) // 2 // 4) * 4
        oy = ((h - nh) // 2 // 4) * 4
        if nw <= w:
            f.paste(scaled, (ox, oy), scaled)
        else:
            crop_x = (nw - w) // 2
            crop_y = (nh - h) // 2
            cropped = scaled.crop((crop_x, crop_y, crop_x + w, crop_y + h))
            f.paste(cropped, (0, 0), cropped)

        p_gold = math.sin(fi * math.pi / 4.0)
        p_cyan = -p_gold
        boost_region(f, lambda r, g, b: r > 200 and g > 110 and b < 110, (p_gold * 22, p_gold * 24, p_gold * 12), 1.0 + p_gold * 0.08)
        boost_region(f, lambda r, g, b: b > 180 and g > 160 and r < 140, (p_cyan * 14, p_cyan * 24, p_cyan * 26), 1.0 + p_cyan * 0.08)
        frames.append(f)

    return save_anim_and_sheet("skill_blast", frames, duration_ms=110, out_size=(256, 256))


def build_campfire() -> dict:
    W, H = 32, 32
    frames = []
    for fi in range(8):
        im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        px = im.load()
        outline = (16, 14, 24, 255)

        # Crossed oak logs at bottom (y=21..27)
        for t in range(-8, 9):
            x1 = 16 + t
            y1 = 24 + t // 4
            y2 = 24 - t // 4
            for ly in (y1, y2):
                for dy in (-1, 0, 1):
                    col = outline if dy == 1 else ((122, 72, 36, 255) if dy == 0 else (164, 102, 52, 255))
                    draw_px(px, W, H, x1, ly + dy, col)

        # Mossy stone ring around fire base
        stones = [(8, 25), (12, 27), (16, 28), (20, 27), (24, 25)]
        for sx, sy in stones:
            for dy in (-1, 0, 1):
                for dx in (-2, -1, 0, 1, 2):
                    if abs(dx) == 2 and abs(dy) == 1:
                        continue
                    if abs(dx) == 2 or dy == 1:
                        draw_px(px, W, H, sx + dx, sy + dy, outline)
                    elif dy == -1 and dx <= 0:
                        draw_px(px, W, H, sx + dx, sy + dy, (132, 148, 134, 255))
                    else:
                        draw_px(px, W, H, sx + dx, sy + dy, (86, 98, 108, 255))

        # Animated dancing flame (3 layered tongues)
        sway = int(round(math.sin(fi * math.pi / 4.0) * 1.5))
        tall = 14 + (fi % 3)
        for y in range(23 - tall, 24):
            prog = (23 - y) / max(1, tall)  # 0 at base, 1 at tip
            width = max(1, int((1.0 - prog * 0.88) * 7.0))
            cx = 16 + int(round(sway * prog))
            for x in range(cx - width, cx + width + 1):
                edge = abs(x - cx) == width or y == 23 - tall
                if edge:
                    draw_px(px, W, H, x, y, (186, 52, 22, 255))
                elif prog < 0.35 and abs(x - cx) <= width - 3:
                    draw_px(px, W, H, x, y, (255, 248, 185, 255))
                elif prog < 0.70 and abs(x - cx) <= width - 2:
                    draw_px(px, W, H, x, y, (255, 198, 66, 255))
                else:
                    draw_px(px, W, H, x, y, (244, 112, 34, 255))

        # Rising arcane cyan & gold embers
        sparks = [(12, 12, 0), (20, 10, 2), (16, 7, 4), (10, 16, 6), (22, 15, 1)]
        for sx, sy, ph in sparks:
            rise = ((fi + ph) % 6)
            col = (110, 242, 255, 255) if ph % 2 == 0 else (255, 218, 96, 255)
            draw_px(px, W, H, sx + (1 if rise % 2 == 0 else 0), sy - rise, col)

        frames.append(im)

    frames[0].resize((256, 256), Image.Resampling.NEAREST).save(os.path.join(ILLUST_DIR, "campfire_rest.png"), "PNG", optimize=True)
    return save_anim_and_sheet("campfire_rest", frames, duration_ms=115, out_size=(256, 256))


def build_parchment_texture() -> None:
    """Create a rich, dark-grimoire carved oak & parchment pixel-art panel texture (256x144 tileable/stretch)."""
    W, H = 192, 128
    im = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    px = im.load()
    rng = random.Random(42)

    for y in range(H):
        for x in range(W):
            # Subtle medieval warm-slate / dark-vellum parchment grain
            edge_x = min(x, W - 1 - x)
            edge_y = min(y, H - 1 - y)
            edge = min(edge_x, edge_y)
            if edge == 0:
                px[x, y] = (14, 10, 8, 255)
            elif edge in (1, 2):
                # Antique carved brass / gold trim
                px[x, y] = (198, 146, 58, 255) if (x + y) % 6 != 0 else (244, 206, 112, 255)
            elif edge == 3:
                px[x, y] = (72, 46, 22, 255)
            elif edge in (4, 5):
                # Dark oak inner frame
                px[x, y] = (46, 30, 20, 255) if (x % 4 != 0) else (34, 22, 14, 255)
            else:
                # Warm dark grimoire velvet-parchment interior (high readability for bright cream text!)
                vignette = min(1.0, edge / 22.0)
                n = rng.randint(-4, 4)
                # Subtle diamond tapestry dither
                dith = 3 if ((x // 2 + y // 2) % 4 == 0 and (x // 2 - y // 2) % 4 == 0) else 0
                r = clamp(32 + vignette * 12 + n + dith)
                g = clamp(24 + vignette * 9 + n + dith)
                b = clamp(22 + vignette * 7 + n)
                px[x, y] = (r, g, b, 255)

    # Ornate corner brass brackets & emerald studs
    for cx, cy in ((6, 6), (W - 7, 6), (6, H - 7), (W - 7, H - 7)):
        for dy in (-2, -1, 0, 1, 2):
            for dx in (-2, -1, 0, 1, 2):
                if abs(dx) + abs(dy) <= 2:
                    px[cx + dx, cy + dy] = (232, 184, 82, 255) if abs(dx) + abs(dy) == 2 else (42, 212, 178, 255)

    out = im.resize((768, 512), Image.Resampling.NEAREST)
    out.save(os.path.join(ILLUST_DIR, "panel_grimoire.png"), "PNG", optimize=True)
    print("Saved UI texture: panel_grimoire.png")


def main() -> None:
    new_entries = [
        build_bg_library(),
        build_card_front_frame(),
        build_boss_dragon(),
        build_skill_shield(),
        build_skill_oracle(),
        build_skill_blast(),
        build_campfire(),
    ]
    build_parchment_texture()

    manifest_path = os.path.join(SHEET_DIR, "manifest.json")
    existing = []
    if os.path.exists(manifest_path):
        with open(manifest_path, "r", encoding="utf-8") as f:
            existing = json.load(f)
    by_name = {item["name"]: item for item in existing}
    for entry in new_entries:
        by_name[entry["name"]] = entry
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(list(by_name.values()), f, indent=2)
    print("Updated manifest.json with", len(by_name), "animated assets.")


if __name__ == "__main__":
    main()
