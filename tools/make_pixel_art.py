"""Generate the extra pixel-art sprites for Mega Chad Chaos.

Writes PNG sprite sheets into ../Animations/Effects and ../Animations/Objects so
the animation library (Animations/index.html) can preview them, then
tools/sync_assets.py copies them into public/assets for the game.

Run:  python tools/make_pixel_art.py
"""

from __future__ import annotations

import math
import random
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2] / "Animations"
EFFECTS = ROOT / "Effects"
OBJECTS = ROOT / "Objects"

OUTLINE = (27, 31, 29, 255)
CLEAR = (0, 0, 0, 0)


def hexc(value: str, alpha: int = 255) -> tuple[int, int, int, int]:
    value = value.lstrip("#")
    return (int(value[0:2], 16), int(value[2:4], 16), int(value[4:6], 16), alpha)


class Canvas:
    def __init__(self, w: int, h: int) -> None:
        self.w, self.h = w, h
        self.img = Image.new("RGBA", (w, h), CLEAR)
        self.px = self.img.load()

    def put(self, x: float, y: float, color) -> None:
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[x, y] = color

    def get(self, x: int, y: int):
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.px[x, y]
        return CLEAR

    def rect(self, x0: int, y0: int, x1: int, y1: int, color) -> None:
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.put(x, y, color)

    def ellipse(self, cx: float, cy: float, rx: float, ry: float, color) -> None:
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                dx = (x + 0.5 - cx) / max(rx, 0.01)
                dy = (y + 0.5 - cy) / max(ry, 0.01)
                if dx * dx + dy * dy <= 1.0:
                    self.put(x, y, color)

    def line(self, x0: float, y0: float, x1: float, y1: float, color) -> None:
        steps = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(steps + 1):
            t = i / steps
            self.put(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, color)

    def triangle(self, a, b, c, color) -> None:
        xs = [a[0], b[0], c[0]]
        ys = [a[1], b[1], c[1]]
        for y in range(int(min(ys)), int(max(ys)) + 1):
            for x in range(int(min(xs)), int(max(xs)) + 1):
                px, py = x + 0.5, y + 0.5
                d1 = (px - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (py - b[1])
                d2 = (px - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (py - c[1])
                d3 = (px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1])
                neg = d1 < 0 or d2 < 0 or d3 < 0
                pos = d1 > 0 or d2 > 0 or d3 > 0
                if not (neg and pos):
                    self.put(x, y, color)

    def outline(self, color=OUTLINE) -> None:
        """Add a 1px outline around every opaque pixel (pixel-art style)."""
        src = self.img.copy().load()
        for y in range(self.h):
            for x in range(self.w):
                if src[x, y][3] != 0:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < self.w and 0 <= ny < self.h and src[nx, ny][3] > 120:
                        self.px[x, y] = color
                        break


def sheet(frames: list[Canvas], scale: int = 1) -> Image.Image:
    w, h = frames[0].w * scale, frames[0].h * scale
    out = Image.new("RGBA", (w * len(frames), h), CLEAR)
    for i, frame in enumerate(frames):
        img = frame.img if scale == 1 else frame.img.resize((w, h), Image.NEAREST)
        out.alpha_composite(img, (i * w, 0))
    return out


def save(img: Image.Image, folder: Path, name: str) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    img.save(folder / name)
    print("wrote", (folder / name).relative_to(ROOT.parent), img.size)


# ---------------------------------------------------------------- effects ---

def vapor() -> None:
    """Ten-frame rising vapor/soul puff played after any character dies."""
    rng = random.Random(7)
    puffs = [
        (rng.uniform(-12, 12), rng.uniform(0, 6), rng.uniform(5, 9), rng.uniform(0.0, 0.25))
        for _ in range(11)
    ]
    sparks = [(rng.uniform(-16, 16), rng.uniform(0.1, 0.6)) for _ in range(8)]
    shades = [hexc("f6faf7"), hexc("d7e2dd"), hexc("aebdb7"), hexc("7f8f8b")]
    frames = []
    for f in range(10):
        c = Canvas(48, 48)
        t = f / 9
        for ox, oy, r, delay in puffs:
            life = (t - delay) / (1 - delay)
            if life < 0 or life > 1:
                continue
            cx = 24 + ox * (0.4 + life) + math.sin(life * 5 + ox) * 2
            cy = 42 - oy - life * 34
            rad = r * (0.5 + life * 0.8) * (1.0 - max(0, life - 0.75) * 2.4)
            if rad <= 0.6:
                continue
            # darker base, lighter core, top highlight: stepped shading
            c.ellipse(cx, cy + 1, rad, rad * 0.85, shades[2])
            c.ellipse(cx - 0.5, cy, rad * 0.8, rad * 0.7, shades[1])
            c.ellipse(cx - 1, cy - rad * 0.3, rad * 0.45, rad * 0.35, shades[0])
        # checker-dither holes as the cloud thins out
        if t > 0.55:
            density = (t - 0.55) / 0.45
            for y in range(48):
                for x in range(48):
                    if c.get(x, y)[3] and ((x + y) % 2 == 0) and rng.random() < density:
                        c.put(x, y, CLEAR)
        for sx, delay in sparks:
            life = t - delay
            if 0 <= life <= 0.45:
                y = 40 - life * 70
                col = hexc("bff4ff") if int(life * 20) % 2 else hexc("ffffff")
                c.put(24 + sx, y, col)
                c.put(24 + sx, y - 1, hexc("7fd7ee"))
        frames.append(c)
    save(sheet(frames, 2), EFFECTS, "vapor.png")


def hit_spark() -> None:
    frames = []
    for f in range(6):
        c = Canvas(24, 24)
        t = f / 5
        rays = 8
        length = 3 + t * 9
        inner = t * 6
        for i in range(rays):
            ang = i * math.tau / rays + (0.2 if f % 2 else 0)
            ln = length * (1.0 if i % 2 == 0 else 0.6)
            col = hexc("fff6c2") if i % 2 == 0 else hexc("ffb22e")
            c.line(12 + math.cos(ang) * inner, 12 + math.sin(ang) * inner,
                   12 + math.cos(ang) * ln, 12 + math.sin(ang) * ln, col)
        if f < 3:
            c.ellipse(12, 12, 4 - f, 4 - f, hexc("ffffff"))
        if f < 5:
            c.outline(hexc("8a3b12"))
        frames.append(c)
    save(sheet(frames, 2), EFFECTS, "hit-spark.png")


def dust_puff() -> None:
    frames = []
    rng = random.Random(3)
    blobs = [(rng.uniform(-9, 9), rng.uniform(2.5, 4.5)) for _ in range(6)]
    for f in range(6):
        c = Canvas(24, 12)
        t = f / 5
        for bx, r in blobs:
            x = 12 + bx * (0.6 + t)
            y = 9 - t * 4
            rad = r * (1 - t * 0.8)
            if rad > 0.6:
                c.ellipse(x, y, rad, rad * 0.8, hexc("c9b48f"))
                c.ellipse(x - 0.6, y - 0.6, rad * 0.55, rad * 0.45, hexc("ece0c3"))
        frames.append(c)
    save(sheet(frames, 2), EFFECTS, "dust-puff.png")


def star(c: Canvas, cx: float, cy: float, r: float, color) -> None:
    pts = []
    for i in range(10):
        rad = r if i % 2 == 0 else r * 0.45
        ang = -math.pi / 2 + i * math.pi / 5
        pts.append((cx + math.cos(ang) * rad, cy + math.sin(ang) * rad))
    for i in range(10):
        c.triangle((cx, cy), pts[i], pts[(i + 1) % 10], color)


def stun_stars() -> None:
    frames = []
    for f in range(6):
        c = Canvas(56, 24)
        for i in range(3):
            ang = f / 6 * math.tau + i * math.tau / 3
            x = 28 + math.cos(ang) * 19
            y = 12 + math.sin(ang) * 5
            size = 5.5 + math.sin(ang) * 1.2
            star(c, x, y, size, hexc("ffe14d"))
            c.put(x, y, hexc("fffbe0"))
        c.outline(hexc("7a4d00"))
        frames.append(c)
    save(sheet(frames, 1), EFFECTS, "stun-stars.png")


def boss_shockwave() -> None:
    """Purple ground ring used by Dark Giga Chad's stomp."""
    frames = []
    for f in range(8):
        c = Canvas(160, 20)
        t = f / 7
        half = 10 + t * 68
        h = 9 * (1 - t) + 2
        for x in range(160):
            d = abs(x - 80)
            if d > half:
                continue
            edge = d / half
            top = 18 - h * (0.35 + 0.65 * math.sin(edge * math.pi / 2))
            for y in range(int(top), 19):
                col = hexc("2a0f3d")
                if y < top + 2:
                    col = hexc("e2b6ff")
                elif y < top + 4:
                    col = hexc("a35ee0")
                elif y < top + 7:
                    col = hexc("5f2a8c")
                if t > 0.6 and (x + y + f) % 3 == 0:
                    continue
                c.put(x, y, col)
        frames.append(c)
    save(sheet(frames, 2), EFFECTS, "boss-shockwave.png")


# ---------------------------------------------------------------- objects ---

def heart() -> None:
    """Five-frame heart: full, 3/4, 1/2, 1/4, empty. Shown above enemies."""
    size = 13
    mask = set()
    for y in range(size):
        for x in range(size):
            hx = (x + 0.5 - size / 2) / (size / 2) * 1.25
            hy = -((y + 0.5 - size / 2) / (size / 2) * 1.25) + 0.25
            if (hx * hx + hy * hy - 1) ** 3 - hx * hx * hy ** 3 <= 0:
                mask.add((x, y))
    top = min(y for _, y in mask)
    bottom = max(y for _, y in mask)
    frames = []
    for f, fill in enumerate([1.0, 0.75, 0.5, 0.25, 0.0]):
        c = Canvas(16, 16)
        level = bottom + 1 - (bottom - top + 1) * fill
        for x, y in mask:
            filled = y >= level
            col = hexc("e43b44") if filled else hexc("3b2233")
            if filled and y >= bottom - 2:
                col = hexc("a22633")
            c.put(x + 1, y + 2, col)
        if fill > 0.6:
            for x, y in [(3, 2), (4, 2), (3, 3)]:
                c.put(x + 1, y + 2, hexc("ffb3b8"))
        c.outline()
        frames.append(c)
    save(sheet(frames), OBJECTS, "heart.png")


def thorn_spikes() -> None:
    frames = []
    for f in range(4):
        c = Canvas(64, 32)
        sway = [0, 1, 0, -1][f]
        c.ellipse(32, 30, 31, 7, hexc("2f5a35"))
        c.ellipse(32, 29, 27, 5, hexc("3f7a43"))
        for i, x in enumerate(range(6, 60, 7)):
            h = 14 + (i * 5) % 9
            tip = (x + sway * (1 if i % 2 else -1), 30 - h)
            c.triangle((x - 4, 29), (x + 4, 29), tip, hexc("d9cfae"))
            c.line(x, 28, tip[0], tip[1] + 2, hexc("f4ecd5"))
            c.put(tip[0], tip[1], hexc("b5432f"))
        for x in range(3, 62, 5):
            c.put(x, 26 + (x % 3), hexc("5fa35a"))
        c.outline()
        frames.append(c)
    save(sheet(frames), OBJECTS, "thorn-spikes.png")


def mossy_log() -> None:
    c = Canvas(128, 32)
    c.rect(6, 8, 121, 27, hexc("7a4a28"))
    for y in range(9, 27, 4):
        for x in range(8, 120):
            if (x * 7 + y * 3) % 23 < 9:
                c.put(x, y, hexc("5e371d"))
    c.rect(6, 24, 121, 27, hexc("5a321a"))
    c.ellipse(6, 17.5, 5, 10, hexc("c99a62"))
    c.ellipse(6, 17.5, 3, 6, hexc("a67546"))
    c.ellipse(6, 17.5, 1.2, 2.5, hexc("7a4a28"))
    c.ellipse(121, 17.5, 5, 10, hexc("6a3e21"))
    for x in range(4, 124):
        top = 6 + int(2 * math.sin(x * 0.4)) + (1 if x % 5 == 0 else 0)
        for y in range(top, 10):
            c.put(x, y, hexc("4f9a49") if y < 9 else hexc("356f36"))
        if x % 9 == 0:
            c.put(x, top - 1, hexc("8fd16f"))
    for x in (30, 62, 95):
        c.rect(x, 10, x + 1, 13 + x % 3, hexc("356f36"))
    c.outline()
    save(c.img, OBJECTS, "mossy-log.png")


def floating_platform() -> None:
    c = Canvas(96, 32)
    for x in range(2, 94):
        depth = 14 + int(4 * math.sin(x * 0.21)) + (x % 7 == 0)
        for y in range(8, 8 + depth):
            shade = "7c8078" if (x // 8 + y // 5) % 2 else "6b6f68"
            if y > 8 + depth - 4:
                shade = "4f534d"
            c.put(x, y, hexc(shade))
    for x in range(1, 95):
        top = 4 + (1 if (x // 3) % 3 == 0 else 0)
        for y in range(top, 11):
            c.put(x, y, hexc("62b14f") if y < 8 else hexc("3e7f3a"))
        if x % 6 == 0:
            c.put(x, top - 1, hexc("9be07a"))
    for x in (14, 40, 71):
        for y in range(20, 30):
            c.put(x + (y % 3 == 0), y, hexc("3e7f3a"))
    c.outline()
    save(c.img, OBJECTS, "floating-platform.png")


def boulder() -> None:
    c = Canvas(48, 40)
    c.ellipse(24, 24, 21, 15, hexc("6d7469"))
    c.ellipse(21, 21, 16, 11, hexc("858d80"))
    c.ellipse(17, 17, 7, 5, hexc("a4ad9d"))
    c.line(28, 15, 33, 24, hexc("4c5249"))
    c.line(33, 24, 30, 31, hexc("4c5249"))
    for x in range(6, 42):
        top = 9 + int(abs(x - 24) * 0.45) + (1 if x % 4 == 0 else 0)
        if 9 <= top <= 18:
            for y in range(top, top + 3):
                c.put(x, y, hexc("4f9a49"))
    c.outline()
    save(c.img, OBJECTS, "boulder.png")


def dumbbell() -> None:
    frames = []
    for f in range(8):
        c = Canvas(32, 32)
        sx = math.cos(f / 8 * math.tau)
        w = max(1.5, abs(sx) * 11)
        c.rect(int(16 - w), 15, int(16 + w), 17, hexc("b9b9b9"))
        for side in (-1, 1):
            x = 16 + side * w
            c.rect(int(x - 3), 8, int(x + 3), 24, hexc("e0a526"))
            c.rect(int(x - 2), 9, int(x - 1), 22, hexc("ffe17a"))
        if f in (0, 4):
            c.put(9, 7, hexc("ffffff"))
            c.put(23, 25, hexc("ffffff"))
        c.outline(hexc("5a3a00"))
        frames.append(c)
    save(sheet(frames), OBJECTS, "golden-dumbbell.png")


def signpost() -> None:
    c = Canvas(48, 48)
    c.rect(21, 18, 26, 46, hexc("6e4325"))
    c.rect(22, 18, 23, 46, hexc("8f5a32"))
    c.rect(5, 6, 40, 22, hexc("b07a45"))
    c.triangle((40, 4), (40, 24), (46, 14), hexc("b07a45"))
    for y in (10, 15, 19):
        c.line(7, y, 38, y, hexc("8f5a32"))
    # little flexed-arm glyph pointing the way
    c.rect(13, 10, 22, 13, hexc("2b1a10"))
    c.rect(19, 7, 22, 12, hexc("2b1a10"))
    c.ellipse(21, 8, 2.5, 2.5, hexc("2b1a10"))
    c.rect(26, 12, 34, 14, hexc("2b1a10"))
    c.triangle((34, 9), (34, 17), (38, 13), hexc("2b1a10"))
    c.outline()
    save(c.img, OBJECTS, "signpost.png")


def bushes() -> None:
    frames = []
    palettes = [("3d7f3e", "5aa24f", "8ed16b"), ("2f6b3f", "45905a", "79c07f"),
                ("23503a", "336b4c", "5d9a6d")]
    for i, (dark, mid, light) in enumerate(palettes):
        c = Canvas(96, 48)
        rng = random.Random(i + 11)
        for _ in range(9):
            x = rng.uniform(14, 82)
            y = rng.uniform(24, 36)
            r = rng.uniform(10, 16)
            c.ellipse(x, y, r, r * 0.85, hexc(dark))
        for _ in range(8):
            x = rng.uniform(16, 80)
            y = rng.uniform(20, 32)
            r = rng.uniform(6, 11)
            c.ellipse(x, y, r, r * 0.8, hexc(mid))
        for _ in range(14):
            c.ellipse(rng.uniform(16, 80), rng.uniform(16, 30), 2, 1.5, hexc(light))
        c.rect(4, 44, 91, 47, CLEAR)
        if i == 0:
            for x, y in ((30, 24), (60, 30), (70, 20)):
                c.ellipse(x, y, 2, 2, hexc("e5484d"))
        c.outline()
        frames.append(c)
    save(sheet(frames), OBJECTS, "bushes.png")


def hanging_vine() -> None:
    c = Canvas(32, 128)
    for strand, (x0, length) in enumerate([(8, 120), (16, 90), (24, 110)]):
        for y in range(length):
            x = x0 + math.sin(y * 0.08 + strand) * 2.5
            c.put(x, y, hexc("2f6b3f"))
            c.put(x + 1, y, hexc("3f8a4f"))
            if y % 9 == strand * 2:
                side = 1 if (y // 9) % 2 else -1
                c.ellipse(x + side * 3, y, 2.5, 1.5, hexc("5aa24f"))
    c.outline()
    save(c.img, OBJECTS, "hanging-vine.png")


def mushroom_sign() -> None:
    """A 'NO MUSHROOMS' gag sign: crossed-out mushroom (no franchise art)."""
    c = Canvas(48, 56)
    c.rect(21, 30, 26, 55, hexc("6e4325"))
    c.ellipse(24, 18, 17, 17, hexc("f2eee2"))
    c.ellipse(24, 18, 14, 14, hexc("ffffff"))
    # generic toadstool doodle
    c.ellipse(24, 16, 8, 5, hexc("8c6bd1"))
    c.put(21, 14, hexc("ffffff"))
    c.put(27, 15, hexc("ffffff"))
    c.rect(22, 20, 26, 25, hexc("efe2c3"))
    for i in range(-11, 12):
        c.rect(24 + i, 18 + i, 25 + i, 19 + i, hexc("d8343c"))
    for ang in range(0, 360, 4):
        r = math.radians(ang)
        for rr in (15, 16):
            c.put(24 + math.cos(r) * rr, 18 + math.sin(r) * rr, hexc("d8343c"))
    c.outline()
    save(c.img, OBJECTS, "no-mushroom-sign.png")


# ---------------------------------------------------------- level 2: mountain ---

def ice_spikes() -> None:
    """Hazard for the mountain levels: a shimmering cluster of ice shards."""
    frames = []
    for f in range(4):
        c = Canvas(64, 32)
        c.ellipse(32, 30, 31, 6, hexc("5d6b7a"))
        c.ellipse(32, 29, 27, 4, hexc("e8f2fa"))
        for i, x in enumerate(range(5, 62, 7)):
            h = 13 + (i * 7) % 11
            tip = (x + (1 if i % 2 else -1), 30 - h)
            c.triangle((x - 4, 29), (x + 4, 29), tip, hexc("8fd3f4"))
            c.triangle((x - 1, 29), (x + 3, 29), tip, hexc("c8ecff"))
            # glint walks along the shards
            if i % 4 == f:
                c.line(x, 26, tip[0], tip[1] + 2, hexc("ffffff"))
                c.put(tip[0], tip[1] - 1, hexc("ffffff"))
        c.outline(hexc("1d3550"))
        frames.append(c)
    save(sheet(frames), OBJECTS, "ice-spikes.png")


def _ledge(name: str, top: str, top_dark: str, rock: tuple[str, str, str]) -> None:
    c = Canvas(96, 32)
    light, mid, dark = rock
    for x in range(3, 93):
        depth = 13 + int(5 * math.sin(x * 0.17)) + (x % 9 == 0)
        for y in range(9, 9 + depth):
            shade = mid if ((x // 6) + (y // 4)) % 3 else light
            if y > 9 + depth - 4:
                shade = dark
            c.put(x, y, hexc(shade))
        if x % 11 == 0:
            c.line(x, 11, x + 3, 9 + depth - 3, hexc(dark))
    for x in range(1, 95):
        cap = 4 + (1 if (x // 4) % 3 == 0 else 0)
        for y in range(cap, 11):
            c.put(x, y, hexc(top) if y < 9 else hexc(top_dark))
        if x % 7 == 0:  # drips / tufts hanging over the edge
            c.rect(x, 11, x, 12 + x % 3, hexc(top_dark))
    c.outline()
    save(c.img, OBJECTS, name)


def rock_ledge() -> None:
    _ledge("rock-ledge.png", "c9a36a", "9c7a4c", ("a08f80", "857668", "5c5048"))


def snow_ledge() -> None:
    _ledge("snow-ledge.png", "f4f8ff", "b9cde4", ("8d8f9e", "70727f", "4b4c57"))


def pines() -> None:
    """Two pine trees: frame 0 green (mid mountain), frame 1 snow-covered (summit)."""
    frames = []
    for snowy in (False, True):
        c = Canvas(64, 112)
        c.rect(29, 88, 34, 111, hexc("5a3a22"))
        c.rect(30, 88, 31, 111, hexc("7a5232"))
        for tier, (y, half) in enumerate([(14, 10), (30, 16), (48, 22), (66, 27)]):
            c.triangle((32 - half, y + 26), (32 + half, y + 26), (32, y), hexc("24553a"))
            c.triangle((32 - half + 4, y + 24), (32 + 2, y + 24), (32, y + 4), hexc("35704a"))
            if snowy:
                for x in range(32 - half, 32 + half + 1):
                    edge = y + 26 - int(abs(x - 32) * 0.15)
                    c.put(x, edge - 1, hexc("f4f8ff"))
                    if x % 3:
                        c.put(x, edge - 2, hexc("dfe9f7"))
                c.triangle((32 - 5, y + 9), (32 + 5, y + 9), (32, y), hexc("f4f8ff"))
        c.outline()
        frames.append(c)
    save(sheet(frames), OBJECTS, "pine-trees.png")


def snow_boulder() -> None:
    c = Canvas(48, 40)
    c.ellipse(24, 25, 21, 14, hexc("6f7282"))
    c.ellipse(21, 23, 16, 10, hexc("8b8e9e"))
    c.line(29, 18, 34, 27, hexc("4b4c57"))
    c.line(34, 27, 31, 33, hexc("4b4c57"))
    for x in range(5, 44):
        top = 11 + int(abs(x - 23) * 0.42)
        for y in range(top, top + 4 - (x % 5 == 0)):
            c.put(x, y, hexc("f4f8ff") if y < top + 2 else hexc("c9d8ec"))
    c.outline()
    save(c.img, OBJECTS, "snow-boulder.png")


def summit_flag() -> None:
    """A tattered flag on a pole, waving: planted at the summit boss arena."""
    frames = []
    for f in range(4):
        c = Canvas(48, 80)
        c.rect(6, 6, 8, 79, hexc("8a6a46"))
        c.put(7, 4, hexc("ffd34a"))
        c.ellipse(7, 5, 2, 2, hexc("ffd34a"))
        for x in range(9, 44):
            wave = math.sin(x * 0.28 - f * 1.6) * 2.5 * (x - 9) / 34
            top = 8 + wave
            bottom = 30 + wave - (3 if x > 38 and (x + f) % 3 == 0 else 0)
            for y in range(int(top), int(bottom)):
                band = hexc("d8343c") if y < top + 7 or y > bottom - 7 else hexc("f4ecd5")
                c.put(x, y, band)
        # a flexed-arm emblem in the middle band
        c.rect(20, 17, 27, 19, hexc("2b1a10"))
        c.rect(25, 14, 27, 18, hexc("2b1a10"))
        c.ellipse(26, 14, 1.6, 1.6, hexc("2b1a10"))
        c.outline()
        frames.append(c)
    save(sheet(frames), OBJECTS, "summit-flag.png")


def snowflake() -> None:
    c = Canvas(8, 8)
    for x, y in ((3, 0), (3, 1), (3, 2), (3, 4), (3, 5), (3, 6), (0, 3), (1, 3), (2, 3), (4, 3), (5, 3), (6, 3),
                 (1, 1), (5, 1), (1, 5), (5, 5)):
        c.put(x, y, hexc("ffffff"))
    c.put(3, 3, hexc("cfe9ff"))
    save(c.img, OBJECTS, "snowflake.png")


def meat() -> None:
    """Mountain food pickup: a roasted drumstick that bobs and steams."""
    frames = []
    for f in range(4):
        c = Canvas(32, 32)
        bob = [0, -1, -2, -1][f]
        c.rect(5, 19 + bob, 13, 22 + bob, hexc("efe2c3"))
        c.ellipse(5, 18 + bob, 2.5, 2.5, hexc("f8f1df"))
        c.ellipse(5, 23 + bob, 2.5, 2.5, hexc("f8f1df"))
        c.ellipse(19, 17 + bob, 10, 8, hexc("9a4a22"))
        c.ellipse(18, 15 + bob, 7, 5, hexc("c26a32"))
        c.ellipse(16, 13 + bob, 3, 2, hexc("e8a160"))
        for i in range(3):
            y = 7 - ((f + i * 2) % 6) + bob
            c.put(17 + i * 4, y, hexc("ffffff", 170))
        c.outline()
        frames.append(c)
    save(sheet(frames), OBJECTS, "mountain-meat.png")


def main() -> None:
    vapor()
    hit_spark()
    dust_puff()
    stun_stars()
    boss_shockwave()
    heart()
    thorn_spikes()
    mossy_log()
    floating_platform()
    boulder()
    dumbbell()
    signpost()
    bushes()
    hanging_vine()
    mushroom_sign()
    ice_spikes()
    rock_ledge()
    snow_ledge()
    pines()
    snow_boulder()
    summit_flag()
    snowflake()
    meat()


if __name__ == "__main__":
    main()
