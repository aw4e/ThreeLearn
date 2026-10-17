"""
Renders the card icons from the same low poly models the game uses.

Run (from the project root):
    blender -b -P tools/blender/icons.py -- --out public/sprites [--only icon-heal,icon-wave] [--size 256]

Each icon is a small scene made of KayKit parts (tools/blender/parts, already baked to vertex
colors by convert_prop.py) and shapes built with shapes.py. The scene is joined into one mesh and
drawn with smooth shading (hard edges kept past 38 degrees) and dark outline of the 3D characters on a transparent background.
"""
import bpy
import math
import os
import sys
from math import radians
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from compose import Scene
from shapes import Builder, bolt, fire, molten_rock

argv = sys.argv[sys.argv.index('--') + 1:]


def option(name, default=None):
    return argv[argv.index(name) + 1] if name in argv else default


OUT = os.path.abspath(option('--out', 'public/sprites'))
SIZE = int(option('--size', 256))
ONLY = set(option('--only', '').split(',')) - {''}
ELEVATION = 20

STEEL, DARK_STEEL, GOLD, WOOD, DARK_WOOD, LEATHER = '#b9c0cc', '#6f7787', '#f2c14e', '#9b6532', '#5e3a1c', '#8a5430'
FIRE, FIRE_LIGHT, ICE, ICE_LIGHT, GLOW = '#ff7a2a', '#ffd04a', '#58b8f0', '#d8f4ff', '#fff4c0'


def draw(obj, path, glow=False):
    scene = bpy.context.scene
    # smooth the curved surfaces, keep the hard edges of blades, boxes and gems
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    obj.data.set_sharp_from_angle(angle=math.radians(38))
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    low = Vector([min(c[i] for c in corners) for i in range(3)])
    high = Vector([max(c[i] for c in corners) for i in range(3)])
    center = (low + high) / 2
    lean = math.sin(math.radians(ELEVATION)) * (high.y - low.y)
    extent = max(high.z - low.z + lean, high.x - low.x) * 1.02
    data = bpy.data.cameras.new('camera')
    data.type = 'ORTHO'
    data.ortho_scale = extent
    camera = bpy.data.objects.new('camera', data)
    scene.collection.objects.link(camera)
    tilt = math.radians(ELEVATION)
    camera.location = center + Vector((0, -10 * math.cos(tilt), 10 * math.sin(tilt)))
    camera.rotation_euler = (math.radians(90 - ELEVATION), 0, 0)
    scene.camera = camera
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.filepath = path
    scene.view_settings.view_transform = 'Standard'
    shading = scene.display.shading
    # glowing things (the lightning bolt) show their colors unlit, so they read as light
    shading.light = 'FLAT' if glow else 'STUDIO'
    shading.color_type = 'VERTEX'
    shading.show_object_outline = True
    shading.object_outline_color = (0.04, 0.02, 0.03)
    shading.show_cavity = False
    scene.display.render_aa = '32'
    bpy.ops.render.render(write_still=True)
    print('RENDERED', path)


def arrow(build, x=0.0, z=0.0, length=1.0, down=False, thick=1.0):
    sign = -1 if down else 1
    shaft = length * 0.78
    build.add(
        'cone', WOOD, (x, 0, z + sign * (length * 0.1 + shaft / 2)), (0.035 * thick, 0.035 * thick, shaft / 2),
        bottom=1, top=1, sides=6,
    )
    build.add(
        'cone', STEEL, (x, 0, z + sign * length * 0.9), (0.1 * thick, 0.06 * thick, length * 0.11),
        (0, 180 if down else 0, 0), bottom=1, top=0, sides=4,
    )
    for tint, step in (('#d8453a', 0.02), ('#f1ece0', 0.1)):
        build.add('box', tint, (x, 0, z + sign * length * (0.1 + step)), (0.1 * thick, 0.014 * thick, length * 0.07))


def sparkle(build, points, color=GLOW, size=0.04):
    for x, z in points:
        build.add('sphere', color, (x, 0, z), (size, size, size), detail=1)


def flames(build, base, scale=1.0):
    x, y, z = base
    for dx, height, color in ((0, 1.0, FIRE_LIGHT), (-0.25, 0.7, FIRE), (0.25, 0.75, FIRE), (-0.1, 0.5, '#ff4a1a'), (0.12, 0.55, FIRE_LIGHT)):
        build.add('cone', color, (x + dx * scale, y, z + height * scale / 2), (0.2 * scale, 0.12 * scale, height * scale / 2), bottom=1, top=0, sides=6)


