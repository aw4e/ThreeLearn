"""
Renders a hero portrait from a game model.

Run (from the project root):
    blender -b -P tools/blender/portrait.py -- <model.glb> <out.png> [size] [elevation] [turn]

The character is drawn from the front (or turned by the given degrees) on a transparent background, with the vertex colors
the game uses and a dark outline.
"""
import bpy
import math
import os
import sys
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
MODEL, OUT = (os.path.abspath(path) for path in argv[:2])
SIZE = int(argv[2]) if len(argv) > 2 else 256
ELEVATION = float(argv[3]) if len(argv) > 3 else 12
TURN = math.radians(float(argv[4])) if len(argv) > 4 else 0.0

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=MODEL)
meshes = [obj for obj in bpy.data.objects if obj.type == 'MESH']
for obj in meshes:
    obj.rotation_euler.z += TURN
bpy.context.view_layer.update()

corners = [obj.matrix_world @ Vector(corner) for obj in meshes for corner in obj.bound_box]
low = Vector((min(c.x for c in corners), min(c.y for c in corners), min(c.z for c in corners)))
high = Vector((max(c.x for c in corners), max(c.y for c in corners), max(c.z for c in corners)))
center = (low + high) / 2
extent = max(high.z - low.z, high.x - low.x) * 1.12

scene = bpy.context.scene
camera_data = bpy.data.cameras.new('camera')
camera_data.type = 'ORTHO'
camera_data.ortho_scale = extent
camera = bpy.data.objects.new('camera', camera_data)
scene.collection.objects.link(camera)
tilt = math.radians(ELEVATION)
camera.location = center + Vector((0, -10 * math.cos(tilt), 10 * math.sin(tilt)))
camera.rotation_euler = (math.radians(90 - ELEVATION), 0, 0)
scene.camera = camera

scene.render.engine = 'BLENDER_WORKBENCH'
scene.render.film_transparent = True
scene.render.resolution_x = SIZE
scene.render.resolution_y = SIZE
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.filepath = OUT
scene.view_settings.view_transform = 'Standard'

shading = scene.display.shading
shading.light = 'STUDIO'
shading.color_type = 'VERTEX'
shading.show_object_outline = True
shading.object_outline_color = (0.04, 0.02, 0.03)
shading.show_cavity = False
scene.display.render_aa = '8'

bpy.ops.render.render(write_still=True)
print('RENDERED', OUT)
