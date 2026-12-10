"""Copy the animation library (../Animations) into public/assets for the game.

* Sprite sheets wider than MAX_TEXTURE are re-packed into a grid so mobile GPUs
  can load them. Phaser numbers spritesheet frames row-major, so frame indices
  stay identical.
* Chad's roast lines are hand-written in src/client/data/chadRoasts.ts
  (the old 1000-line Character/roasts.json is no longer used).

Run:  python tools/sync_assets.py
"""

from __future__ import annotations

import shutil
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parents[1]
SRC = HERE.parent / "Animations"
OUT = HERE / "public" / "assets"
MAX_TEXTURE = 4096

# (source folder, destination folder, frame width or None for plain copy)
GROUPS = [
    ("Character/sprites", "chad"),
    ("enemys", "enemies"),
    ("Boss", "boss/level-1-boss"),  # one folder per boss
    ("Objects", "objects"),
    ("Objects/Profiles", "profiles"),
    ("Effects", "effects"),
    ("Enviroment/least-jungle", "env/least-jungle"),
    ("Enviroment/medium-jungle", "env/medium-jungle"),
    ("Enviroment/deep-jungle", "env/deep-jungle"),
]

# Frame widths for sheets that may need re-packing.
FRAME_WIDTH = {"chad/leg-day.png": 160}

SKIP = {"dark-giga-chad-design.png"}

# Enemies get one folder each: enemies/<enemy>/<action>.png.
ENEMY_KINDS = ["tentacle-alien", "horse-knight", "cyclops", "dragon-man"]
# Attack props that live in their owner's folder.
ENEMY_EXTRAS = {
    "flame-stream.png": "dragon-man/flame-stream.png",
    "flame.png": "dragon-man/flame.png",
    "stone.png": "cyclops/stone.png",
}


def enemy_path(name: str) -> str:
    """Map a flat source name like cyclops-walk.png to cyclops/walk.png."""
    if name in ENEMY_EXTRAS:
        return ENEMY_EXTRAS[name]
    stem = name[:-4]
    for kind in ENEMY_KINDS:
        if stem == kind:
            return f"{kind}/design.png"
        if stem.startswith(kind + "-"):
            return f"{kind}/{stem[len(kind) + 1:]}.png"
    return name

# Loop sheets whose frames drift sideways in the source art. Each frame is shifted so
# Chad's upper torso stays at one x, which removes the side-to-side shake in game.
ALIGN = {"chad/walk.png": 160, "chad/run.png": 160}
TORSO_ROWS = (50, 90)


