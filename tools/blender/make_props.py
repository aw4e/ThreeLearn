"""
Builds the models that no free pack has: treasure chest, snowman, glowing mushroom, haystack,
obsidian spikes, two braziers, wolves, gargoyle, imp, wisp, the bare ember, grave and swamp trees
and the swamp reeds.

Run (from the project root):
    blender -b -P tools/blender/make_props.py -- <out_dir>

Creatures keep each leg, arm and wing as its own part named `swing|side|pivot|0|depth|index`
so the game can animate them. Every model is made of flat shaded low poly shapes with one vertex color each, the same look as
the KayKit models, and is exported with the settings the game expects.
"""
import bpy
import os
import sys
from math import cos, radians, sin

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shapes import Builder

OUT_DIR = os.path.abspath(sys.argv[sys.argv.index('--') + 1])


def path(name):
    return os.path.join(OUT_DIR, name + '.glb')


def chest():
    build = Builder()
    wood, lid, trim, gold = '#9b6532', '#b8783a', '#5e3a1c', '#f2c14e'
    build.add('box', trim, (0, 0, 0.07), (0.66, 0.46, 0.07))
    build.add('box', wood, (0, 0, 0.36), (0.62, 0.42, 0.28))
    for z in (0.22, 0.4):
        build.add('box', trim, (0, -0.425, z), (0.6, 0.012, 0.012))
    build.add('cone', lid, (0, 0, 0.64), (0.3, 0.42, 0.62), (0, 90, 0), bottom=1, top=1, sides=14)
    for x in (-0.42, 0.42):
        build.add('box', gold, (x, 0, 0.36), (0.07, 0.44, 0.29))
        build.add('cone', gold, (x, 0, 0.64), (0.315, 0.445, 0.07), (0, 90, 0), bottom=1, top=1, sides=14)
        for y in (-0.44, 0.44):
            build.add('sphere', '#fff0b0', (x, y, 0.2), (0.05, 0.03, 0.05), detail=1)
    build.add('box', gold, (0, -0.435, 0.52), (0.1, 0.03, 0.13))
    build.add('box', '#2a1a10', (0, -0.47, 0.52), (0.025, 0.01, 0.05))
    for x, y, z, turn in ((-0.18, 0.02, 0.97, 8), (0.1, -0.05, 0.95, -12), (0.28, 0.06, 0.9, 20)):
        build.add('cone', gold, (x, y, z), (0.13, 0.13, 0.02), (turn, turn, 0), bottom=1, top=1, sides=10)
    build.add('sphere', '#e0305a', (-0.02, 0.08, 0.96), (0.09, 0.09, 0.09), detail=1)
    build.export(path('chest'))


def snowman():
    build = Builder()
    snow, shade = '#f3f7ff', '#dfe9f7'
    build.add('sphere', shade, (0, 0, 0.55), (0.62, 0.62, 0.55))
    build.add('sphere', snow, (0, 0, 1.3), (0.46, 0.46, 0.42))
    build.add('sphere', snow, (0, 0, 1.85), (0.34, 0.34, 0.32))
    for x in (-0.12, 0.12):
        build.add('sphere', '#1b1c24', (x, -0.28, 1.92), (0.05, 0.05, 0.05), detail=1)
    build.add(
        'cone', '#ff8a2a', (0, -0.42, 1.84), (0.07, 0.07, 0.3), (90, 0, 0), bottom=1, top=0, sides=6
    )
    for z in (1.4, 1.2, 1.0):
        build.add('sphere', '#1b1c24', (0, -0.44, z), (0.05, 0.05, 0.05), detail=1)
    for side in (-1, 1):
        build.pillar('#6b4528', (side * 0.4, 0, 1.3), 0.7, 0.035, sides=5, tilt=(0, side * 62, 0))
    build.pillar('#2b2733', (0, 0, 2.12), 0.06, 0.4, sides=8)
    build.pillar('#2b2733', (0, 0, 2.15), 0.3, 0.24, sides=8)
    build.pillar('#b83a3a', (0, 0, 2.17), 0.07, 0.25, sides=8)
    build.export(path('prop-snow-snowman'), 1.9)


