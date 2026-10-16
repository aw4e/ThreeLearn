"""
Turns a KayKit character into a model the game can animate.

Run (from the project root):
    blender -b -P tools/blender/convert_kaykit.py -- <character.glb> <animations.glb> <out.glb> [height] [r,g,b[m]] [extras]   (a trailing m paints it in one tone)

The game moves limbs in its own vertex shader, driven by part names such as
`swing|p|87|0|0|3` (kind, side, pivot height, knee height, pivot depth, index), and it
reads colors from vertices. So this script poses the rig with an idle frame, bakes the
palette texture into vertex colors, scales the character to the game's size, and exports
each arm and leg as its own named part.
"""
import bpy
import os
import sys
import numpy as np
from mathutils import Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
CHARACTER, ANIMATIONS, OUT = (os.path.abspath(path) for path in argv[:3])
HEIGHT = float(argv[3]) if len(argv) > 3 else 1.4
MONO = len(argv) > 4 and argv[4].endswith('m')
TINT = np.array([float(v) for v in argv[4].rstrip('m').split(',')]) if len(argv) > 4 else np.ones(3)
EXTRAS = argv[5] if len(argv) > 5 else None
POSE = 'Idle_A'

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=CHARACTER)
character = set(bpy.data.objects)
rig = next(obj for obj in character if obj.type == 'ARMATURE')
bodies = sorted(
    (obj for obj in character if obj.type == 'MESH' and obj.data.materials),
    key=lambda obj: obj.name,
)

bpy.ops.import_scene.gltf(filepath=ANIMATIONS)
for obj in set(bpy.data.objects) - character:
    bpy.data.objects.remove(obj, do_unlink=True)

action = bpy.data.actions[POSE]
rig.animation_data_create()
rig.animation_data.action = action
if hasattr(rig.animation_data, 'action_slot') and action.slots:
    rig.animation_data.action_slot = action.slots[0]
bpy.context.scene.frame_set(int(action.frame_range[0]))
graph = bpy.context.evaluated_depsgraph_get()
rig_now = rig.evaluated_get(graph)


def to_linear(value):
    return np.where(value <= 0.04045, value / 12.92, ((value + 0.055) / 1.055) ** 2.4)


def texture_of(obj):
    for material in obj.data.materials:
        if material and material.use_nodes:
            for node in material.node_tree.nodes:
                if node.type == 'TEX_IMAGE' and node.image:
                    return node.image
    return None


def posed_copy(obj):
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(graph))
    mesh.transform(obj.evaluated_get(graph).matrix_world)
    return mesh


def flat_color(obj):
    for material in obj.data.materials:
        if material and material.use_nodes:
            for node in material.node_tree.nodes:
                if node.type == 'BSDF_PRINCIPLED':
                    glow = node.inputs['Emission Color'].default_value
                    if node.inputs['Emission Strength'].default_value > 0 and sum(glow[:3]) > 0:
                        return list(glow)
                    return list(node.inputs['Base Color'].default_value)
    return [0.6, 0.6, 0.6, 1.0]


def paint(mesh, image, fallback):
    layer = mesh.uv_layers.active
    count = len(mesh.loops)
    colors = mesh.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    if not (layer and image):
        base = np.array(fallback)
        if MONO:
            base[:3] = base[:3] @ np.array([0.3, 0.59, 0.11])
        tinted = base * np.append(TINT, 1.0)
        colors.data.foreach_set('color', np.tile(tinted, count))
        return
    width, height = image.size
    pixels = np.empty(width * height * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(height, width, 4)
    uv = np.empty(count * 2, dtype=np.float32)
    layer.data.foreach_get('uv', uv)
    uv = uv.reshape(count, 2)
    x = np.clip((uv[:, 0] * width).astype(int), 0, width - 1)
    y = np.clip((uv[:, 1] * height).astype(int), 0, height - 1)
    sample = pixels[y, x].copy()
    sample[:, :3] = to_linear(sample[:, :3])
    if MONO:
        sample[:, :3] = np.minimum(sample[:, :3] @ np.array([0.3, 0.59, 0.11]), 0.45)[:, None]
    sample[:, :3] *= TINT
    sample[:, 3] = 1.0
    colors.data.foreach_set('color', sample.reshape(-1))


meshes = [(obj, posed_copy(obj)) for obj in bodies]
lows = [min(v.co.z for v in mesh.vertices) for _, mesh in meshes]
highs = [max(v.co.z for v in mesh.vertices) for _, mesh in meshes]
floor, top = min(lows), max(highs)
scale = HEIGHT / (top - floor)
fit = Matrix.Scale(scale, 4) @ Matrix.Translation((0, 0, -floor))


def bone_point(name):
    return fit @ (rig_now.matrix_world @ rig_now.pose.bones[name].head)


LIMBS = {
    'ArmLeft': ('arm', 'upperarm.l'),
    'ArmRight': ('arm', 'upperarm.r'),
    'LegLeft': ('leg', 'upperleg.l'),
    'LegRight': ('leg', 'upperleg.r'),
}

exported = []
for index, (obj, mesh) in enumerate(meshes):
    mesh.transform(fit)
    mesh.update()
    paint(mesh, texture_of(obj), flat_color(obj))
    part = obj.name.split('_')[-1]
    name = 'part|%d' % index
    if part in LIMBS:
        kind, bone = LIMBS[part]
        pivot = bone_point(bone)
        right = pivot.x < 0
        height = round(pivot.z * 100)
        depth = round(pivot.y * 100)
        if kind == 'arm':
            name = 'swing|%s|%d|0|%d|%d' % ('p' if right else 'm', height, depth, index)
        else:
            name = 'swing|%s|%d|0|%d|%d' % ('m' if right else 'p', height, depth, index)
    made = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(made)
    exported.append(made)

head = None
for obj, mesh in meshes:
    if obj.name.split('_')[-1] == 'Head':
        zs = [v.co for v in mesh.vertices]
        low = [min(c[i] for c in zs) for i in range(3)]
        high = [max(c[i] for c in zs) for i in range(3)]
        head = [(low[i] + high[i]) / 2 for i in range(3)] + [(high[i] - low[i]) / 2 for i in range(3)]

if EXTRAS:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import extras
    from shapes import Builder

    build = Builder()
    getattr(extras, EXTRAS)(build, head)
    exported += build.objects(fit=False)

for obj in list(bpy.data.objects):
    if obj not in exported:
        bpy.data.objects.remove(obj, do_unlink=True)

bpy.ops.object.select_all(action='DESELECT')
for obj in exported:
    obj.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format='GLB',
    use_selection=True,
    export_apply=True,
    export_materials='NONE',
    export_vertex_color='ACTIVE',
    export_animations=False,
    export_texcoords=False,
    export_skins=False,
    export_yup=True,
)
print('EXPORTED', OUT, [obj.name for obj in exported])
