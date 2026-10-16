"""
Low poly shapes shared by the model and icon scripts.

A Builder collects spheres and cones, each with one flat vertex color, into named parts. The
creature scripts name a part `swing|side|pivot|0|depth|index` to make it a limb the game animates.
"""
import bpy
import bmesh
from math import cos, pi, radians, sin
from mathutils import Matrix, Vector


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
        elif shape == 'torus':
            arc = radians(options.get('arc', 360))
            steps = options.get('steps', 20)
            around = options.get('around', 8)
            tube = options.get('tube', 0.15)
            closed = arc >= 2 * pi - 1e-6
            count = steps if closed else steps + 1
            rows = []
            for i in range(count):
                turn = arc * i / steps
                row = []
                for j in range(around):
                    angle = 2 * pi * j / around
                    reach = 1 + tube * cos(angle)
                    row.append(part.verts.new((cos(turn) * reach, tube * sin(angle), sin(turn) * reach)))
                rows.append(row)
            for i in range(steps if closed else steps):
                here, there = rows[i], rows[(i + 1) % count]
                for j in range(around):
                    part.faces.new((here[j], here[(j + 1) % around], there[(j + 1) % around], there[j]))
        elif shape == 'box':
            bmesh.ops.create_cube(part, size=2)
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

    def objects(self, height=None, lift=0.0):
        meshes = {}
        for group, part in self.groups.items():
            bmesh.ops.recalc_face_normals(part, faces=part.faces)
            mesh = bpy.data.meshes.new(group)
            part.to_mesh(mesh)
            part.free()
            mesh.color_attributes.active_color = mesh.color_attributes[0]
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
        return objects

    def export(self, path, height=None, lift=0.0):
        objects = self.objects(height, lift)
        bpy.ops.object.select_all(action='DESELECT')
        for obj in objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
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
