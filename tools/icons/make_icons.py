"""
Draws the 2D card icons as SVG files in the style of the 3D models: low poly facets with flat light and dark
triangles on each shape, a dark outline and flat fills.

Run (from the project root, standard library only):
    python tools/icons/make_icons.py [out_dir]
"""
import math
import os
import re
import sys

OUT = sys.argv[1] if len(sys.argv) > 1 else 'public/icons'
INK = '#1d1216'

STEEL, STEEL_LIGHT, STEEL_DARK = '#c9d3df', '#f2f6fa', '#8795a8'
GOLD, GOLD_LIGHT, GOLD_DARK = '#f2b83a', '#ffe38a', '#b87a1c'
WOOD, WOOD_LIGHT, WOOD_DARK = '#8a5a30', '#b57d44', '#5a3819'
RED, RED_LIGHT, RED_DARK = '#d8333a', '#ff7a6e', '#8f1d2c'
BLUE, BLUE_LIGHT, BLUE_DARK = '#3e7bd8', '#8cc2ff', '#274c99'
GREEN, GREEN_LIGHT, GREEN_DARK = '#4fae4a', '#9be88f', '#2c6b2c'
ICE, ICE_LIGHT, ICE_DARK = '#79d3f5', '#d6f6ff', '#2f8fd8'
FIRE, FIRE_LIGHT, FIRE_DARK = '#ff7a2a', '#ffd04a', '#d8321a'
STONE, STONE_LIGHT, STONE_DARK = '#8b8f9e', '#b9bdca', '#5a5e6e'


SHAPE_IDS = [0]


def flatten(d):
    """Turns the curves of a path into short straight edges, so every shape has low poly facets."""
    tokens = re.findall(r'[MLCZ]|-?\d+\.?\d*', d)
    out, here, start, i = [], (0.0, 0.0), (0.0, 0.0), 0
    while i < len(tokens):
        cmd = tokens[i]
        i += 1
        if cmd in 'ML':
            here = (float(tokens[i]), float(tokens[i + 1]))
            i += 2
            if cmd == 'M':
                start = here
            out.append(f'{cmd}{here[0]:g} {here[1]:g}')
        elif cmd == 'C':
            x1, y1, x2, y2, x3, y3 = (float(v) for v in tokens[i:i + 6])
            i += 6
            for t in (0.5, 1.0):
                u = 1 - t
                px = u ** 3 * here[0] + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3
                py = u ** 3 * here[1] + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3
                out.append(f'L{px:.1f} {py:.1f}')
            here = (x3, y3)
        else:
            out.append('Z')
            here = start
    return ' '.join(out)


def bounds(d):
    numbers = [float(v) for v in re.findall(r'-?\d+\.?\d*', d)]
    xs, ys = numbers[0::2], numbers[1::2]
    return min(xs), min(ys), max(xs), max(ys)


def facets(d, x0, y0, x1, y1):
    """Light and dark triangles fanned from a centre point, clipped to the shape, like flat shaded low poly."""
    SHAPE_IDS[0] += 1
    name = f'f{SHAPE_IDS[0]}'
    w, h = x1 - x0, y1 - y0
    cx, cy = x0 + w * 0.46, y0 + h * 0.5
    tri = lambda a, b: f'{cx:.1f},{cy:.1f} {a[0]:.1f},{a[1]:.1f} {b[0]:.1f},{b[1]:.1f}'
    tl, tr, bl, br = (x0, y0), (x1, y0), (x0, y1), (x1, y1)
    return (
        f'<clipPath id="{name}"><path d="{d}"/></clipPath><g clip-path="url(#{name})">'
        f'<polygon points="{tri(tl, tr)}" fill="#fff" fill-opacity="0.34"/>'
        f'<polygon points="{tri(tl, bl)}" fill="#fff" fill-opacity="0.14"/>'
        f'<polygon points="{tri(tr, br)}" fill="#000" fill-opacity="0.16"/>'
        f'<polygon points="{tri(bl, br)}" fill="#000" fill-opacity="0.3"/></g>'
    )