def mushroom():
    build = Builder()
    build.pillar('#efe4c8', (0, 0, 0), 0.8, 0.2, top=0.15, sides=7)
    build.add('sphere', '#2fa588', (0, 0, 0.85), (0.8, 0.8, 0.5))
    build.add('sphere', '#58d8a8', (0, 0, 1.02), (0.5, 0.5, 0.26))
    for x, y in ((0.4, 0.2), (-0.35, 0.3), (0.05, -0.5), (-0.25, -0.3)):
        build.add('sphere', '#e8ffd8', (x, y, 1.12 - (x * x + y * y) * 0.5), (0.12, 0.12, 0.05), detail=1)
    build.add('sphere', '#efe4c8', (0.6, 0.3, 0.08), (0.14, 0.14, 0.1), detail=1)
    build.export(path('prop-swamp-mushroom'), 1.2)


def brazier(name, stone):
    build = Builder()
    iron, dark = '#3a3744', '#26242e'
    if stone:
        build.pillar('#8a8693', (0, 0, 0), 0.18, 0.5, sides=6)
        build.pillar('#a6a2b0', (0, 0, 0.18), 0.52, 0.28, top=0.22, sides=6)
        base = 0.7
    else:
        for index in range(3):
            angle = radians(index * 120 + 30)
            build.pillar(iron, (0.26 * cos(angle), 0.26 * sin(angle), 0), 0.62, 0.05, sides=5)
        base = 0.55
    build.pillar(iron, (0, 0, base), 0.22, 0.2, top=0.5, sides=8)
    build.pillar(dark, (0, 0, base + 0.22), 0.05, 0.54, top=0.5, sides=8)
    build.pillar('#ff7a2a', (0, 0, base + 0.2), 0.08, 0.42, sides=8)
    build.add('sphere', '#ffb347', (0.1, 0.05, base + 0.3), (0.13, 0.13, 0.08), detail=1)
    build.add('sphere', '#ff5a1a', (-0.12, -0.08, base + 0.3), (0.12, 0.12, 0.07), detail=1)
    build.export(path(name), 1.1)


def haystack():
    build = Builder()
    straw, shade, rope = '#e0b84e', '#c79a3a', '#8a5a2b'
    build.pillar(shade, (0, 0, 0), 0.5, 0.7, top=0.62, sides=9)
    build.pillar(straw, (0, 0, 0.5), 0.5, 0.62, top=0.3, sides=9)
    build.add('sphere', straw, (0, 0, 1.0), (0.32, 0.32, 0.26))
    build.pillar(rope, (0, 0, 0.42), 0.07, 0.66, sides=9)
    build.add('cone', straw, (0.05, 0, 1.28), (0.05, 0.05, 0.28), (0, 12, 0), bottom=1, top=0, sides=5)
    build.export(path('prop-meadow-haystack'), 1.35)


def spikes():
    build = Builder()
    rock, glow = '#2b2431', '#c3341c'
    build.pillar(rock, (0, 0, 0), 0.25, 0.7, top=0.5, sides=7)
    for x, y, height, lean in ((0, 0, 2.0, 0), (0.4, 0.1, 1.3, 14), (-0.38, -0.05, 1.5, -12), (0.1, -0.4, 1.0, 8)):
        build.pillar(rock, (x, y, 0.2), height, 0.2, top=0.0, sides=5, tilt=(lean, -lean, 0))
        build.pillar(glow, (x, y, 0.2), height * 0.25, 0.205, top=0.15, sides=5, tilt=(lean, -lean, 0))
    build.export(path('prop-ember-spike'), 1.8)


def legs(build, pivot, color, paw, radius, spread, reach):
    for x in (-spread, spread):
        for y in reach:
            group = build.limb(x, y, pivot, opposite=y > 0)
            build.pillar(color, (x, y, 0.04), pivot - 0.04, radius, top=radius * 1.35, sides=8, group=group)
            build.add(
                'sphere', paw, (x, y - 0.03, 0.05), (radius * 1.5, radius * 2.0, 0.08), detail=1, group=group
            )


