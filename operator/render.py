from argparse import ArgumentParser
from pathlib import Path
from random import Random
from shutil import copyfile

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps


OUT = Path(__file__).resolve().parent
ART = OUT.parent / 'art'
LANCZOS = Image.Resampling.LANCZOS
TILES = {
    'portrait': ((408, 546), (0.11, 0.5), (0.024, 0.075, 0.927), (0.5, 0.815, 0.865)),
    'landscape': ((640, 360), (0.5, 0.5), (0.026, 0.027, 0.467), (0.707, 0.579, 0.482)),
    'square': ((640, 640), (0.88, 0.5), (0.060, 0.062, 0.861), (0.5, 0.816, 0.850)),
}
FILES = {
    **{f'jadefang-{name}.png': ('PNG', size, 'RGB') for name, (size, *_) in TILES.items()},
    'dungeon.webp': ('WEBP', (1376, 768), 'RGB'),
    'dragon.png': ('PNG', (729, 908), 'RGBA'),
    'wordmark.png': ('PNG', (1800, 310), 'RGBA'),
    'jade-scale.png': ('PNG', (256, 256), 'RGBA'),
}


def rgb(data):
    return Image.fromarray(np.uint8(np.clip(data, 0, 255) + 0.5))


def grade(image):
    pixels = np.asarray(image, dtype=np.float32) / 255
    lift = np.power(pixels, 0.79) * 255
    luma = lift @ [0.2126, 0.7152, 0.0722]
    return rgb(luma[:, :, None] + 1.14 * (lift - luma[:, :, None]) + [2, 4, 3])


def coords(size):
    yy, xx = np.ogrid[0:size[1], 0:size[0]]
    return xx / size[0], yy / size[1]


def halo(x, y, cx, cy, rx, ry):
    return np.exp(-2 * (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2))


def screen(pixels, color, amount):
    return pixels + (1 - pixels / 255) * np.asarray(color) * amount[:, :, None]


def scaled(image, width):
    return image.convert('RGBa').resize((width, round(image.height * width / image.width)), LANCZOS).convert('RGBA')


def rgba(color, mask):
    fill = Image.new('RGBA', mask.size, color)
    fill.putalpha(mask)
    return fill


def stamp(destination, foreground, at):
    destination.alpha_composite(foreground, at)


def motes(size, name, count, seed):
    w, h = size
    rng = Random(seed)
    colors = [(255, 204, 116), (242, 145, 73), (255, 240, 174), (179, 245, 220)]
    sparks = Image.new('RGBA', size)
    draw = ImageDraw.Draw(sparks)
    for i in range(count):
        x = rng.uniform(0.017, 0.983)
        y = rng.uniform(0.16, 1.01)
        if name == 'landscape' and x > 0.47 and 0.46 < y < 0.69:
            continue
        if name != 'landscape' and 0.10 < x < 0.90 and 0.72 < y < 0.89:
            continue
        x, y = x * w, y * h
        radius = (rng.uniform(0.4, 1.55) if i % 11 else rng.uniform(1.6, 2.2)) * h / 546
        tint = colors[rng.randrange(len(colors))] + (rng.randrange(56, 167),)
        dx = radius * rng.uniform(0.2, 1.4)
        draw.ellipse((x - radius, y - dx, x + radius, y + dx), fill=tint)
    return sparks