def potion(build, liquid, glass='#d4e8f0'):
    build.add('sphere', liquid, (0, 0, 0.5), (0.5, 0.5, 0.5))
    build.add('cone', glass, (0, 0, 1.0), (0.17, 0.17, 0.25), bottom=1.2, top=1, sides=10)
    build.add('cone', '#8a5a2b', (0, 0, 1.3), (0.15, 0.15, 0.1), bottom=1, top=1.15, sides=8)


def icon_aegis(s):
    s.part('shield_round_color', height=1.2)


def icon_area(s):
    b = Builder()
    b.add('cone', '#bfe9ff', (0.12, 0.02, 0.22), (0.5, 0.5, 0.05), (90, 0, 0), bottom=1, top=1, sides=24)
    b.add('sphere', '#ffffff', (-0.04, -0.06, 0.4), (0.14, 0.03, 0.09), (0, 35, 0), detail=1)
    b.add('torus', GOLD, (0.12, 0, 0.22), (0.55, 0.55, 0.55), (0, 0, 0), tube=0.16, steps=28, around=10)
    b.branch(WOOD, (-0.25, 0, -0.18), (-0.75, 0, -0.68), 0.12, 0.13, sides=10)
    b.branch(GOLD, (-0.2, 0, -0.13), (-0.32, 0, -0.25), 0.14, 0.14, sides=10)
    s.shape(b)


def icon_armor(s):
    s.part('shield_square_color', height=1.3)
    b = Builder()
    b.add('sphere', GOLD, (0, -0.3, 0.1), (0.12, 0.05, 0.12), detail=1)
    s.shape(b)


def icon_arrow(s):
    b = Builder()
    arrow(b, 0, -0.5, 1.0, thick=1.8)
    s.shape(b, turn=40)


def icon_banner(s):
    b = Builder()
    red, trim = '#d8453a', GOLD
    b.pillar(DARK_WOOD, (0, 0, -0.7), 1.5, 0.045, sides=6)
    b.add('sphere', trim, (0, 0, 0.82), (0.09, 0.09, 0.09), detail=1)
    b.add('box', trim, (0.3, -0.02, 0.62), (0.34, 0.03, 0.04))
    b.add('box', red, (0.3, -0.01, 0.2), (0.3, 0.02, 0.4))
    b.add('box', '#f2c14e', (0.3, -0.03, 0.2), (0.07, 0.01, 0.17))
    b.add('cone', red, (0.3, -0.01, -0.28), (0.3, 0.02, 0.18), (0, 0, 0), bottom=1, top=1, sides=3)
    s.shape(b)


def icon_barrage(s):
    b = Builder()
    for turn, lift in ((-24, 0.0), (24, 0.0), (0, 0.08)):
        arrows = Builder()
        arrow(arrows, 0, -0.5 + lift, 1.1, thick=1.7)
        s.shape(arrows, turn=turn)


def icon_bash(s):
    s.part('hammer_rare', height=1.3, turn=38)
    b = Builder()
    sparkle(b, [(-0.5, -0.4), (-0.35, -0.55), (0.55, -0.5)], '#ffe69a')
    s.shape(b)


def icon_blades(s):
    s.part('sword_2handed_color', (-0.12, 0, 0), height=1.4, turn=-38)
    s.part('sword_2handed_color', (0.12, 0, 0), height=1.4, turn=38)


def icon_boots(s):
    b = Builder()
    dark, lighter = '#3a2a22', '#b0763e'
    b.add('box', dark, (0.18, 0, 0.06), (0.72, 0.3, 0.06))
    b.add('sphere', LEATHER, (0.2, 0, 0.3), (0.58, 0.29, 0.27))
    b.add('sphere', lighter, (0.62, 0, 0.25), (0.22, 0.24, 0.2))
    b.add('box', dark, (-0.3, 0, 0.14), (0.2, 0.27, 0.14))
    b.add('cone', LEATHER, (-0.1, 0, 0.8), (0.29, 0.28, 0.5), bottom=1.05, top=0.95, sides=12)
    b.add('cone', dark, (-0.1, 0, 0.6), (0.3, 0.29, 0.05), bottom=1, top=1, sides=12)
    b.add('cone', lighter, (-0.1, 0, 1.3), (0.35, 0.34, 0.1), bottom=1, top=1, sides=12)
    b.add('box', GOLD, (0.02, -0.29, 0.6), (0.1, 0.03, 0.08))
    sparkle(b, [(0.78, 0.7), (0.95, 0.95)], '#ffffff', 0.06)
    s.shape(b)