def path(d, fill, width=3, extra=''):
    d = flatten(d)
    line = f'stroke="{INK}" stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round"'
    x0, y0, x1, y1 = bounds(d)
    if fill == 'none' or x1 - x0 < 9 or y1 - y0 < 9:
        return f'<path d="{d}" fill="{fill}" {line} {extra}/>'
    return f'<path d="{d}" fill="{fill}"/>' + facets(d, x0, y0, x1, y1) + f'<path d="{d}" fill="none" {line} {extra}/>'


def blob(d, fill):
    """A shape with no outline, for highlights and shade."""
    return f'<path d="{flatten(d)}" fill="{fill}"/>'


def polygon(x, y, rx, ry, sides=9):
    points = [(x + math.cos(2 * math.pi * k / sides - math.pi / 2) * rx, y + math.sin(2 * math.pi * k / sides - math.pi / 2) * ry) for k in range(sides)]
    return 'M' + ' L'.join(f'{px:.1f} {py:.1f}' for px, py in points) + ' Z'


def circle(x, y, r, fill, width=3):
    return path(polygon(x, y, r, r), fill, width) if r >= 4 else f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{INK}" stroke-width="{width}"/>'


def ellipse(x, y, rx, ry, fill, width=3):
    return path(polygon(x, y, rx, ry, 12), fill, width)


def dot(x, y, r, fill):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}"/>'


def rect(x, y, w, h, fill, radius=2, width=3):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{radius}" fill="{fill}" stroke="{INK}" stroke-width="{width}" stroke-linejoin="round"/>'


def stroke(d, color, width, outline=True):
    """A thick line, drawn with a dark line under it when outline is set."""
    under = (
        f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{width + 6}" stroke-linecap="round" stroke-linejoin="round"/>'
        if outline
        else ''
    )
    return under + f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"/>'


def group(content, move=(0, 0), turn=0, scale=1.0, pivot=(32, 32)):
    px, py = pivot
    return (
        f'<g transform="translate({move[0]} {move[1]}) rotate({turn} {px} {py}) '
        f'translate({px} {py}) scale({scale}) translate({-px} {-py})">{content}</g>'
    )


def spark(x, y, size, fill='#ffffff'):
    s, t = size, size * 0.28
    return path(
        f'M{x} {y - s} L{x + t} {y - t} L{x + s} {y} L{x + t} {y + t} L{x} {y + s} L{x - t} {y + t} L{x - s} {y} L{x - t} {y - t} Z',
        fill,
        2,
    )


def sword(length=1.0):
    """A sword standing upright, its point at the top."""
    top = 32 - 26 * length
    return (
        path(f'M32 {top} L38.5 {top + 8} L38.5 40 L25.5 40 L25.5 {top + 8} Z', STEEL)
        + blob(f'M32 {top + 3} L32 38 L27.5 38 L27.5 {top + 9} Z', STEEL_LIGHT)
        + blob(f'M32 {top + 3} L36.5 {top + 9} L36.5 38 L32 38 Z', STEEL_DARK)
        + path('M17 40 L47 40 L47 46 L17 46 Z', GOLD)
        + blob('M19 41.5 L45 41.5 L45 43 L19 43 Z', GOLD_LIGHT)
        + rect(29, 46, 6, 9, WOOD, 1.5)
        + circle(32, 58, 3.6, GOLD, 2.5)
    )


def arrow_up():
    """An arrow standing upright, its head at the top."""
    return (
        path('M32 5 L40 20 L35 18 L35 46 L29 46 L29 18 L24 20 Z', STEEL)
        + blob('M32 8 L32 18 L29 18 L29 20 L26 20 Z', STEEL_LIGHT)
        + path('M29 44 L23 56 L29 52 Z', RED)
        + path('M35 44 L41 56 L35 52 Z', RED_DARK)
        + path('M29 52 L29 58 L35 58 L35 52 Z', RED)
    )


def flame(x, y, size, turn=0):
    body = group(
        path('M0 -26 C10 -14 14 -4 12 6 C10 16 -10 16 -12 6 C-14 -2 -6 -12 0 -26 Z', FIRE_DARK, 3)
        + blob('M0 -16 C7 -8 10 -1 8 6 C6 13 -6 13 -8 6 C-9 0 -4 -8 0 -16 Z', FIRE)
        + blob('M0 -4 C4 0 5 4 4 8 C2 12 -2 12 -4 8 C-5 4 -2 0 0 -4 Z', FIRE_LIGHT),
        pivot=(0, 0),
        turn=turn,
        scale=size,
    )
    return f'<g transform="translate({x} {y})">{body}</g>'


