"""Shrink the game's PNGs so the web build downloads faster.

For each PNG under public/assets and public/screens:

* Fully transparent pixels get one colour (0,0,0,0). They are invisible, and the
  game draws with nearest-neighbour filtering, so nothing changes on screen.
* 256 colours or fewer: saved as an indexed (palette) PNG. Lossless: every pixel
  is checked to decode back to exactly the same RGBA value.
* More than 256 colours: reduced to a 256-colour palette only if the result stays
  close to the original (PSNR >= MIN_PSNR dB). Otherwise kept as full colour, just
  re-compressed.
* Painted level backgrounds listed in WEBP_BACKGROUNDS are saved as WebP (quality
  WEBP_QUALITY) and the PNG is removed: 256 colours bands their skies, WebP does not.
  src/client/systems/assets.ts loads these zones' backgrounds as .webp.

A file is only replaced when the new version is smaller.

Run:  python tools/optimize_pngs.py            (writes files)
      python tools/optimize_pngs.py --dry-run  (report only)
"""

from __future__ import annotations

import io
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parents[1]
ROOTS = [HERE / "public" / "assets", HERE / "public" / "screens"]
MIN_PSNR = 40.0
WEBP_BACKGROUNDS = ["mid-mountain", "snowy-summit"]  # keep in sync with WEBP_BG in assets.ts
WEBP_QUALITY = 92


def rgba_array(im: Image.Image) -> np.ndarray:
    arr = np.array(im.convert("RGBA"))
    arr[arr[..., 3] == 0] = 0  # one colour for all invisible pixels
    return arr


def encode(im: Image.Image) -> bytes:
    buf = io.BytesIO()
    im.save(buf, "PNG", optimize=True)
    return buf.getvalue()


def exact_palette(arr: np.ndarray) -> Image.Image | None:
    """Indexed PNG holding exactly the image's colours, or None if there are more than 256."""
    flat = np.ascontiguousarray(arr).view(np.uint32).reshape(-1)
    colours, index = np.unique(flat, return_inverse=True)
    if len(colours) > 256:
        return None
    pal = colours.view(np.uint8).reshape(-1, 4)
    im = Image.frombytes("P", (arr.shape[1], arr.shape[0]), index.astype(np.uint8).tobytes())
    im.putpalette(pal.reshape(-1).tobytes(), rawmode="RGBA")
    return im


def psnr(a: np.ndarray, b: np.ndarray) -> float:
    # Weight colour error by visibility so invisible pixels don't count.
    alpha = a[..., 3:4].astype(np.float64) / 255.0
    diff = (a.astype(np.float64) - b.astype(np.float64))
    diff[..., :3] *= alpha
    mse = float(np.mean(diff**2))
    return 99.0 if mse == 0 else 10 * np.log10(255.0**2 / mse)


def optimize(path: Path) -> tuple[int, int, str]:
    original = path.read_bytes()
    arr = rgba_array(Image.open(io.BytesIO(original)))

    pal = exact_palette(arr)
    if pal is not None:
        assert np.array_equal(np.array(pal.convert("RGBA")), arr), path
        candidate, how = encode(pal), "palette (lossless)"
    else:
        full = Image.fromarray(arr)  # H x W x 4 uint8 -> RGBA
        candidate, how = encode(full), "full colour (lossless)"
        reduced = full.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        score = psnr(arr, np.array(reduced.convert("RGBA")))
        if score >= MIN_PSNR:
            small = encode(reduced)
            if len(small) < len(candidate):
                candidate, how = small, f"256 colours (PSNR {score:.1f} dB)"
        else:
            how += f", 256 colours rejected (PSNR {score:.1f} dB)"

    if len(candidate) >= len(original):
        return len(original), len(original), "kept (already smallest)"
    return len(original), len(candidate), how, candidate  # type: ignore[return-value]


def to_webp(png: Path, dry: bool) -> tuple[int, int]:
    """Save a painted background as WebP next to the PNG and delete the PNG."""
    webp = png.with_suffix(".webp")
    if not png.exists():
        return (webp.stat().st_size,) * 2 if webp.exists() else (0, 0)
    old = png.stat().st_size
    buf = io.BytesIO()
    Image.open(png).convert("RGB").save(buf, "WEBP", quality=WEBP_QUALITY, method=6)
    if not dry:
        webp.write_bytes(buf.getvalue())
        png.unlink()
    print(f"{old // 1024:6d}K -> {len(buf.getvalue()) // 1024:6d}K  {webp.relative_to(HERE)}  [WebP q{WEBP_QUALITY}]")
    return old, len(buf.getvalue())


def main() -> None:
    dry = "--dry-run" in sys.argv
    before = after = 0
    webp_sources = set()
    for zone in WEBP_BACKGROUNDS:
        png = HERE / "public" / "assets" / "env" / zone / "background.png"
        webp_sources.add(png)
        old, new = to_webp(png, dry)
        before += old
        after += new
    for root in ROOTS:
        for path in sorted(root.rglob("*.png")):
            if path in webp_sources:
                continue
            result = optimize(path)
            old, new, how = result[:3]
            before += old
            after += new
            if len(result) == 4 and not dry:
                path.write_bytes(result[3])
            print(f"{old // 1024:6d}K -> {new // 1024:6d}K  {path.relative_to(HERE)}  [{how}]")
    print(f"\nTotal: {before / 1e6:.2f} MB -> {after / 1e6:.2f} MB ({100 * (1 - after / before):.0f}% smaller)")


if __name__ == "__main__":
    main()