def icon_chain(s):
    b = Builder()
    bolt(b, (0, 0), 1.0)
    sparkle(b, [(-0.62, 0.62), (0.7, -0.45), (0.78, 0.7)], '#fff4b0', 0.07)
    s.shape(b)
    s.glow = True


def icon_frost(s):
    b = Builder()
    for angle in range(0, 360, 60):
        reach = radians(angle)
        direction = (math.sin(reach), math.cos(reach))
        b.add(
            'cone', ICE_LIGHT, (direction[0] * 0.5, 0, direction[1] * 0.5), (0.17, 0.12, 0.5),
            (0, angle, 0), bottom=1, top=0, sides=6,
        )
        for side in (-1, 1):
            branch = radians(angle + side * 55)
            tip = (direction[0] * 0.55 + math.sin(branch) * 0.15, direction[1] * 0.55 + math.cos(branch) * 0.15)
            b.add('cone', ICE, (tip[0], 0, tip[1]), (0.08, 0.06, 0.22), (0, angle + side * 55, 0), bottom=1, top=0, sides=5)
    b.add('cone', ICE, (0, 0, 0), (0.32, 0.14, 0.32), (90, 0, 0), bottom=1, top=1, sides=6)
    b.add('sphere', '#ffffff', (-0.08, -0.14, 0.06), (0.1, 0.05, 0.1), detail=1)
    s.shape(b)


def icon_haste(s):
    b = Builder()
    b.add('cone', GOLD, (0, 0, -0.55), (0.45, 0.45, 0.05), bottom=1, top=1, sides=12)
    b.add('cone', GOLD, (0, 0, 0.55), (0.45, 0.45, 0.05), bottom=1, top=1, sides=12)
    b.add('cone', '#d8f0ff', (0, 0, 0.25), (0.34, 0.34, 0.3), bottom=0.2, top=1, sides=12)
    b.add('cone', '#d8f0ff', (0, 0, -0.25), (0.34, 0.34, 0.3), bottom=1, top=0.2, sides=12)
    b.add('cone', '#f2c94e', (0, 0, -0.38), (0.26, 0.26, 0.17), bottom=1, top=0.35, sides=12)
    for x in (-0.4, 0.4):
        b.add('cone', DARK_WOOD, (x, 0, 0), (0.05, 0.05, 0.55), bottom=1, top=1, sides=6)
    s.shape(b)


def icon_heal(s):
    b = Builder()
    potion(b, '#e8384f')
    b.add('box', '#ffffff', (0, -0.5, 0.5), (0.06, 0.04, 0.2))
    b.add('box', '#ffffff', (0, -0.5, 0.5), (0.2, 0.04, 0.06))
    s.shape(b)


def icon_heart(s):
    s.part('heart_red', height=1.1)


def icon_herb(s):
    b = Builder()
    b.add('cone', '#3f7a32', (0, 0, 0.55), (0.05, 0.05, 0.62), bottom=1.3, top=0.8, sides=6)
    b.add('cone', '#6b4a2a', (0, 0, -0.02), (0.3, 0.2, 0.06), bottom=1, top=0.8, sides=10)
    for z, angle, size in ((0.32, 38, 0.3), (0.62, 42, 0.28), (0.92, 48, 0.24)):
        for side in (-1, 1):
            reach = radians(angle)
            direction = (side * math.cos(reach), math.sin(reach))
            for shade, shrink, lift in (('#4fae4a', 1.0, 0.0), ('#7be074', 0.45, 0.02)):
                b.add(
                    'sphere', shade,
                    (direction[0] * size * 0.78, -lift, z + direction[1] * size * 0.78),
                    (size * shrink, 0.045, size * 0.5 * shrink),
                    (0, side * -angle if side > 0 else angle, 0),
                )
    b.add('sphere', '#5ec55a', (0, 0, 1.28), (0.14, 0.05, 0.3), (0, 0, 0))
    b.add('sphere', '#7be074', (0, -0.03, 1.28), (0.06, 0.05, 0.2), (0, 0, 0))
    for x, z in ((-0.14, 0.2), (0.12, 0.1)):
        b.add('sphere', '#e8384f', (x, -0.1, z), (0.09, 0.09, 0.09), detail=1)
    s.shape(b)