ICONS = {}


def icon(fn):
    ICONS[fn.__name__[1:]] = fn
    return fn


@icon
def _slash():
    sweep = path('M6 40 C8 18 26 6 52 8 C34 14 22 24 20 46 Z', '#ffffff', 2.5) + blob('M10 38 C13 22 27 12 44 10 C30 17 22 26 20 42 Z', '#c8e6ff')
    return sweep + group(sword(), turn=42, scale=0.88, move=(4, 2))


@icon
def _pulse():
    trail = path('M8 56 C16 46 22 40 28 32 L42 38 C34 46 22 52 8 56 Z', ICE_DARK) + blob('M12 54 C19 46 24 41 29 35 L36 38 C28 45 20 50 12 54 Z', ICE)
    orb = circle(40, 26, 15, ICE, 3) + dot(40, 28, 10, ICE_LIGHT) + dot(35, 21, 4.5, '#ffffff')
    return trail + orb + spark(15, 22, 6, ICE_LIGHT) + spark(54, 50, 5, ICE_LIGHT) + spark(52, 8, 4.5, '#ffffff')


@icon
def _arrow():
    return group(arrow_up(), turn=45, scale=1.05) + spark(14, 16, 5, '#ffffff')


@icon
def _orb():
    glow = '<circle cx="32" cy="34" r="30" fill="#37e6ff" fill-opacity="0.28"/>'
    rock = path('M10 42 C6 28 16 14 30 10 C44 8 58 18 56 34 C54 50 42 58 28 57 C20 56 12 50 10 42 Z', '#8a7a72')
    shade = blob('M56 34 C54 50 42 58 28 57 C22 56 16 52 13 47 C28 54 46 46 51 30 C52 26 53 22 52 19 C55 24 57 29 56 34 Z', '#54463f')
    light = blob('M13 38 C11 26 18 17 29 13 C22 20 19 29 20 40 Z', '#b9a89c')
    rune = path('M33 18 L44 32 L33 48 L22 32 Z', '#37e6ff', 2.5) + blob('M33 23 L39 32 L33 42 L27 32 Z', '#d6fbff')
    return glow + rock + shade + light + rune + spark(52, 10, 5, '#aef3ff')


@icon
def _chain():
    bolt = path('M36 4 L16 34 L29 34 L22 60 L48 26 L34 26 Z', '#ffe14a')
    bolt += blob('M35 8 L22 31 L31 31 L27 48 L40 28 L30 28 Z', '#fff4a8') + blob('M34 26 L48 26 L22 60 L28 40 Z', '#e8a416')
    link_a = f'<ellipse cx="12" cy="52" rx="8" ry="5" fill="none" stroke="{INK}" stroke-width="7" transform="rotate(-30 12 52)"/><ellipse cx="12" cy="52" rx="8" ry="5" fill="none" stroke="{STEEL}" stroke-width="3.2" transform="rotate(-30 12 52)"/>'
    link_b = f'<ellipse cx="52" cy="14" rx="8" ry="5" fill="none" stroke="{INK}" stroke-width="7" transform="rotate(-30 52 14)"/><ellipse cx="52" cy="14" rx="8" ry="5" fill="none" stroke="{STEEL}" stroke-width="3.2" transform="rotate(-30 52 14)"/>'
    return link_a + link_b + bolt + spark(54, 44, 4.5, '#ffffff')


@icon
def _frost():
    arm = (
        stroke('M32 32 L32 6', ICE, 5)
        + stroke('M32 16 L24 9', ICE, 4, False)
        + stroke('M32 16 L40 9', ICE, 4, False)
    )
    arms = ''.join(group(arm, turn=a) for a in range(0, 360, 60))
    inner = ''.join(group(stroke('M32 32 L32 8', ICE_LIGHT, 2, False), turn=a) for a in range(0, 360, 60))
    return arms + inner + circle(32, 32, 6, ICE_LIGHT, 3) + dot(30, 30, 2, '#ffffff')


