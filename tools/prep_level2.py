"""Turn the Level 2 draft art into game-ready sheets.

The goat, crow and hunter drafts in ../Animations are single-row sheets with uneven
spacing, different scales, soft alpha haze and right-facing poses. This script:

* hard-cuts the alpha (removes haze and soft fringes),
* finds each frame by its empty column gaps (falls back to an even split),
* scales every action of a character by one factor (taken from its idle pose),
* mirrors to face left (the game's convention) and anchors the feet and torso,
* writes uniform sheets into public/assets plus portraits and level backdrops.

Run:  python tools/prep_level2.py   (sync_assets.py calls it too)
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageOps
from scipy import ndimage

HERE = Path(__file__).resolve().parents[1]
SRC = HERE.parent / "Animations"
OUT = HERE / "public" / "assets"

ALPHA_CUT = 128

# Regular enemies use the same 256x192 cell as level 1, feet on row 184.
ENEMY_CELL = (256, 192)
ENEMY_FEET = 184

# kind: (source folder, target body height px, {game action: (source file, frame count, slice)})
ENEMIES = {
    "mountain-goat": (
        "enemys/mountain-goat",
        96,
        {
            "idle": ("idle.png", 4, None),
            "walk": ("running.png", 6, None),
            "jump": ("jumping.png", 6, None),
            "attack": ("ram-attack.png", 6, None),
            "hit": ("hit.png", 4, None),
            "fly": ("hit.png", 4, None),
            "death": ("death.png", 6, None),
            "fall": ("death.png", 6, (0, 3)),
            "stand": ("death.png", 6, (2, -1)),
        },
    ),
    "guardian-crow": (
        "enemys/Mountain-Gaudian-Crow",
        150,
        {
            "idle": ("idle-draft.png", 4, None),
            "walk": ("flying-draft.png", 6, None),
            "jump": ("flying-draft.png", 6, None),
            "attack": ("attacking-draft.png", 6, None),
            "hit": ("hit-draft.png", 4, None),
            "fly": ("hit-draft.png", 4, None),
            "death": ("death-draft.png", 6, None),
            "fall": ("death-draft.png", 6, (0, 3)),
            "stand": ("death-draft.png", 6, (2, -1)),
        },
    ),
}

HUNTER = (
    "Boss/level-2-boss",
    300,
    {
        "idle": ("idle.png", 4),
        "axe": ("axe-attack.png", 6),
        "kick": ("kick.png", 6),
        "hit": ("hit.png", 4),
        "death": ("death.png", 6),
        "jump": ("jump.png", 6),
        "leap": ("jump-strike.png", 8),
    },
)

HUNTER_CELL = (400, 400)

ENVS = {
    "mid-mountain": ("mid-mountain.png", "rock-platform.png"),
    "snowy-summit": ("snowy-summit.png", "snow-rock-platform.png"),
}


# ------------------------------------------------------------------ frames ---

# Drafts with a semi-transparent grey haze box: the art itself is fully opaque.
HAZY = {"hit-draft.png": 224, "jump-strike.png": 224}

# Drafts are drawn at different scales. Each file is scaled from the height of its
# frame 0 (a standing pose); files whose frame 0 is not standing borrow another's scale.
SCALE_FROM = {"flying-draft.png": "attacking-draft.png", "jump.png": "axe-attack.png"}
# Files whose standing reference pose is not frame 0.
REF_FRAME = {"jump-strike.png": -1}


def hard_alpha(img: Image.Image, cut: int = ALPHA_CUT) -> Image.Image:
    img = img.convert("RGBA")
    alpha = img.getchannel("A").point(lambda a: 255 if a >= cut else 0)
    img.putalpha(alpha)
    return img


def peel_haze(img: Image.Image, passes: int = 5) -> Image.Image:
    """Strip neutral light-grey pixels touching transparency (leftover haze rim)."""
    a = np.array(img)
    rgb = a[..., :3].astype(int)
    grey = (rgb.max(-1) - rgb.min(-1) < 14) & (rgb.min(-1) > 170)
    for _ in range(passes):
        clear = a[..., 3] == 0
        edge = ndimage.binary_dilation(clear) & ~clear & grey
        if not edge.any():
            break
        a[edge] = 0
    return Image.fromarray(a)


def split_frames(img: Image.Image, count: int) -> list[Image.Image]:
    """Cut a one-row sheet into `count` frames.

    Swinging axes and spears cross the gaps between frames, so column gaps are not
    reliable. Instead every connected blob is assigned to one of `count` x-clusters
    (1-D k-means seeded at even spacing, weighted by blob area).
    """
    alpha = np.array(img.getchannel("A")) > 0
    labels, n = ndimage.label(alpha, structure=np.ones((3, 3)))
    if n == 0:
        return [img]
    idx = np.arange(1, n + 1)
    area = ndimage.sum(alpha, labels, idx)
    cx = np.array([c[1] for c in ndimage.center_of_mass(alpha, labels, idx)])
    keep = area >= 40  # drop dust
    w = img.width
    centers = (np.arange(count) + 0.5) * w / count
    for _ in range(30):
        group = np.argmin(np.abs(cx[:, None] - centers[None, :]), axis=1)
        for k in range(count):
            sel = keep & (group == k)
            if sel.any():
                centers[k] = np.average(cx[sel], weights=area[sel])
    group = np.argmin(np.abs(cx[:, None] - centers[None, :]), axis=1)
    frames = []
    rgba = np.array(img)
    for k in np.argsort(centers):
        ids = idx[keep & (group == k)]
        mask = np.isin(labels, ids)
        part = rgba.copy()
        part[~mask] = 0
        frame = Image.fromarray(part)
        box = frame.getbbox()
        frames.append(frame.crop(box) if box else frame)
    return frames


def torso_x(frame: Image.Image) -> float:
    """Mean x of the middle band (30-70% height): stable while weapons swing."""
    alpha = frame.getchannel("A").load()
    w, h = frame.size
    xs = [x for y in range(int(h * 0.3), int(h * 0.7)) for x in range(w) if alpha[x, y]]
    return sum(xs) / len(xs) if xs else w / 2


def scaled(frame: Image.Image, factor: float) -> Image.Image:
    size = (max(1, round(frame.width * factor)), max(1, round(frame.height * factor)))
    return hard_alpha(frame.resize(size, Image.LANCZOS))


def load_action(folder: str, file: str, count: int) -> list[Image.Image]:
    img = hard_alpha(Image.open(SRC / folder / file), HAZY.get(file, ALPHA_CUT))
    if file in HAZY:
        img = peel_haze(img)
    return [ImageOps.mirror(f) for f in split_frames(img, count)]


def place(frames: list[Image.Image], cell: tuple[int, int], feet: int) -> Image.Image:
    cw, ch = cell
    out = Image.new("RGBA", (cw * len(frames), ch), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        tile = Image.new("RGBA", cell, (0, 0, 0, 0))
        # Torso centred, feet on the feet row; paste clips anything outside the cell.
        tile.paste(f, (round(cw / 2 - torso_x(f)), feet - f.height), f)
        out.alpha_composite(tile, (i * cw, 0))
    return out


def portrait(frame: Image.Image, name: str) -> None:
    """128x128 head-and-shoulders crop for the dialogue box."""
    w, h = frame.size
    cx = torso_x(frame)
    side = int(h * 0.5)
    box = (int(cx - side / 2), 0, int(cx + side / 2), side)
    head = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    head.alpha_composite(frame.crop(box))
    bg = Image.new("RGBA", (side, side), (40, 48, 58, 255))
    bg.alpha_composite(head)
    bg.resize((128, 128), Image.NEAREST if side < 128 else Image.LANCZOS).save(OUT / "profiles" / f"{name}.png")


# ----------------------------------------------------------------- builders ---

def build_enemy(kind: str, folder: str, height: int, actions: dict) -> None:
    cache: dict[str, list[Image.Image]] = {}
    for _, (file, count, _) in actions.items():
        if file not in cache:
            cache[file] = load_action(folder, file, count)
    def factor(file: str) -> float:
        ref = SCALE_FROM.get(file, file)
        if ref not in cache:
            cache[ref] = load_action(folder, ref, len(cache[file]))
        return height / cache[ref][REF_FRAME.get(ref, 0)].height

    target = OUT / "enemies" / kind
    target.mkdir(parents=True, exist_ok=True)
    for f in target.glob("*.png"):
        f.unlink()
    for action, (file, _, part) in actions.items():
        frames = [scaled(f, factor(file)) for f in cache[file]]
        if part:
            a, b = part
            frames = frames[a:] if b == -1 else frames[a:b]
            if action == "stand":
                frames = list(reversed(frames))
        # Keep every frame inside the 256x192 cell.
        fit = min(1.0, min((ENEMY_CELL[0] - 4) / f.width for f in frames), min((ENEMY_FEET - 2) / f.height for f in frames))
        if fit < 1:
            frames = [scaled(f, fit) for f in frames]
        place(frames, ENEMY_CELL, ENEMY_FEET).save(target / f"{action}.png")
    idle = actions["idle"][0]
    portrait(scaled(cache[idle][0], factor(idle) * 2.2), kind)
    print(f"built enemies/{kind}")


def build_hunter() -> None:
    folder, height, actions = HUNTER
    raw = {f: load_action(folder, f, n) for f, n in actions.values()}

    def factor(file: str) -> float:
        ref = SCALE_FROM.get(file, file)
        return height / raw[ref][REF_FRAME.get(ref, 0)].height

    frames = {a: [scaled(f, factor(file)) for f in raw[file]] for a, (file, _) in actions.items()}
    # One cell size for every hunter sheet: widest reach either side of the torso.
    left = max(torso_x(f) for fs in frames.values() for f in fs)
    right = max(f.width - torso_x(f) for fs in frames.values() for f in fs)
    need_w = int(2 * max(left, right)) + 8
    need_h = max(f.height for fs in frames.values() for f in fs) + 10
    # Fixed cell so the game code (entities/Hunter.ts HUNTER_CELL) never drifts.
    cw, ch = HUNTER_CELL
    if need_w > cw or need_h > ch:
        print(f"warning: hunter frames need {need_w}x{need_h}, cell is {cw}x{ch}; edges clipped")
    target = OUT / "boss" / "level-2-boss"
    target.mkdir(parents=True, exist_ok=True)
    for f in target.glob("*.png"):
        f.unlink()
    for action, fs in frames.items():
        place(fs, (cw, ch), ch - 4).save(target / f"{action}.png")
    (target / "cell.txt").write_text(f"{cw} {ch}\n")
    portrait(frames["idle"][0], "hunter")
    print(f"built boss/level-2-boss cells {cw}x{ch}")


def build_env(env: str, bg_file: str, tile_file: str) -> None:
    target = OUT / "env" / env
    target.mkdir(parents=True, exist_ok=True)
    for f in target.glob("*.png"):
        f.unlink()
    bg = Image.open(SRC / "Enviroment" / env / bg_file).convert("RGBA")
    h = 540
    bg = bg.resize((round(bg.width * h / bg.height), h), Image.LANCZOS)
    # Mirror-pair so the backdrop tiles seamlessly while it scrolls.
    wide = Image.new("RGBA", (bg.width * 2, h))
    wide.paste(bg, (0, 0))
    wide.paste(ImageOps.mirror(bg), (bg.width, 0))
    wide.save(target / "background.png")
    tile = Image.open(SRC / "Enviroment" / env / tile_file).convert("RGBA").resize((32, 36), Image.LANCZOS)
    base = Image.new("RGBA", tile.size, (58, 50, 52, 255))
    base.alpha_composite(tile)
    base.save(target / "block.png")
    print(f"built env/{env}")


def main() -> None:
    (OUT / "profiles").mkdir(parents=True, exist_ok=True)
    for kind, (folder, height, actions) in ENEMIES.items():
        build_enemy(kind, folder, height, actions)
    build_hunter()
    for env, (bg, tile) in ENVS.items():
        build_env(env, bg, tile)


if __name__ == "__main__":
    main()