def icon_magnet(s):
    b = Builder()
    red = '#d8333a'
    b.add('torus', red, (0, 0, 0.12), (0.5, 0.5, 0.5), arc=180, tube=0.4, steps=22, around=10)
    for x in (-0.5, 0.5):
        b.pillar(red, (x, 0, -0.18), 0.3, 0.2, sides=10)
        b.pillar('#ffffff', (x, 0, -0.2), 0.05, 0.215, sides=10)
        b.pillar(STEEL, (x, 0, -0.5), 0.3, 0.2, sides=10)
        b.pillar('#e8edf5', (x, 0, -0.5), 0.05, 0.205, sides=10)
    # the gems it pulls in
    for x, z, size in ((0.0, -0.45, 0.13), (-0.18, -0.78, 0.1), (0.2, -0.82, 0.09)):
        b.add('sphere', '#3fd07a', (x, 0, z), (size * 0.8, size * 0.8, size), detail=1, smooth=False)
    s.shape(b)


def icon_meteor(s):
    b = Builder()
    fire(b, (0.2, -0.05), -50, 1.6, 0.55, depth=0.3)
    molten_rock(b, (0.32, 0, -0.32), 0.66)
    sparkle(b, [(-0.75, 0.35), (-0.2, 1.05), (0.85, 0.55)], FIRE_LIGHT, 0.07)
    s.shape(b)
    s.glow = True


def icon_might(s):
    s.part('axe_2handed', height=1.4, turn=30)


def icon_orb(s):
    s.part('Rock_3_K', (0, 0, -0.05), height=0.95)
    b = Builder()
    for x, z, height, turn in ((-0.2, 0.42, 0.5, -14), (0.12, 0.45, 0.62, 6), (0.32, 0.36, 0.42, 22)):
        b.add('cone', '#58d8f0', (x, -0.08, z + height / 2), (0.1, 0.09, height / 2), (0, turn, 0), bottom=1, top=0, sides=5)
        b.add('cone', '#d8fbff', (x - 0.03, -0.17, z + height / 2), (0.04, 0.03, height / 2.6), (0, turn, 0), bottom=1, top=0, sides=4)
    sparkle(b, [(-0.62, 0.55), (0.6, 0.7)], '#bff4ff', 0.06)
    s.shape(b)


def icon_poison(s):
    b = Builder()
    potion(b, '#7ed957')
    b.add('sphere', '#e8f4d0', (0.0, -0.46, 0.5), (0.13, 0.06, 0.15), detail=1)
    for x, z, size in ((-0.35, 1.45, 0.07), (0.25, 1.65, 0.05), (0.45, 1.4, 0.06)):
        b.add('sphere', '#9aff6a', (x, 0, z), (size, size, size), detail=1)
    s.shape(b)


def icon_pool(s):
    b = Builder()
    b.add('sphere', '#2a2630', (0, 0, 0.3), (0.62, 0.6, 0.42))
    b.add('cone', '#3a3440', (0, 0, 0.58), (0.58, 0.56, 0.04), bottom=1, top=1, sides=14)
    b.add('cone', FIRE, (0, 0, 0.6), (0.5, 0.48, 0.03), bottom=1, top=1, sides=14)
    for x in (-0.38, 0.38):
        b.add('sphere', '#2a2630', (x, 0, 0.02), (0.14, 0.14, 0.1), detail=1)
    fire(b, (0, 0.55), 0, 1.0, 0.3)
    s.shape(b)


def icon_pulse(s):
    b = Builder()
    b.add('sphere', ICE, (0, 0, 0.25), (0.36, 0.36, 0.7), detail=1, smooth=False)
    b.add('sphere', ICE_LIGHT, (-0.12, -0.2, 0.4), (0.08, 0.05, 0.22), detail=1, smooth=False)
    for scale, color in ((0.95, ICE), (0.68, ICE_LIGHT)):
        b.add('torus', color, (0, 0, -0.25), (scale, scale, scale), (90, 0, 0), tube=0.07, steps=28)
    sparkle(b, [(-0.55, 0.45), (0.55, 0.6)], ICE_LIGHT, 0.07)
    s.shape(b)


def icon_rain(s):
    s.part('cloud_big', (0, 0, 0.95), height=0.75)
    b = Builder()
    for x, z in ((-0.5, 0.1), (0, -0.05), (0.5, 0.15)):
        arrow(b, x, z, 0.8, down=True)
    s.shape(b)