@icon
def _pool():
    pool = ellipse(32, 46, 27, 12, '#2a2630') + ellipse(32, 46, 21, 8, FIRE_DARK, 0) + ellipse(32, 46, 15, 5, FIRE, 0)
    return pool + flame(32, 42, 1.25) + flame(15, 46, 0.55, -14) + flame(49, 46, 0.55, 14) + spark(52, 14, 4.5, FIRE_LIGHT)


@icon
def _meteor():
    tail = (
        path('M2 4 C18 4 38 12 50 28 L32 44 C24 28 12 14 2 4 Z', FIRE_DARK)
        + blob('M8 9 C22 11 36 18 45 29 L34 40 C27 28 18 18 8 9 Z', FIRE)
        + blob('M18 17 C27 20 35 26 40 32 L34 38 C30 31 24 24 18 17 Z', FIRE_LIGHT)
    )
    rock = (
        path('M30 30 L42 22 L54 28 L60 42 L52 56 L38 60 L26 50 L24 38 Z', '#7a6a62')
        + blob('M60 42 L52 56 L38 60 L44 50 L54 44 Z', '#4a3c3a')
        + blob('M30 30 L42 22 L48 26 L36 34 L30 42 L24 38 Z', '#a89488')
        + circle(46, 40, 4.5, '#4a3c3a', 2) + circle(36, 48, 3, '#4a3c3a', 2)
    )
    return tail + rock + spark(10, 40, 4.5, FIRE_LIGHT) + spark(54, 10, 4, '#ffffff')


@icon
def _bash():
    shield = path('M32 6 L54 12 L54 32 C54 46 44 54 32 59 C20 54 10 46 10 32 L10 12 Z', BLUE)
    shield += blob('M32 10 L50 15 L50 32 C50 43 42 50 32 54 Z', BLUE_DARK) + blob('M32 10 L14 15 L14 32 C14 43 22 50 32 54 Z', BLUE)
    shield += blob('M15 16 L28 12 L28 28 C22 28 18 24 15 16 Z', BLUE_LIGHT)
    shield += path('M32 6 L54 12 L54 32 C54 46 44 54 32 59 C20 54 10 46 10 32 L10 12 Z', 'none', 3)
    boss = circle(32, 32, 9, GOLD) + dot(32, 32, 5, GOLD_LIGHT) + dot(30, 30, 1.8, '#ffffff')
    cross = rect(29, 13, 6, 38, GOLD_DARK, 1.5, 2)
    hit = stroke('M54 6 L60 0 M58 22 L64 20 M52 -2 L50 4', FIRE_LIGHT, 2.5, False)
    return shield + cross + boss + spark(50, 52, 5, '#ffffff')


@icon
def _blades():
    ring = stroke('M10 36 A22 22 0 0 1 50 18', ICE_LIGHT, 4) + f'<path d="M50 18 L40 14 L48 26 Z" fill="{ICE_LIGHT}" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/>'
    ring += stroke('M54 28 A22 22 0 0 1 14 46', ICE_LIGHT, 4) + f'<path d="M14 46 L24 50 L16 38 Z" fill="{ICE_LIGHT}" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/>'
    return ring + group(sword(0.82), turn=-45, scale=0.72, move=(0, 1)) + group(sword(0.82), turn=45, scale=0.72, move=(0, 1))


@icon
def _wave():
    ground = path('M3 38 L61 38 L61 58 L3 58 Z', '#7a5230') + blob('M3 50 L61 50 L61 58 L3 58 Z', '#5a3819') + blob('M3 40 L61 40 L61 43 L3 43 Z', '#9b6c40')
    crack = stroke('M5 47 L18 44 L27 51 L38 43 L48 50 L59 45', FIRE_DARK, 4, False) + stroke('M5 47 L18 44 L27 51 L38 43 L48 50 L59 45', FIRE_LIGHT, 1.6, False)
    rocks = path('M10 38 L17 16 L26 38 Z', STONE) + blob('M17 18 L17 38 L12 38 Z', STONE_LIGHT)
    rocks += path('M36 38 L46 8 L58 38 Z', STONE) + blob('M46 10 L46 38 L38 38 Z', STONE_LIGHT) + blob('M46 10 L58 38 L49 38 Z', STONE_DARK)
    dust = dot(6, 30, 3, '#d8c8aa') + dot(61, 28, 3, '#d8c8aa') + dot(30, 24, 2.5, '#d8c8aa')
    return dust + rocks + ground + crack


