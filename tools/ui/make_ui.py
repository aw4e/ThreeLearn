"""
Draws the pixel art frames the interface is built from: panels, buttons, slots, bars and tags.

Each frame is a small 9-slice drawn on a pixel grid and scaled up by whole numbers, so the CSS
`border-image` shows crisp pixels. Frames have a raised face with a light top and left rim and
a darker extruded side under them, which gives the interface its 2.5D look.

Run (from the project root, needs Pillow):
    python tools/ui/make_ui.py [out_dir]
"""
import os
import sys

from PIL import Image

OUT = sys.argv[1] if len(sys.argv) > 1 else 'src/assets/ui'
SCALE = 3
INK = '#140a07'


def rgb(value):
    value = value.lstrip('#')
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


def inset(x, y, w, h):
    """How far a pixel is inside a w x h box whose corners are cut in two pixel steps."""
    edge = min(x, y, w - 1 - x, h - 1 - y)
    corner = min(x + y, (w - 1 - x) + y, x + (h - 1 - y), (w - 1 - x) + (h - 1 - y)) - 2
    return min(edge, corner)


def frame(name, face, light, shade, side, depth=3, size=22, border=7, grain=None, inner=None):
    """
    face: fill of the top face, light and shade: the bevel on its rim, inner: the line inside it,
    side: color of the extruded side, depth: how many pixels it stands out, grain: a darker
    stripe color drawn every few rows.
    """
    width, height = size, size + depth
    top = size
    image = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    pixels = image.load()
    for y in range(height):
        for x in range(width):
            # the extruded side, the same outline moved down by the depth
            low = inset(x, y - depth, width, top) if y >= depth else -1
            if low >= 0:
                pixels[x, y] = rgb(INK) if low == 0 else rgb(side)
            d = inset(x, y, width, top) if y < top else -1
            if d < 0:
                continue
            if d == 0:
                pixels[x, y] = rgb(INK)
            elif d <= 2:
                nearest_top_left = min(x, y) <= min(width - 1 - x, top - 1 - y)
                pixels[x, y] = rgb(light if nearest_top_left else shade)
            elif d == 3 and inner:
                pixels[x, y] = rgb(inner)
            else:
                color = face
                if grain and (y - 4) % 4 == 0:
                    color = grain
                pixels[x, y] = rgb(color)
    big = image.resize((width * SCALE, height * SCALE), Image.NEAREST)
    big.save(os.path.join(OUT, name + '.png'))
    return {
        'top': border * SCALE,
        'side': border * SCALE,
        'bottom': (border + depth) * SCALE,
    }


os.makedirs(OUT, exist_ok=True)
slices = {}
slices['panel'] = frame('panel', '#2b1e15', '#d9b24a', '#8a6a22', '#5a4012', grain='#271a12', inner='#15100b')
slices['paper'] = frame('paper', '#ead9ad', '#fff0b8', '#a8823a', '#8a6a22', grain='#e2cf9f', inner='#c9b27a')
slices['button'] = frame('button', '#5a3f2a', '#9a7448', '#3e2a1a', '#2a1a10', grain='#523926', inner='#46301f')
slices['button-hover'] = frame('button-hover', '#71503a', '#c79a5a', '#4a3322', '#2a1a10', grain='#684a34', inner='#573c28')
slices['gold'] = frame('gold', '#e6b94a', '#fff0b8', '#a8782a', '#6a4a12', grain='#dcae40', inner='#d4a63c')
slices['gold-hover'] = frame('gold-hover', '#f2cc5e', '#ffffff', '#b8862e', '#6a4a12', grain='#ebc455', inner='#e2b84a')
slices['button-down'] = frame('button-down', '#46301f', '#7a5838', '#2e2016', '#2a1a10', depth=1, grain='#402b1c', inner='#3a2818')
slices['gold-down'] = frame('gold-down', '#d4a63c', '#f2d77a', '#8a6a22', '#6a4a12', depth=1, grain='#c99a34', inner='#c29632')
slices['slot'] = frame('slot', '#2a2630', '#8a8496', '#45404e', '#141118', depth=2, size=14, border=4)
slices['bar'] = frame('bar', '#0b0705', '#8a6a22', '#5a4012', '#2a1a08', depth=1, size=14, border=4)
slices['tag'] = frame('tag', '#6a4a18', '#d9b24a', '#3e2a0c', '#2a1a06', depth=1, size=14, border=4)
slices['red'] = frame('red', '#8a1f28', '#d9b24a', '#5a1219', '#3a0a10', depth=2, inner='#741a22')
for name, cut in slices.items():
    print(name, '{top} {side} {bottom} {side}'.format(**cut))
