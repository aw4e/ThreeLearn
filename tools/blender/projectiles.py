"""
Builds the flying weapon models and the falling meteor.

Run (from the project root):
    blender -b -P tools/blender/projectiles.py -- <out_dir>

Arrows, the thrown sword and the pulse crystal point along +X, the way the game flies them.
"""
import bpy
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from compose import Scene
from shapes import Builder

OUT_DIR = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
WOOD, STEEL = '#9b6532', '#c4cad6'
FIRE, FIRE_LIGHT, ICE, ICE_LIGHT = '#ff7a2a', '#ffd04a', '#58b8f0', '#d8f4ff'


def export(scene, name):
    obj = scene.join()
    obj.name = name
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
    print('EXPORTED', path)


def arrow():
    scene, build = Scene(), Builder()
    build.add('cone', WOOD, (0, 0, 0.5), (0.05, 0.05, 0.62), (0, 90, 0), bottom=1, top=1, sides=7)
    build.add('cone', STEEL, (0.78, 0, 0.5), (0.15, 0.09, 0.2), (0, 90, 0), bottom=1, top=0, sides=4)
    for x, color in ((-0.5, '#d8453a'), (-0.36, '#f1ece0')):
        build.add('box', color, (x, 0, 0.5), (0.09, 0.012, 0.12))
        build.add('box', color, (x, 0, 0.5), (0.09, 0.12, 0.012))
    scene.shape(build)
    export(scene, 'fx-arrow')


def sword():
    scene = Scene()
    scene.part('sword_1handed', (0, 0, 0.5), height=1.5, turn=90)
    export(scene, 'fx-sword')


def orb():
    scene = Scene()
    scene.part('Rock_3_K', (0, 0, 0.5), height=0.95)
    export(scene, 'fx-orb')


def pulse():
    scene, build = Scene(), Builder()
    build.add('cone', ICE, (0.38, 0, 0.5), (0.3, 0.3, 0.32), (0, 90, 0), bottom=1, top=0, sides=6)
    build.add('cone', '#2f8fd8', (0.0, 0, 0.5), (0.3, 0.3, 0.26), (0, -90, 0), bottom=1, top=0, sides=6)
    for x, size, color in ((-0.42, 0.2, ICE), (-0.66, 0.15, ICE_LIGHT), (-0.86, 0.1, ICE)):
        build.add('sphere', color, (x, 0, 0.5), (size, size * 0.9, size * 0.9), detail=1)
    scene.shape(build)
    export(scene, 'fx-pulse')


def meteor():
    scene, build = Scene(), Builder()
    scene.part('Rock_3_K', (0, 0, 0.45), height=0.9)
    for dx, dy, height, tilt, color in (
        (0.0, 0, 1.5, 0, FIRE_LIGHT),
        (-0.35, 0.1, 1.0, -22, FIRE),
        (0.35, -0.1, 1.05, 22, FIRE),
        (-0.15, -0.3, 0.7, -10, '#ff4a1a'),
        (0.2, 0.3, 0.75, 12, FIRE_LIGHT),
    ):
        build.add(
            'cone', color, (dx, dy, 0.7 + height / 2), (0.24, 0.18, height / 2), (0, tilt, 0),
            bottom=1, top=0, sides=6,
        )
    scene.shape(build)
    export(scene, 'icon-meteor')


bpy.ops.wm.read_factory_settings(use_empty=True)
for build in (arrow, sword, orb, pulse, meteor):
    build()
    bpy.ops.wm.read_factory_settings(use_empty=True)