def wolf(name, coat, dark, belly, eye):
    build = Builder()
    build.add('sphere', coat, (0, 0.08, 0.62), (0.36, 0.58, 0.34))
    build.add('sphere', belly, (0, 0.05, 0.5), (0.3, 0.45, 0.2))
    build.add('sphere', dark, (0, -0.34, 0.68), (0.4, 0.34, 0.38))
    build.add('sphere', coat, (0, -0.72, 0.86), (0.34, 0.32, 0.3))
    build.add('sphere', belly, (0, -1.0, 0.76), (0.18, 0.22, 0.14))
    build.add('sphere', '#1b1c24', (0, -1.2, 0.8), (0.07, 0.05, 0.05), detail=1)
    for x in (-1, 1):
        build.add('cone', dark, (x * 0.2, -0.62, 1.18), (0.12, 0.07, 0.2), (0, x * 8, 0), bottom=1, top=0, sides=4)
        build.add('sphere', '#ffffff', (x * 0.15, -0.96, 0.94), (0.07, 0.05, 0.07), detail=1)
        build.add('sphere', eye, (x * 0.15, -1.0, 0.94), (0.045, 0.03, 0.05), detail=1)
        build.add('sphere', '#1b1c24', (x * 0.15, -1.03, 0.94), (0.025, 0.02, 0.03), detail=1)
    build.add('sphere', coat, (0, 0.72, 0.72), (0.14, 0.24, 0.14), (-20, 0, 0))
    build.add('sphere', dark, (0, 0.98, 0.8), (0.17, 0.22, 0.17), (-20, 0, 0))
    build.add('sphere', belly, (0, 1.17, 0.85), (0.11, 0.12, 0.11), detail=1)
    legs(build, 0.46, coat, belly, 0.1, 0.23, (-0.4, 0.46))
    build.export(path(name))


def gargoyle():
    build = Builder()
    stone, dark, light, eye = '#9a9db0', '#6b6e82', '#c0c3d2', '#ff5a3a'
    build.add('sphere', stone, (0, 0, 0.8), (0.4, 0.32, 0.42))
    build.add('sphere', light, (0, -0.14, 0.78), (0.28, 0.16, 0.3))
    build.add('sphere', stone, (0, -0.1, 1.4), (0.4, 0.36, 0.36))
    build.add('sphere', dark, (0, -0.42, 1.3), (0.2, 0.16, 0.14))
    for x in (-1, 1):
        build.add(
            'cone', dark, (x * 0.26, -0.08, 1.76), (0.09, 0.09, 0.28), (0, x * 20, 0),
            bottom=1, top=0, sides=6,
        )
        build.add('cone', dark, (x * 0.4, -0.05, 1.5), (0.08, 0.05, 0.18), (0, x * 70, 0), bottom=1, top=0, sides=5)
        build.add('sphere', '#ffffff', (x * 0.15, -0.42, 1.45), (0.08, 0.05, 0.08), detail=1)
        build.add('sphere', eye, (x * 0.15, -0.46, 1.45), (0.05, 0.03, 0.055), detail=1)
    build.add('cone', dark, (0, 0.5, 0.45), (0.1, 0.1, 0.45), (-130, 0, 0), bottom=1, top=0, sides=6)
    for x in (-0.52, 0.52):
        group = build.limb(x, 0, 1.08, opposite=True)
        build.pillar(stone, (x, 0, 0.5), 0.58, 0.14, top=0.17, sides=7, group=group)
        build.add('sphere', dark, (x, -0.02, 0.5), (0.17, 0.17, 0.15), group=group)
        group = build.limb(x * 0.4, 0, 0.5)
        build.pillar(stone, (x * 0.4, 0, 0.05), 0.45, 0.14, top=0.18, sides=7, group=group)
        build.add('sphere', dark, (x * 0.4, -0.06, 0.06), (0.18, 0.26, 0.08), detail=1, group=group)
    for x in (-1, 1):
        group = build.limb(x * 0.3, 0.2, 1.1, opposite=True)
        build.add('sphere', dark, (x * 0.85, 0.3, 1.55), (0.7, 0.05, 0.5), (0, x * -35, 0), group=group)
        build.add(
            'cone', stone, (x * 0.7, 0.28, 1.65), (0.06, 0.06, 0.8), (0, x * 55, 0),
            bottom=1, top=0.5, sides=6, group=group,
        )
        build.add(
            'cone', stone, (x * 0.95, 0.28, 1.4), (0.05, 0.05, 0.6), (0, x * 75, 0),
            bottom=1, top=0.3, sides=6, group=group,
        )
    build.export(path('gargoyle'))


