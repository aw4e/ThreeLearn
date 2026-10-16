"""
Puts KayKit parts and shapes into one scene and joins them into a single mesh.

Parts live in tools/blender/parts, already baked to vertex colors by convert_prop.py. Every
part stands on z = 0 and is scaled to the given height, then centered on its own middle.
"""
import bpy
import os
from math import radians
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
PARTS = os.path.join(HERE, 'parts')


def recolor(mesh):
    colors = mesh.color_attributes
    source = colors.active_color or colors[0]
    count = len(mesh.loops)
    values = [0.0] * (len(source.data) * 4)
    source.data.foreach_get('color', values)
    if source.domain == 'POINT':
        loop_values = []
        for loop in mesh.loops:
            loop_values += values[loop.vertex_index * 4:loop.vertex_index * 4 + 4]
    else:
        loop_values = values
    while len(colors):
        colors.remove(colors[0])
    layer = colors.new('Col', 'FLOAT_COLOR', 'CORNER')
    layer.data.foreach_set('color', loop_values[:count * 4])
    colors.active_color = layer


class Scene:
    def __init__(self):
        self.objects = []

    def part(self, name, move=(0, 0, 0), height=1.0, turn=0.0, spin=0.0, roll=0.0):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(PARTS, name + '.glb'))
        added = [o for o in bpy.data.objects if o not in before]
        meshes = [o for o in added if o.type == 'MESH']
        for obj in added:
            if obj.type != 'MESH':
                bpy.data.objects.remove(obj, do_unlink=True)
        for obj in meshes:
            obj.parent = None
            recolor(obj.data)
            size = max(v.co.z for v in obj.data.vertices)
            obj.data.transform(Matrix.Translation((0, 0, -size / 2)))
            placed = (
                Matrix.Translation(move)
                @ Matrix.Rotation(radians(turn), 4, 'Y')
                @ Matrix.Rotation(radians(roll), 4, 'X')
                @ Matrix.Rotation(radians(spin), 4, 'Z')
                @ Matrix.Scale(height / max(size, 1e-6), 4)
            )
            obj.data.transform(placed)
            obj.matrix_world = Matrix.Identity(4)
        self.objects += meshes

    def shape(self, build, spin=0.0, turn=0.0):
        for obj in build.objects():
            obj.data.transform(Matrix.Rotation(radians(turn), 4, 'Y') @ Matrix.Rotation(radians(spin), 4, 'Z'))
            obj.matrix_world = Matrix.Identity(4)
            self.objects.append(obj)

    def join(self):
        bpy.ops.object.select_all(action='DESELECT')
        for obj in self.objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = self.objects[0]
        bpy.ops.object.join()
        return bpy.context.view_layer.objects.active
