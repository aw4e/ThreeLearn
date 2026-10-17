"""
Turns a rigged four legged animal (the Quaternius animal rigs) into a model the game can animate.

Run (from the project root):
    blender -b -P tools/blender/convert_animal.py -- <animal.glb> <out.glb> <length> <palette> [head_scale]

The animal is posed in its idle frame, its head scaled up so it sits with the big headed
characters, turned to face -Y, scaled to the given nose to tail length and painted with flat
vertex colors per material. Each leg, picked by the bones that move it, is exported as its own
part named `swing|side|pivot|0|depth|index` so the game swings it, the same as the hand built creatures.
"""
import bpy
import bmesh
import math
import os
import sys
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shapes import rgb

argv = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = (os.path.abspath(path) for path in argv[:2])
LENGTH = float(argv[2])
HEAD_SCALE = float(argv[4]) if len(argv) > 4 else 1.7

# material name -> color, per palette
PALETTES = {
    'wolf': {'Main': '#7d808c', 'Main_Light': '#c9ccd6', 'Eyes_Black': '#ffd24a', 'Nose': '#1b1c24'},
    'frostwolf': {'Main': '#a9cfe6', 'Main_Light': '#eef8ff', 'Eyes_Black': '#6ae0ff', 'Nose': '#2a3a4a'},
}
PALETTE = PALETTES[argv[3]]
FALLBACK = '#888888'

# leg -> bones whose skin belongs to it, and the bone the leg swings from
LEGS = {
    'front.L': (('FrontUpperLeg.L', 'FrontLowerLeg.L', 'FF.L', 'IKFrontLeg.L'), 'FrontUpperLeg.L'),
    'front.R': (('FrontUpperLeg.R', 'FrontLowerLeg.R', 'FF.R', 'IKFrontLeg.R'), 'FrontUpperLeg.R'),
    'back.L': (('BackUpperLeg.L', 'BackLowerLeg.L', 'FFB.L', 'IKBackLeg.L'), 'BackUpperLeg.L'),
    'back.R': (('BackUpperLeg.R', 'BackLowerLeg.R', 'FFB.R', 'IKBackLeg.R'), 'BackUpperLeg.R'),
}
OWNER = {bone: leg for leg, (bones, _) in LEGS.items() for bone in bones}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
rig = next(obj for obj in bpy.data.objects if obj.type == 'ARMATURE')
body = next(obj for obj in bpy.data.objects if obj.type == 'MESH' and obj.vertex_groups)

idle = next((a for a in bpy.data.actions if a.name.endswith('Idle')), None)
rig.animation_data_create()
rig.animation_data.action = idle
if idle and hasattr(rig.animation_data, 'action_slot') and idle.slots:
    rig.animation_data.action_slot = idle.slots[0]
bpy.context.scene.frame_set(int(idle.frame_range[0]) if idle else 0)
# keep the idle pose but drop the action, or it would reset the head scale on the next update
rig.animation_data.action = None
bpy.context.view_layer.update()

graph = bpy.context.evaluated_depsgraph_get()
posed = body.evaluated_get(graph)
mesh = bpy.data.meshes.new_from_object(posed)
mesh.transform(posed.matrix_world)
rig_now = rig.evaluated_get(graph)


def bone_point(name):
    return rig_now.matrix_world @ rig_now.pose.bones[name].head


# Chibi proportions to match the KayKit characters, shaped on the posed mesh by bone weights
# (scaling the bones themselves fights the rig's IK): a big head, a thick body and legs, a short tail.
names = [group.name for group in body.vertex_groups]


def weight(vertex, prefixes):
    return sum(g.weight for g in vertex.groups if names[g.group].startswith(prefixes))


lift = Vector((0, 0, min(v.co.z for v in mesh.vertices)))
head_root = bone_point('Head') - lift
tail_root = bone_point('Tail1') - lift
spine = (bone_point('Torso') + bone_point('Back')) / 2 - lift
shoulder = bone_point('FrontUpperLeg.L').z - lift.z
LEG_SQUASH = 0.72
for vertex in mesh.vertices:
    vertex.co.z -= lift.z


