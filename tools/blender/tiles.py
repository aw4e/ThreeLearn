"""
Seamless ground textures for the three stages.

Run (from the project root):
    blender -b -P tools/blender/tiles.py -- --out public/sprites

Every layer is periodic, so the tiles repeat without seams.
"""
import os
import sys

import bpy
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[argv.index('--out') + 1] if '--out' in argv else 'public/sprites')
os.makedirs(OUT, exist_ok=True)
N = 512
ONLY = set(argv[argv.index('--only') + 1].split(',')) if '--only' in argv else None


def hexrgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], dtype=np.float32)


def noise(rng, freq):
    """Smooth periodic value noise in 0..1."""
    grid = rng.random((freq, freq)).astype(np.float32)
    t = np.linspace(0, freq, N, endpoint=False)
    i0 = np.floor(t).astype(int)
    f = t - i0
    f = f * f * (3 - 2 * f)
    i1 = (i0 + 1) % freq
    a = grid[i0][:, i0] * (1 - f)[None, :] + grid[i0][:, i1] * f[None, :]
    b = grid[i1][:, i0] * (1 - f)[None, :] + grid[i1][:, i1] * f[None, :]
    return a * (1 - f)[:, None] + b * f[:, None]


def fbm(rng, base, octaves=4):
    total, amp, norm = 0, 1, 0
    for o in range(octaves):
        total = total + noise(rng, base * 2 ** o) * amp
        norm += amp
        amp *= 0.5
    return total / norm


def mix(a, b, t):
    return a * (1 - t[..., None]) + b * t[..., None]


def dots(img, rng, count, color, radius, wrap=True):
    ys, xs = np.mgrid[0:N, 0:N]
    for _ in range(count):
        cx, cy = rng.integers(0, N, 2)
        r = radius
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                mask = (xs - cx - ox) ** 2 + (ys - cy - oy) ** 2 <= r * r
                img[mask] = color


def strokes(img, rng, count, color, length, width=1):
    """Short strokes, wrapped around the edges."""
    for _ in range(count):
        x, y = rng.integers(0, N, 2)
        a = rng.random() * 6.283
        for s in range(length):
            px = int(x + np.cos(a) * s) % N
            py = int(y + np.sin(a) * s) % N
            for w in range(width):
                img[(py + w) % N, px] = color


def voronoi(rng, cells):
    pts = rng.random((cells, 2)) * N
    ys, xs = np.mgrid[0:N, 0:N]
    d = []
    for p in pts:
        dx = np.abs(xs - p[0])
        dy = np.abs(ys - p[1])
        dx = np.minimum(dx, N - dx)
        dy = np.minimum(dy, N - dy)
        d.append(np.sqrt(dx * dx + dy * dy))
    d = np.stack(d)
    order = np.sort(d, axis=0)
    return order[0], order[1], np.argmin(d, axis=0)


def meadow():
    rng = np.random.default_rng(1)
    base = mix(hexrgb('#2f5a2a'), hexrgb('#3f7233'), fbm(rng, 4))
    img = base.copy()
    dirt = np.clip((fbm(rng, 3) - 0.58) * 6, 0, 1)
    img = mix(img, mix(hexrgb('#6a5236'), hexrgb('#7a6040'), fbm(rng, 8)), dirt)
    strokes(img, rng, 520, hexrgb('#58a046'), 9, 2)
    strokes(img, rng, 260, hexrgb('#2a5524'), 7, 2)
    for color in ('#f6f3e4', '#f6d84a', '#c58fe8'):
        dots(img, rng, 10, hexrgb(color), 5)
        dots(img, rng, 10, hexrgb('#e8a63a'), 2)
    return img


def courtyard():
    rng = np.random.default_rng(2)
    f1, f2, cell = voronoi(rng, 28)
    shade = rng.random(28).astype(np.float32)
    stone = mix(hexrgb('#6e7076'), hexrgb('#92949a'), shade[cell])
    stone = mix(stone, stone * 0.86, fbm(rng, 10))
    crack = np.clip(1 - (f2 - f1) / 5.5, 0, 1)
    moss = np.clip((fbm(rng, 4) - 0.45) * 4, 0, 1) * crack
    img = mix(stone, hexrgb('#2a2c30'), crack * 0.85)
    img = mix(img, hexrgb('#4c7a3a'), moss * 0.8)
    strokes(img, rng, 500, hexrgb('#5c5e64'), 4, 1)
    return img


