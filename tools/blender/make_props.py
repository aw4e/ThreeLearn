"""
Builds the few props that no free pack has: snowman, glowing mushroom, haystack, obsidian
spikes and two braziers.

Run (from the project root):
    blender -b -P tools/blender/make_props.py -- <out_dir>

Every prop is made of flat shaded low poly shapes with one vertex color each, the same look as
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
        self.mesh = bmesh.new()
        self.layer = self.mesh.loops.layers.float_color.new('Col')

    def add(self, shape, hex_color, move=(0, 0, 0), scale=(1, 1, 1), tilt=(0, 0, 0), **options):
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
            face.smooth = False
            for loop in face.loops:
                loop[layer] = color
        temp = bpy.data.meshes.new('part')
        part.to_mesh(temp)
        part.free()
        self.mesh.from_mesh(temp)
        bpy.data.meshes.remove(temp)

    def pillar(self, hex_color, base, height, radius, top=None, sides=8, tilt=(0, 0, 0), sink=0.0):
        self.add(
            'cone',
            hex_color,
            move=(base[0], base[1], base[2] + height / 2 - sink),
            scale=(1, 1, height / 2),
            tilt=tilt,
            bottom=radius,
            top=radius if top is None else top,
            sides=sides,
        )

    def export(self, name, height):
        bmesh.ops.recalc_face_normals(self.mesh, faces=self.mesh.faces)
        mesh = bpy.data.meshes.new(name)
        self.mesh.to_mesh(mesh)
        self.mesh.free()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        low = min(v.co.z for v in mesh.vertices)
        high = max(v.co.z for v in mesh.vertices)
        mesh.transform(Matrix.Scale(height / (high - low), 4) @ Matrix.Translation((0, 0, -low)))
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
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


bpy.ops.wm.read_factory_settings(use_empty=True)
haystack()
spikes()
snowman()
mushroom()
brazier('prop-ember-brazier', False)
brazier('prop-keep-brazier', True)