def reshaped(point):
    """Where a point on the hips or shoulders ends up after the legs are shortened."""
    z = point.z - lift.z
    return Vector((point.x, point.y, z * LEG_SQUASH if z < shoulder else z - shoulder * (1 - LEG_SQUASH)))

for source, vertex in zip(body.data.vertices, mesh.vertices):
    co = vertex.co
    head = min(1.0, weight(source, ('Head', 'Ear')) + 0.5 * weight(source, ('Neck3',)))
    tail = min(1.0, weight(source, ('Tail',)))
    leg = min(1.0, sum(g.weight for g in source.groups if names[g.group] in OWNER))
    if head > 0:
        co += (co - head_root) * (HEAD_SCALE - 1) * head
    if tail > 0:
        co += (tail_root - co) * 0.3 * tail
    trunk = max(0.0, 1 - head - tail - leg)
    co.x = spine.x + (co.x - spine.x) * (1 + 0.3 * trunk + 0.35 * leg)
    co.z = spine.z + (co.z - spine.z) * (1 + 0.18 * trunk)
    # shorter legs: squash everything below the shoulders, and lower the rest to meet it
    co.z = co.z * LEG_SQUASH if co.z < shoulder else co.z - shoulder * (1 - LEG_SQUASH)


# face -Y: the head goes forward, the tail goes back
ahead = bone_point('Head') - bone_point('Tail1')
turn = math.atan2(ahead.x, -ahead.y)
spin = Matrix.Rotation(turn, 4, 'Z')
mesh.transform(spin)
zs = [v.co.z for v in mesh.vertices]
ys = [v.co.y for v in mesh.vertices]
xs = [v.co.x for v in mesh.vertices]
scale = LENGTH / (max(ys) - min(ys))
fit = (
    Matrix.Scale(scale, 4)
    @ Matrix.Translation((-(max(xs) + min(xs)) / 2, -(max(ys) + min(ys)) / 2, -min(zs)))
)
mesh.transform(fit)
place = fit @ spin

# which leg (if any) owns each vertex: the bone with the largest weight decides
owner_of = []
for vertex in body.data.vertices:
    best = max(vertex.groups, key=lambda g: g.weight, default=None)
    owner_of.append(OWNER.get(names[best.group]) if best else None)

materials = [slot.material.name if slot.material else '' for slot in body.material_slots]
parts = {}
for polygon in mesh.polygons:
    votes = [owner_of[i] for i in polygon.vertices]
    leg = max(set(votes), key=votes.count)
    parts.setdefault(leg, []).append(polygon.index)


def part_mesh(indices):
    source = bmesh.new()
    source.from_mesh(mesh)
    keep = set(indices)
    layer = source.loops.layers.float_color.new('Col')
    for face in source.faces:
        color = rgb(PALETTE.get(materials[face.material_index], FALLBACK)) if materials else rgb(FALLBACK)
        for loop in face.loops:
            loop[layer] = color
    bmesh.ops.delete(source, geom=[f for f in source.faces if f.index not in keep], context='FACES')
    # the importer splits every face apart; weld them back so smoothing can blend across faces
    bmesh.ops.remove_doubles(source, verts=source.verts, dist=1e-5)
    out = bpy.data.meshes.new('part')
    source.to_mesh(out)
    source.free()
    out.color_attributes.active_color = out.color_attributes[0]
    # smooth like the characters, keeping the creases of ears, paws and muzzle
    for polygon in out.polygons:
        polygon.use_smooth = True
    out.set_sharp_from_angle(angle=math.radians(60))
    return out


exported = []
for index, (leg, faces) in enumerate(sorted(parts.items(), key=lambda item: item[0] or '')):
    if leg is None:
        name = 'body'
    else:
        pivot = place @ reshaped(bone_point(LEGS[leg][1]))
        back = leg.startswith('back')
        # diagonal pairs step together, as in a trot
        side = 'm' if (pivot.x < 0) != back else 'p'
        name = 'swing|%s|%d|0|%d|%d' % (side, round(pivot.z * 100), round(pivot.y * 100), index)
    obj = bpy.data.objects.new(name, part_mesh(faces))
    bpy.context.scene.collection.objects.link(obj)
    exported.append(obj)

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
    export_skins=False,
    export_texcoords=False,
    export_yup=True,
)
print('EXPORTED', OUT, [obj.name for obj in exported])
