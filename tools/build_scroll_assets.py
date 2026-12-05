"""
Generates crisp 16-bit pixel-art fantasy parchment scroll UI assets:
  - assets/illustrations/scroll_roller_top.png    (960x104, 4x from 240x26)
  - assets/illustrations/scroll_parchment_body.png (960x384, 4x from 240x96 tileable)
  - assets/illustrations/scroll_roller_bottom.png (960x120, 4x from 240x30 with wax seal)
  - assets/illustrations/icon_scroll.png          (128x128, 4x from 32x32)
  - assets/animated/icon_scroll.webp              (8-frame animated rolled scroll)
  - assets/spritesheets/icon_scroll_sheet.png     (8-frame spritesheet)

All 3 scroll frame parts share exact pixel alignment (parchment x=26..213 inside
a 240px-wide roller coordinate space) so top, body, and bottom connect seamlessly.
"""

import json
import math
import os
import random
from PIL import Image

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ILLUST_DIR = os.path.join(BASE_DIR, "assets", "illustrations")
ANIM_DIR = os.path.join(BASE_DIR, "assets", "animated")
SHEET_DIR = os.path.join(BASE_DIR, "assets", "spritesheets")

# Warm medieval RPG palette
OUTLINE = (28, 14, 7, 255)
INK_EDGE = (62, 34, 16, 255)

WOOD_HI = (158, 102, 58, 255)
WOOD_MID_HI = (128, 76, 39, 255)
WOOD_MID = (99, 55, 27, 255)
WOOD_DARK = (68, 35, 16, 255)
WOOD_DEEP = (46, 22, 10, 255)

GOLD_BRIGHT = (255, 241, 168, 255)
GOLD_HI = (242, 198, 92, 255)
GOLD_MID = (204, 145, 48, 255)
GOLD_DARK = (146, 94, 26, 255)
GOLD_DEEP = (92, 54, 15, 255)

RED_HI = (232, 78, 88, 255)
RED_MID = (186, 38, 49, 255)
RED_DARK = (126, 20, 30, 255)
RED_DEEP = (72, 11, 18, 255)

PARCH_LIGHT = (244, 226, 184, 255)
PARCH_BASE = (236, 214, 166, 255)
PARCH_WARM = (227, 201, 149, 255)
PARCH_EDGE = (208, 174, 118, 255)
PARCH_SHAD = (178, 140, 88, 255)
PARCH_DEEP = (138, 100, 56, 255)
PARCH_LINE = (182, 146, 96, 255)

CYAN_BRIGHT = (180, 250, 255, 255)
CYAN_MID = (58, 227, 255, 255)
CYAN_DARK = (24, 134, 166, 255)

# Exact shared coordinate constants (240px native width)
W = 240
PAPER_L = 26
PAPER_R = 213  # inclusive


def pset(px, w: int, h: int, x: int, y: int, col: tuple[int, int, int, int]) -> None:
    if 0 <= x < w and 0 <= y < h:
        px[x, y] = col


