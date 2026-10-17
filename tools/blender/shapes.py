"""
Low poly shapes shared by the model and icon scripts.

A Builder collects spheres and cones, each with one flat vertex color, into named parts. The
creature scripts name a part `swing|side|pivot|0|depth|index` to make it a limb the game animates.
"""
import bpy
import bmesh
from math import cos, hypot, pi, radians, sin
from mathutils import Matrix, Vector


def linear(channel):
    return channel / 12.92 if channel <= 0.04045 else ((channel + 0.055) / 1.055) ** 2.4


def rgb(hex_color):
    value = hex_color.lstrip('#')
    return [linear(int(value[i:i + 2], 16) / 255) for i in (0, 2, 4)] + [1.0]


def fire(build, base, angle, length, radius, depth=0.0):
    """Three flame tongues, each in red, orange and yellow layers, rising from base in the x z plane."""
    tongues = ((1.0, 1.0, 0), (0.7, 0.72, 26), (0.62, 0.66, -28))
    layers = ((1.0, 1.0, '#e8431a', 0.06), (0.86, 0.72, '#ff7a2a', -0.08), (0.66, 0.45, '#ffd04a', -0.22))
    for reach, width, turn in tongues:
        heading = radians(angle + turn)
        for stretch, thin, color, offset in layers:
            size = length * reach * stretch
            end = (base[0] + sin(heading) * size, base[1] + cos(heading) * size)
            build.add(
                'flame', color, (0, depth + offset, 0), start=base, end=end, radius=radius * width * thin,
                bulge=(cos(heading) * 0.12 * size, -sin(heading) * 0.12 * size),
            )


def bolt(build, center=(0.0, 0.0), size=1.0, depth=0.0):
    """A zigzag lightning bolt standing in the x z plane: yellow body, white hot core."""
    outline = [(0.05, 1.0), (0.55, 1.0), (0.2, 0.25), (0.55, 0.25), (-0.3, -1.0), (-0.05, -0.1), (-0.4, -0.1)]
    cx, cz = center
    for scale, color, thick, shift in ((1.0, '#ffe23a', 0.26, 0.0), (0.62, '#ffffff', 0.08, -0.12)):
        points = [(cx + (x * scale + 0.02 * (1 - scale)) * size, cz + z * scale * size) for x, z in outline]
        # tipped back a little so its face catches the light
        build.add('prism', color, (0, depth + shift * size, 0), tilt=(-28, 0, 0), points=points, depth=thick * size)


def molten_rock(build, center, size):
    """A dark volcanic boulder with glowing cracks on the side facing the camera."""
    x, y, z = center
    build.add('sphere', '#5c3b30', center, (size, size * 0.92, size * 0.88), (12, 20, 8), detail=1, smooth=False)
    build.add('sphere', '#74503f', (x - size * 0.25, y - size * 0.2, z + size * 0.3), (size * 0.55, size * 0.5, size * 0.45), detail=1, smooth=False)
    for dx, dz, spot in ((0.3, -0.1, 0.24), (-0.25, -0.35, 0.18), (0.05, 0.35, 0.15), (-0.45, 0.15, 0.13)):
        at = (x + dx * size, y - size * 0.82, z + dz * size)
        build.add('sphere', '#ff5a1a', at, (spot * size, spot * size * 0.35, spot * size * 0.7), detail=1)
        build.add('sphere', '#ffd04a', (at[0], at[1] - 0.03 * size, at[2]), (spot * size * 0.5, spot * size * 0.2, spot * size * 0.35), detail=1)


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
        elif shape == 'flame':
            start, end = options['start'], options['end']
            bulge = options.get('bulge', (0.0, 0.0))
            radius = options.get('radius', 0.4)
            steps = options.get('steps', 14)
            around = options.get('around', 10)
            path = []
            for i in range(steps + 1):
                t = i / steps
                path.append(
                    (
                        start[0] + (end[0] - start[0]) * t + bulge[0] * sin(pi * t),
                        start[1] + (end[1] - start[1]) * t + bulge[1] * sin(pi * t),
                    )
                )
            rows = []
            for i, (cx, cz) in enumerate(path):
                t = i / steps
                reach = radius * sin(min(t / 0.3, 1) * pi / 2) * (1 - t) ** 0.9
                ahead, behind = path[min(i + 1, steps)], path[max(i - 1, 0)]
                dx, dz = ahead[0] - behind[0], ahead[1] - behind[1]
                length = hypot(dx, dz) or 1.0
                dx, dz = dx / length, dz / length
                if reach <= 1e-4:
                    rows.append(part.verts.new((cx, 0, cz)))
                    continue
                rows.append(
                    [
                        part.verts.new(
                            (
                                cx - dz * cos(2 * pi * j / around) * reach,
                                sin(2 * pi * j / around) * reach * 0.8,
                                cz + dx * cos(2 * pi * j / around) * reach,
                            )
                        )
                        for j in range(around)
                    ]
                )
            for i in range(steps):
                here, there = rows[i], rows[i + 1]
                for j in range(around):
                    k = (j + 1) % around
                    if isinstance(here, list) and isinstance(there, list):
                        part.faces.new((here[j], here[k], there[k], there[j]))
                    elif isinstance(there, list):
                        part.faces.new((here, there[k], there[j]))
                    else:
                        part.faces.new((here[j], here[k], there))
        elif shape == 'prism':
            # a flat outline in the x z plane, given as (x, z) points, pushed out along y
            outline = options['points']
            depth = options.get('depth', 0.2)
            front = [part.verts.new((x, -depth / 2, z)) for x, z in outline]
            back = [part.verts.new((x, depth / 2, z)) for x, z in outline]
            part.faces.new(front)
            part.faces.new(list(reversed(back)))
            for i in range(len(outline)):
                j = (i + 1) % len(outline)
                part.faces.new((front[i], back[i], back[j], front[j]))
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
            face.smooth = options.get('smooth', shape in ('sphere', 'flame'))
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

    def branch(self, hex_color, start, end, radius, tip=None, sides=7, group='body'):
        """A tapered cone running from start to end, for trunks, branches and roots."""
        a, b = Vector(start), Vector(end)
        direction = b - a
        euler = direction.to_track_quat('Z', 'Y').to_euler()
        self.add(
            'cone',
            hex_color,
            move=tuple((a + b) / 2),
            scale=(1, 1, direction.length / 2),
            tilt=tuple(v * 180 / pi for v in euler),
            bottom=radius,
            top=radius * 0.55 if tip is None else tip,
            sides=sides,
            group=group,
        )
        joint = radius * 0.55 if tip is None else tip
        if joint > 0:
            # a ball on the end hides the seam where the next branch starts
            self.add('sphere', hex_color, tuple(b), (joint,) * 3, detail=1, group=group)

    def limb(self, x, y, pivot, opposite=False):
        side = 'm' if (x < 0) != opposite else 'p'
        self.limbs += 1
        return 'swing|%s|%d|0|%d|%d' % (side, round(pivot * 100), round(y * 100), self.limbs)

    def objects(self, height=None, lift=0.0, fit=True):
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
        place = (
            Matrix.Translation((0, 0, lift)) @ Matrix.Scale(scale, 4) @ Matrix.Translation((0, 0, -low))
            if fit
            else Matrix.Identity(4)
        )
        objects = []
        for group, mesh in meshes.items():
            mesh.transform(place)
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