@icon
def _throw():
    lines = stroke('M4 52 L20 38 M2 40 L14 30 M10 60 L22 50', '#ffffff', 2.5, False)
    return lines + group(sword(), turn=48, scale=0.95, move=(6, -2)) + spark(10, 14, 5, STEEL_LIGHT)


@icon
def _banner():
    pole = rect(14, 6, 5, 54, WOOD, 2) + blob('M15.5 8 L17 8 L17 58 L15.5 58 Z', WOOD_LIGHT) + circle(16.5, 7, 4.5, GOLD, 2.5)
    flag = path('M19 10 L54 14 L46 26 L54 38 L19 34 Z', RED) + blob('M19 10 L54 14 L51 18 L19 15 Z', RED_LIGHT) + blob('M19 28 L46 26 L54 38 L19 34 Z', RED_DARK)
    crest = path('M30 16 L40 17 L40 24 C40 27 36 29 35 30 C34 29 30 27 30 24 Z', GOLD, 2) + blob('M32 18 L38 18.5 L38 24 C38 25 36 26.5 35 27 Z', GOLD_LIGHT)
    return pole + flag + crest + ellipse(16.5, 61, 8, 3, WOOD_DARK, 2.5)


@icon
def _ricochet():
    wall = rect(48, 6, 10, 52, STONE, 2) + blob('M50 8 L53 8 L53 56 L50 56 Z', STONE_LIGHT)
    trail = stroke('M10 56 L42 30', '#ffffff', 3.5) + stroke('M42 30 L22 14', '#ffffff', 3.5)
    head = group(arrow_up(), turn=-39, scale=0.62, move=(-5, -14))
    return wall + trail + head + spark(46, 30, 7, FIRE_LIGHT)


@icon
def _barrage():
    return (
        group(arrow_up(), turn=-24, scale=0.95, pivot=(32, 58), move=(-2, 2))
        + group(arrow_up(), turn=24, scale=0.95, pivot=(32, 58), move=(2, 2))
        + group(arrow_up(), scale=1.0, pivot=(32, 58), move=(0, 0))
    )


@icon
def _poison():
    cloud = path(
        'M14 46 C4 46 4 30 15 30 C14 18 30 12 36 22 C46 14 58 24 52 34 C60 36 58 48 48 46 Z', GREEN
    )
    cloud += blob('M14 46 C6 46 5 36 12 33 C10 40 16 44 24 44 L40 44 C44 44 47 42 50 38 C54 46 50 47 48 46 Z', GREEN_DARK)
    cloud += blob('M17 30 C17 22 28 18 34 24 C28 22 22 24 20 30 Z', GREEN_LIGHT)
    skull = path('M32 28 C24 28 22 36 26 40 L26 44 L38 44 L38 40 C42 36 40 28 32 28 Z', '#ece8d8', 2.2)
    skull += dot(28.5, 36, 2.6, INK) + dot(35.5, 36, 2.6, INK) + blob('M31 40 L33 40 L32 42 Z', INK)
    drops = path('M18 52 C14 57 22 57 18 52 Z', '#7be04a', 1.8) + path('M46 52 C42 58 50 58 46 52 Z', '#7be04a', 1.8)
    return cloud + skull + drops + dot(10, 20, 3, '#9be88f') + dot(54, 18, 2.5, '#9be88f')


@icon
def _trap():
    base = ellipse(32, 46, 27, 11, '#3a3440') + ellipse(32, 45, 22, 8, STONE, 2.5)
    spikes = ''
    for x, h in ((14, 22), (23, 30), (32, 36), (41, 30), (50, 22)):
        spikes += path(f'M{x - 6} 46 L{x} {46 - h} L{x + 6} 46 Z', STEEL, 2.5) + blob(f'M{x - 4} 44 L{x} {46 - h + 4} L{x} 44 Z', STEEL_LIGHT)
    return base + spikes + dot(32, 12, 0, '#fff') + spark(52, 14, 4.5, '#ffffff')


