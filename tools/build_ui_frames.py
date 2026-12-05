"""
Generates crisp 16-bit pixel-art 9-slice fantasy UI panel frames (48x48 native -> 96x96 @ 2x)
to replace flat neon-orange CSS borders with authentic carved wood, iron rivets, and burnished
antique bronze/emerald medieval RPG framing.

Outputs (saved to both assets/illustrations/ and src/assets/ui/ for instant CSS bundling):
  - ui_frame_oak.png    : Carved dark oak & forged antique-bronze riveted frame (.px-panel)
  - ui_frame_royal.png  : Ornate burnished gold/bronze filigree + emerald corner gems (.px-panel-gold)
  - ui_frame_inset.png  : Recessed dark walnut timber plaque with iron corner nails (.px-panel-inset)

9-slice layout (native 48x48, slice=12 -> 96x96, border-image-slice: 24):
  - Edge rails: 4px thick (outer dark ink -> top bevel -> molded timber/metal -> inner shadow)
  - Corner brackets: 11x11 ornate riveted metalwork / emerald inlay
  - Center region: transparent (so dark wood gradients or bg_arena.webp show cleanly inside!)
"""

import json
import os
import shutil
from PIL import Image

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ILLUST_DIR = os.path.join(BASE_DIR, "assets", "illustrations")
ANIM_DIR = os.path.join(BASE_DIR, "assets", "animated")
SHEET_DIR = os.path.join(BASE_DIR, "assets", "spritesheets")
SRC_UI_DIR = os.path.join(BASE_DIR, "src", "assets", "ui")
os.makedirs(SRC_UI_DIR, exist_ok=True)

N = 48  # native pixel size (symmetrical 4-way, 12px slice margin)

# Authentic muted medieval RPG palette (no neon orange/yellow!)
INK = (14, 9, 7, 255)
WOOD_SHADOW = (30, 18, 12, 255)
WOOD_DARK = (52, 32, 20, 255)
WOOD_MID = (76, 48, 30, 255)
WOOD_HI = (104, 68, 42, 255)

IRON_DARK = (46, 38, 34, 255)
IRON_MID = (82, 68, 58, 255)
IRON_HI = (122, 104, 86, 255)

BRONZE_DEEP = (68, 45, 20, 255)
BRONZE_DARK = (106, 73, 33, 255)
BRONZE_MID = (150, 108, 52, 255)
BRONZE_HI = (196, 152, 82, 255)
BRONZE_BRIGHT = (228, 194, 126, 255)

GEM_DARK = (16, 94, 72, 255)
GEM_MID = (42, 178, 134, 255)
GEM_BRIGHT = (148, 245, 210, 255)


def pset_sym4(px, x: int, y: int, col: tuple[int, int, int, int]) -> None:
    """Plots pixel with 4-way corner symmetry across 48x48 canvas."""
    for sx in (x, N - 1 - x):
        for sy in (y, N - 1 - y):
            if 0 <= sx < N and 0 <= sy < N:
                px[sx, sy] = col


