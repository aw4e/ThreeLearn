"""
Audits every glb in a folder: mesh integrity numbers in audit.tsv (loose islands, open edges, degenerate faces and
inside out closed parts, after welding the vertices the exporter splits) and renders from the game camera, the side
and the back.

Run (from the project root):
    blender -b -P tools/blender/audit.py -- public/models <out_dir> [model,model]
"""
import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = argv[0], argv[1]
ONLY = set(argv[2].split(',')) if len(argv) > 2 else None
os.makedirs(OUT, exist_ok=True)
report = open(os.path.join(OUT, 'audit.tsv'), 'w')
report.write('model\tparts\tverts\tfaces\tislands\tnonmanifold\tdegenerate\tdoubles\tflipped\tnocolor\tminz\tcx\tcy\theight\twidth\n')


def setup_render(scene):
    scene.render.engine = 'BLENDER_WORKBENCH'
    shading = scene.display.shading
    shading.light = 'STUDIO'
    shading.color_type = 'VERTEX'
    shading.show_object_outline = True
    shading.object_outline_color = (0.04, 0.02, 0.03)
    shading.show_cavity = False
    scene.render.film_transparent = True
    scene.render.resolution_x = 360
    scene.render.resolution_y = 360
    scene.display_settings.display_device = 'sRGB'
    scene.view_settings.view_transform = 'Standard'


for name in sorted(os.listdir(SRC)):
    if not name.endswith('.glb'):
        continue
    model = name[:-4]
    if ONLY and model not in ONLY:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, name))
    meshes = [obj for obj in bpy.data.objects if obj.type == 'MESH']
    verts = faces = islands = nonmanifold = degenerate = doubles = flipped = nocolor = 0
    corners = []
    for obj in meshes:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bm.transform(obj.matrix_world)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        verts += len(bm.verts)
        faces += len(bm.faces)
        nonmanifold += sum(1 for e in bm.edges if not e.is_manifold and not e.is_boundary) + sum(1 for e in bm.edges if e.is_boundary)
        degenerate += sum(1 for f in bm.faces if f.calc_area() < 1e-9)
        bm.verts.ensure_lookup_table()
        seen = set()
        for v in bm.verts:
            key = (round(v.co.x, 5), round(v.co.y, 5), round(v.co.z, 5))
            if key in seen:
                doubles += 1
            seen.add(key)
        # islands and their signed volume
        left = set(bm.faces)
        while left:
            stack = [left.pop()]
            island = []
            while stack:
                face = stack.pop()
                island.append(face)
                for edge in face.edges:
                    for other in edge.link_faces:
                        if other in left:
                            left.remove(other)
                            stack.append(other)
            islands += 1
            volume = 0.0
            for face in island:
                points = [loop.vert.co for loop in face.loops]
                for i in range(1, len(points) - 1):
                    volume += points[0].dot(points[i].cross(points[i + 1])) / 6
            closed = all(e.is_manifold for f in island for e in f.edges)
            if closed and volume < -1e-7:
                flipped += 1
        if not obj.data.color_attributes:
            nocolor += 1
        corners += [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        bm.free()
    low = Vector((min(c.x for c in corners), min(c.y for c in corners), min(c.z for c in corners)))
    high = Vector((max(c.x for c in corners), max(c.y for c in corners), max(c.z for c in corners)))
    report.write('\t'.join(str(v) for v in (
        model, len(meshes), verts, faces, islands, nonmanifold, degenerate, doubles, flipped, nocolor,
        round(low.z, 3), round((low.x + high.x) / 2, 3), round((low.y + high.y) / 2, 3),
        round(high.z - low.z, 3), round(max(high.x - low.x, high.y - low.y), 3),
    )) + '\n')
    report.flush()

    scene = bpy.context.scene
    setup_render(scene)
    center = (low + high) / 2
    extent = max((high - low).length, 0.01) * 0.95
    cam_data = bpy.data.cameras.new('cam')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = extent
    cam = bpy.data.objects.new('cam', cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    for label, elevation, turn in (('game', 50, 0), ('side', 8, 90), ('back', 30, 200)):
        e, t = math.radians(elevation), math.radians(turn)
        direction = Vector((math.sin(t) * math.cos(e), -math.cos(t) * math.cos(e), math.sin(e)))
        cam.location = center + direction * 20
        cam.rotation_euler = (-direction).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = os.path.join(OUT, f'{model}-{label}.png')
        bpy.ops.render.render(write_still=True)
    print('AUDITED', model)
report.close()
