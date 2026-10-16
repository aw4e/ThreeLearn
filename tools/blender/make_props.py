"""
Builds the models that no free pack has: snowman, glowing mushroom, haystack, obsidian
spikes, two braziers, wolves, bull, gargoyle, imp and wisp.

Run (from the project root):
    blender -b -P tools/blender/make_props.py -- <out_dir>

Creatures keep each leg, arm and wing as its own part named `swing|side|pivot|0|depth|index`
so the game can animate them. Every model is made of flat shaded low poly shapes with one vertex color each, the same look as
the KayKit models, and is exported with the settings the game expects.
"""
import bpy
import bmesh
import os
import sys
from math import cos, radians, sin
from mathutils import Matrix, Vector

OUT_DIR = os.path.abspath(sys.argv[sys.argv.index('--') + 1])


def linear(channel):
    return channel / 12.92 if channel <= 0.04045 else ((channel + 0.055) / 1.055) ** 2.4


def rgb(hex_color):
    value = hex_color.lstrip('#')
    return [linear(int(value[i:i + 2], 16) / 255) for i in (0, 2, 4)] + [1.0]


class Builder:
    def __init__(self):
        self.groups = {}
        self.limbs = 0

    def target(self, group):
        if group not in self.groups:
            mesh = bmesh.new()
            mesh.loops.layers.float_color.new('Col')
            self.groups[group] = mesh
        return self.groups[group]

    def add(self, shape, hex_color, move=(0, 0, 0), scale=(1, 1, 1), tilt=(0, 0, 0), group='body', **options):
        part = bmesh.new()
        if shape == 'sphere':
            bmesh.ops.create_icosphere(part, subdivisions=options.get('detail', 2), radius=1)
        elif shape == 'cone':
            bmesh.ops.create_cone(
                part,
                cap_ends=True,
                segments=options.get('sides', 8),
                radius1=options.get('bottom', 1),
                radius2=options.get('top', 0),
                depth=2,
            )
        rotation = (
            Matrix.Rotation(radians(tilt[2]), 4, 'Z')
            @ Matrix.Rotation(radians(tilt[1]), 4, 'Y')
            @ Matrix.Rotation(radians(tilt[0]), 4, 'X')
        )
        part.transform(
            Matrix.Translation(move) @ rotation @ Matrix.Diagonal(Vector((*scale, 1)))
        )
        color = rgb(hex_color)
        layer = part.loops.layers.float_color.new('Col')
        for face in part.faces:
            face.smooth = shape == 'sphere'
            for loop in face.loops:
                loop[layer] = color
        temp = bpy.data.meshes.new('part')
        part.to_mesh(temp)
        part.free()
        self.target(group).from_mesh(temp)
        bpy.data.meshes.remove(temp)

    def pillar(
        self, hex_color, base, height, radius, top=None, sides=8, tilt=(0, 0, 0), sink=0.0, group='body'
    ):
        self.add(
            'cone',
            hex_color,
            move=(base[0], base[1], base[2] + height / 2 - sink),
            scale=(1, 1, height / 2),
            tilt=tilt,
            bottom=radius,
            top=radius if top is None else top,
            sides=sides,
            group=group,
        )

    def limb(self, x, y, pivot, opposite=False):
        side = 'm' if (x < 0) != opposite else 'p'
        self.limbs += 1
        return 'swing|%s|%d|0|%d|%d' % (side, round(pivot * 100), round(y * 100), self.limbs)

    def export(self, name, height=None, lift=0.0):
        meshes = {}
        for group, part in self.groups.items():
            bmesh.ops.recalc_face_normals(part, faces=part.faces)
            mesh = bpy.data.meshes.new(group)
            part.to_mesh(mesh)
            part.free()
            meshes[group] = mesh
        zs = [v.co.z for mesh in meshes.values() for v in mesh.vertices]
        low, high = min(zs), max(zs)
        scale = 1.0 if height is None else height / (high - low)
        fit = Matrix.Translation((0, 0, lift)) @ Matrix.Scale(scale, 4) @ Matrix.Translation((0, 0, -low))
        objects = []
        for group, mesh in meshes.items():
            mesh.transform(fit)
            obj = bpy.data.objects.new(group, mesh)
            bpy.context.scene.collection.objects.link(obj)
            objects.append(obj)
        bpy.ops.object.select_all(action='DESELECT')
        for obj in objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
        path = os.path.join(OUT_DIR, name + '.glb')
        bpy.ops.export_scene.gltf(
            filepath=path,
            export_format='GLB',
            use_selection=True,
            export_apply=True,
            export_materials='NONE',
            export_vertex_color='ACTIVE',
            export_animations=False,
            export_skins=False,
            export_texcoords=False,
            export_yup=True,
        )
        for obj in objects:
            bpy.data.objects.remove(obj, do_unlink=True)
        print('EXPORTED', path)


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
    build.export('prop-snow-snowman', 1.9)