def graveyard():
    rng = np.random.default_rng(3)
    grass = mix(hexrgb('#4a3c48'), hexrgb('#5e4c52'), fbm(rng, 4))
    earth = mix(hexrgb('#3a2c2c'), hexrgb('#4a3838'), fbm(rng, 9))
    bare = np.clip((fbm(rng, 3) - 0.5) * 6, 0, 1)
    img = mix(grass, earth, bare)
    strokes(img, rng, 1500, hexrgb('#6e5a5c'), 5, 1)
    strokes(img, rng, 800, hexrgb('#2e2228'), 4, 1)
    for _ in range(7):
        x, y = rng.integers(0, N, 2)
        a = rng.random() * 3.14
        for s in range(-9, 10):
            for w in range(-1, 2):
                px = int(x + np.cos(a) * s - np.sin(a) * w) % N
                py = int(y + np.sin(a) * s + np.cos(a) * w) % N
                img[py, px] = hexrgb('#d8d2b8')
        for end in (-9, 9):
            dots_x, dots_y = int(x + np.cos(a) * end) % N, int(y + np.sin(a) * end) % N
            for ox in range(-2, 3):
                for oy in range(-2, 3):
                    if ox * ox + oy * oy <= 5:
                        img[(dots_y + oy) % N, (dots_x + ox) % N] = hexrgb('#d8d2b8')
    return img



def disc():
    ys, xs = np.mgrid[0:N, 0:N]
    return np.hypot(xs - N / 2 + 0.5, ys - N / 2 + 0.5) / (N / 2)


def band(r, lo, hi, soft=0.03):
    return np.clip((r - lo) / soft, 0, 1) * np.clip((hi - r) / soft, 0, 1)


def snow():
    rng = np.random.default_rng(4)
    base = mix(hexrgb('#dce8f2'), hexrgb('#f6fafd'), fbm(rng, 5))
    shade = np.clip((fbm(rng, 3) - 0.5) * 4, 0, 1)
    img = mix(base, mix(hexrgb('#9fb8d0'), hexrgb('#b8cde0'), fbm(rng, 8)), shade * 0.7)
    ice = np.clip((fbm(rng, 4) - 0.66) * 7, 0, 1)
    img = mix(img, mix(hexrgb('#8fcdf0'), hexrgb('#c0e8fa'), fbm(rng, 10)), ice * 0.8)
    strokes(img, rng, 700, hexrgb('#b4c8da'), 5, 1)
    dots(img, rng, 40, hexrgb('#ffffff'), 2)
    return img


def ember():
    rng = np.random.default_rng(5)
    f1, f2, cell = voronoi(rng, 22)
    rock = mix(hexrgb('#262022'), hexrgb('#3c3032'), fbm(rng, 8))
    shade = rng.random(22).astype(np.float32)
    rock = mix(rock, rock * 1.25, shade[cell])
    crack = np.clip(1 - (f2 - f1) / 7.0, 0, 1)
    heat = np.clip(crack ** 2.2, 0, 1) * np.clip(fbm(rng, 6) * 1.6, 0.3, 1)
    img = mix(rock, hexrgb('#ff6a1a'), heat)
    img = mix(img, hexrgb('#ffd27a'), np.clip((heat - 0.7) * 3, 0, 1))
    strokes(img, rng, 500, hexrgb('#4a3c3c'), 4, 1)
    dots(img, rng, 30, hexrgb('#ff8a2a'), 1)
    return img


def swamp():
    rng = np.random.default_rng(6)
    mud = mix(hexrgb('#3a3a22'), hexrgb('#4c4a2c'), fbm(rng, 5))
    water = np.clip((fbm(rng, 3) - 0.52) * 7, 0, 1)
    pool = mix(hexrgb('#2c4a3a'), hexrgb('#4a7a58'), fbm(rng, 9))
    img = mix(mud, pool, water)
    grass = np.clip((fbm(rng, 6) - 0.55) * 5, 0, 1) * (1 - water)
    img = mix(img, hexrgb('#5a7a34'), grass * 0.8)
    strokes(img, rng, 1100, hexrgb('#6e8a3c'), 5, 1)
    strokes(img, rng, 600, hexrgb('#262a16'), 4, 1)
    dots(img, rng, 18, hexrgb('#cfe890'), 2)
    return img