@icon
def _rain():
    cloud = path('M12 24 C2 24 2 10 13 10 C14 0 30 -2 34 8 C44 2 56 10 52 20 C60 22 58 32 48 30 L16 30 Z', STONE_LIGHT)
    cloud += blob('M12 24 C4 24 4 14 10 12 C9 18 14 22 22 22 L46 22 C52 22 54 26 52 29 L48 30 L16 30 Z', STONE)
    falling = ''.join(group(arrow_up(), turn=180 + t, scale=0.62, move=(x, y)) for x, y, t in ((-19, 12, 8), (1, 17, 0), (21, 12, -8)))
    return falling + cloud


@icon
def _might():
    shield = path('M32 5 L52 11 L52 30 C52 44 43 52 32 58 C21 52 12 44 12 30 L12 11 Z', RED)
    shield += blob('M32 8 L48 13 L48 30 C48 40 41 47 32 52 Z', RED_DARK) + blob('M16 14 L28 10 L28 26 C22 26 18 22 16 14 Z', RED_LIGHT)
    shield += path('M32 5 L52 11 L52 30 C52 44 43 52 32 58 C21 52 12 44 12 30 L12 11 Z', 'none', 3)
    return shield + group(sword(0.8), scale=0.62, move=(0, 4)) + spark(52, 52, 5, '#ffffff')


@icon
def _haste():
    glass = path('M16 6 L48 6 L48 12 C48 22 38 28 34 32 C38 36 48 42 48 52 L48 58 L16 58 L16 52 C16 42 26 36 30 32 C26 28 16 22 16 12 Z', ICE_LIGHT, 3)
    sand_top = blob('M21 12 L43 12 C43 20 37 24 32 29 C27 24 21 20 21 12 Z', '#f2c14a')
    sand_bottom = blob('M32 40 C37 46 42 50 43 54 L21 54 C22 50 27 46 32 40 Z', '#f2c14a')
    stream = rect(31, 30, 2, 10, '#f2c14a', 0, 0)
    frame = rect(11, 2, 42, 7, WOOD, 2.5) + rect(11, 55, 42, 7, WOOD, 2.5) + blob('M13 3.5 L51 3.5 L51 5.5 L13 5.5 Z', WOOD_LIGHT)
    return glass + sand_top + sand_bottom + stream + frame + dot(22, 18, 2, '#ffffff')


@icon
def _area():
    ring = f'<circle cx="26" cy="26" r="18" fill="#bfe9ff" fill-opacity="0.55" stroke="{INK}" stroke-width="9"/><circle cx="26" cy="26" r="18" fill="none" stroke="{GOLD}" stroke-width="4"/>'
    handle = path('M40 40 L56 56', 'none', 11) + stroke('M40 40 L56 56', WOOD_LIGHT, 6, False)
    shine = blob('M14 24 C15 17 21 12 28 12 C21 14 18 19 18 26 Z', '#ffffff')
    arrows = stroke('M26 17 L26 35 M17 26 L35 26', ICE_DARK, 3, False)
    return handle + ring + shine + arrows + spark(54, 12, 4.5, GOLD_LIGHT)


@icon
def _boots():
    boot = path('M20 6 L40 6 L40 34 C48 36 58 40 58 50 L58 56 L12 56 L12 6 Z', '#a8672f')
    boot = path('M18 6 L40 6 L40 34 C48 36 57 40 57 48 L57 56 L14 56 C10 56 8 52 10 48 L18 34 Z', '#a8672f')
    boot += blob('M18 6 L26 6 L26 34 L18 34 Z', '#c9884a') + blob('M14 50 L57 50 L57 56 L14 56 Z', '#5a3819') + blob('M40 34 C48 36 57 40 57 48 L40 48 Z', '#8a5224')
    boot += rect(15, 6, 28, 9, '#d8a05a', 2.5) + rect(21, 20, 22, 3, GOLD, 1, 2) + dot(32, 21.5, 1.6, GOLD_LIGHT)
    return boot + stroke('M4 26 L14 26 M2 36 L10 36', '#ffffff', 2.5, False) + spark(54, 14, 4.5, '#ffffff')


