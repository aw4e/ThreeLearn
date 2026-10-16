"""
Turns a static KayKit model (prop, gem, chest) into a model the game can draw.

Run (from the project root):
    blender -b -P tools/blender/convert_prop.py -- <in.glb|gltf|fbx[,more]> <out.glb> <height> [r,g,b] [turn]

The model is merged into one mesh, its palette texture is baked into vertex colors, it is
scaled to the given height and stands on the ground centered on its footprint. The optional
r,g,b multiplies every color, to recolor a rock or tree, and turn rotates it about the
vertical axis in degrees.
"""
import bpy
import os
import sys
from math import radians
import numpy as np
from mathutils import Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
SOURCES = [os.path.abspath(path) for path in argv[0].split(',')]
OUT = os.path.abspath(argv[1])
HEIGHT = float(argv[2])
TINT = np.array([float(v) for v in argv[3].split(',')] + [1.0]) if len(argv) > 3 else np.ones(4)
TURN = float(argv[4]) if len(argv) > 4 else 0.0

bpy.ops.wm.read_factory_settings(use_empty=True)
for source in SOURCES:
    if source.lower().endswith('.fbx'):
        bpy.ops.import_scene.fbx(filepath=source)
    else:
        bpy.ops.import_scene.gltf(filepath=source)
sources = [obj for obj in bpy.data.objects if obj.type == 'MESH' and obj.data.materials]
print('SOURCES', [(o.name, len(o.data.vertices)) for o in sources])
graph = bpy.context.evaluated_depsgraph_get()


def to_linear(value):
    return np.where(value <= 0.04045, value / 12.92, ((value + 0.055) / 1.055) ** 2.4)


def material_color(material):
    if material and material.use_nodes:
        for node in material.node_tree.nodes:
            if node.type == 'BSDF_PRINCIPLED':
                return np.array(node.inputs['Base Color'].default_value)
    return np.array([0.6, 0.6, 0.6, 1.0])


def texture_of(material):
    if material and material.use_nodes:
        for node in material.node_tree.nodes:
            if node.type == 'TEX_IMAGE' and node.image:
                return node.image
    return None


def baked_colors(mesh):
    count = len(mesh.loops)
    colors = np.tile(material_color(mesh.materials[0] if mesh.materials else None), (count, 1))
    layer = mesh.uv_layers.active
    if layer is None:
        return colors
    uv = np.empty(count * 2, dtype=np.float32)
    layer.data.foreach_get('uv', uv)
    uv = uv.reshape(count, 2)
    slot_of_loop = np.zeros(count, dtype=int)
    for polygon in mesh.polygons:
        slot_of_loop[polygon.loop_start:polygon.loop_start + polygon.loop_total] = polygon.material_index
    for slot, material in enumerate(mesh.materials):
        loops = slot_of_loop == slot
        image = texture_of(material)
        if image is None:
            colors[loops] = material_color(material)
            continue
        width, height = image.size
        pixels = np.empty(width * height * 4, dtype=np.float32)
        image.pixels.foreach_get(pixels)
        pixels = pixels.reshape(height, width, 4)
        x = np.clip((uv[loops, 0] * width).astype(int), 0, width - 1)
        y = np.clip((uv[loops, 1] * height).astype(int), 0, height - 1)
        sample = pixels[y, x].copy()
        sample[:, :3] = to_linear(sample[:, :3])
        colors[loops] = sample
    return colors


made = []
for index, obj in enumerate(sources):
    now = obj.evaluated_get(graph)
    mesh = bpy.data.meshes.new_from_object(now)
    mesh.transform(Matrix.Rotation(radians(TURN), 4, 'Z') @ now.matrix_world)
    colors = baked_colors(mesh) * TINT
    colors[:, 3] = 1.0
    layer = mesh.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    layer.data.foreach_set('color', colors.astype(np.float32).reshape(-1))
    mesh.materials.clear()
    clone = bpy.data.objects.new('part%d' % index, mesh)
    bpy.context.scene.collection.objects.link(clone)
    made.append(clone)

for obj in sources:
    bpy.data.objects.remove(obj, do_unlink=True)
for obj in list(bpy.data.objects):
    if obj not in made:
        bpy.data.objects.remove(obj, do_unlink=True)

bpy.ops.object.select_all(action='DESELECT')
for obj in made:
    obj.select_set(True)
bpy.context.view_layer.objects.active = made[0]
if len(made) > 1:
    bpy.ops.object.join()
prop = bpy.context.view_layer.objects.active
mesh = prop.data
points = np.array([v.co[:] for v in mesh.vertices])
low, high = points.min(axis=0), points.max(axis=0)
scale = HEIGHT / (high[2] - low[2])
fit = (
    Matrix.Scale(scale, 4)
    @ Matrix.Translation((-(low[0] + high[0]) / 2, -(low[1] + high[1]) / 2, -low[2]))
)
mesh.transform(fit)
prop.name = os.path.splitext(os.path.basename(OUT))[0]

bpy.ops.object.select_all(action='DESELECT')
prop.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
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
print('EXPORTED', OUT)