def keep():
    rng = np.random.default_rng(7)
    f1, f2, cell = voronoi(rng, 16)
    shade = rng.random(16).astype(np.float32)
    stone = mix(hexrgb('#241e30'), hexrgb('#3a3050'), shade[cell])
    stone = mix(stone, stone * 0.8, fbm(rng, 9))
    seam = np.clip(1 - (f2 - f1) / 4.5, 0, 1)
    img = mix(stone, hexrgb('#120e1a'), seam * 0.9)
    gold = np.clip(1 - np.abs((f2 - f1) - 6.5) / 1.4, 0, 1) * 0.55
    img = mix(img, hexrgb('#b08a3a'), gold)
    strokes(img, rng, 400, hexrgb('#4a3e62'), 4, 1)
    for _ in range(6):
        x, y = rng.integers(0, N, 2)
        dots(img, rng, 0, hexrgb('#b04dff'), 1)
        for ox in range(-3, 4):
            for oy in range(-3, 4):
                if abs(ox) + abs(oy) <= 3:
                    img[(y + oy) % N, (x + ox) % N] = hexrgb('#b04dff')
    return img


def fx_wave():
    r = disc()
    ring = band(r, 0.84, 0.99, 0.05)
    glow = np.clip(1 - np.abs(r - 0.92) / 0.2, 0, 1) * 0.35
    fill = np.clip(1 - r, 0, 1) ** 2 * 0.22
    alpha = np.clip(ring + glow + fill, 0, 1) * (r < 1)
    rgb = mix(np.broadcast_to(hexrgb('#4dd2ff'), (N, N, 3)).copy(), np.broadcast_to(hexrgb('#ffffff'), (N, N, 3)).copy(), ring)
    return rgb, alpha


def fx_glow():
    # A soft white ball with a hot centre, tinted by the game to the color of whatever it is
    r = disc()
    alpha = np.clip(1 - r, 0, 1) ** 1.6 * (r < 1)
    rgb = np.ones((N, N, 3))
    return rgb, alpha


def fx_oil():
    rng = np.random.default_rng(5)
    ys, xs = np.mgrid[0:N, 0:N]
    ang = np.arctan2(ys - N / 2, xs - N / 2)
    wobble = 0.08 * np.sin(ang * 5 + 1) + 0.05 * np.sin(ang * 9 + 2)
    r = disc() / (0.9 + wobble)
    body = np.clip((1 - r) / 0.12, 0, 1)
    heat = fbm(rng, 4, 3)
    base = mix(np.broadcast_to(hexrgb('#2a1608'), (N, N, 3)).copy(), np.broadcast_to(hexrgb('#e8641a'), (N, N, 3)).copy(), np.clip(heat * 1.4 - 0.2, 0, 1))
    rim = np.clip(1 - np.abs(r - 0.92) / 0.1, 0, 1)
    rgb = mix(base, np.broadcast_to(hexrgb('#ffb02a'), (N, N, 3)).copy(), rim * 0.8)
    return rgb, body * 0.9


def fx_strike():
    r = disc()
    ys, xs = np.mgrid[0:N, 0:N]
    cx, cy = np.abs(xs - N / 2), np.abs(ys - N / 2)
    cross = ((cx < 4) | (cy < 4)) & (r > 0.12) & (r < 1.0) & ~((r > 0.3) & (r < 0.6))
    alpha = np.clip(band(r, 0.9, 0.99, 0.02) + band(r, 0.5, 0.54, 0.02) * 0.8 + cross * 0.7 + np.clip(1 - r, 0, 1) * 0.14, 0, 1) * (r < 1)
    return np.broadcast_to(hexrgb('#ff4d4d'), (N, N, 3)).copy(), alpha

def fx_slash():
    """A crescent that opens to the left, so it sweeps out in front of whoever faces right."""
    ys, xs = np.mgrid[0:N, 0:N]
    x = (xs - N / 2) / (N / 2)
    y = (ys - N / 2) / (N / 2)
    outer = np.hypot(x, y)
    inner = np.hypot(x + 0.42, y)
    body = (outer < 0.96) & (inner > 0.92)
    # Brightest on the outer edge and fading towards the thin tips
    edge = np.clip((outer - 0.55) / 0.4, 0, 1)
    alpha = body * np.clip(0.35 + edge * 0.75, 0, 1)
    soft = np.clip((0.96 - outer) / 0.06, 0, 1) * np.clip((inner - 0.92) / 0.06, 0, 1)
    rgb = mix(np.broadcast_to(hexrgb('#8fd0ff'), (N, N, 3)).copy(), np.broadcast_to(hexrgb('#ffffff'), (N, N, 3)).copy(), edge)
    return rgb, alpha * soft