def mushroom():
    build = Builder()
    build.pillar('#efe4c8', (0, 0, 0), 0.8, 0.2, top=0.15, sides=7)
    build.add('sphere', '#2fa588', (0, 0, 0.85), (0.8, 0.8, 0.5))
    build.add('sphere', '#58d8a8', (0, 0, 1.02), (0.5, 0.5, 0.26))
    for x, y in ((0.4, 0.2), (-0.35, 0.3), (0.05, -0.5), (-0.25, -0.3)):
        build.add('sphere', '#e8ffd8', (x, y, 1.12 - (x * x + y * y) * 0.5), (0.12, 0.12, 0.05), detail=1)
    build.add('sphere', '#efe4c8', (0.6, 0.3, 0.08), (0.14, 0.14, 0.1), detail=1)
    build.export('prop-swamp-mushroom', 1.2)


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
    build.export(name, 1.1)


def haystack():
    build = Builder()
    straw, shade, rope = '#e0b84e', '#c79a3a', '#8a5a2b'
    build.pillar(shade, (0, 0, 0), 0.5, 0.7, top=0.62, sides=9)
    build.pillar(straw, (0, 0, 0.5), 0.5, 0.62, top=0.3, sides=9)
    build.add('sphere', straw, (0, 0, 1.0), (0.32, 0.32, 0.26))
    build.pillar(rope, (0, 0, 0.42), 0.07, 0.66, sides=9)
    build.add('cone', straw, (0.05, 0, 1.28), (0.05, 0.05, 0.28), (0, 12, 0), bottom=1, top=0, sides=5)
    build.export('prop-meadow-haystack', 1.35)


def spikes():
    build = Builder()
    rock, glow = '#2b2431', '#c3341c'
    build.pillar(rock, (0, 0, 0), 0.25, 0.7, top=0.5, sides=7)
    for x, y, height, lean in ((0, 0, 2.0, 0), (0.4, 0.1, 1.3, 14), (-0.38, -0.05, 1.5, -12), (0.1, -0.4, 1.0, 8)):
        build.pillar(rock, (x, y, 0.2), height, 0.2, top=0.0, sides=5, tilt=(lean, -lean, 0))
        build.pillar(glow, (x, y, 0.2), height * 0.25, 0.205, top=0.15, sides=5, tilt=(lean, -lean, 0))
    build.export('prop-ember-spike', 1.8)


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
    build.export(name)


def bull(name):
    build = Builder()
    coat, dark, belly, horn = '#a24e2a', '#6e301d', '#d08a56', '#efe6cf'
    build.add('sphere', coat, (0, 0.05, 0.74), (0.5, 0.8, 0.42))
    build.add('sphere', belly, (0, 0, 0.58), (0.4, 0.6, 0.2))
    build.add('sphere', dark, (0, -0.45, 0.95), (0.46, 0.4, 0.38))
    build.add('sphere', coat, (0, -1.0, 0.8), (0.3, 0.32, 0.3))
    build.add('sphere', belly, (0, -1.28, 0.7), (0.22, 0.15, 0.17))
    build.add('sphere', '#f2c14e', (0, -1.42, 0.66), (0.06, 0.03, 0.06), detail=1)
    for x in (-1, 1):
        build.add(
            'cone', horn, (x * 0.44, -1.0, 1.08), (0.07, 0.07, 0.3), (0, x * 55, 0), bottom=1, top=0, sides=5
        )
        build.add('sphere', '#ffd84a', (x * 0.14, -1.28, 0.9), (0.04, 0.04, 0.04), detail=1)
        build.add(
            'cone', dark, (x * 0.36, -0.85, 0.9), (0.14, 0.04, 0.08), (0, x * 80, 0), bottom=1, top=0, sides=4
        )
    build.add('cone', dark, (0, 0.92, 0.55), (0.04, 0.04, 0.38), (160, 0, 0), bottom=1, top=0.7, sides=5)
    build.add('sphere', dark, (0, 0.98, 0.2), (0.08, 0.08, 0.12), detail=1)
    legs(build, 0.58, coat, '#2b2230', 0.1, 0.3, (-0.5, 0.55))
    build.export(name)