def icon_random(s):
    b = Builder()
    pip = '#fff6e0'
    b.add('box', '#d8453a', (0, 0, 0), (0.5, 0.5, 0.5))
    for x, z in ((-0.26, 0.26), (0.26, 0.26), (0, 0), (-0.26, -0.26), (0.26, -0.26)):
        b.add('sphere', pip, (x, -0.5, z), (0.08, 0.02, 0.08), detail=1)
    for x, y in ((-0.24, -0.24), (0.24, 0.24), (0, 0)):
        b.add('sphere', pip, (x, y, 0.5), (0.08, 0.08, 0.02), detail=1)
    for z in (-0.25, 0.25):
        b.add('sphere', pip, (0.5, 0, z), (0.02, 0.08, 0.08), detail=1)
    s.shape(b, spin=-30)


def icon_ricochet(s):
    b = Builder()
    arrow(b, 0, -0.5, 1.0, thick=1.8)
    b.add('torus', GOLD, (0.42, 0, -0.32), (0.2, 0.2, 0.2), (0, 0, 0), tube=0.22, steps=14)
    sparkle(b, [(0.3, -0.05), (0.62, -0.1)], FIRE_LIGHT, 0.08)
    s.shape(b, turn=55)


def icon_slash(s):
    s.part('sword_2handed_color', (0.1, 0, 0), height=1.4, turn=40)
    b = Builder()
    b.add('torus', '#f4fbff', (0, 0.2, 0), (0.85, 0.85, 0.85), (0, 0, 0), arc=110, tube=0.14, steps=24, around=8)
    b.add('torus', '#9fd8ff', (0, 0.12, 0), (0.85, 0.85, 0.85), (0, 0, 0), arc=70, tube=0.08, steps=18, around=8)
    s.shape(b)


def icon_throw(s):
    s.part('sword_1handed', (0.12, 0, 0.1), height=1.35, turn=45)
    b = Builder()
    for offset, length in ((-0.16, 0.42), (0.0, 0.6), (0.16, 0.36)):
        b.add('box', '#ffffff', (-0.42 + offset * 0.7, 0, -0.42 - offset * 0.7), (length / 2, 0.02, 0.035), (0, -45, 0))
    s.shape(b)


def icon_trap(s):
    b = Builder()
    b.add('cone', DARK_WOOD, (0, 0, 0.05), (0.8, 0.5, 0.08), bottom=1, top=1, sides=10)
    for x, y, height in ((0, 0, 1.0), (-0.35, 0.05, 0.75), (0.35, 0.05, 0.8), (-0.18, -0.2, 0.65), (0.2, -0.22, 0.7), (0, 0.22, 0.7)):
        b.add('cone', STEEL, (x, y, 0.1 + height / 2), (0.1, 0.1, height / 2), bottom=1, top=0, sides=6)
    s.shape(b)


def icon_wave(s):
    s.part('sword_1handed', (0, 0, 0.62), height=1.6, turn=180)
    b = Builder()
    b.add('cone', '#7a5230', (0, 0, -0.18), (0.72, 0.5, 0.12), bottom=1, top=0.92, sides=9)
    b.add('cone', '#9b6c40', (0, 0, -0.06), (0.66, 0.45, 0.02), bottom=1, top=1, sides=9)
    for x, z, turn, size in ((-0.36, 0.0, -18, 0.36), (0.38, 0.0, 22, 0.42), (-0.15, 0.0, -6, 0.24)):
        b.add('cone', '#8b8f9e', (x, -0.1, z + size * 0.6), (size * 0.45, size * 0.4, size), (0, turn, 0), bottom=1, top=0, sides=5)
    for x0, x1 in ((-0.6, -0.2), (-0.2, 0.1), (0.1, 0.56)):
        b.add('box', FIRE, ((x0 + x1) / 2, -0.52, -0.08 + (x1 - x0) * 0.08), ((x1 - x0) / 2, 0.02, 0.035), (0, (x1 - x0) * 40, 0))
    s.shape(b)


def icon_wisdom(s):
    s.part('spellbook_closed', height=1.2, spin=-65)
    b = Builder()
    b.add('sphere', '#e0305a', (0.0, -0.4, 0.35), (0.09, 0.05, 0.09), detail=1)
    sparkle(b, [(-0.6, 0.5), (0.55, 0.6)], '#ffe69a', 0.06)
    s.shape(b)


ICONS = {
    name[len('icon_'):]: fn for name, fn in list(globals().items()) if name.startswith('icon_') and callable(fn)
}

os.makedirs(OUT, exist_ok=True)
for name, build in ICONS.items():
    if ONLY and 'icon-' + name not in ONLY:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = Scene()
    build(scene)
    draw(scene.join(), os.path.join(OUT, 'icon-' + name + '.png'), getattr(scene, 'glow', False))