def repack(src: Path, dst: Path, frame_w: int) -> None:
    img = Image.open(src).convert("RGBA")
    frame_h = img.height
    count = img.width // frame_w
    cols = MAX_TEXTURE // frame_w
    rows = -(-count // cols)
    out = Image.new("RGBA", (cols * frame_w, rows * frame_h), (0, 0, 0, 0))
    for i in range(count):
        tile = img.crop((i * frame_w, 0, (i + 1) * frame_w, frame_h))
        out.paste(tile, ((i % cols) * frame_w, (i // cols) * frame_h))
    out.save(dst)
    print(f"repacked {dst.relative_to(OUT)} -> {cols}x{rows} grid")


def torso_x(frame: Image.Image) -> float:
    alpha = frame.getchannel("A")
    xs = [x for y in range(*TORSO_ROWS) for x in range(frame.width) if alpha.getpixel((x, y)) > 0]
    return sum(xs) / len(xs) if xs else frame.width / 2


def align(src: Path, dst: Path, frame_w: int) -> None:
    img = Image.open(src).convert("RGBA")
    count = img.width // frame_w
    frames = [img.crop((i * frame_w, 0, (i + 1) * frame_w, img.height)) for i in range(count)]
    centers = [torso_x(f) for f in frames]
    target = sum(centers) / len(centers)
    out = Image.new("RGBA", img.size, (0, 0, 0, 0))
    for i, (frame, cx) in enumerate(zip(frames, centers)):
        shifted = Image.new("RGBA", frame.size, (0, 0, 0, 0))
        shifted.paste(frame, (round(target - cx), 0))
        out.paste(shifted, (i * frame_w, 0))
    out.save(dst)
    shifts = [round(target - c) for c in centers]
    print(f"aligned {dst.relative_to(OUT)}: shifts {shifts}")


# Boss walk poses drift sideways in the source sheet (pose 4 sits ~25 px off), which
# made him lurch every step. Shift those poses so his head + hips line up with pose 0.
# The aura sheet has one row of 8 frames per pose and gets the same shift.
BOSS_FRAME = (288, 320)
BOSS_WALK_POSES = [4, 5, 6, 7]


def boss_center(frame: Image.Image) -> float:
    alpha = frame.getchannel("A")
    top = frame.getbbox()[1]

    def mean_x(r0: int, r1: int) -> float:
        xs = [x for y in range(r0, r1) for x in range(frame.width) if alpha.getpixel((x, y)) > 0]
        return sum(xs) / len(xs)

    return (mean_x(top, top + 40) + mean_x(170, 200)) / 2


def shift_cell(img: Image.Image, box: tuple[int, int, int, int], dx: int) -> None:
    cell = img.crop(box)
    moved = Image.new("RGBA", cell.size, (0, 0, 0, 0))
    moved.paste(cell, (dx, 0))
    img.paste(moved, box[:2])


def align_boss() -> None:
    fw, fh = BOSS_FRAME
    body_path = OUT / "boss" / "level-1-boss" / "dark-giga-chad.png"
    aura_path = OUT / "boss" / "level-1-boss" / "dark-aura.png"
    body = Image.open(body_path).convert("RGBA")
    aura = Image.open(aura_path).convert("RGBA")
    cols = body.width // fw

    def cell(i: int) -> tuple[int, int, int, int]:
        x, y = (i % cols) * fw, (i // cols) * fh
        return (x, y, x + fw, y + fh)

    target = boss_center(body.crop(cell(0)))
    shifts = {}
    for pose in BOSS_WALK_POSES:
        dx = round(target - boss_center(body.crop(cell(pose))))
        shifts[pose] = dx
        if dx:
            shift_cell(body, cell(pose), dx)
            for tick in range(aura.width // fw):
                x, y = tick * fw, pose * fh
                shift_cell(aura, (x, y, x + fw, y + fh), dx)
    body.save(body_path)
    aura.save(aura_path)
    print(f"aligned boss walk poses: {shifts}")


def main() -> None:
    if OUT.exists():
        shutil.rmtree(OUT)
    copied = 0
    for src_dir, dst_dir in GROUPS:
        target = OUT / dst_dir
        target.mkdir(parents=True, exist_ok=True)
        for file in sorted((SRC / src_dir).glob("*.png")):
            if file.name in SKIP:
                continue
            name = enemy_path(file.name) if dst_dir == "enemies" else file.name
            rel = f"{dst_dir}/{name}"
            dst = target / name
            dst.parent.mkdir(parents=True, exist_ok=True)
            if rel in FRAME_WIDTH and Image.open(file).width > MAX_TEXTURE:
                repack(file, dst, FRAME_WIDTH[rel])
            elif rel in ALIGN:
                align(file, dst, ALIGN[rel])
            else:
                shutil.copy2(file, dst)
            copied += 1
    align_boss()
    # Splash art for the feed view.
    shutil.copy2(SRC / "Enviroment/least-jungle/background.png", OUT / "splash-bg.png")

    print(f"copied {copied} sheets")

    # Level 2 art (goat, crow, Hunter, mountains) is cleaned and re-cut from the
    # drafts in ../Animations subfolders; see tools/prep_level2.py.
    import prep_level2

    prep_level2.main()


if __name__ == "__main__":
    main()