@icon
def _magnet():
    shape = 'M10 56 L10 30 C10 10 54 10 54 30 L54 56 L40 56 L40 32 C40 26 24 26 24 32 L24 56 Z'
    body = path(shape, RED)
    body += blob('M10 30 C10 14 28 10 36 12 C22 14 20 22 24 32 L24 44 L10 44 Z', RED_LIGHT)
    body += blob('M54 30 L54 44 L40 44 L40 34 C42 36 46 34 47 28 C50 24 54 26 54 30 Z', RED_DARK)
    tips = path('M10 44 L24 44 L24 56 L10 56 Z', STEEL_LIGHT, 3) + path('M40 44 L54 44 L54 56 L40 56 Z', STEEL, 3)
    return body + tips + stroke('M17 8 L17 2 M32 5 L32 0 M47 8 L47 2', '#ffe14a', 3, False) + spark(32, 40, 0.1, '#fff') + spark(32, 50, 5, GOLD_LIGHT)


@icon
def _heart():
    shape = 'M32 58 C14 44 4 34 4 22 C4 12 12 6 20 6 C26 6 30 9 32 14 C34 9 38 6 44 6 C52 6 60 12 60 22 C60 34 50 44 32 58 Z'
    return path(shape, RED) + blob('M32 58 C46 46 56 36 58 26 C54 38 44 46 32 52 Z', RED_DARK) + blob('M10 20 C10 14 15 10 20 10 C15 12 13 16 14 22 Z', RED_LIGHT) + dot(18, 18, 3.2, '#ffd0cc')


@icon
def _armor():
    shape = 'M14 8 L25 5 C28 12 36 12 39 5 L50 8 L58 18 L49 24 L47 42 C47 51 40 57 32 59 C24 57 17 51 17 42 L15 24 L6 18 Z'
    plate = path(shape, STEEL)
    plate += blob('M17 42 C17 51 24 57 32 59 L32 14 L25 5 L14 8 L6 18 L15 24 Z', STEEL_LIGHT) + blob('M32 14 L32 59 C40 57 47 51 47 42 L49 24 L58 18 L50 8 L39 5 Z', STEEL_DARK)
    plate += path(shape, 'none', 3)
    plate += path('M25 5 C28 12 36 12 39 5 C38 16 26 16 25 5 Z', '#3a2a3e', 2.5)
    plate += stroke('M32 20 L32 54', INK, 2, False) + path('M32 26 L38 34 L32 44 L26 34 Z', GOLD, 2.2) + blob('M32 29 L35 34 L32 40 Z', GOLD_LIGHT)
    rivets = dot(21, 28, 2, GOLD) + dot(43, 28, 2, GOLD) + dot(21, 40, 2, GOLD) + dot(43, 40, 2, GOLD)
    return plate + rivets + spark(10, 10, 4, '#ffffff')


@icon
def _herb():
    stem = path('M30 58 L30 24 L34 24 L34 58 Z', GREEN_DARK, 2.5)
    leaves = ''
    for y, side, size in ((46, -1, 17), (36, 1, 18), (26, -1, 15), (17, 1, 13)):
        leaves += group(
            path('M0 0 C8 -12 22 -10 24 0 C22 10 8 12 0 0 Z', GREEN, 2.8) + blob('M3 -1 C9 -8 17 -8 20 -2 C14 -5 8 -3 3 -1 Z', GREEN_LIGHT)
            , move=(32, y), turn=-25 if side > 0 else 205, scale=size / 20, pivot=(0, 0))
    top = path('M32 4 C42 10 40 22 32 26 C24 22 22 10 32 4 Z', GREEN, 2.8) + blob('M32 8 C37 12 36 18 33 21 Z', GREEN_LIGHT)
    berries = circle(24, 52, 4, RED, 2.5) + circle(41, 55, 4, RED, 2.5) + dot(23, 50.5, 1.2, '#ffd0cc') + dot(40, 53.5, 1.2, '#ffd0cc')
    return stem + leaves + top + berries


