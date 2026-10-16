"""
Finishes the raw icon renders: crops each one to its shape, scales it to fill the frame and draws
a thick dark outline around it, so it reads clearly on a small card badge.

Run (from the project root, needs Pillow):
    python tools/blender/outline.py <raw_dir> <out_dir> [size]
"""
import os
import sys

from PIL import Image, ImageChops, ImageEnhance

RAW, OUT = sys.argv[1], sys.argv[2]
SIZE = int(sys.argv[3]) if len(sys.argv) > 3 else 256
THICK = max(3, SIZE // 56)
PAD = THICK + SIZE // 40
DARK = (10, 6, 8)


def disk(radius):
    return [
        (x, y)
        for x in range(-radius, radius + 1)
        for y in range(-radius, radius + 1)
        if x * x + y * y <= radius * radius + 1
    ]


def dilate(alpha, radius):
    grown = alpha.copy()
    for dx, dy in disk(radius):
        grown = ImageChops.lighter(grown, ImageChops.offset(alpha, dx, dy))
    return grown


os.makedirs(OUT, exist_ok=True)
for name in sorted(os.listdir(RAW)):
    if not name.endswith('.png'):
        continue
    image = Image.open(os.path.join(RAW, name)).convert('RGBA')
    box = image.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    shape = image.crop(box)
    scale = min((SIZE - 2 * PAD) / shape.width, (SIZE - 2 * PAD) / shape.height)
    shape = shape.resize((max(1, round(shape.width * scale)), max(1, round(shape.height * scale))), Image.LANCZOS)
    rgb = ImageEnhance.Color(shape.convert('RGB')).enhance(1.12)
    shape = Image.merge('RGBA', (*rgb.split(), shape.getchannel('A')))
    canvas = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    canvas.paste(shape, ((SIZE - shape.width) // 2, (SIZE - shape.height) // 2))
    ring = Image.new('RGBA', (SIZE, SIZE), DARK + (0,))
    ring.putalpha(dilate(canvas.getchannel('A'), THICK))
    Image.alpha_composite(ring, canvas).save(os.path.join(OUT, name))
    print('FINISHED', name)