def fx_poison():
    rng = np.random.default_rng(9)
    ys, xs = np.mgrid[0:N, 0:N]
    ang = np.arctan2(ys - N / 2, xs - N / 2)
    wobble = 0.08 * np.sin(ang * 6 + 2) + 0.05 * np.sin(ang * 11 + 1)
    r = disc() / (0.9 + wobble)
    body = np.clip((1 - r) / 0.14, 0, 1)
    swirl = fbm(rng, 4, 3)
    base = mix(np.broadcast_to(hexrgb('#10240a'), (N, N, 3)).copy(), np.broadcast_to(hexrgb('#5fe03a'), (N, N, 3)).copy(), np.clip(swirl * 1.5 - 0.25, 0, 1))
    rim = np.clip(1 - np.abs(r - 0.92) / 0.1, 0, 1)
    rgb = mix(base, np.broadcast_to(hexrgb('#d2ff7a'), (N, N, 3)).copy(), rim * 0.7)
    return rgb, body * 0.85


def fx_trap():
    """A ring of iron with spikes pointing up out of it."""
    ys, xs = np.mgrid[0:N, 0:N]
    x = (xs - N / 2) / (N / 2)
    y = (ys - N / 2) / (N / 2)
    r = np.hypot(x, y)
    ang = np.arctan2(y, x)
    ring = band(r, 0.82, 0.94, 0.02)
    spikes = np.zeros((N, N), dtype=np.float32)
    for k in range(10):
        a = k * 2 * np.pi / 10
        da = np.abs(((ang - a + np.pi) % (2 * np.pi)) - np.pi)
        spikes = np.maximum(spikes, ((da < 0.16 * (1 - (r - 0.25) / 0.6)) & (r > 0.25) & (r < 0.85)).astype(np.float32))
    centre = np.clip(1 - r / 0.18, 0, 1)
    alpha = np.clip(ring + spikes * 0.9 + centre * 0.8 + np.clip(0.6 - r, 0, 1) * 0.15, 0, 1) * (r < 0.98)
    rgb = mix(np.broadcast_to(hexrgb('#6a6f78'), (N, N, 3)).copy(), np.broadcast_to(hexrgb('#d8dde4'), (N, N, 3)).copy(), np.clip(spikes + ring * 0.4, 0, 1))
    return rgb, alpha


def toon(rgb, levels=7, softness=0.3, boost=1.14):
    """Flattens the shading into soft bands, the way the 3D models are painted."""
    value = rgb.max(axis=2)
    steps = value * levels
    base = np.floor(steps)
    t = np.clip((steps - base - (0.5 - softness / 2)) / softness, 0, 1)
    banded = (base + t * t * (3 - 2 * t)) / levels
    out = rgb * (banded / np.maximum(value, 1e-4))[..., None]
    gray = out.mean(axis=2, keepdims=True)
    return np.clip(gray + (out - gray) * boost, 0, 1)


def save(name, rgb, alpha=None):
    if name.startswith('ground-'):
        rgb = toon(rgb)
    img = bpy.data.images.new(name, N, N, alpha=True)
    px = np.ones((N, N, 4), dtype=np.float32)
    if alpha is not None:
        px[..., 3] = np.clip(alpha, 0, 1)
    px[..., :3] = np.clip(rgb, 0, 1)
    img.pixels.foreach_set(px[::-1].ravel())
    img.filepath_raw = os.path.join(OUT, name + '.png')
    img.file_format = 'PNG'
    img.save()
    print('saved', name)


TILES = (
    ('ground-meadow', meadow),
    ('ground-courtyard', courtyard),
    ('ground-graveyard', graveyard),
    ('ground-snow', snow),
    ('ground-ember', ember),
    ('ground-swamp', swamp),
    ('ground-keep', keep),
    ('fx-wave', fx_wave),
    ('fx-oil', fx_oil),
    ('fx-strike', fx_strike),
    ('fx-slash', fx_slash),
    ('fx-poison', fx_poison),
    ('fx-trap', fx_trap),
    ('fx-glow', fx_glow),
)
for name, build in TILES:
    if ONLY is None or name in ONLY:
        made = build()
        save(name, *(made if isinstance(made, tuple) else (made,)))
