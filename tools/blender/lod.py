"""
Writes lighter copies of the detailed models for the low and medium quality tiers.

Each part keeps its name (the game animates limbs by name) and its vertex colors; only its
triangle count drops, to roughly TARGET for the whole model. Small models are skipped.

Run (from the project root):
    blender -b -P tools/blender/lod.py -- public/models public/models/lod
"""
import bpy
import os
import sys

argv = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = (os.path.abspath(path) for path in argv[:2])
TARGET = 3600
SKIP_BELOW = 5000
os.makedirs(OUT, exist_ok=True)


def triangles(meshes):
    return sum(len(p.vertices) - 2 for obj in meshes for p in obj.data.polygons)


for name in sorted(os.listdir(SRC)):
    if not name.endswith('.glb'):
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, name))
    meshes = [obj for obj in bpy.data.objects if obj.type == 'MESH']
    before = triangles(meshes)
    if before < SKIP_BELOW:
        continue
    ratio = TARGET / before
    for obj in meshes:
        bpy.context.view_layer.objects.active = obj
        decimate = obj.modifiers.new('lod', 'DECIMATE')
        decimate.ratio = ratio
        decimate.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier='lod')
        if obj.data.color_attributes:
            obj.data.color_attributes.active_color = obj.data.color_attributes[0]
    bpy.ops.object.select_all(action='DESELECT')
    for obj in meshes:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT, name),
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
    print('LOD', name, before, '->', triangles(meshes))