@icon
def _aegis():
    glow = '<circle cx="32" cy="32" r="30" fill="#8cc2ff" fill-opacity="0.25"/>'
    shield = path('M32 5 L55 12 L55 32 C55 46 45 54 32 60 C19 54 9 46 9 32 L9 12 Z', BLUE_LIGHT)
    shield += blob('M32 9 L51 15 L51 32 C51 43 43 50 32 55 Z', BLUE) + blob('M32 9 L51 15 L51 32 C51 43 43 50 32 55 L32 44 C40 38 42 30 42 24 Z', BLUE_DARK)
    shield += path('M32 5 L55 12 L55 32 C55 46 45 54 32 60 C19 54 9 46 9 32 L9 12 Z', 'none', 3)
    gem = path('M32 20 L42 32 L32 46 L22 32 Z', '#ffffff', 2.5) + blob('M32 24 L38 32 L32 41 Z', '#d6f6ff')
    return glow + shield + gem + spark(12, 8, 5, '#ffffff') + spark(54, 56, 4, '#ffffff')


@icon
def _wisdom():
    cover = path('M8 12 L32 16 L56 12 L56 50 L32 54 L8 50 Z', '#7a2f8f')
    pages = path('M12 14 L32 18 L52 14 L52 48 L32 52 L12 48 Z', '#f2e6c4', 2.5)
    pages += blob('M12 14 L32 18 L32 52 L12 48 Z', '#fff6dc') + stroke('M32 18 L32 52', '#c8b27a', 2, False)
    text = stroke('M17 24 L28 26 M17 31 L28 33 M17 38 L28 40 M36 26 L47 24 M36 33 L47 31', '#9b8a62', 1.8, False)
    mark = path('M44 16 L44 30 L48 27 L52 30 L52 15 Z', RED, 2)
    eye = circle(32, 6, 0, GOLD)
    return cover + pages + text + mark + spark(54, 56, 4.5, GOLD_LIGHT) + spark(8, 58, 4, GOLD_LIGHT)


@icon
def _heal():
    flask = path('M25 6 L39 6 L39 14 L44 14 L44 18 L39 18 L39 26 C50 32 56 40 54 50 C53 56 47 58 40 58 L24 58 C17 58 11 56 10 50 C8 40 14 32 25 26 L25 18 L20 18 L20 14 L25 14 Z', '#e8f4ff')
    liquid = blob('M13 42 C20 38 28 46 36 42 C44 38 50 42 53 44 C54 52 48 58 40 58 L24 58 C17 58 11 54 13 42 Z', RED)
    liquid += blob('M13 42 C14 50 20 56 30 56 C22 54 18 48 18 42 Z', RED_LIGHT)
    cork = rect(24, 2, 16, 8, WOOD, 2.5) + blob('M26 3.5 L38 3.5 L38 5 L26 5 Z', WOOD_LIGHT)
    cross = rect(28, 44, 8, 3, '#ffffff', 0, 0) + rect(30.5, 41.5, 3, 8, '#ffffff', 0, 0)
    outline = path('M25 8 L39 8 L39 14 L44 14 L44 18 L39 18 L39 26 C50 32 56 40 54 50 C53 56 47 58 40 58 L24 58 C17 58 11 56 10 50 C8 40 14 32 25 26 L25 18 L20 18 L20 14 L25 14 Z', 'none', 3)
    return flask + liquid + outline + cork + cross + dot(18, 38, 2.4, '#ffffff') + spark(52, 14, 4.5, '#ffd0cc')


@icon
def _random():
    cube = path('M32 4 L56 17 L56 45 L32 60 L8 45 L8 17 Z', RED)
    cube += blob('M32 4 L56 17 L32 30 L8 17 Z', RED_LIGHT) + blob('M32 30 L56 17 L56 45 L32 60 Z', RED_DARK)
    cube += stroke('M8 17 L32 30 L56 17 M32 30 L32 60', INK, 2.5, False)
    pips = dot(32, 17, 3.2, '#fff3d0') + dot(21, 22, 2.6, '#fff3d0') + dot(43, 22, 2.6, '#fff3d0')
    pips += dot(18, 40, 2.8, '#fff3d0') + dot(25, 46, 2.8, '#fff3d0') + dot(42, 44, 2.8, '#fff3d0') + dot(48, 36, 2.8, '#fff3d0') + dot(42, 36, 0, '#fff3d0')
    return cube + pips + spark(54, 8, 4.5, GOLD_LIGHT)


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, draw in ICONS.items():
        body = draw()
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{body}</svg>\n'
        with open(os.path.join(OUT, f'icon-{name}.svg'), 'w', encoding='utf-8') as handle:
            handle.write(svg)
        print('WROTE', name)


main()
