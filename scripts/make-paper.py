#!/usr/bin/env python3
"""Draws the torn black paper the site's text stands on.

    python scripts/make-paper.py

static/img/paper-torn.webp   the ragged edge with its shadow, a frame around nothing. paper.css cuts it into nine
                             pieces and repeats the sides, so it fits a page of any size. Each side ends where it
                             starts, so the repeats don't show.
static/img/paper-grain.webp  the black of the paper, a tile that fills the frame.
static/img/paper-scrap.webp  the same edge with a smaller tear, for the labels in the footer.
static/img/paper-scrap-x.webp, -y.webp, -xy.webp  the same scrap for the ones paper.css turns over, so their light comes
                             from the top left too.
static/img/paper-scrap-red.webp  the same scrap in red, for the coffee label under the mouse.
static/img/paper-scrap-on.webp   the same scrap with a wider light edge, for the app, script and site on show.

The paper is raised: its torn edge is light at the top and the left, and dark at the bottom and the right. Only the one
on show is light all around.

Twice the size it is shown at, for sharp screens. Run by hand after a change here. Needs numpy and Pillow.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

OUT = Path(__file__).resolve().parents[1] / "static" / "img"
SCALE = 2                    # pixels of the picture for one on the page
FACE, FIBER = 22, (150, 143, 131)
DARK = .55                   # how much black is on the dark edges
LEFT, BOTTOM, RIGHT, TOP = range(4)     # the order in which frame() draws the sides
random = np.random.default_rng(12)

# Sizes on the page. shadow: the room outside the paper. band: the paper's part of the frame. side: how long a side runs
# before it repeats. tear and core: how far the edge and the lighter strip along it reach, and how they wander.
SHEET = dict(shadow=20, band=24, side=560, blur=5, drop=4,
             tear=(3.2, (9, 1.3), (31, 1.3), (97, .9), (283, .45)), core=(2.1, (7, 1.3), (23, 1.5), (83, 1.0), (307, .5)))
SCRAP = dict(shadow=12, band=10, side=240, blur=3, drop=2,
             tear=(1.9, (5, .7), (19, .8), (53, .6), (140, .3)), core=(1.7, (5, .7), (15, .9), (47, .7), (130, .3)))
GROW = 6                     # the one on show: this much more of the lighter strip, all of it outward. paper.css has the same number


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


def frame(kind: dict, front=(FACE,) * 3, torn=FIBER, grow=0, light=(LEFT, TOP)) -> Image.Image:
    fine = SCALE * 2         # drawn twice as big and shrunk, for smooth edges
    margin, band, side = kind["shadow"] * fine, (kind["band"] + grow) * fine, kind["side"] * fine
    size = 2 * (margin + band) + side
    along = (np.arange(size) - margin - band) % side
    across = np.arange(size)
    outer = np.ones((size, size), bool)
    inner = np.ones((size, size), bool)
    depth = {True: np.full((size, size), np.inf), False: np.full((size, size), np.inf)}      # how far in from a light and from a dark side
    for turn in range(4):
        tear = kind["tear"][0] + ragged(side, kind["tear"][1:])
        # Where the black top layer came off, the lighter core shows: here wide, there hardly at all
        core = np.clip(kind["core"][0] + ragged(side, kind["core"][1:]), .5, None) + grow
        edge = margin + np.clip(tear, 0, None)[along] * fine
        outer &= np.rot90(across[None, :] >= edge[:, None], turn)
        inner &= np.rot90(across[None, :] >= (edge + core[along] * fine)[:, None], turn)
        depth[turn in light] = np.minimum(depth[turn in light], np.rot90(across[None, :] - edge[:, None], turn))

    def shrink(mask: np.ndarray) -> np.ndarray:
        small = size // 2
        return np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).resize((small, small), Image.Resampling.BOX), float) / 255

    outer_a, inner_a, light_a = shrink(outer), shrink(inner), shrink(depth[True] <= depth[False])[..., None]
    small = size // 2
    texture = grain(small, small)
    fiber = (np.array(torn)[None, None, :] + texture[..., None] * 5) * light_a + np.array(front)[None, None, :] * (1 - DARK) * (1 - light_a)
    face = np.array(front)[None, None, :] + texture[..., None]
    paper = fiber * (1 - inner_a[..., None]) + face * inner_a[..., None]
    shape = Image.fromarray((outer_a * 255).astype(np.uint8))
    shadow = np.roll(np.asarray(shape.filter(ImageFilter.GaussianBlur(kind["blur"] * SCALE)), float) / 255, kind["drop"] * SCALE, axis=0) * .6
    alpha = outer_a + shadow * (1 - outer_a)
    color = paper * (outer_a / np.maximum(alpha, 1e-6))[..., None]
    hollow = (kind["shadow"] + kind["band"] + grow) * SCALE
    alpha[hollow:-hollow, hollow:-hollow] = 0        # the grain tile fills this
    return Image.fromarray(np.dstack([np.clip(color, 0, 255), alpha * 255]).round().astype(np.uint8), "RGBA")


if __name__ == "__main__":
    frame(SHEET).save(OUT / "paper-torn.webp", quality=82, alpha_quality=90, method=6)
    tile = np.clip(FACE + grain(512, 512), 0, 255).round().astype(np.uint8)
    Image.fromarray(tile).convert("RGB").save(OUT / "paper-grain.webp", quality=70, method=6)
    before = random.bit_generator.state
    for turned, light in (("", (LEFT, TOP)), ("-x", (RIGHT, TOP)), ("-y", (LEFT, BOTTOM)), ("-xy", (RIGHT, BOTTOM))):
        random.bit_generator.state = before      # the same tear again
        frame(SCRAP, light=light).save(OUT / f"paper-scrap{turned}.webp", quality=82, alpha_quality=90, method=6)
    random.bit_generator.state = before
    frame(SCRAP, (232, 80, 95), (250, 205, 205)).save(OUT / "paper-scrap-red.webp", quality=82, alpha_quality=90, method=6)
    random.bit_generator.state = before
    frame(SCRAP, grow=GROW, light=(LEFT, BOTTOM, RIGHT, TOP)).save(OUT / "paper-scrap-on.webp", quality=82, alpha_quality=90, method=6)
    for name in ("paper-torn.webp", "paper-grain.webp", "paper-scrap.webp", "paper-scrap-x.webp", "paper-scrap-y.webp", "paper-scrap-xy.webp", "paper-scrap-red.webp", "paper-scrap-on.webp"):
        with Image.open(OUT / name) as picture:
            print(name, picture.size, f"{(OUT / name).stat().st_size / 1024:.0f} KB")