def compose(name, hall, dragon, logo):
    size, crop, subject, title = TILES[name]
    w0, h0 = size
    w, h = w0 * 2, h0 * 2
    x, y = coords((w, h))
    a = np.asarray(ImageOps.fit(hall, (w, h), method=LANCZOS, centering=crop), dtype=np.float32)
    cx = 0.42 if name == 'landscape' else 0.45
    a = screen(a, (73, 196, 146), 0.45 * halo(x, y, cx, 0.39, 0.61, 0.59))
    a = screen(a, (236, 128, 52), 0.26 * (halo(x, y, 0.07, 0.81, 0.31, 0.46) + halo(x, y, 0.95, 0.74, 0.35, 0.49)))
    scene = rgb(a).convert('RGBA')
    stamp(scene, motes(scene.size, name, 58, 43), (0, 0))
    dx, dy, dw = subject
    wyrm = scaled(dragon, round(dw * w))
    pos = (round(dx * w), round(dy * h))
    cut = wyrm.getchannel('A')
    if pos[1] + wyrm.height < h:
        ramp = np.linspace(0, 1, wyrm.height).reshape((-1, 1))
        falloff = np.clip((1 - ramp) / 0.18, 0, 1) ** 0.83
        cut = Image.fromarray(np.uint8(np.asarray(cut) * falloff + 0.5))
        wyrm.putalpha(cut)
    silhouette = Image.new('L', scene.size)
    silhouette.paste(cut, pos)
    shadow = silhouette.filter(ImageFilter.GaussianBlur(h * 0.018)).point(lambda p: round(p * 0.62))
    stamp(scene, rgba((3, 27, 24), shadow), (0, round(h * 0.01)))
    rim = silhouette.filter(ImageFilter.GaussianBlur(h * 0.009)).point(lambda p: round(p * 0.44))
    stamp(scene, rgba((142, 217, 154), rim), (0, 0))
    stamp(scene, wyrm, pos)

    tx, ty, tw = title
    if name != 'landscape':
        strength = np.clip((y - 0.552) / 0.28, 0, 1) ** 1.35
        strength = strength * np.clip(1 - 1.5 * (y - 0.86), 0, 1)
        alpha = strength * (0.65 + 0.35 * np.exp(-3.5 * (x - 0.5) ** 2)) * 0.88
    else:
        alpha = 0.78 * halo(x, y, tx, ty, 0.51, 0.29)
    mist = Image.fromarray(np.uint8(np.clip(alpha * 255, 0, 255) + 0.5))
    stamp(scene, rgba((14, 45, 35), mist), (0, 0))
    stamp(scene, motes(scene.size, name, 32, 81), (0, 0))
    wordmark = scaled(logo, round(tw * w))
    pos = (round(tx * w - wordmark.width / 2), round(ty * h - wordmark.height / 2))
    cast = Image.new('L', scene.size)
    cast.paste(wordmark.getchannel('A'), pos)
    cast = cast.filter(ImageFilter.GaussianBlur(h * 0.008)).point(lambda value: round(value * 0.81))
    stamp(scene, rgba((11, 23, 17), cast), (0, round(h * 0.006)))
    stamp(scene, wordmark, pos)
    return scene.convert('RGB').resize((w0, h0), LANCZOS)


def build(rasters):
    with Image.open(ART / 'hall.webp') as source:
        hall = grade(source.convert('RGB'))
    hall.save(OUT / 'dungeon.webp', quality=94, method=6)
    with Image.open(rasters / 'jadefang.png') as source:
        dragon = source.crop(source.getchannel('A').getbbox())
    dragon.save(OUT / 'dragon.png', optimize=True)
    with Image.open(rasters / 'wordmark.png') as source:
        logo = source.crop(source.getchannel('A').getbbox())
        source.save(OUT / 'wordmark.png', optimize=True)
    copyfile(ART / 'wordmark.svg', OUT / 'wordmark.svg')
    with Image.open(ART / 'S.webp') as source:
        source.convert('RGBA').save(OUT / 'jade-scale.png', optimize=True)
    for name in TILES:
        compose(name, hall, dragon, logo).save(OUT / f'jadefang-{name}.png', optimize=True)


def verify():
    for name, expected in FILES.items():
        path = OUT / name
        with Image.open(path) as asset:
            actual = (asset.format, asset.size, asset.mode)
            if actual != expected or path.stat().st_size > 10_000_000:
                raise ValueError(f'{name}: expected {expected} and at most 10 MB; found {actual}')
            asset.load()
            if asset.mode == 'RGBA' and asset.getchannel('A').getextrema() != (0, 255):
                raise ValueError(f'{name}: missing either transparent or opaque pixels')
        print(f'{name}: {actual[0]} {actual[1][0]}x{actual[1][1]} {actual[2]} {path.stat().st_size} bytes')
    svg = OUT / 'wordmark.svg'
    if svg.read_bytes() != (ART / svg.name).read_bytes():
        raise ValueError('Wordmark SVG differs from the game source')
    print(f'{svg.name}: exact source copy, {svg.stat().st_size} bytes')


def main():
    parser = ArgumentParser()
    parser.add_argument('rasters', type=Path, nargs='?')
    parser.add_argument('--verify', action='store_true')
    args = parser.parse_args()
    if not args.verify:
        if not args.rasters:
            parser.error('specify the directory of rasterized inputs, or --verify')
        build(args.rasters)
    verify()


if __name__ == '__main__':
    main()
