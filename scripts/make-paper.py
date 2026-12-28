#!/usr/bin/env python3
"""Draws the torn black paper the site's text stands on.

    python scripts/make-paper.py

static/img/paper-torn.webp   the ragged edge with its shadow, a frame around nothing. paper.css cuts it into nine
                             pieces and repeats the sides, so it fits a page of any size. Each side ends where it
                             starts, so the repeats don't show.
static/img/paper-grain.webp  the black of the paper, a tile that fills the frame.

Twice the size it is shown at, for sharp screens. Run by hand after a change here. Needs numpy and Pillow.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

OUT = Path(__file__).resolve().parents[1] / "static" / "img"
SCALE = 2                    # pixels of the picture for one on the page
SHADOW, BAND = 20, 24        # on the page: room for the shadow outside the paper, and the paper's part of the frame
SIDE = 560                   # on the page: how long a side runs before it repeats
FACE, FIBER = 22, (150, 143, 131)
random = np.random.default_rng(12)


def ragged(period: int, waves: tuple[tuple[int, float], ...]) -> np.ndarray:
    """A line that wanders, and comes back to where it started after `period` pixels."""
    line = np.zeros(period)
    at = np.arange(period) / period
    for count, height in waves:
        points = random.uniform(-1, 1, count)
        line += height * np.interp(at * count, np.arange(count + 1), np.append(points, points[0]))
    return line


def grain(height: int, width: int) -> np.ndarray:
    """Paper that tiles: noise blurred in the frequency domain, which wraps around."""
    fy, fx = np.meshgrid(np.fft.fftfreq(height), np.fft.fftfreq(width), indexing="ij")
    result = np.zeros((height, width))
    for blur, strength in ((.7, 2.6), (2.2, 1.5)):
        soft = np.fft.ifft2(np.fft.fft2(random.normal(size=(height, width))) * np.exp(-2 * (np.pi * blur) ** 2 * (fx ** 2 + fy ** 2))).real
        result += strength * soft / soft.std()
    return result


def frame() -> Image.Image:
    fine = SCALE * 2         # drawn twice as big and shrunk, for smooth edges
    margin, band, side = SHADOW * fine, BAND * fine, SIDE * fine
    size = 2 * (margin + band) + side
    along = (np.arange(size) - margin - band) % side
    across = np.arange(size)
    outer = np.ones((size, size), bool)
    inner = np.ones((size, size), bool)
    for turn in range(4):
        tear = 3.2 + ragged(side, ((9, 1.3), (31, 1.3), (97, .9), (283, .45)))
        # Where the black top layer came off, the lighter core shows: here wide, there hardly at all
        core = np.clip(2.1 + ragged(side, ((7, 1.3), (23, 1.5), (83, 1.0), (307, .5))), .5, None)
        edge = margin + np.clip(tear, 0, None)[along] * fine
        outer &= np.rot90(across[None, :] >= edge[:, None], turn)
        inner &= np.rot90(across[None, :] >= (edge + core[along] * fine)[:, None], turn)

    def shrink(mask: np.ndarray) -> np.ndarray:
        small = size // 2
        return np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).resize((small, small), Image.Resampling.BOX), float) / 255

    outer_a, inner_a = shrink(outer), shrink(inner)
    small = size // 2
    texture = grain(small, small)
    fiber = np.array(FIBER)[None, None, :] + texture[..., None] * 5
    face = (FACE + texture)[..., None] * np.ones(3)
    paper = fiber * (1 - inner_a[..., None]) + face * inner_a[..., None]
    shape = Image.fromarray((outer_a * 255).astype(np.uint8))
    shadow = np.roll(np.asarray(shape.filter(ImageFilter.GaussianBlur(5 * SCALE)), float) / 255, 4 * SCALE, axis=0) * .6
    alpha = outer_a + shadow * (1 - outer_a)
    color = paper * (outer_a / np.maximum(alpha, 1e-6))[..., None]
    hollow = (SHADOW + BAND) * SCALE
    alpha[hollow:-hollow, hollow:-hollow] = 0        # the grain tile fills this
    return Image.fromarray(np.dstack([np.clip(color, 0, 255), alpha * 255]).round().astype(np.uint8), "RGBA")


if __name__ == "__main__":
    frame().save(OUT / "paper-torn.webp", quality=82, alpha_quality=90, method=6)
    tile = np.clip(FACE + grain(512, 512), 0, 255).round().astype(np.uint8)
    Image.fromarray(tile).convert("RGB").save(OUT / "paper-grain.webp", quality=70, method=6)
    for name in ("paper-torn.webp", "paper-grain.webp"):
        with Image.open(OUT / name) as picture:
            print(name, picture.size, f"{(OUT / name).stat().st_size / 1024:.0f} KB")