def imp():
    build = Builder()
    red, dark, belly, horn, eye = '#c9372c', '#8a1f26', '#f08a55', '#2b2024', '#ffd84a'
    build.add('sphere', red, (0, 0, 0.78), (0.28, 0.24, 0.36))
    build.add('sphere', belly, (0, -0.1, 0.76), (0.2, 0.14, 0.28))
    build.add('sphere', red, (0, -0.02, 1.28), (0.28, 0.25, 0.25))
    for x in (-1, 1):
        build.add(
            'cone', horn, (x * 0.14, -0.02, 1.58), (0.05, 0.05, 0.2), (0, x * 15, 0), bottom=1, top=0, sides=5
        )
        build.add('cone', dark, (x * 0.34, 0, 1.3), (0.06, 0.04, 0.16), (0, x * 80, 0), bottom=1, top=0, sides=4)
        build.add('sphere', eye, (x * 0.1, -0.24, 1.32), (0.05, 0.03, 0.05), detail=1)
    build.add('cone', dark, (0, 0.42, 0.52), (0.05, 0.05, 0.42), (-125, 0, 0), bottom=1, top=0.6, sides=5)
    build.add('cone', red, (0, 0.72, 0.28), (0.1, 0.03, 0.12), (-125, 0, 0), bottom=1, top=0, sides=4)
    for x in (-0.32, 0.32):
        group = build.limb(x, 0, 0.98, opposite=True)
        build.pillar(red, (x, 0, 0.5), 0.5, 0.09, top=0.1, sides=6, group=group)
        build.add('sphere', dark, (x, -0.02, 0.48), (0.08, 0.09, 0.08), detail=1, group=group)
        group = build.limb(x * 0.45, 0, 0.5)
        build.pillar(red, (x * 0.45, 0, 0.04), 0.46, 0.1, top=0.12, sides=6, group=group)
        build.add('sphere', dark, (x * 0.45, -0.05, 0.05), (0.1, 0.15, 0.05), detail=1, group=group)
    for x in (-1, 1):
        group = build.limb(x * 0.2, 0.12, 1.0, opposite=True)
        build.add('sphere', dark, (x * 0.62, 0.2, 1.25), (0.46, 0.04, 0.34), (0, x * -35, 0), group=group)
        build.add(
            'cone', horn, (x * 0.5, 0.18, 1.32), (0.04, 0.04, 0.5), (0, x * 55, 0),
            bottom=1, top=0.5, sides=5, group=group,
        )
        build.add(
            'cone', horn, (x * 0.68, 0.18, 1.12), (0.035, 0.035, 0.38), (0, x * 75, 0),
            bottom=1, top=0.3, sides=5, group=group,
        )
    build.export(path('imp'))


def wisp():
    build = Builder()
    build.add('sphere', '#46d9aa', (0, 0, 0.5), (0.34, 0.34, 0.36))
    build.add('sphere', '#d6fff2', (0, -0.1, 0.5), (0.24, 0.2, 0.26))
    build.add('cone', '#7af0c8', (0, 0.05, 1.0), (0.22, 0.22, 0.45), bottom=1, top=0, sides=6)
    build.add('cone', '#46d9aa', (0.18, 0.1, 0.92), (0.1, 0.1, 0.3), (0, 20, 0), bottom=1, top=0, sides=5)
    build.add('cone', '#46d9aa', (-0.16, 0.1, 0.88), (0.09, 0.09, 0.26), (0, -20, 0), bottom=1, top=0, sides=5)
    for x in (-0.11, 0.11):
        build.add('sphere', '#10343a', (x, -0.3, 0.54), (0.055, 0.04, 0.085), detail=1)
    for x, y, z in ((0.5, 0.05, 0.4), (-0.48, 0.1, 0.62), (0.1, 0.5, 0.3)):
        build.add('sphere', '#e8fff4', (x, y, z), (0.07, 0.07, 0.07), detail=1)
    build.export(path('wisp'), 0.97, lift=0.38)