def gargoyle():
    build = Builder()
    stone, dark, eye = '#8d909e', '#5a5d6b', '#ff4a3a'
    build.add('sphere', stone, (0, 0, 1.0), (0.38, 0.28, 0.5))
    build.add('sphere', dark, (0, 0.02, 0.62), (0.3, 0.24, 0.2))
    build.add('sphere', stone, (0, -0.08, 1.64), (0.27, 0.25, 0.25))
    build.add('cone', dark, (0, -0.3, 1.57), (0.1, 0.1, 0.12), (90, 0, 0), bottom=1, top=0.6, sides=5)
    for x in (-1, 1):
        build.add(
            'cone', dark, (x * 0.17, -0.05, 1.93), (0.06, 0.06, 0.2), (0, x * 25, 0), bottom=1, top=0, sides=5
        )
        build.add('sphere', eye, (x * 0.1, -0.29, 1.68), (0.045, 0.03, 0.045), detail=1)
    build.add('cone', dark, (0, 0.5, 0.5), (0.09, 0.09, 0.45), (-130, 0, 0), bottom=1, top=0, sides=5)
    for x in (-0.5, 0.5):
        group = build.limb(x, 0, 1.3, opposite=True)
        build.pillar(stone, (x, 0, 0.6), 0.7, 0.1, top=0.13, sides=6, group=group)
        build.add('sphere', dark, (x, -0.02, 0.58), (0.12, 0.13, 0.1), detail=1, group=group)
        group = build.limb(x * 0.4, 0, 0.62)
        build.pillar(stone, (x * 0.4, 0, 0.04), 0.58, 0.1, top=0.14, sides=6, group=group)
        build.add('sphere', dark, (x * 0.4, -0.06, 0.05), (0.13, 0.2, 0.06), detail=1, group=group)
    for x in (-1, 1):
        group = build.limb(x * 0.3, 0.2, 1.3, opposite=True)
        build.add('sphere', dark, (x * 1.0, 0.25, 1.5), (0.75, 0.04, 0.5), (0, 0, x * -12), group=group)
        build.add('sphere', stone, (x * 1.1, 0.26, 1.75), (0.5, 0.045, 0.2), (0, 0, x * -12), group=group)
        build.add(
            'cone', stone, (x * 0.75, 0.2, 1.85), (0.05, 0.05, 0.7), (0, x * 90, 0),
            bottom=1, top=0.6, sides=5, group=group,
        )
    build.export('gargoyle')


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
        build.add('sphere', dark, (x * 0.6, 0.18, 1.12), (0.5, 0.03, 0.36), (0, 0, x * -15), group=group)
        build.add(
            'cone', horn, (x * 0.4, 0.15, 1.3), (0.04, 0.04, 0.45), (0, x * 90, 0),
            bottom=1, top=0.5, sides=5, group=group,
        )
    build.export('imp')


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
    build.export('wisp', 0.97, lift=0.38)


bpy.ops.wm.read_factory_settings(use_empty=True)
haystack()
spikes()
snowman()
mushroom()
brazier('prop-ember-brazier', False)
brazier('prop-keep-brazier', True)
wolf('wolf', '#8a8d99', '#5c5f6c', '#c4c7d0', '#ffd24a')
wolf('frostwolf', '#c8e4f4', '#8fb6d4', '#f2fbff', '#6ae0ff')
bull('bull')
gargoyle()
imp()
wisp()