def draw_finial(px, w: int, h: int, cy: int, side: str) -> None:
    """Draws ornate brass/gold wooden roller knob on left (x=1..17) or right (x=222..238)."""
    # Half-height profile from outer tip inward (17 columns: idx 0..16)
    profile = [
        0,  # 0: outline tip
        2,  # 1: small ball tip
        3,  # 2: tip swell
        2,  # 3: neck
        4,  # 4: crown ridge
        5,  # 5: big finial bulb
        6,  # 6: bulb center
        6,  # 7: bulb center
        5,  # 8: bulb taper
        4,  # 9: collar groove
        6,  # 10: ornate gold flange
        7,  # 11: gold flange crest
        7,  # 12: gold flange crest
        6,  # 13: flange taper
        5,  # 14: inner wood collar
        5,  # 15: inner wood collar
        6,  # 16: rod junction
    ]
    for i, half_h in enumerate(profile):
        x = (1 + i) if side == "left" else (w - 2 - i)
        if half_h == 0:
            for dy in (-1, 0, 1):
                pset(px, w, h, x, cy + dy, OUTLINE)
            continue
        for dy in range(-half_h - 1, half_h + 2):
            y = cy + dy
            if abs(dy) == half_h + 1:
                pset(px, w, h, x, y, OUTLINE)
            else:
                # Gold finial vs mahogany neck vs gold flange
                is_wood_neck = i in (14, 15)
                if is_wood_neck:
                    if dy <= -half_h + 1:
                        col = WOOD_HI
                    elif dy <= 0:
                        col = WOOD_MID_HI
                    elif dy <= half_h - 2:
                        col = WOOD_DARK
                    else:
                        col = WOOD_DEEP
                else:
                    if dy == -half_h:
                        col = GOLD_BRIGHT if i in (5, 6, 11, 12) else GOLD_HI
                    elif dy <= -half_h + 2:
                        col = GOLD_BRIGHT if i in (6, 11) else GOLD_HI
                    elif dy <= 1:
                        col = GOLD_MID
                    elif dy <= half_h - 1:
                        col = GOLD_DARK
                    else:
                        col = GOLD_DEEP
                pset(px, w, h, x, y, col)
        # Tiny vertical groove line between bulb and flange
        if i in (3, 9, 13):
            for dy in range(-half_h + 1, half_h):
                pset(px, w, h, x, cy + dy, GOLD_DEEP)


def draw_wood_rod(px, w: int, h: int, y_top: int, y_bot: int, with_center_gem: bool) -> None:
    """Draws the cylindrical mahogany rod spanning x=18..221."""
    rod_h = y_bot - y_top
    for x in range(18, w - 18):
        pset(px, w, h, x, y_top, OUTLINE)
        pset(px, w, h, x, y_bot, OUTLINE)
        is_gold_band = x in (20, 21, 22, w - 23, w - 22, w - 21)
        is_crimson_wrap = x in (28, 29, 30, w - 31, w - 30, w - 29)
        for y in range(y_top + 1, y_bot):
            rel = (y - y_top - 1) / max(1, rod_h - 2)
            if is_gold_band:
                if rel < 0.22:
                    col = GOLD_BRIGHT if x in (21, w - 22) else GOLD_HI
                elif rel < 0.55:
                    col = GOLD_MID
                elif rel < 0.82:
                    col = GOLD_DARK
                else:
                    col = GOLD_DEEP
            elif is_crimson_wrap:
                if rel < 0.25:
                    col = RED_HI
                elif rel < 0.60:
                    col = RED_MID
                elif rel < 0.85:
                    col = RED_DARK
                else:
                    col = RED_DEEP
            else:
                # Cylindrical wood shading + delicate pixel woodgrain
                grain = ((x * 7 + y * 13) % 23 == 0) or ((x + y * 5) % 31 == 0)
                if rel < 0.16:
                    col = WOOD_MID_HI
                elif rel < 0.34:
                    col = WOOD_HI if not grain else WOOD_MID_HI
                elif rel < 0.58:
                    col = WOOD_MID_HI if grain else WOOD_MID
                elif rel < 0.80:
                    col = WOOD_DARK if not grain else WOOD_DEEP
                else:
                    col = WOOD_DEEP
            pset(px, w, h, x, y, col)

    # Subtle vertical separator shadow next to brass bands
    for bx in (19, 23, w - 24, w - 20):
        for y in range(y_top + 1, y_bot):
            pset(px, w, h, bx, y, WOOD_DEEP)

    # Ornate center medallion clasp on top rod
    if with_center_gem:
        cx = w // 2
        cy = (y_top + y_bot) // 2
        for dy in range(-5, 6):
            span = 6 - abs(dy)
            for dx in range(-span, span + 1):
                if abs(dx) == span or abs(dy) == 5:
                    pset(px, w, h, cx + dx, cy + dy, OUTLINE)
                elif abs(dx) + abs(dy) <= 2:
                    if dx <= 0 and dy <= 0:
                        pset(px, w, h, cx + dx, cy + dy, CYAN_BRIGHT)
                    elif dx + dy <= 1:
                        pset(px, w, h, cx + dx, cy + dy, CYAN_MID)
                    else:
                        pset(px, w, h, cx + dx, cy + dy, CYAN_DARK)
                elif dy < 0:
                    pset(px, w, h, cx + dx, cy + dy, GOLD_BRIGHT if dx <= 0 else GOLD_HI)
                else:
                    pset(px, w, h, cx + dx, cy + dy, GOLD_MID if dx <= 0 else GOLD_DARK)