def bare_tree(name, bark, shade, height, extra=None):
    """A gnarled tree with no leaves: flared roots, a bent trunk and forked branches."""
    build = Builder()
    for angle in (20, 140, 260):
        reach = (cos(radians(angle)) * 0.5, sin(radians(angle)) * 0.5)
        build.branch(shade, (0, 0, 0.35), (reach[0], reach[1], 0.0), 0.16, 0.06)
    trunk = [(0, 0, 0), (0.06, 0.02, 0.8), (-0.05, 0.05, 1.45), (0.04, -0.02, 1.9)]
    for (a, b), radius in zip(zip(trunk, trunk[1:]), (0.27, 0.21, 0.15)):
        build.branch(bark, a, b, radius, radius * 0.78)
    forks = (
        ((0.0, 0.0, 1.15), (0.62, 0.1, 1.7), (0.95, -0.05, 2.05), 0.1),
        ((0.0, 0.03, 1.5), (-0.55, 0.12, 2.0), (-0.75, 0.3, 2.35), 0.09),
        ((0.04, -0.02, 1.85), (0.25, -0.3, 2.35), (0.2, -0.45, 2.6), 0.07),
        ((0.0, 0.02, 0.95), (-0.3, -0.45, 1.3), (-0.45, -0.6, 1.4), 0.07),
    )
    for base, middle, end, radius in forks:
        build.branch(bark, base, middle, radius, radius * 0.7)
        build.branch(shade, middle, end, radius * 0.7, 0.012, sides=6)
        twig = (middle[0] * 0.8 + 0.12, middle[1] + 0.15, middle[2] + 0.35)
        build.branch(shade, middle, twig, radius * 0.45, 0.01, sides=5)
    if extra:
        extra(build)
    build.export(path(name), height)


def embers(build):
    for x, y, z in ((0.2, -0.2, 0.45), (-0.2, -0.17, 0.9), (0.12, -0.17, 1.35), (0.5, -0.05, 1.62), (-0.48, 0.05, 1.95), (-0.24, 0.2, 0.7)):
        build.add('sphere', '#ff5a1a', (x, y, z), (0.1, 0.07, 0.13), detail=1)
        build.add('sphere', '#ffd04a', (x, y - 0.04, z), (0.05, 0.04, 0.07), detail=1)


def moss(build):
    """Moss hanging in strands from the branches."""
    for x, y, z, size in ((0.62, 0.1, 1.7, 0.2), (-0.55, 0.12, 2.0, 0.18), (0.25, -0.3, 2.35, 0.15), (-0.3, -0.45, 1.3, 0.15), (0.0, 0.0, 1.5, 0.16)):
        build.add('sphere', '#5a8a3e', (x, y, z), (size, size, size * 0.55), detail=1)
        for dx, length in ((-0.6, 1.0), (0.1, 1.5), (0.6, 0.8)):
            build.add('cone', '#4f7a3a', (x + dx * size, y, z - size * length * 0.9), (size * 0.32, size * 0.32, size * length),
                      (180, 0, 0), bottom=1, top=0, sides=5)


def reeds():
    build = Builder()
    blades = ((0, 0, 1.0, 0), (0.12, 0.08, 0.8, 14), (-0.13, 0.05, 0.85, -12), (0.06, -0.12, 0.7, 8),
              (-0.08, -0.1, 0.9, -18), (0.18, -0.04, 0.6, 24), (-0.2, 0.0, 0.62, -26))
    for x, y, tall, lean in blades:
        build.add('cone', '#4f8a3a' if lean % 4 else '#6aa64a', (x + sin(radians(lean)) * tall * 0.5, y, tall * 0.5),
                  (0.05, 0.022, tall * 0.5), (0, lean, 0), bottom=1, top=0, sides=4)
    for x, y, tall, lean in ((0.04, 0.03, 1.4, 5), (-0.09, -0.04, 1.2, -8), (0.14, -0.02, 1.05, 12)):
        top = (x + sin(radians(lean)) * tall, y, tall)
        build.branch('#5a7a32', (x, y, 0), top, 0.018, 0.015, sides=5)
        build.add('sphere', '#7a4a24', (top[0], y, top[2] - 0.14), (0.05, 0.05, 0.16), (0, lean, 0), detail=1)
    build.add('sphere', '#3a5a2a', (0, 0, 0.02), (0.3, 0.26, 0.06), detail=1)
    build.export(path('prop-swamp-reeds'), 1.54)


bpy.ops.wm.read_factory_settings(use_empty=True)
chest()
haystack()
spikes()
snowman()
mushroom()
brazier('prop-ember-brazier', False)
brazier('prop-keep-brazier', True)
wolf('wolf', '#8a8d99', '#5c5f6c', '#c4c7d0', '#ffd24a')
wolf('frostwolf', '#c8e4f4', '#8fb6d4', '#f2fbff', '#6ae0ff')
gargoyle()
imp()
wisp()
bare_tree('prop-ember-deadtree', '#4a3530', '#33231f', 2.49, embers)
bare_tree('prop-grave-tree', '#6a5a56', '#4e403d', 2.44)
bare_tree('prop-swamp-tree', '#5b4a2e', '#45381f', 2.35, moss)
reeds()
