"""Copy the animation library (../Animations) into public/assets for the game.

* Sprite sheets wider than MAX_TEXTURE are re-packed into a grid so mobile GPUs
  can load them. Phaser numbers spritesheet frames row-major, so frame indices
  stay identical.
* Character/roasts.json is reduced to what the game needs (id, event, theme
  index, text) and written to src/client/data/roasts.json.

Run:  python tools/sync_assets.py
"""

from __future__ import annotations

import json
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
    ("Boss", "boss"),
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
            rel = f"{dst_dir}/{file.name}"
            dst = target / file.name
            if rel in FRAME_WIDTH and Image.open(file).width > MAX_TEXTURE:
                repack(file, dst, FRAME_WIDTH[rel])
            else:
                shutil.copy2(file, dst)
            copied += 1
    # Splash art for the feed view.
    shutil.copy2(SRC / "Enviroment/least-jungle/background.png", OUT / "splash-bg.png")

    lines = json.loads((SRC / "Character/roasts.json").read_text(encoding="utf-8"))
    themes: dict[str, int] = {}
    slim = []
    for line in lines:
        theme = themes.setdefault(line["theme"], len(themes))
        slim.append({"id": line["id"], "event": line["event"], "theme": theme, "text": line["text"]})
    data = HERE / "src" / "client" / "data"
    data.mkdir(parents=True, exist_ok=True)
    (data / "roasts.json").write_text(json.dumps(slim, ensure_ascii=False), encoding="utf-8")
    print(f"copied {copied} sheets, {len(slim)} roast lines")


if __name__ == "__main__":
    main()