def _hash2d(x: int, y: int) -> int:
    """High-avalanche integer hash (no diagonal/checkerboard artifacts)."""
    n = (x * 374761393 + y * 668265263) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return (n ^ (n >> 16)) & 0xFF


def parch_pixel(x: int, y: int, seed_offset: int = 0) -> tuple[int, int, int, int]:
    """Deterministic warm aged parchment color with soft organic paper fibers."""
    if x == PAPER_L or x == PAPER_R:
        return INK_EDGE
    if x == PAPER_L + 1 or x == PAPER_R - 1:
        return PARCH_SHAD
    if x == PAPER_L + 2 or x == PAPER_R - 2:
        return PARCH_EDGE
    if x == PAPER_L + 3 or x == PAPER_R - 3:
        return PARCH_WARM
    # Subtle vertical antique ink border line
    if x == PAPER_L + 5 or x == PAPER_R - 5:
        return PARCH_LINE

    # Organic horizontal-biased paper fiber grain (tileable vertically every 96px)
    yy = (y + seed_offset) % 96
    h_fine = _hash2d(x, yy)
    h_fiber = _hash2d(x // 3, yy)
    edge_dist = min(x - PAPER_L, PAPER_R - x)
    if edge_dist < 11 and h_fine < 72:
        return PARCH_WARM
    if h_fiber < 26 and h_fine < 115:
        return PARCH_WARM
    if h_fine < 18:
        return PARCH_LIGHT
    if h_fine > 240:
        return PARCH_WARM
    return PARCH_BASE


def build_scroll_roller_top() -> None:
    h = 26
    img = Image.new("RGBA", (W, h), (0, 0, 0, 0))
    px = img.load()

    # Parchment sheet emerging cleanly under the top rod (y=16..25)
    for y in range(16, h):
        for x in range(PAPER_L, PAPER_R + 1):
            col = parch_pixel(x, y)
            # Rolled shadow cast by the wooden rod onto top of parchment
            if x not in (PAPER_L, PAPER_R):
                if y == 17:
                    col = PARCH_DEEP
                elif y == 18:
                    col = PARCH_SHAD
                elif y == 19:
                    col = PARCH_EDGE
                elif y == 20:
                    col = PARCH_WARM
                elif y == 22 and PAPER_L + 5 <= x <= PAPER_R - 5:
                    # Top decorative sepia inner hairline connecting to side lines
                    col = PARCH_LINE
            pset(px, W, h, x, y, col)

    # Top rod & ornate finials
    draw_wood_rod(px, W, h, y_top=4, y_bot=16, with_center_gem=True)
    draw_finial(px, W, h, cy=10, side="left")
    draw_finial(px, W, h, cy=10, side="right")

    # Small corner flourishes just below the top inner rule
    for fx in (PAPER_L + 6, PAPER_R - 6):
        pset(px, W, h, fx, 23, PARCH_SHAD)

    out = img.resize((W * 4, h * 4), Image.Resampling.NEAREST)
    out.save(os.path.join(ILLUST_DIR, "scroll_roller_top.png"), "PNG", optimize=True)
    print(f"Saved scroll_roller_top.png: {out.size}")


def build_scroll_parchment_body() -> None:
    h = 96
    img = Image.new("RGBA", (W, h), (0, 0, 0, 0))
    px = img.load()

    # Subtle deckled edge notches (1px organic parchment wear, vertically seamless)
    left_notches = {14, 15, 47, 73, 74}
    right_notches = {22, 58, 59, 86}

    for y in range(h):
        xl = PAPER_L + (1 if y in left_notches else 0)
        xr = PAPER_R - (1 if y in right_notches else 0)
        for x in range(xl, xr + 1):
            if x == xl or x == xr:
                pset(px, W, h, x, y, INK_EDGE)
            elif x == xl + 1 or x == xr - 1:
                pset(px, W, h, x, y, PARCH_SHAD)
            else:
                pset(px, W, h, x, y, parch_pixel(x, y))

    # Very soft antique parchment aging warmth patches (sparse random grain, no checkerboard)
    rng = random.Random(42)
    for _ in range(4):
        cx = rng.randint(PAPER_L + 20, PAPER_R - 20)
        cy = rng.randint(14, h - 14)
        rad = rng.randint(7, 13)
        for dy in range(-rad, rad + 1):
            for dx in range(-rad, rad + 1):
                if dx * dx + dy * dy <= rad * rad:
                    nx, ny = cx + dx, (cy + dy) % h
                    if PAPER_L + 7 < nx < PAPER_R - 7 and _hash2d(nx + 71, ny + 19) < 88:
                        if px[nx, ny] == PARCH_BASE:
                            px[nx, ny] = PARCH_WARM

    out = img.resize((W * 4, h * 4), Image.Resampling.NEAREST)
    out.save(os.path.join(ILLUST_DIR, "scroll_parchment_body.png"), "PNG", optimize=True)
    print(f"Saved scroll_parchment_body.png: {out.size}")


def build_scroll_roller_bottom() -> None:
    h = 30
    img = Image.new("RGBA", (W, h), (0, 0, 0, 0))
    px = img.load()

    # Parchment sheet curving cleanly into bottom rod (y=0..9)
    for y in range(0, 10):
        for x in range(PAPER_L, PAPER_R + 1):
            col = parch_pixel(x, y, seed_offset=40)
            if x not in (PAPER_L, PAPER_R):
                if y == 3 and PAPER_L + 5 <= x <= PAPER_R - 5:
                    col = PARCH_LINE
                elif y == 6:
                    col = PARCH_WARM
                elif y == 7:
                    col = PARCH_EDGE
                elif y == 8:
                    col = PARCH_SHAD
                elif y == 9:
                    col = PARCH_DEEP
            pset(px, W, h, x, y, col)

    # Bottom rod & finials
    draw_wood_rod(px, W, h, y_top=9, y_bot=21, with_center_gem=False)
    draw_finial(px, W, h, cy=15, side="left")
    draw_finial(px, W, h, cy=15, side="right")

    # Crimson ribbon tails dangling cleanly beneath the right-side wax seal
    sx, sy = 192, 11
    for y in range(sy + 5, 29):
        step = y - (sy + 5)
        # Left ribbon tail (3px wide + crisp dark outline)
        lx = sx - 3 - step // 5
        for dx in range(-1, 2):
            if y == 28 and dx == 0:
                continue  # swallowtail notch
            col = OUTLINE if (dx in (-1, 1) and y == 28) else (RED_HI if dx == -1 else (RED_MID if dx == 0 else RED_DARK))
            pset(px, W, h, lx + dx, y, col)
        pset(px, W, h, lx - 2, y, OUTLINE)
        pset(px, W, h, lx + 2, y, OUTLINE)

        # Right ribbon tail (slightly shorter for dynamic look)
        if y <= 27:
            rx = sx + 3 + step // 5
            for dx in range(-1, 2):
                if y == 27 and dx == 0:
                    continue
                col = OUTLINE if (dx in (-1, 1) and y == 27) else (RED_HI if dx == -1 else (RED_MID if dx == 0 else RED_DARK))
                pset(px, W, h, rx + dx, y, col)
            pset(px, W, h, rx - 2, y, OUTLINE)
            pset(px, W, h, rx + 2, y, OUTLINE)

    # Circular embossed crimson wax seal resting over parchment & bottom roller
    for dy in range(-7, 8):
        for dx in range(-7, 8):
            d2 = dx * dx + dy * dy
            if 36 < d2 <= 52:
                pset(px, W, h, sx + dx, sy + dy, OUTLINE)
            elif 22 < d2 <= 36:
                col = RED_HI if (dx + dy) < -2 else (RED_MID if (dx + dy) < 4 else RED_DARK)
                pset(px, W, h, sx + dx, sy + dy, col)
            elif d2 <= 22:
                col = RED_DARK if (dx + dy) < -2 else (RED_MID if (dx + dy) < 3 else RED_HI)
                pset(px, W, h, sx + dx, sy + dy, col)

    # Tiny gold star emblem stamped in center of wax seal
    for ox, oy in ((0, 0), (-1, 0), (1, 0), (0, -1), (0, 1)):
        pset(px, W, h, sx + ox, sy + oy, GOLD_BRIGHT if (ox, oy) == (0, 0) else GOLD_HI)
    for ox, oy in ((-2, 0), (2, 0), (0, -2), (0, 2)):
        pset(px, W, h, sx + ox, sy + oy, GOLD_MID)

    out = img.resize((W * 4, h * 4), Image.Resampling.NEAREST)
    out.save(os.path.join(ILLUST_DIR, "scroll_roller_bottom.png"), "PNG", optimize=True)
    print(f"Saved scroll_roller_bottom.png: {out.size}")


def draw_sparkle(px, w: int, h: int, cx: int, cy: int, col: tuple[int, int, int, int], phase: int) -> None:
    m = phase % 4
    if m == 0:
        return
    pset(px, w, h, cx, cy, (255, 255, 255, 255) if m == 2 else col)
    if m >= 2:
        for ox, oy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            pset(px, w, h, cx + ox, cy + oy, col)


def build_icon_scroll() -> dict:
    """Crafts a 32x32 pixel-art rolled fantasy magic scroll with crimson ribbon, wax seal & 8-frame animation."""
    frames: list[Image.Image] = []
    size = 32
    for f in range(8):
        img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        px = img.load()
        bob = -1 if f in (2, 3, 4) else 0

        # Draw diagonal rolled scroll (bottom-left to top-right)
        # Rotate space around center (16, 16 + bob) by -38 degrees
        ang = math.radians(38)
        ca, sa = math.cos(ang), math.sin(ang)
        cx, cy = 15.5, 16.0 + bob

        # First pass: compute shape mask so we can add a crisp 1px dark outline
        grid: dict[tuple[int, int], tuple[int, int, int, int]] = {}
        for y in range(size):
            for x in range(size):
                dx, dy = x - cx, y - cy
                # u = along scroll axis, v = across cylinder diameter
                u = dx * ca - dy * sa
                v = dx * sa + dy * ca

                # Gold wooden rod tips protruding from both rolled ends
                if 10.2 < abs(u) <= 13.0 and abs(v) <= 2.3:
                    col = GOLD_BRIGHT if v < -0.6 else (GOLD_HI if v < 0.7 else GOLD_DARK)
                    grid[(x, y)] = col
                    continue

                # Rolled parchment body
                if abs(u) <= 10.2 and abs(v) <= 5.2:
                    # Spiral rolled end caps
                    if abs(u) >= 8.6:
                        if abs(v) <= 2.4:
                            grid[(x, y)] = WOOD_DARK if abs(v) > 1.0 else WOOD_HI
                        else:
                            grid[(x, y)] = PARCH_SHAD if v > 0 else PARCH_EDGE
                    # Crimson silk ribbon wrapping center
                    elif abs(u) <= 1.8:
                        if v < -2.2:
                            grid[(x, y)] = RED_HI
                        elif v < 1.8:
                            grid[(x, y)] = RED_MID
                        else:
                            grid[(x, y)] = RED_DARK
                    else:
                        # Cylindrical parchment shading
                        if v < -2.6:
                            col = PARCH_LIGHT
                        elif v < 0.2:
                            col = PARCH_BASE
                        elif v < 2.6:
                            col = PARCH_WARM
                        elif v < 4.0:
                            col = PARCH_EDGE
                        else:
                            col = PARCH_SHAD
                        # Faint rune ink dashes on parchment
                        if abs(u) in (4, 5, 6) and -1.8 <= v <= 1.2 and (int(round(u + v)) % 2 == 0):
                            col = PARCH_DEEP
                        grid[(x, y)] = col

        # Outline pass
        for (x, y) in list(grid.keys()):
            for ox, oy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                if (x + ox, y + oy) not in grid:
                    pset(px, size, size, x + ox, y + oy, OUTLINE)

        # Fill pass
        for (x, y), col in grid.items():
            pset(px, size, size, x, y, col)

        # Glowing gold wax seal dot in the middle of the crimson ribbon
        wx, wy = 16, 16 + bob
        for dy in range(-2, 3):
            for dx in range(-2, 3):
                d2 = dx * dx + dy * dy
                if d2 <= 4:
                    if d2 == 0:
                        col = GOLD_BRIGHT if f % 2 == 0 else (255, 255, 235, 255)
                    elif dx + dy <= 0:
                        col = GOLD_HI
                    else:
                        col = GOLD_MID
                    pset(px, size, size, wx + dx, wy + dy, col)
                elif d2 <= 6:
                    pset(px, size, size, wx + dx, wy + dy, RED_DEEP)

        # Orbiting arcane gold/cyan sparkles
        draw_sparkle(px, size, size, 6, 7 + bob, GOLD_BRIGHT, f)
        draw_sparkle(px, size, size, 25, 23 + bob, CYAN_MID, f + 2)
        draw_sparkle(px, size, size, 24, 6 + bob, GOLD_HI, f + 1)

        frames.append(img.resize((128, 128), Image.Resampling.NEAREST))

    # Save static icon + animated WebP + horizontal spritesheet
    frames[0].save(os.path.join(ILLUST_DIR, "icon_scroll.png"), "PNG", optimize=True)
    sheet = Image.new("RGBA", (128 * len(frames), 128), (0, 0, 0, 0))
    for i, fr in enumerate(frames):
        sheet.paste(fr, (i * 128, 0))
    sheet.save(os.path.join(SHEET_DIR, "icon_scroll_sheet.png"), "PNG", optimize=True)
    frames[0].save(
        os.path.join(ANIM_DIR, "icon_scroll.webp"),
        format="WEBP",
        save_all=True,
        append_images=frames[1:],
        duration=140,
        loop=0,
        lossless=True,
        disposal=2,
    )
    print("Saved icon_scroll.png + icon_scroll.webp + icon_scroll_sheet.png (8f 128x128)")
    return {
        "name": "icon_scroll",
        "frames": 8,
        "frameWidth": 128,
        "frameHeight": 128,
        "durationMs": 140,
        "spritesheet": "assets/spritesheets/icon_scroll_sheet.png",
        "animated": "assets/animated/icon_scroll.webp",
    }


def main() -> None:
    build_scroll_roller_top()
    build_scroll_parchment_body()
    build_scroll_roller_bottom()
    meta = build_icon_scroll()

    manifest_path = os.path.join(SHEET_DIR, "manifest.json")
    if os.path.exists(manifest_path):
        with open(manifest_path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        if isinstance(data, list):
            data = [entry for entry in data if entry.get("name") != "icon_scroll"]
            data.append(meta)
            with open(manifest_path, "w", encoding="utf-8") as fh:
                json.dump(data, fh, indent=2)
            print("Updated assets/spritesheets/manifest.json")


if __name__ == "__main__":
    main()