def draw_oak_frame() -> Image.Image:
    """Carved dark walnut/oak timber frame with aged bronze corner brackets & iron rivets."""
    img = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    px = img.load()

    # Horizontal & vertical carved timber rails (4px thick)
    for i in range(4, N - 4):
        grain_h = (i % 5 == 0) or (i % 7 == 2)
        # Top edge
        px[i, 0] = INK
        px[i, 1] = WOOD_HI if not grain_h else WOOD_MID
        px[i, 2] = WOOD_MID if not grain_h else WOOD_DARK
        px[i, 3] = WOOD_SHADOW
        px[i, 4] = INK
        # Bottom edge (slightly darker underside)
        px[i, N - 1] = INK
        px[i, N - 2] = WOOD_SHADOW
        px[i, N - 3] = WOOD_DARK if not grain_h else WOOD_SHADOW
        px[i, N - 4] = WOOD_MID
        px[i, N - 5] = INK
        # Left edge
        px[0, i] = INK
        px[1, i] = WOOD_HI if not grain_h else WOOD_MID
        px[2, i] = WOOD_MID if not grain_h else WOOD_DARK
        px[3, i] = WOOD_SHADOW
        px[4, i] = INK
        # Right edge
        px[N - 1, i] = INK
        px[N - 2, i] = WOOD_SHADOW
        px[N - 3, i] = WOOD_DARK if not grain_h else WOOD_SHADOW
        px[N - 4, i] = WOOD_MID
        px[N - 5, i] = INK

    # Small antique bronze metal straps along middle of each rail (inside tileable center 12..35)
    for pos in (18, 29):
        for dy in range(1, 4):
            c = BRONZE_HI if dy == 1 else (BRONZE_MID if dy == 2 else BRONZE_DEEP)
            px[pos, dy] = c
            px[pos, N - 1 - dy] = BRONZE_DARK if dy == 1 else BRONZE_DEEP
            px[dy, pos] = c
            px[N - 1 - dy, pos] = BRONZE_DARK if dy == 1 else BRONZE_DEEP

    # Ornate forged antique-bronze L-bracket corners (0..9, 0..9)
    # 1. Outer shape & dark outline
    corner_mask = set()
    for y in range(0, 9):
        for x in range(0, 9):
            if (x <= 4 or y <= 4) or (x + y <= 10 and x <= 6 and y <= 6):
                # Chamfer exact outer pixel (0,0) for medieval octagonal corner look
                if (x, y) == (0, 0):
                    continue
                corner_mask.add((x, y))

    for (x, y) in corner_mask:
        is_edge = any((x + dx, y + dy) not in corner_mask for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        if is_edge:
            col = INK
        elif x <= 2 and y <= 2:
            col = BRONZE_BRIGHT if (x, y) == (2, 2) else BRONZE_HI
        elif x == 1 or y == 1:
            col = BRONZE_HI
        elif x == 2 or y == 2:
            col = BRONZE_MID
        elif x == 3 or y == 3:
            col = BRONZE_DARK
        else:
            col = BRONZE_DEEP
        pset_sym4(px, x, y, col)

    # Raised corner brass rivet stud at (3, 3) & (4, 4)
    pset_sym4(px, 3, 3, BRONZE_BRIGHT)
    pset_sym4(px, 4, 3, BRONZE_MID)
    pset_sym4(px, 3, 4, BRONZE_MID)
    pset_sym4(px, 4, 4, BRONZE_DEEP)

    # Tiny inner bracket flourish dot at (5, 5)
    pset_sym4(px, 5, 5, BRONZE_MID)
    pset_sym4(px, 6, 5, INK)
    pset_sym4(px, 5, 6, INK)

    return img.resize((N * 2, N * 2), Image.Resampling.NEAREST)


def draw_royal_frame() -> Image.Image:
    """Ornate Grand Grimoire frame: sculpted dark bronze & antique gold with emerald corner gems."""
    img = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    px = img.load()

    # Double-molded dark mahogany & burnished antique gold rail (5px thick)
    for i in range(5, N - 5):
        bead = (i % 4 == 0)
        # Top edge
        px[i, 0] = INK
        px[i, 1] = BRONZE_HI if bead else BRONZE_MID
        px[i, 2] = WOOD_DARK
        px[i, 3] = BRONZE_MID if not bead else BRONZE_HI
        px[i, 4] = BRONZE_DEEP
        px[i, 5] = INK
        # Bottom edge
        px[i, N - 1] = INK
        px[i, N - 2] = BRONZE_DEEP
        px[i, N - 3] = WOOD_SHADOW
        px[i, N - 4] = BRONZE_DARK if not bead else BRONZE_MID
        px[i, N - 5] = BRONZE_MID
        px[i, N - 6] = INK
        # Left edge
        px[0, i] = INK
        px[1, i] = BRONZE_HI if bead else BRONZE_MID
        px[2, i] = WOOD_DARK
        px[3, i] = BRONZE_MID if not bead else BRONZE_HI
        px[4, i] = BRONZE_DEEP
        px[5, i] = INK
        # Right edge
        px[N - 1, i] = INK
        px[N - 2, i] = BRONZE_DEEP
        px[N - 3, i] = WOOD_SHADOW
        px[N - 4, i] = BRONZE_DARK if not bead else BRONZE_MID
        px[N - 5, i] = BRONZE_MID
        px[N - 6, i] = INK

    # Small carved filigree studs on tileable center section
    for pos in (16, 24, 31):
        px[pos, 2] = BRONZE_HI
        px[pos, N - 3] = BRONZE_MID
        px[2, pos] = BRONZE_HI
        px[N - 3, pos] = BRONZE_MID

    # Sculpted ornate corner crest (0..10, 0..10) with emerald gem socket!
    crest = set()
    for y in range(0, 11):
        for x in range(0, 11):
            if (x <= 5 or y <= 5) and (x + y <= 14):
                if (x, y) in ((0, 0), (0, 1), (1, 0)):
                    continue
                crest.add((x, y))
            elif x <= 7 and y <= 7 and (x + y <= 12):
                crest.add((x, y))

    for (x, y) in crest:
        is_edge = any((x + dx, y + dy) not in crest for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        if is_edge:
            col = INK
        elif x <= 3 and y <= 3:
            col = BRONZE_BRIGHT if (x + y) <= 4 else BRONZE_HI
        elif x <= 2 or y <= 2:
            col = BRONZE_HI
        elif x <= 4 or y <= 4:
            col = BRONZE_MID
        else:
            col = BRONZE_DARK
        pset_sym4(px, x, y, col)

    # Faceted emerald jewel inlaid in each corner at (3..5, 3..5) matching card_front_frame!
    pset_sym4(px, 3, 3, GEM_BRIGHT)
    pset_sym4(px, 4, 3, GEM_MID)
    pset_sym4(px, 3, 4, GEM_MID)
    pset_sym4(px, 4, 4, GEM_DARK)
    pset_sym4(px, 5, 4, BRONZE_DEEP)
    pset_sym4(px, 4, 5, BRONZE_DEEP)

    # Gold filigree tip extending gently inward at (6, 6)
    pset_sym4(px, 6, 6, BRONZE_HI)

    return img.resize((N * 2, N * 2), Image.Resampling.NEAREST)


def draw_inset_frame() -> Image.Image:
    """Recessed dark walnut timber plaque with hammered iron corner nails (for inner sub-boxes)."""
    img = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    px = img.load()

    for i in range(3, N - 3):
        grain = (i % 6 == 0)
        # Top recessed bevel (dark top lip, warm bottom lip -> looks carved IN!)
        px[i, 0] = INK
        px[i, 1] = WOOD_SHADOW
        px[i, 2] = WOOD_DARK if not grain else WOOD_SHADOW
        px[i, 3] = INK
        # Bottom lip catches candlelight
        px[i, N - 1] = INK
        px[i, N - 2] = WOOD_HI if not grain else WOOD_MID
        px[i, N - 3] = WOOD_MID
        px[i, N - 4] = INK
        # Left bevel
        px[0, i] = INK
        px[1, i] = WOOD_SHADOW
        px[2, i] = WOOD_DARK if not grain else WOOD_SHADOW
        px[3, i] = INK
        # Right lip
        px[N - 1, i] = INK
        px[N - 2, i] = WOOD_MID
        px[N - 3, i] = WOOD_DARK
        px[N - 4, i] = INK

    # Small hammered iron corner plates (0..5, 0..5)
    for y in range(0, 6):
        for x in range(0, 6):
            if (x == 0 and y == 0) or (x + y > 7):
                continue
            if x == 0 or y == 0 or x == 5 or y == 5 or (x + y == 7):
                pset_sym4(px, x, y, INK)
            elif x <= 2 and y <= 2:
                pset_sym4(px, x, y, IRON_HI if (x, y) == (2, 2) else IRON_MID)
            else:
                pset_sym4(px, x, y, IRON_DARK)

    return img.resize((N * 2, N * 2), Image.Resampling.NEAREST)


def draw_royal_frames() -> list[Image.Image]:
    """6-frame animated royal bronze & emerald 9-slice frame with twinkling corner gems & candlelight shimmer."""
    frames: list[Image.Image] = []
    white_glint = (232, 255, 248, 255)
    warm_glint = (252, 232, 178, 255)

    # 4 corner positions in native 48x48 space
    corners = [(3, 3), (N - 4, 3), (N - 4, N - 4), (3, N - 4)]

    for f in range(6):
        img = draw_royal_frame().resize((N, N), Image.Resampling.NEAREST)
        px = img.load()

        # Subtle candlelight shimmer traveling along filigree studs
        stud_positions = [16, 24, 31]
        active_stud = stud_positions[f % len(stud_positions)]
        px[active_stud, 2] = BRONZE_BRIGHT
        px[active_stud, N - 3] = BRONZE_HI
        px[2, active_stud] = BRONZE_BRIGHT
        px[N - 3, active_stud] = BRONZE_HI

        # Cycling sparkle glint across the 4 emerald corner jewels
        if f < 4:
            gx, gy = corners[f]
            px[gx, gy] = white_glint
            # Tiny adjacent jewel facet highlight
            ox = 1 if gx < N // 2 else -1
            oy = 1 if gy < N // 2 else -1
            px[gx + ox, gy] = GEM_BRIGHT
            px[gx, gy + oy] = GEM_BRIGHT
            # Corner gold crest catches the same flicker
            cx = 2 if gx < N // 2 else N - 3
            cy = 2 if gy < N // 2 else N - 3
            px[cx, cy] = warm_glint
        elif f == 4:
            # Soft all-corners warm emerald pulse
            for gx, gy in corners:
                px[gx, gy] = GEM_BRIGHT

        frames.append(img.resize((N * 2, N * 2), Image.Resampling.NEAREST))
    return frames


def draw_oak_frames() -> list[Image.Image]:
    """6-frame animated oak & bronze frame with gentle warm brass rivet glint."""
    frames: list[Image.Image] = []
    warm_glint = (250, 228, 172, 255)
    rivets = [(3, 3), (N - 4, 3), (N - 4, N - 4), (3, N - 4)]

    for f in range(6):
        img = draw_oak_frame().resize((N, N), Image.Resampling.NEAREST)
        px = img.load()
        if f < 4:
            rx, ry = rivets[f]
            px[rx, ry] = warm_glint
        # Soft brass strap glint on alternating frames
        if f in (1, 4):
            strap = 18 if f == 1 else 29
            px[strap, 1] = BRONZE_BRIGHT
            px[1, strap] = BRONZE_BRIGHT
        frames.append(img.resize((N * 2, N * 2), Image.Resampling.NEAREST))
    return frames


def save_anim_frame_set(name: str, frames: list[Image.Image], duration_ms: int) -> dict:
    fw, fh = frames[0].size
    webp_path = os.path.join(ANIM_DIR, f"{name}.webp")
    src_webp = os.path.join(SRC_UI_DIR, f"{name}.webp")
    sheet_path = os.path.join(SHEET_DIR, f"{name}_sheet.png")

    frames[0].save(
        webp_path,
        format="WEBP",
        save_all=True,
        append_images=frames[1:],
        duration=duration_ms,
        loop=0,
        lossless=True,
        disposal=2,
    )
    shutil.copy2(webp_path, src_webp)

    sheet = Image.new("RGBA", (fw * len(frames), fh), (0, 0, 0, 0))
    for idx, fr in enumerate(frames):
        sheet.paste(fr, (idx * fw, 0))
    sheet.save(sheet_path, "PNG", optimize=True)
    print(f"Saved animated {name}.webp ({len(frames)}f {fw}x{fh}, {os.path.getsize(webp_path)}B)")
    return {
        "name": name,
        "frames": len(frames),
        "frameWidth": fw,
        "frameHeight": fh,
        "durationMs": duration_ms,
        "spritesheet": f"assets/spritesheets/{name}_sheet.png",
        "animated": f"assets/animated/{name}.webp",
    }


def save_both(name: str, img: Image.Image) -> None:
    p1 = os.path.join(ILLUST_DIR, name)
    p2 = os.path.join(SRC_UI_DIR, name)
    img.save(p1, "PNG", optimize=True)
    shutil.copy2(p1, p2)
    print(f"Saved {name}: {img.size} -> illustrations/ & src/assets/ui/")


def main() -> None:
    save_both("ui_frame_oak.png", draw_oak_frame())
    save_both("ui_frame_royal.png", draw_royal_frame())
    save_both("ui_frame_inset.png", draw_inset_frame())

    metas = [
        save_anim_frame_set("ui_frame_oak", draw_oak_frames(), 280),
        save_anim_frame_set("ui_frame_royal", draw_royal_frames(), 220),
    ]

    manifest_path = os.path.join(SHEET_DIR, "manifest.json")
    if os.path.exists(manifest_path):
        with open(manifest_path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        if isinstance(data, list):
            names = {m["name"] for m in metas}
            data = [entry for entry in data if entry.get("name") not in names]
            data.extend(metas)
            with open(manifest_path, "w", encoding="utf-8") as fh:
                json.dump(data, fh, indent=2)
            print("Updated assets/spritesheets/manifest.json")


if __name__ == "__main__":
    main()
