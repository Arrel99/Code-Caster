"""
Convert generated pixel-art illustrations into clean, web-optimized PNG assets
inside assets/characters and assets/illustrations.
Sprites on solid midnight-blue backdrops receive edge-flood transparent cutouts.
"""

from collections import deque
import os
from PIL import Image

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = r"C:\Users\varre\.gemini\antigravity\brain\ad82f1b5-f932-422d-8498-faf205f38d6f"

SPRITE_CUTOUTS = [
    ("code_caster_wizard_portrait_1796366586819.jpg", os.path.join("assets", "characters", "mage_guide.png"), 512, 12, False, False),
    ("arcane_bubble_slime_sprite_v2_1796366605241.jpg", os.path.join("assets", "characters", "slime_anomaly.png"), 512, 24, False, True),
    ("wisp_anomaly_1796366469456.jpg", os.path.join("assets", "characters", "wisp_anomaly.png"), 512, 24, False, True),
    ("arcane_rune_stone_golem_sprite_1796366600125.jpg", os.path.join("assets", "characters", "golem_boss.png"), 512, 24, True, True),
    ("temp_chalice_1796366472355.jpg", os.path.join("assets", "illustrations", "temp_chalice.png"), 512, 24, True, True),
]

FULL_BLEED = [
    ("wizard_duel_table_bg_1796366600465.jpg", os.path.join("assets", "illustrations", "bg_arena.png"), (1280, 720)),
    ("card_back_1796366470971.jpg", os.path.join("assets", "illustrations", "card_back.png"), (420, 630)),
    ("card_spell_swap_1796366473721.jpg", os.path.join("assets", "illustrations", "card_spell_swap.png"), (512, 512)),
    ("card_spell_seal_1796366474797.jpg", os.path.join("assets", "illustrations", "card_spell_seal.png"), (512, 512)),
]


def color_dist(c1: tuple[int, int, int], c2: tuple[int, int, int]) -> float:
    return ((c1[0] - c2[0]) ** 2 + (c1[1] - c2[1]) ** 2 + (c1[2] - c2[2]) ** 2) ** 0.5


def remove_outer_bg(
    img: Image.Image,
    tolerance: int = 24,
    remove_inner_holes: bool = False,
    seed_bottom: bool = True,
) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    # Sample average background color from top corners (always pure background)
    corners = [px[2, 2][:3], px[w - 3, 2][:3], px[2, h // 2][:3], px[w - 3, h // 2][:3]]
    bg = tuple(sum(c[i] for c in corners) // 4 for i in range(3))

    visited = [[False] * w for _ in range(h)]
    q: deque[tuple[int, int]] = deque()

    y_edges = (0, h - 1) if seed_bottom else (0,)
    for x in range(w):
        for y in y_edges:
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

    if remove_inner_holes:
        for y in range(h):
            for x in range(w):
                if px[x, y][3] > 0 and color_dist(px[x, y][:3], bg) <= 14:
                    px[x, y] = (0, 0, 0, 0)

    # Clean 1-pixel JPEG fringe adjacent to transparent pixels if close to bg
    fringe_tol = tolerance + 10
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


def main() -> None:
    for src_name, rel_dst, max_dim, tol, holes, seed_bot in SPRITE_CUTOUTS:
        src_path = os.path.join(SRC_DIR, src_name)
        dst_path = os.path.join(BASE_DIR, rel_dst)
        os.makedirs(os.path.dirname(dst_path), exist_ok=True)
        img = Image.open(src_path)
        cut = remove_outer_bg(img, tolerance=tol, remove_inner_holes=holes, seed_bottom=seed_bot)
        cut = cut.resize((max_dim, max_dim), Image.Resampling.NEAREST)
        cut.save(dst_path, "PNG", optimize=True)
        print("Saved sprite:", dst_path)

    for src_name, rel_dst, size in FULL_BLEED:
        src_path = os.path.join(SRC_DIR, src_name)
        dst_path = os.path.join(BASE_DIR, rel_dst)
        os.makedirs(os.path.dirname(dst_path), exist_ok=True)
        img = Image.open(src_path).convert("RGB")
        img = img.resize(size, Image.Resampling.NEAREST)
        img.save(dst_path, "PNG", optimize=True)
        print("Saved illustration:", dst_path)


if __name__ == "__main__":
    main()
