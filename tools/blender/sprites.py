"""
Procedural medieval sprites, rendered from the same camera angle the game uses.

Run (from the project root):
    blender -b -P tools/blender/sprites.py -- --out public/sprites [--only gem-1,icon-heal]
    blender -b -P tools/blender/sprites.py -- --glb public/models [--only grunt,boss-ogre]

The first renders pictures, the second exports characters and weapon effects as 3D models.

Every model is built from primitives, rendered with an orthographic camera tilted like
the game camera, a sun from the top left and a dark freestyle outline, on a transparent
background. Characters face the camera (-Y).
"""
import bpy
import os
import sys
import math
from math import degrees, radians
from mathutils import Vector

# ---------------------------------------------------------------- args
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def arg(name, default=None):
    return argv[argv.index(name) + 1] if name in argv else default


OUT = os.path.abspath(arg('--out', 'public/sprites'))
GLB = arg('--glb')   # a folder: export the walking characters there as 3D models instead of rendering
ONLY = arg('--only')
ONLY = set(ONLY.split(',')) if ONLY else None
# Inspection: render at another size, and from several turns about the vertical axis (degrees), to check a model from every side
RES = int(arg('--res', 0))
INSPECT = '--inspect' in argv   # render every model, directional ones too, as pictures
TURNS = [float(t) for t in arg('--turn', '').split(',') if t] or [None]
os.makedirs(OUT, exist_ok=True)

# The game draws sprites on quads that already tilt to face its camera, so a sprite is
# rendered nearly head-on. A little elevation keeps the 3/4 look of tops and shoulders.
ELEVATION = 22

scene = bpy.context.scene
made = []
_mats = {}


# ---------------------------------------------------------------- helpers
def lin(c):
    return c ** 2.2


def C(hex_color, rough=0.8, glow=0.0):
    key = (hex_color, rough, glow)
    if key in _mats:
        return _mats[key]
    h = hex_color.lstrip('#')
    if len(h) == 3:
        h = ''.join(ch * 2 for ch in h)
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    m = bpy.data.materials.new(hex_color)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (lin(r), lin(g), lin(b), 1)
    bsdf.inputs['Roughness'].default_value = rough
    for name in ('Specular IOR Level', 'Specular'):
        if name in bsdf.inputs:
            bsdf.inputs[name].default_value = 0.15
            break
    if glow:
        bsdf.inputs['Emission Color'].default_value = (lin(r), lin(g), lin(b), 1)
        bsdf.inputs['Emission Strength'].default_value = glow
    _mats[key] = m
    return m


def prim(kind, loc=(0, 0, 0), size=(1, 1, 1), rot=(0, 0, 0), m=None, smooth=None, verts=12, top=1.0):
    ops = bpy.ops.mesh
    if kind == 'cube':
        ops.primitive_cube_add(size=1)
    elif kind == 'sphere':
        ops.primitive_uv_sphere_add(segments=verts, ring_count=max(5, verts // 2), radius=0.5)
    elif kind == 'cyl':
        ops.primitive_cylinder_add(vertices=verts, radius=0.5, depth=1)
    elif kind == 'taper':
        # A frustum: size is the width at the bottom, and top is how wide the top is next to it
        ops.primitive_cone_add(vertices=verts, radius1=0.5, radius2=0.5 * top, depth=1)
    elif kind == 'cone':
        ops.primitive_cone_add(vertices=verts, radius1=0.5, radius2=0, depth=1)
    elif kind == 'ico':
        ops.primitive_ico_sphere_add(subdivisions=1, radius=0.5)
    elif kind == 'torus':
        ops.primitive_torus_add(major_radius=0.5, minor_radius=0.08, major_segments=verts, minor_segments=8)
    else:
        raise ValueError(kind)
    o = bpy.context.active_object
    o.location = loc
    o.scale = size
    o.rotation_euler = [radians(a) for a in rot]
    if m:
        o.data.materials.append(m)
    use_smooth = smooth if smooth is not None else kind in ('sphere', 'torus')
    for p in o.data.polygons:
        p.use_smooth = use_smooth
    made.append(o)
    return o


_limbs = [0]


def _limb_name(kind, sign, pivot, bend, depth=0.0):
    # A running number keeps every name unique, so Blender never adds its own .001 suffix
    _limbs[0] += 1
    # Heights are whole hundredths, because the loader strips dots from names. Depth is how far
    # the joint sits along the way the model faces, which a long animal's legs need: they turn
    # about their own hip and not about the middle of the body.
    return '%s|%s|%d|%d|%d|%d' % (kind, 'p' if sign > 0 else 'm', round(pivot * 100), round(bend * 100), round(depth * 100), _limbs[0])


def _hip_depth(o, pivot):
    # Legs hang from a hip at their own position. Arms and held things keep the middle.
    return o.location.y if (o.parent is None and pivot < 0.8) else 0.0


def swing(o, sign, pivot):
    """Tag a limb so the game can swing it while walking: it turns about x at height pivot."""
    o.name = o.data.name = _limb_name('swing', sign, pivot, 0, _hip_depth(o, pivot))
    return o


def hold(o, sign, pivot):
    """Tag an arm or weapon that is held steady: it only sways a little while walking."""
    o.name = o.data.name = _limb_name('hold', sign, pivot, 0)
    return o


def slanted(parts, sign, loc, out=28, pivot=0.87, lean=38, tag=None):
    """Held blade: parts are modelled upright around the fist, then the whole weapon leans forward and out to its own side."""
    for part in parts:
        (tag or hold)(part, sign, pivot)
    return group(parts, rot=(lean, -sign * out, 0), loc=loc)


def wield(o, sign, pivot):
    """Tag a staff: it turns about the hand, not the shoulder, to point at the target while casting."""
    o.name = o.data.name = _limb_name('wield', sign, pivot, 0)
    return o


def carry(o, sign, pivot):
    """Tag something carried in a fist that must stay upright, like a bow: it barely sways and ignores casting."""
    o.name = o.data.name = _limb_name('aim', sign, pivot, 0)
    return o


def knee(o, sign, hip, bend):
    """Tag the lower leg: it swings with the thigh and also bends at height bend."""
    o.name = o.data.name = _limb_name('knee', sign, hip, bend, _hip_depth(o, hip))
    return o


def poly(points, faces, m, thick=0.05):
    me = bpy.data.meshes.new('poly')
    me.from_pydata(points, [], faces)
    me.update()
    o = bpy.data.objects.new('poly', me)
    scene.collection.objects.link(o)
    mod = o.modifiers.new('solid', 'SOLIDIFY')
    mod.thickness = thick
    mod.offset = 0
    o.data.materials.append(m)
    made.append(o)
    return o


def crescent(cx, cz, radius, a0, a1, width, m, thick=0.05, y=0.0):
    """A thin curved swoosh in the camera plane: an arc from a0 to a1 degrees, widest in the middle and sharp at both ends."""
    steps = 14
    ts = [math.radians(a0 + (a1 - a0) * i / steps) for i in range(steps + 1)]
    outer = [(cx + radius * math.cos(t), y, cz + radius * math.sin(t)) for t in ts]
    inner = []
    for i, t in enumerate(ts):
        r = radius - width * math.sin(math.pi * i / steps)
        inner.append((cx + r * math.cos(t), y, cz + r * math.sin(t)))
    pts = outer + inner[::-1]
    return poly(pts, [list(range(len(pts)))], m, thick)


def streak(cx, cz, length, width, angle, m, thick=0.05, y=0.0):
    """A sharp lens-shaped stroke in the camera plane, like a cut mark: pointed at both ends and widest in the middle."""
    a = math.radians(angle)
    ca, sa = math.cos(a), math.sin(a)
    pts = []
    for u, v in ((-length / 2, 0), (-length / 6, width / 2), (length / 6, width / 2), (length / 2, 0), (length / 6, -width / 2), (-length / 6, -width / 2)):
        pts.append((cx + u * ca - v * sa, y, cz + u * sa + v * ca))
    return poly(pts, [list(range(len(pts)))], m, thick)


def group(objs, rot=(0, 0, 0), loc=(0, 0, 0), scale=1.0):
    e = bpy.data.objects.new('group', None)
    scene.collection.objects.link(e)
    for o in objs:
        if o.parent is None:
            o.parent = e
    e.rotation_euler = [radians(a) for a in rot]
    e.location = loc
    e.scale = (scale, scale, scale)
    return e


def fist(x, y, z, r, m, tag):
    """A clenched hand: a block of a fist with a row of knuckles on the front and a thumb on top. tag marks each piece for the walk."""
    parts = [tag(prim('sphere', (x, y, z), (r, r * 0.95, r * 0.9), m=m, verts=8))]
    for k in (-1.5, -0.5, 0.5, 1.5):
        parts.append(tag(prim('sphere', (x + k * r * 0.22, y - r * 0.42, z - r * 0.12), (r * 0.26, r * 0.26, r * 0.3), m=m, verts=6)))
    parts.append(tag(prim('sphere', (x, y - r * 0.2, z + r * 0.45), (r * 0.5, r * 0.3, r * 0.22), m=m, verts=6)))
    return parts


def branch(x, z, length, angle, thick, m, forks=0):
    """A limb of a bare tree that starts at (x, z) on the trunk and grows out and up at the given angle (degrees from straight up)."""
    a = math.radians(angle)
    cx, cz = x + math.sin(a) * length / 2, z + math.cos(a) * length / 2
    o = [prim('cone', (cx, 0, cz), (thick, thick, length), (0, angle, 0), m=m, verts=6)]
    if forks:
        ex, ez = x + math.sin(a) * length * 0.7, z + math.cos(a) * length * 0.7
        o += branch(ex, ez, length * 0.55, angle + 38 * (1 if angle >= 0 else -1), thick * 0.6, m, forks - 1)
        o += branch(ex, ez, length * 0.5, angle - 28 * (1 if angle >= 0 else -1), thick * 0.55, m, forks - 1)
    return o


def eyes(z, y, spread, size, color, glow=6.0):
    m = C(color, 0.5, glow)
    return [prim('sphere', (sx * spread, y, z), (size, size * 0.8, size), m=m, verts=8) for sx in (-1, 1)]


def hand(parts, arm, hx, z, limb, skin, sx):
    """A mitten hand in the toy-like cookie style: one rounded mitt that is wider at the knuckles than at the wrist, with a small
    thumb nub fused to its side. There are no separate fingers. arm tags every piece so it moves with the arm."""
    limb *= 1.3   # a hand is drawn a little big so it reads from a distance
    w = limb * 1.15
    parts.append(arm(prim('taper', (hx, -0.005, z - limb * 0.15), (w * 0.8, limb * 0.75, limb * 0.9), m=skin, verts=10, top=1.25)))   # mitt
    parts.append(arm(prim('sphere', (hx, -0.005, z - limb * 0.78), (w * 0.52, limb * 0.4, limb * 0.4), m=skin, verts=10)))   # rounded tip
    parts.append(arm(prim('sphere', (hx - sx * w * 0.5, -limb * 0.1, z - limb * 0.3), (limb * 0.3, limb * 0.3, limb * 0.4), (0, sx * 25, 0), m=skin, verts=8)))   # thumb nub


def big_arm(o, sx, x, z_top, length, w, mat, skin, tag, lean=8):
    """A big creature's arm from the same tapered parts as a person's: upper arm, elbow plate, forearm, wrist and a shaped hand.
    tag marks every piece for the walk and for swings, and w is how thick the upper arm is."""
    up, fore = length * 0.48, length * 0.4
    rot = (0, sx * lean, 0)
    o.append(tag(prim('taper', (x, 0, z_top - up / 2), (w * 0.82, w * 0.82, up), rot, m=mat, verts=8, top=1.3)))
    o.append(tag(prim('ico', (x + sx * 0.02, w * 0.08, z_top - up), (w * 0.88, w * 0.74, w * 0.6), m=mat)))
    o.append(tag(prim('taper', (x + sx * 0.04, 0, z_top - up - fore / 2), (w * 0.62, w * 0.62, fore), rot, m=mat, verts=8, top=1.42)))
    zw = z_top - up - fore
    o.append(tag(prim('taper', (x + sx * 0.05, 0, zw - 0.02), (w * 0.5, w * 0.46, 0.06), rot, m=skin, verts=6, top=0.9)))
    hand(o, tag, x + sx * 0.06, zw - 0.1, w * 0.46, skin, sx)


def big_leg(o, sx, x, y, pivot, w, height, mat, foot, tag, kneepivot=None):
    """A thick leg: tapered thigh, a knee plate, a tapered shin and a block foot. kneepivot makes the shin bend."""
    half = height * 0.5
    sign = sx
    o.append(tag(prim('taper', (x, y, height - half / 2 - 0.02), (w * 0.95, w * 0.95, half), m=mat, verts=8, top=1.28), sign, pivot))
    o.append(tag(prim('ico', (x, y - w * 0.12, half), (w * 0.95, w * 0.68, w * 0.5), m=mat), sign, pivot))
    shin = prim('taper', (x, y, half / 2 - 0.02), (w * 0.72, w * 0.72, half), m=mat, verts=8, top=1.3)
    o.append(knee(shin, sign, pivot, kneepivot) if kneepivot else tag(shin, sign, pivot))
    o.append((knee if kneepivot else tag)(prim('cube', (x, y - w * 0.2, 0.05), (w * 1.0, w * 1.5, 0.1), m=foot), sign, pivot, *(( kneepivot,) if kneepivot else ())))


def figure(skin, body, legs, arms, head=0.46, bulk=1.0, hunch=0, limb=0.17, holds=0):
    """Humanoid built from tapered forms and not from balls: legs and arms narrow towards the ankle and the wrist, the chest
    narrows to a waist, hands have a palm, four fingers and a thumb, and the joints are small plates and not spheres."""
    parts = []
    for sx in (-1, 1):
        parts.append(swing(prim('taper', (sx * 0.14 * bulk, 0, 0.345), (limb * 0.95, limb * 0.95, 0.25), m=legs, verts=8, top=1.3), sx, 0.44))      # thigh
        parts.append(knee(prim('taper', (sx * 0.14 * bulk, 0, 0.105), (limb * 0.74, limb * 0.74, 0.23), m=legs, verts=8, top=1.28), sx, 0.44, 0.22))   # shin
        parts.append(swing(prim('ico', (sx * 0.14 * bulk, -limb * 0.15, 0.22), (limb * 0.95, limb * 0.7, limb * 0.5), m=legs), sx, 0.44))           # knee cap
        grip = hold if sx == holds else swing   # the arm that carries a weapon stays steadier

        def arm(part, grip=grip, sx=sx):
            return grip(part, -sx, 0.87)

        def at(z, sx=sx):
            # The arm leans out a little, so lower down it sits a little further from the body
            return sx * (0.34 + (0.66 - z) * 0.176) * bulk

        lean = (0, sx * 10, 0)
        parts.append(arm(prim('taper', (at(0.755), 0, 0.755), (limb * 0.9, limb * 0.9, 0.26), lean, m=arms, verts=8, top=1.25)))          # upper arm, wider at the shoulder
        parts.append(arm(prim('ico', (at(0.63), limb * 0.1, 0.63), (limb * 0.8, limb * 0.7, limb * 0.55), m=arms)))                    # elbow plate
        parts.append(arm(prim('taper', (at(0.54), 0, 0.54), (limb * 0.66, limb * 0.66, 0.2), lean, m=arms, verts=8, top=1.4)))          # forearm, narrow at the wrist
        parts.append(arm(prim('taper', (at(0.44), 0, 0.44), (limb * 0.5, limb * 0.45, 0.06), lean, m=skin, verts=6, top=0.9)))          # wrist
        hand(parts, arm, at(0.4), 0.4, limb, skin, sx)
    # Chest and waist: one tapered torso, wide across the shoulders and narrow at the belt, and a small pelvis block
    parts.append(prim('taper', (0, 0, 0.665), (0.44 * bulk, 0.32, 0.44), (hunch, 0, 0), m=body, verts=12, top=1.22))
    parts.append(prim('taper', (0, 0, 0.45), (0.4 * bulk, 0.28, 0.12), (hunch * 0.5, 0, 0), m=legs, verts=10, top=0.92))
    for sx in (-1, 1):
        parts.append(prim('ico', (sx * 0.28 * bulk, 0, 0.84), (limb * 1.5, limb * 1.4, limb * 1.0), m=arms))   # shoulder cap
    parts.append(prim('sphere', (0, -0.02, 1.0 - hunch * 0.004), (head, head * 0.95, head), m=skin))
    parts.append(prim('cyl', (0, 0, 0.9), (head * 0.45, head * 0.4, 0.08), m=skin, verts=8))   # neck
    for sx in (-1, 1):
        parts.append(prim('ico', (sx * head * 0.5, 0.02, 1.0 - hunch * 0.004), (0.07, 0.05, 0.11), m=skin))   # ears
    return parts


# ---------------------------------------------------------------- render setup
def setup():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    try:
        scene.render.engine = 'BLENDER_EEVEE'
    except TypeError:
        scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'

    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.55, 0.55, 0.6, 1)
    bg.inputs['Strength'].default_value = 0.8
    scene.world = world

    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy = 2.6
    so = bpy.data.objects.new('sun', sun)
    scene.collection.objects.link(so)
    # Light travels to the right, away from the camera and down: lit from the top left
    so.rotation_euler = Vector((0.55, 0.35, -1)).to_track_quat('-Z', 'Y').to_euler()

    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    co = bpy.data.objects.new('cam', cam)
    scene.collection.objects.link(co)
    co.rotation_euler = (radians(90 - ELEVATION), 0, 0)
    scene.camera = co

    scene.render.use_freestyle = True
    vl = bpy.context.view_layer
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    ls = fs.linesets[0] if len(fs.linesets) else fs.linesets.new('outline')
    ls.linestyle.color = (0.04, 0.025, 0.03)
    ls.linestyle.thickness_position = 'CENTER'
    return co


def measure(cam, keep=None):
    """Bounds of everything made, in camera space. A keep test picks which pieces count."""
    bpy.context.view_layer.update()
    inv = cam.matrix_world.to_3x3().inverted()
    lo = Vector((1e9, 1e9, 1e9))
    hi = Vector((-1e9, -1e9, -1e9))
    for o in made:
        if keep and not keep(o):
            continue
        for corner in o.bound_box:
            p = inv @ (o.matrix_world @ Vector(corner))
            lo = Vector(min(a, b) for a, b in zip(lo, p))
            hi = Vector(max(a, b) for a, b in zip(hi, p))
    return lo, hi


def aim(cam, lo, hi, res):
    right = cam.matrix_world.to_3x3()
    center = (lo + hi) / 2
    cam.data.ortho_scale = max(hi.x - lo.x, hi.y - lo.y) * 1.12
    cam.location = right @ Vector((center.x, center.y, 40))
    cam.data.clip_end = 200
    scene.render.resolution_x = scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.render.line_thickness_mode = 'ABSOLUTE'
    scene.render.line_thickness = 1.8 * res / 256


BUST_SHIFT = {'portrait-knight': -0.3, 'portrait-wizard': 0.0, 'portrait-archer': -0.5}   # the window sits lower for heroes with lower heads


def frame(cam, res, bust=None):
    lo, hi = measure(cam)
    if bust:
        shift = BUST_SHIFT.get(bust, 0.0)
        # Every hero shares one window, from the belt up, so the portraits match in scale: 1.7 wide, centred on the body
        base = (cam.matrix_world.to_3x3().inverted() @ Vector((0, 0, 0))).y   # the feet, the same for every hero
        lo = Vector((-0.75, base + 0.5 + shift, lo.z))
        hi = Vector((0.75, base + 1.95 + shift, hi.z))
    aim(cam, lo, hi, res)


def clear():
    for o in made:
        if o.name in bpy.data.objects:
            bpy.data.objects.remove(o, do_unlink=True)
    for o in list(bpy.data.objects):
        if o.type == 'EMPTY':
            bpy.data.objects.remove(o, do_unlink=True)
    made.clear()


# ---------------------------------------------------------------- characters
def player():
    steel, dark, red = C('#aab3bd', 0.4), C('#4a525c'), C('#b3262e')
    skin, leather, gold = C('#e0b48c'), C('#5a3a22'), C('#d4a93a', 0.4)
    o = figure(skin, steel, dark, steel, head=0.44, limb=0.2, holds=-1)
    face = C('#0c0a18', 0.9)
    o.append(prim('sphere', (0, 0.04, 1.08), (0.6, 0.56, 0.5), m=steel))       # helmet, a big smooth dome
    o.append(prim('taper', (0, 0.0, 0.98), (0.62, 0.58, 0.06), m=gold, verts=18, top=0.85))   # helmet rim
    o.append(prim('sphere', (0, -0.27, 1.0), (0.32, 0.06, 0.15), m=face))      # dark visor
    o.append(prim('cube', (0, 0.02, 1.33), (0.07, 0.44, 0.16), m=red))         # crest
    o.append(prim('cube', (0, 0.2, 0.62), (0.5, 0.08, 0.72), (-4, 0, 0), m=red))  # cape
    o.append(prim('cube', (0, 0, 0.46), (0.54, 0.34, 0.08), m=leather))        # belt
    o.append(prim('cube', (0, -0.18, 0.62), (0.1, 0.04, 0.3), m=red))          # tabard
    for sx in (-1, 1):
        o.append(prim('cyl', (sx * 0.33, 0, 0.9), (0.3, 0.28, 0.12), (0, sx * 55, 0), m=steel, verts=8))   # pauldrons: plates, not balls
        o.append(prim('cyl', (sx * 0.38, 0, 0.84), (0.34, 0.32, 0.05), (0, sx * 55, 0), m=gold, verts=8))   # gold rim
        o.append(knee(prim('cube', (sx * 0.14, -0.04, 0.06), (0.2, 0.3, 0.1), m=leather), sx, 0.44, 0.22))  # boots
    # The sword is in the left fist, held up and forward; the shield sits on the other arm
    o.append(slanted([
        prim('cube', (0, 0, 0.4), (0.07, 0.05, 0.66), m=C('#d8e0e8', 0.25)),   # blade
        prim('cube', (0, 0, 0.09), (0.26, 0.06, 0.06), m=gold),                # guard
        prim('cube', (0, 0, 0), (0.06, 0.06, 0.16), m=leather),                # grip
    ], 1, (-0.38, -0.04, 0.42)))
    o.append(swing(prim('cyl', (0.46, -0.16, 0.62), (0.44, 0.44, 0.07), (90, 0, 0), m=dark, verts=20), -1, 0.87))
    o.append(swing(prim('cyl', (0.46, -0.2, 0.62), (0.34, 0.34, 0.05), (90, 0, 0), m=red, verts=20), -1, 0.87))
    o.append(swing(prim('sphere', (0.46, -0.24, 0.62), (0.1, 0.06, 0.1), m=gold, verts=8), -1, 0.87))
    o += eyes(1.0, -0.31, 0.08, 0.04, '#ffe9a0', 4)
    return o


def grunt():
    bone, iron, rust = C('#d8d2b8'), C('#6a6e72', 0.5), C('#8a5a3a', 0.6)
    o = figure(bone, bone, bone, bone, head=0.5, hunch=14, limb=0.11, holds=-1)
    o.append(prim('sphere', (0, 0.0, 1.07), (0.54, 0.5, 0.3), m=iron))                 # iron cap
    o.append(prim('cube', (0, -0.24, 1.04), (0.08, 0.04, 0.12), m=iron))              # nose guard
    for z in (0.56, 0.68):
        o.append(prim('cube', (0, -0.18, z), (0.44, 0.05, 0.05), m=C('#9c957c')))     # ribs
    # The sword is held in the left fist, so it swings with the arm
    # Held out in front with the tip up and forward, like someone ready to swing it
    o.append(slanted([
        prim('cube', (0, 0, 0.38), (0.06, 0.05, 0.62), m=iron),    # blade
        prim('cube', (0, 0, 0.09), (0.24, 0.06, 0.05), m=rust),    # guard
        prim('cube', (0, 0, 0), (0.05, 0.05, 0.14), m=rust),       # grip
    ], 1, (-0.38, -0.04, 0.42)))
    o += eyes(1.03, -0.22, 0.11, 0.1, '#ff3a6a', 8)
    o.append(prim('cube', (0, -0.24, 0.9), (0.2, 0.04, 0.05), m=C('#2a2420')))        # grin
    for sx in (-1, 1):
        o.append(knee(prim('cube', (sx * 0.14, -0.04, 0.05), (0.2, 0.3, 0.1), m=bone), sx, 0.44, 0.22))     # feet
    return o


def runner():
    green, hood, orange = C('#5f8f3a'), C('#4a3322'), C('#e8761e')
    o = figure(green, C('#6b4a2e'), C('#3d2f22'), green, head=0.5, bulk=0.8, holds=1)
    o.append(prim('cone', (0, 0.04, 1.2), (0.6, 0.55, 0.5), (-8, 0, 0), m=hood))
    for sx in (-1, 1):
        o.append(prim('cone', (sx * 0.38, 0.0, 1.0), (0.2, 0.08, 0.5), (0, sx * -100, 0), m=green))  # ears
    o.append(prim('cube', (0, -0.12, 0.82), (0.5, 0.2, 0.1), m=orange))                # scarf
    o.append(slanted([
        prim('cube', (0, 0, 0.24), (0.04, 0.04, 0.36), m=C('#cfd6dd', 0.3)),   # dagger in the right fist
        prim('cube', (0, 0, 0.05), (0.16, 0.05, 0.04), m=hood),
    ], -1, (0.3, -0.1, 0.42)))
    o += eyes(1.02, -0.22, 0.1, 0.09, '#ffb020', 5)
    for sx in (-1, 1):
        o.append(prim('cone', (sx * 0.06, -0.25, 0.9), (0.04, 0.04, 0.08), (180, 0, 0), m=C('#fff'), verts=6))
    return [group(o, rot=(-18, 0, 0))]


def swarmer():
    pink, dark = C('#d9508f'), C('#7a1f4a')
    o = [prim('sphere', (0, 0, 0.5), (0.8, 0.7, 0.75), m=pink)]
    for sx in (-1, 1):
        o.append(prim('cone', (sx * 0.24, 0, 0.98), (0.14, 0.14, 0.3), (0, sx * 18, 0), m=dark))   # horns
        o.append(prim('sphere', (sx * 0.46, -0.05, 0.62), (0.16, 0.16, 0.16), m=pink, verts=8))    # arms up
    o += eyes(0.58, -0.32, 0.17, 0.14, '#fff6c8', 0)
    o += eyes(0.58, -0.38, 0.17, 0.06, '#201018', 0)
    o.append(prim('cube', (0, -0.34, 0.34), (0.34, 0.06, 0.12), m=C('#2a0e1a')))               # grin
    o.append(prim('cube', (0, -0.38, 0.4), (0.3, 0.02, 0.04), m=C('#ffffff')))
    return o


def bat():
    body, wing, bone, teal = C('#4a3e5a'), C('#6a5a82'), C('#2e2640'), C('#34e0c8')
    o = [prim('sphere', (0, 0, 0.5), (0.5, 0.42, 0.58), m=body)]
    shape = [(0.12, 0.6), (0.55, 0.98), (1.12, 0.88), (1.0, 0.5), (0.86, 0.62), (0.74, 0.26), (0.58, 0.46), (0.4, 0.16), (0.12, 0.3)]
    for sx in (-1, 1):
        pts = [(sx * x, 0.02, z) for x, z in shape]
        ids = list(range(len(pts)))
        o.append(poly(pts, [ids if sx > 0 else ids[::-1]], wing, 0.05))
        o.append(prim('cube', (sx * 0.62, 0, 0.74), (0.7, 0.05, 0.05), (0, sx * -26, 0), m=bone))   # wing bone
        o.append(prim('cone', (sx * 0.14, -0.02, 0.9), (0.14, 0.1, 0.28), (0, sx * 10, 0), m=body, verts=6))  # ears
    o += eyes(0.58, -0.2, 0.11, 0.1, '#34e0c8', 8)
    for sx in (-1, 1):
        o.append(prim('cone', (sx * 0.07, -0.2, 0.34), (0.05, 0.05, 0.13), (180, 0, 0), m=C('#fff'), verts=6))
    return o


def brute():
    bone, iron, purple, cloth = C('#cfc9ae'), C('#6a6f78', 0.5), C('#8a3fd6'), C('#4a3a2a')
    o = [prim('taper', (0, 0, 0.69), (0.82, 0.58, 0.5), m=bone, verts=12, top=1.4)]
    o.append(prim('taper', (0, 0, 0.45), (0.74, 0.5, 0.2), m=bone, verts=10, top=0.9))
    for sx in (-1, 1):
        big_leg(o, sx, sx * 0.22, 0, 0.48, 0.3, 0.5, bone, iron, swing, kneepivot=0.24)
        grip = hold if sx == 1 else swing
        big_arm(o, sx, sx * 0.64, 0.92, 0.62, 0.3, bone, bone, lambda part, grip=grip, sx=sx: grip(part, -sx, 0.95))
        o.append(prim('ico', (sx * 0.52, 0, 1.0), (0.5, 0.44, 0.3), m=iron))          # pauldrons
        o.append(prim('cone', (sx * 0.56, 0, 1.2), (0.12, 0.12, 0.22), m=iron, verts=8))
    o.append(hold(prim('cyl', (0.68, -0.3, 0.72), (0.18, 0.18, 0.9), (30, 0, 0), m=C('#6a4a2a'), verts=8), -1, 0.95))   # club in the right fist
    o.append(hold(prim('taper', (0.68, -0.46, 1.1), (0.36, 0.36, 0.38), (30, 0, 0), m=C('#5a3a1e'), verts=8, top=1.4), -1, 0.95))
    o.append(prim('sphere', (0, -0.04, 1.08), (0.44, 0.4, 0.44), m=bone))                 # skull
    o.append(prim('cyl', (0, 0, 0.93), (0.2, 0.18, 0.08), m=bone, verts=8))               # neck
    o.append(prim('cube', (0, -0.2, 0.92), (0.26, 0.05, 0.06), m=C('#2a2420')))           # jaw
    o.append(prim('cube', (0, -0.12, 0.5), (0.84, 0.46, 0.1), m=cloth))                   # belt
    o.append(prim('cube', (0, -0.3, 0.44), (0.3, 0.06, 0.24), m=purple))                  # sash
    for z in (0.7, 0.82):
        o.append(prim('cube', (0, -0.33, z), (0.5, 0.05, 0.05), m=C('#a8a288')))          # ribs
    o += eyes(1.1, -0.22, 0.1, 0.1, '#b86bff', 8)
    return o


def bull():
    hide, dark, tusk = C('#7a5538'), C('#3d2a1c'), C('#f0e6c8')
    orange, iron, snout = C('#e8761e'), C('#8a8f96', 0.4), C('#b88a74')
    o = [prim('sphere', (0, 0.18, 0.56), (1.0, 1.0, 0.86), m=hide)]
    o.append(prim('sphere', (0, -0.36, 0.46), (0.72, 0.64, 0.64), m=hide))                 # head
    o.append(prim('cyl', (0, -0.72, 0.38), (0.38, 0.38, 0.26), (90, 0, 0), m=snout, verts=12))
    for sx in (-1, 1):
        o.append(prim('sphere', (sx * 0.07, -0.86, 0.38), (0.07, 0.04, 0.07), m=dark, verts=6))   # nostrils
        o.append(prim('cone', (sx * 0.26, -0.7, 0.52), (0.11, 0.11, 0.48), (0, sx * 16, 0), m=tusk, verts=8))
        o.append(prim('cone', (sx * 0.34, -0.3, 0.86), (0.18, 0.1, 0.24), (0, sx * 36, 0), m=dark, verts=6))
        for y in (-0.3, 0.55):   # four legs, the diagonal pairs swing together
            sign = sx if y < 0 else -sx
            o.append(swing(prim('cyl', (sx * 0.32, y, 0.36), (0.32, 0.32, 0.26), m=hide, verts=8), sign, 0.47))      # upper leg
            o.append(swing(prim('sphere', (sx * 0.32, y, 0.24), (0.24, 0.24, 0.24), m=hide, verts=8), sign, 0.47))   # joint
            o.append(swing(prim('cyl', (sx * 0.32, y, 0.14), (0.2, 0.2, 0.26), m=hide, verts=8), sign, 0.47))        # lower leg
            o.append(swing(prim('cyl', (sx * 0.32, y - 0.02, 0.05), (0.3, 0.3, 0.12), m=dark, verts=8), sign, 0.47))   # hoof
        o.append(prim('cube', (sx * 0.2, -0.64, 0.64), (0.16, 0.04, 0.05), (0, 0, sx * -14), m=dark))   # brows
    o += eyes(0.58, -0.66, 0.2, 0.09, '#ff8a1e', 8)
    for k in range(6):   # mane: a row of tufts down the back, tallest at the shoulders
        o.append(prim('cone', (0, -0.22 + k * 0.17, 0.98 - abs(k - 1.5) * 0.02), (0.2, 0.16, 0.34 - k * 0.025), (-10 + k * 6, 0, 0), m=orange, verts=5))
    o.append(prim('torus', (0, -0.14, 0.62), (0.98, 0.9, 0.7), m=iron, verts=18))          # collar
    for i in range(5):
        a = (i - 2) * 0.17
        o.append(prim('cone', (a, -0.52, 0.8 - abs(a) * 0.1), (0.07, 0.07, 0.14), m=iron, verts=6))
    return o


def elite():
    black, gold, steel = C('#454556', 0.35), C('#d4a93a', 0.35), C('#6a6a7c', 0.4)
    o = figure(black, black, black, black, head=0.44, bulk=1.1, holds=-1)
    o.append(prim('sphere', (0, 0.0, 1.06), (0.54, 0.5, 0.46), m=black))               # helmet
    o.append(prim('cube', (0, -0.24, 1.0), (0.24, 0.04, 0.05), m=C('#0a0a0e')))        # visor slit
    for sx in (-1, 1):
        o.append(prim('cone', (sx * 0.3, 0, 1.36), (0.12, 0.12, 0.44), (0, sx * 30, 0), m=gold, verts=8))
        o.append(prim('sphere', (sx * 0.4, 0, 0.9), (0.3, 0.3, 0.22), m=steel))        # pauldrons
    o.append(prim('cube', (0, -0.18, 0.7), (0.2, 0.05, 0.3), m=gold))                  # breastplate trim
    o.append(slanted([
        prim('cube', (0, 0, 0.44), (0.07, 0.05, 0.72), m=steel),   # sword in the left fist
        prim('cube', (0, 0, 0.09), (0.28, 0.06, 0.06), m=gold),
        prim('cube', (0, 0, 0), (0.06, 0.06, 0.16), m=C('#3a2a1c')),
    ], 1, (-0.42, -0.04, 0.42)))
    # The shield is strapped to the right arm, not hung on the chest
    o.append(swing(prim('cyl', (0.5, -0.2, 0.64), (0.62, 0.62, 0.07), (90, 0, 0), m=steel, verts=8), -1, 0.87))   # shield
    o.append(swing(prim('cyl', (0.5, -0.24, 0.64), (0.52, 0.52, 0.05), (90, 0, 0), m=black, verts=8), -1, 0.87))
    o.append(swing(prim('cube', (0.5, -0.27, 0.64), (0.07, 0.03, 0.42), m=gold), -1, 0.87))
    o.append(swing(prim('cube', (0.5, -0.27, 0.64), (0.42, 0.03, 0.07), m=gold), -1, 0.87))
    return o


# ---------------------------------------------------------------- more heroes
def wizard():
    # A cookie wizard: navy robe, a wide waffle brim under a starry hat, a big pale beard with two drips and a candy on the staff
    robe, trim, gold = C('#14143a', 0.9), C('#0c0c28', 0.9), C('#f0b52a', 0.4)
    skin, white, wood = C('#d98f2a'), C('#dcdde6', 0.95), C('#7a4a22')
    blue, yellow, face = C('#2fc8ff', 0.3, 4), C('#ffd21a', 0.4), C('#0c0a18', 0.9)
    o = figure(skin, robe, trim, robe, head=0.46, limb=0.17, holds=-1)
    o.append(prim('cone', (0, 0, 0.5), (0.98, 0.84, 0.78), m=robe, verts=16))                    # long robe
    o.append(prim('cyl', (0, 0, 0.18), (0.94, 0.82, 0.06), m=trim, verts=16))                    # hem
    o.append(prim('taper', (0, 0.02, 1.27), (0.98, 0.9, 0.12), (-6, 0, 0), m=gold, verts=18, top=0.7))   # waffle brim
    o.append(prim('cone', (0.03, 0.04, 1.65), (0.6, 0.6, 0.8), (-8, 0, 6), m=robe, verts=14))    # hat
    o.append(prim('cyl', (0, 0.0, 1.33), (0.62, 0.62, 0.05), m=gold, verts=14))                  # hat band
    for x, z, r in ((-0.1, 1.55, 0.1), (0.07, 1.4, 0.13)):
        o.append(prim('ico', (x, -0.25, z), (r, 0.02, r), m=gold))                               # stars
    o.append(prim('sphere', (0, -0.3, 1.05), (0.3, 0.06, 0.15), m=face))                          # dark face under the brim
    o.append(prim('sphere', (0, -0.2, 0.86), (0.46, 0.32, 0.34), m=white))                          # beard
    for x, h in ((-0.1, 0.34), (0.1, 0.22)):
        o.append(prim('cone', (x, -0.3, 0.68 - h / 4), (0.07, 0.05, h), (180, 0, 0), m=white, verts=8))   # drips
    # A staff in the left fist with a striped candy on top, leaning out and forward and turning with the arm
    o.append(slanted([
        prim('cyl', (0, 0, 0.45), (0.07, 0.07, 1.7), m=wood, verts=8),
        prim('sphere', (0, 0, 1.4), (0.26, 0.26, 0.26), m=blue),
        prim('torus', (0, 0, 1.4), (0.5, 0.5, 0.5), (90, 0, 0), m=yellow, verts=12),
        prim('cone', (-0.3, 0, 1.4), (0.14, 0.14, 0.2), (0, -90, 0), m=blue, verts=6),
        prim('cone', (0.3, 0, 1.4), (0.14, 0.14, 0.2), (0, 90, 0), m=blue, verts=6),
    ], 1, (-0.38, -0.06, 0.42), out=22, lean=20, tag=wield))
    return o


def archer():
    green, dark, leather = C('#3f7a3a', 0.9), C('#2a5226', 0.9), C('#6a4a2a')
    skin, wood, steel = C('#e0b48c'), C('#8a5a2a'), C('#cfd6dd', 0.3)
    o = figure(skin, green, leather, green, head=0.44, limb=0.16, holds=-1)
    face = C('#0c0a18', 0.9)
    o.append(prim('sphere', (0, 0.04, 1.08), (0.62, 0.58, 0.5), m=dark))                         # hood, a big smooth dome
    o.append(prim('taper', (0, 0.0, 0.98), (0.66, 0.62, 0.06), m=leather, verts=18, top=0.85))   # hood rim
    o.append(prim('sphere', (0, -0.27, 1.0), (0.32, 0.06, 0.15), m=face))                        # dark face
    o.append(prim('sphere', (0, -0.18, 0.86), (0.44, 0.3, 0.2), m=green))                        # scarf
    o.append(prim('cone', (0, 0.18, 1.12), (0.3, 0.3, 0.5), (-70, 0, 0), m=dark, verts=8))        # hood tail
    o.append(prim('cube', (0, 0.0, 0.46), (0.54, 0.34, 0.08), m=leather))                        # belt
    o.append(prim('cube', (0, -0.2, 0.7), (0.5, 0.04, 0.06), m=leather))                         # strap
    o += eyes(1.0, -0.31, 0.08, 0.04, '#ffe9a0', 4)
    # A quiver full of arrows on the back
    o.append(prim('cyl', (0.16, 0.26, 0.7), (0.2, 0.2, 0.7), (-14, 0, 8), m=leather, verts=8))
    for k in (-1, 0, 1):
        o.append(prim('cone', (0.16 + k * 0.05, 0.3, 1.1), (0.06, 0.06, 0.14), (-14, 0, 8), m=steel, verts=4))
    # A bow in the left fist: an arc of short pieces and a taut string
    for dz in (-0.5, -0.25, 0.0, 0.25, 0.5):
        bend = 0.1 * (1 - (dz / 0.5) ** 2)
        o.append(carry(prim('cube', (-0.38, -0.12 - bend, 0.43 + dz), (0.06, 0.06, 0.3), (-28 * dz / 0.5, 0, 0), m=wood), 1, 0.87))
    o.append(carry(prim('cube', (-0.38, -0.1, 0.43), (0.015, 0.015, 1.05), m=C('#e8e0c8')), 1, 0.87))
    return o


def fx_arrow():
    wood, steel, red = C('#8a5a2a'), C('#d0d8e0', 0.25), C('#b3262e', 0.9)
    return [prim('cyl', (0, 0, 0.5), (0.045, 0.045, 1.3), (0, 90, 0), m=wood, verts=6),
            prim('cone', (0.72, 0, 0.5), (0.14, 0.14, 0.3), (0, 90, 0), m=steel, verts=4),
            prim('cube', (-0.6, 0, 0.5), (0.22, 0.16, 0.02), m=red), prim('cube', (-0.6, 0, 0.5), (0.22, 0.02, 0.16), m=red)]


def icon_slash():
    steel, edge, gold, red, hot = C('#e4eaf0', 0.2), C('#9aa8b8', 0.3), C('#d4a93a', 0.35), C('#ff5a3a', 0.3, 5), C('#fff0c0', 0.3, 8)
    blade = [prim('cube', (0, 0, 0.8), (0.4, 0.1, 1.6), m=edge), prim('cube', (0.04, -0.04, 0.8), (0.2, 0.1, 1.56), m=steel),
             prim('cone', (0, 0, 1.78), (0.4, 0.1, 0.5), m=steel, verts=4),
             prim('cube', (0, 0, 0.0), (0.9, 0.2, 0.18), m=gold), prim('cyl', (0, 0, -0.3), (0.16, 0.16, 0.5), m=C('#6a4426'), verts=8),
             prim('sphere', (0, 0, -0.6), (0.24, 0.24, 0.24), m=gold, verts=8)]
    o = [group(blade, rot=(0, 38, 0), loc=(-0.85, -0.3, -0.15))]
    # Three cut marks slash down behind the blade, from the top left to the bottom right
    for dx, dz, length in ((-0.5, -0.62, 1.9), (0.0, 0.0, 2.6), (0.5, 0.62, 1.9)):
        o.append(streak(dx, 0.8 + dz, length, 0.3, -38, red, y=0.5))
        o.append(streak(dx, 0.8 + dz, length * 0.8, 0.1, -38, hot, y=0.44))
    return o


def icon_throw():
    steel, edge, gold, ice = C('#e4eaf0', 0.2), C('#9aa8b8', 0.3), C('#d4a93a', 0.35), C('#8fd8ff', 0.3, 7)
    blade = [prim('cube', (0, 0, 0.8), (0.4, 0.1, 1.6), m=edge), prim('cube', (0.04, -0.04, 0.8), (0.2, 0.1, 1.56), m=steel),
             prim('cone', (0, 0, 1.78), (0.4, 0.1, 0.5), m=steel, verts=4),
             prim('cube', (0, 0, 0.0), (0.9, 0.2, 0.18), m=gold), prim('cyl', (0, 0, -0.3), (0.16, 0.16, 0.5), m=C('#6a4426'), verts=8),
             prim('sphere', (0, 0, -0.6), (0.24, 0.24, 0.24), m=gold, verts=8)]
    # Flying up and to the right, with a trail of shrinking glints behind the grip
    o = [group(blade, rot=(0, 40, 0), loc=(0.3, -0.2, -0.3))]
    dx, dz = math.sin(math.radians(40)), math.cos(math.radians(40))
    for back, size in ((1.1, 0.42), (1.7, 0.3), (2.2, 0.2), (2.6, 0.12)):
        o.append(prim('sphere', (0.3 - dx * back, -0.2, -0.3 - dz * back + 0.1), (size, size, size), m=ice, verts=10))
    return o


def big_arrow(length=1.8):
    """A bold arrow standing up along +z from the origin: thick shaft, a wide steel head and two red feathers."""
    steel, wood, red = C('#e4eaf0', 0.2), C('#c8924a'), C('#d83a2a', 0.9)
    return [prim('cube', (0, 0, length / 2), (0.14, 0.12, length), m=wood), prim('cone', (0, 0, length + 0.12), (0.5, 0.2, 0.7), m=steel, verts=4),
            prim('cube', (0, 0, 0.16), (0.46, 0.06, 0.34), m=red), prim('cube', (0, 0, 0.44), (0.46, 0.06, 0.26), m=red)]


def icon_arrow():
    return [group(big_arrow(1.9), rot=(0, 48, 0), loc=(-0.8, 0, -0.55))]


def icon_barrage():
    o = []
    for ang in (-52, -26, 0, 26, 52):
        o.append(group(big_arrow(1.5), rot=(0, ang, 0), loc=(0, 0.05 * abs(ang) / 26, -0.2)))
    return o


def icon_poison():
    glass, green, cork = C('#9ad48a', 0.2, 1.5), C('#4fd23a', 0.3, 6), C('#8a5a2a')
    o = [prim('sphere', (0, 0, 0.5), (0.95, 0.95, 0.95), m=glass), prim('sphere', (0, 0, 0.42), (0.78, 0.78, 0.7), m=green),
         prim('cyl', (0, 0, 1.1), (0.34, 0.34, 0.4), m=glass, verts=10), prim('cyl', (0, 0, 1.36), (0.3, 0.3, 0.16), m=cork, verts=8)]
    for loc, s in (((0.1, -0.5, 0.7), 0.16), ((-0.2, -0.5, 0.45), 0.1)):
        o.append(prim('ico', loc, (s, s, s), m=C('#c8ff6a', 0.3, 4)))
    return o


def icon_rain():
    cloud, shade, steel, wood, red, ring = C('#7a8296', 0.95), C('#565c70', 0.95), C('#f0d890', 0.25), C('#c8924a'), C('#d83a2a', 0.9), C('#ff5a3a', 0.4, 5)
    o = [prim('sphere', (-0.5, 0, 1.45), (0.7, 0.55, 0.55), m=shade), prim('sphere', (0.5, 0, 1.45), (0.74, 0.55, 0.58), m=shade),
         prim('sphere', (0, 0, 1.6), (0.95, 0.65, 0.72), m=cloud)]
    # Three fat arrows fall from the cloud on to a marked spot
    for x, tilt in ((-0.5, -10), (0.0, 0), (0.5, 10)):
        parts = [prim('cyl', (0, 0, 0.55), (0.14, 0.14, 0.9), m=wood, verts=6), prim('cone', (0, 0, -0.04), (0.34, 0.26, 0.46), (180, 0, 0), m=steel, verts=4),
                 prim('cube', (0, 0, 1.0), (0.26, 0.05, 0.3), m=red)]
        o.append(group(parts, rot=(0, tilt, 0), loc=(x, -0.5, 0.3 + (0.1 if x == 0 else 0))))   # in front of the cloud
    o.append(prim('torus', (0, 0.05, 0.12), (1.5, 0.5, 0.2), (90, 0, 0), m=ring, verts=24))
    return o


# ---------------------------------------------------------------- more weapon icons
def icon_bash():
    steel, gold, red, burst = C('#aab3bd', 0.35), C('#d4a93a', 0.4), C('#b3262e', 0.9), C('#ffb03a', 0.3, 6)
    o = []
    # A burst of force behind the shield
    for ang in (0, 45, 90, 135):
        o.append(streak(0, 0.6, 2.4, 0.26, ang, burst, y=0.3))
    o += [prim('cyl', (0, 0, 0.6), (1.2, 1.2, 0.16), (90, 0, 0), m=steel, verts=10),
          prim('cyl', (0, -0.1, 0.6), (0.98, 0.98, 0.09), (90, 0, 0), m=red, verts=10),
          prim('cube', (0, -0.18, 0.6), (0.16, 0.06, 0.86), m=gold), prim('cube', (0, -0.18, 0.6), (0.86, 0.06, 0.16), m=gold)]
    return o


def icon_banner():
    wood, red, gold = C('#6a4a2a'), C('#b3262e', 0.9), C('#d4a93a', 0.4)
    o = [prim('cyl', (-0.3, 0, 0.6), (0.1, 0.1, 1.5), m=wood, verts=8), prim('sphere', (-0.3, 0, 1.4), (0.2, 0.2, 0.2), m=gold, verts=8),
         poly([(-0.25, 0, 1.2), (0.7, 0, 1.15), (0.5, 0, 0.8), (0.7, 0, 0.45), (-0.25, 0, 0.5)], [(0, 1, 2, 3, 4)], red, 0.05),
         prim('cube', (0.25, -0.05, 0.85), (0.2, 0.04, 0.2), (0, 45, 0), m=gold)]
    return o


def icon_chain():
    blue, white = C('#4cc8ff', 0.3, 8), C('#ffffff', 0.3, 10)
    pts = [(0.4, 1.3), (-0.1, 0.8), (0.25, 0.75), (-0.35, 0.05)]
    o = []
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        import math
        cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
        length = math.hypot(x1 - x0, z1 - z0)
        ang = math.degrees(math.atan2(x1 - x0, z1 - z0))
        o.append(prim('cube', (cx, 0, cz), (0.16, 0.16, length), (0, ang, 0), m=blue))
        o.append(prim('ico', (x1, 0, z1), (0.24, 0.24, 0.24), m=white))
    o.append(prim('ico', (0.4, 0, 1.3), (0.3, 0.3, 0.3), m=white))
    return o


def icon_frost():
    ice, white = C('#9fe0ff', 0.2, 3), C('#ffffff', 0.3, 6)
    o = [prim('ico', (0, 0, 0.6), (0.4, 0.4, 0.4), m=white)]
    for a in (0, 60, 120):
        o.append(group([prim('cube', (0, 0, 0), (0.12, 0.1, 1.3), m=ice),
                        prim('cone', (0, 0, 0.7), (0.2, 0.12, 0.26), m=ice, verts=4),
                        prim('cone', (0, 0, -0.7), (0.2, 0.12, 0.26), (180, 0, 0), m=ice, verts=4)], rot=(0, a, 0), loc=(0, 0, 0.6)))
    return o


def icon_trap():
    import math
    iron, rust = C('#8a8f96', 0.4), C('#6a4a2a')
    o = [prim('cyl', (0, 0, 0.05), (1.3, 1.3, 0.1), m=rust, verts=14)]
    for i in range(8):
        a = i * math.pi / 4
        o.append(prim('cone', (math.cos(a) * 0.45, math.sin(a) * 0.45, 0.4), (0.2, 0.2, 0.7), m=iron, verts=4))
    o.append(prim('cone', (0, 0, 0.5), (0.26, 0.26, 0.9), m=iron, verts=4))
    return o


def icon_ricochet():
    steel, wood, red, ice = C('#e4eaf0', 0.2), C('#c8924a'), C('#d83a2a', 0.9), C('#8fd8ff', 0.3, 7)
    # The path of a bounce: a swoop down and back up, and the arrow leaving it at the far end
    o = [crescent(-0.3, 1.0, 1.3, 205, 335, 0.34, ice, thick=0.06, y=0.15)]
    o.append(prim('sphere', (-0.3 + 1.3 * math.cos(math.radians(205)), 0.15, 1.0 + 1.3 * math.sin(math.radians(205))), (0.22, 0.22, 0.22), m=ice, verts=8))
    ex, ez = -0.3 + 1.3 * math.cos(math.radians(335)), 1.0 + 1.3 * math.sin(math.radians(335))
    arrow = [prim('cube', (0, 0, 0.8), (0.16, 0.12, 1.6), m=wood), prim('cone', (0, 0, 1.78), (0.5, 0.2, 0.7), m=steel, verts=4),
             prim('cube', (0, 0, 0.14), (0.46, 0.06, 0.34), m=red), prim('cube', (0, 0, 0.42), (0.46, 0.06, 0.28), m=red)]
    o.append(group(arrow, rot=(0, 30, 0), loc=(ex, -0.1, ez)))
    return o


# ---------------------------------------------------------------- stage props
def prop_snow_pine():
    bark, snow, pine = C('#4a3524', 0.95), C('#eef4fa', 0.95), C('#2f5a48', 0.95)
    o = [prim('cyl', (0, 0, 0.3), (0.3, 0.3, 0.6), m=bark, verts=8)]
    for z, s in ((0.9, 1.5), (1.45, 1.15), (1.95, 0.8)):
        o.append(prim('cone', (0, 0, z), (s, s, 0.9), m=pine, verts=10))
        o.append(prim('cone', (0, 0, z + 0.12), (s * 0.82, s * 0.82, 0.62), m=snow, verts=10))
    return o


def prop_snow_crystal():
    ice, deep = C('#bfe8ff', 0.15, 2.5), C('#7ac0f0', 0.2, 1.5)
    o = []
    for loc, s, h, rot in (((0, 0, 0.8), 0.5, 1.6, (0, 0, 0)), ((-0.5, 0.1, 0.5), 0.34, 1.0, (0, 18, 0)), ((0.45, -0.1, 0.55), 0.38, 1.1, (0, -22, 0)), ((0.15, 0.3, 0.35), 0.26, 0.7, (0, 30, 0))):
        o.append(prim('cone', loc, (s, s, h), rot, m=ice, verts=5))
        o.append(prim('cone', (loc[0], loc[1], loc[2] - h * 0.5), (s, s, h * 0.3), (180 + rot[0], rot[1], rot[2]), m=deep, verts=5))
    return o


def prop_snow_boulder():
    rock, snow = C('#6a7482', 0.95), C('#f2f6fa', 0.95)
    return [prim('ico', (0, 0, 0.4), (1.4, 1.1, 0.9), (0, 0, 15), m=rock),
            prim('ico', (0.5, -0.1, 0.25), (0.8, 0.7, 0.5), m=rock),
            prim('ico', (-0.05, 0.05, 0.78), (1.0, 0.8, 0.36), (0, 0, 15), m=snow)]


def prop_snow_snowman():
    snow, coal, orange, wood = C('#f4f8fc', 0.95), C('#202428', 0.9), C('#e8761e', 0.7), C('#6a4a2a')
    o = [prim('sphere', (0, 0, 0.4), (0.9, 0.9, 0.8), m=snow), prim('sphere', (0, 0, 1.0), (0.66, 0.66, 0.62), m=snow),
         prim('sphere', (0, 0, 1.5), (0.48, 0.48, 0.46), m=snow), prim('cone', (0, -0.26, 1.5), (0.1, 0.1, 0.34), (-90, 0, 0), m=orange, verts=6),
         prim('cyl', (0, 0, 1.78), (0.4, 0.4, 0.22), m=coal, verts=10), prim('cyl', (0, 0, 1.68), (0.56, 0.56, 0.05), m=coal, verts=10)]
    for sx in (-1, 1):
        o.append(prim('sphere', (sx * 0.14, -0.2, 1.58), (0.07, 0.07, 0.07), m=coal, verts=6))
        o.append(prim('cyl', (sx * 0.6, 0, 1.05), (0.05, 0.05, 0.7), (0, sx * 55, 0), m=wood, verts=5))
    return o


def prop_ember_deadtree():
    char, glow = C('#1e1a1a', 0.95), C('#ff7a1e', 0.4, 5)
    o = [prim('cone', (0, 0, 0.9), (0.55, 0.5, 1.8), m=char, verts=7)]
    for x, z, ln, ang in ((-0.1, 1.0, 1.1, -48), (0.1, 1.2, 1.1, 50), (0.0, 1.55, 0.8, 8)):
        o += branch(x, z, ln, ang, 0.2, char, forks=1)
    for z in (0.45, 0.95):
        o.append(prim('cube', (0, -0.22, z), (0.06, 0.04, 0.3), m=glow))
    return o


def prop_ember_lavarock():
    rock, glow = C('#26201f', 0.95), C('#ff6a1a', 0.4, 6)
    return [prim('ico', (0, 0, 0.4), (1.3, 1.0, 0.9), (0, 0, 20), m=rock), prim('ico', (0.45, -0.1, 0.22), (0.7, 0.6, 0.45), m=rock),
            prim('cube', (-0.15, -0.45, 0.55), (0.5, 0.05, 0.08), (0, 0, 30), m=glow), prim('cube', (0.25, -0.5, 0.35), (0.35, 0.05, 0.07), (0, 0, -25), m=glow)]


def prop_ember_spike():
    obs, glow = C('#2a2030', 0.25), C('#ff5a2a', 0.4, 4)
    o = []
    for loc, s, h, rot in (((0, 0, 1.0), 0.5, 2.0, (0, 0, 0)), ((-0.55, 0, 0.6), 0.34, 1.2, (0, 16, 0)), ((0.5, 0.1, 0.5), 0.3, 1.0, (0, -20, 0))):
        o.append(prim('cone', loc, (s, s, h), rot, m=obs, verts=5))
    o.append(prim('cube', (0, -0.2, 0.25), (0.5, 0.06, 0.07), m=glow))
    return o


def flames(z, scale, deep, mid, core):
    """A fire: a ring of tall tongues, a hot middle tongue and a glow in the bowl."""
    o = [prim('sphere', (0, 0, z + 0.05 * scale), (0.7 * scale, 0.7 * scale, 0.3 * scale), m=mid, verts=10)]
    for k, (x, y, h) in enumerate(((-0.22, 0.0, 0.8), (0.22, 0.05, 0.7), (0.0, -0.2, 0.62), (0.05, 0.2, 0.74))):
        o.append(prim('cone', (x * scale, y * scale, z + h * scale / 2), (0.34 * scale, 0.34 * scale, h * scale), (0, (k - 1.5) * 8, 0), m=deep, verts=7))
    o.append(prim('cone', (0, 0, z + 0.45 * scale), (0.38 * scale, 0.38 * scale, 1.0 * scale), m=mid, verts=7))
    o.append(prim('cone', (0, -0.03, z + 0.3 * scale), (0.2 * scale, 0.2 * scale, 0.62 * scale), m=core, verts=6))
    return o


def tripod(iron, top, spread=0.4, tilt=16):
    """Three legs that start under a bowl and splay out to the ground."""
    o = []
    for a in (90, 210, 330):
        inner = group([prim('cyl', (0, 0, 0.0), (0.09, 0.09, top), m=iron, verts=6)], rot=(0, tilt, 0), loc=(spread * 0.5, 0, top / 2))
        o.append(group([inner], rot=(0, 0, a), loc=(0, 0, 0)))
    return o


def prop_ember_brazier():
    iron, deep, mid, core = C('#2e2c30', 0.45), C('#e0501a', 0.5, 3), C('#ff8a2a', 0.5, 4), C('#ffe27a', 0.4, 5)
    o = [prim('cyl', (0, 0, 0.95), (0.84, 0.84, 0.2), m=iron, verts=12), prim('cone', (0, 0, 0.78), (0.7, 0.7, 0.3), (180, 0, 0), m=iron, verts=12),
         prim('cyl', (0, 0, 1.06), (0.9, 0.9, 0.05), m=C('#4a4650', 0.4), verts=12)]
    o += tripod(iron, 0.8)
    o += flames(1.06, 1.15, deep, mid, core)
    return o


def prop_swamp_tree():
    bark, moss, leaf = C('#3a3224', 0.95), C('#4a6a3a', 0.95), C('#3f6a38', 0.95)
    o = [prim('cone', (0, 0, 0.9), (0.55, 0.55, 1.8), m=bark, verts=7)]
    for sx, rot in ((-1, 25), (1, -25), (0, 0)):
        o.append(prim('cone', (sx * 0.38, 0, 0.3), (0.2, 0.2, 0.8), (0, rot, 0), m=bark, verts=5))
    o.append(prim('ico', (0, 0, 2.0), (1.6, 1.4, 0.7), m=leaf))
    for x in (-0.6, 0.0, 0.6):
        o.append(prim('cone', (x, -0.5, 1.5), (0.1, 0.1, 0.9), (180, 0, 0), m=moss, verts=5))
    return o


def prop_swamp_reeds():
    reed, tip = C('#7a8a3a', 0.9), C('#5a3a22', 0.9)
    o = []
    for x, y, h, rot in ((0, 0, 1.4, 0), (-0.25, 0.1, 1.1, 10), (0.25, -0.1, 1.2, -12), (0.1, 0.25, 0.9, 6), (-0.1, -0.25, 1.0, -6)):
        o.append(prim('cone', (x, y, h / 2), (0.08, 0.08, h), (rot, 0, rot), m=reed, verts=4))
        o.append(prim('cyl', (x, y, h), (0.13, 0.13, 0.28), m=tip, verts=6))
    return o


def prop_swamp_mushroom():
    stem, cap, spot = C('#e8e0c8', 0.9), C('#7a3a8a', 0.8), C('#d8f0a0', 0.6, 1.5)
    o = [prim('cyl', (0, 0, 0.5), (0.34, 0.34, 1.0), m=stem, verts=8), prim('sphere', (0, 0, 1.1), (1.5, 1.5, 0.8), m=cap)]
    for loc in ((0.4, -0.3, 1.35), (-0.3, -0.4, 1.3), (0.1, 0.45, 1.3), (-0.45, 0.1, 1.25)):
        o.append(prim('sphere', loc, (0.2, 0.2, 0.1), m=spot, verts=6))
    return o


def prop_swamp_log():
    bark, moss, ring = C('#4a3a28', 0.95), C('#4f7a3a', 0.95), C('#a08a5a', 0.9)
    return [prim('cyl', (0, 0, 0.3), (0.55, 0.55, 1.8), (0, 90, 0), m=bark, verts=9), prim('cyl', (0.91, 0, 0.3), (0.5, 0.5, 0.04), (0, 90, 0), m=ring, verts=9),
            prim('ico', (-0.2, 0, 0.62), (0.9, 0.5, 0.2), m=moss), prim('cone', (0.3, -0.1, 0.8), (0.1, 0.1, 0.4), (0, 0, 0), m=C('#d8d0a8', 0.9), verts=6)]


def prop_keep_pillar():
    obs, trim, flame = C('#2a2432', 0.3), C('#6a5a8a', 0.4), C('#b04dff', 0.4, 7)
    return [prim('cube', (0, 0, 0.14), (1.0, 1.0, 0.28), m=trim), prim('cyl', (0, 0, 1.1), (0.62, 0.62, 1.8), m=obs, verts=8),
            prim('cube', (0, 0, 2.08), (0.8, 0.8, 0.2), m=trim), prim('cone', (0, 0, 2.5), (0.4, 0.4, 0.7), m=flame, verts=7)]


def prop_keep_spire():
    obs, trim, glow = C('#1e1a28', 0.25), C('#6a5a8a', 0.4), C('#ff3a5a', 0.4, 5)
    return [prim('cube', (0, 0, 0.12), (1.1, 1.1, 0.24), m=trim), prim('cone', (0, 0, 1.5), (0.7, 0.7, 2.6), m=obs, verts=4),
            prim('cone', (-0.6, 0, 0.7), (0.3, 0.3, 1.2), (0, 12, 0), m=obs, verts=4), prim('cone', (0.6, 0.1, 0.55), (0.26, 0.26, 0.9), (0, -14, 0), m=obs, verts=4),
            prim('ico', (0, -0.3, 1.2), (0.2, 0.2, 0.3), m=glow)]


def prop_keep_skulls():
    bone, dark, ember = C('#e8e0c8', 0.9), C('#2a2424', 0.9), C('#ff7a1e', 0.4, 5)
    o = []
    for loc, s in (((0, 0, 0.28), 0.56), ((-0.45, 0.1, 0.2), 0.42), ((0.42, -0.05, 0.22), 0.46), ((0.0, 0.05, 0.7), 0.46)):
        o.append(prim('sphere', loc, (s, s, s * 0.9), m=bone, verts=8))
        for sx in (-1, 1):
            o.append(prim('sphere', (loc[0] + sx * s * 0.2, loc[1] - s * 0.4, loc[2] + s * 0.05), (s * 0.18, s * 0.1, s * 0.2), m=dark, verts=5))
    o.append(prim('cone', (0, -0.4, 0.45), (0.1, 0.1, 0.2), m=ember, verts=5))
    return o


def prop_keep_brazier():
    iron, deep, mid, core = C('#2a2630', 0.4), C('#c83ad0', 0.5, 3), C('#ff7ae8', 0.5, 4), C('#fff0ff', 0.4, 6)
    o = [prim('cyl', (0, 0, 0.06), (0.8, 0.8, 0.12), m=iron, verts=14), prim('cyl', (0, 0, 0.55), (0.22, 0.22, 0.95), m=iron, verts=8),
         prim('cyl', (0, 0, 1.05), (0.82, 0.82, 0.16), m=iron, verts=14), prim('cone', (0, 0, 0.9), (0.6, 0.6, 0.24), (180, 0, 0), m=iron, verts=12)]
    o += flames(1.14, 1.0, deep, mid, core)
    return o


# ---------------------------------------------------------------- stage bosses
def boss_yeti():
    fur, light, ice, dark = C('#dfe9f2', 0.95), C('#f4f8fc', 0.95), C('#8fd8ff', 0.2, 2.5), C('#2a3440', 0.9)
    skin, bone = C('#7aa0c0', 0.8), C('#f0e6c8')
    o = [prim('taper', (0, 0.05, 1.05), (1.3, 0.86, 1.0), m=fur, verts=12, top=1.28), prim('ico', (0, -0.36, 0.84), (1.05, 0.5, 0.9), m=light)]
    for sx in (-1, 1):
        big_leg(o, sx, sx * 0.5, 0, 0.6, 0.6, 0.62, fur, dark, swing, kneepivot=0.3)
        big_arm(o, sx, sx * 1.1, 1.55, 1.1, 0.55, fur, light, lambda part, sx=sx: swing(part, -sx, 1.5))
        o.append(prim('cone', (sx * 0.45, -0.1, 2.15), (0.16, 0.16, 0.6), (0, sx * 22, 0), m=ice, verts=6))
    o.append(prim('sphere', (0, -0.15, 1.75), (0.95, 0.8, 0.8), m=fur))
    o.append(prim('ico', (0, -0.5, 1.68), (0.62, 0.32, 0.46), m=skin))
    o += eyes(1.8, -0.5, 0.2, 0.12, '#7ae8ff', 8)
    o.append(prim('cube', (0, -0.62, 1.52), (0.4, 0.06, 0.08), m=dark))
    for sx in (-1, 1):
        o.append(prim('cone', (sx * 0.14, -0.62, 1.44), (0.08, 0.08, 0.22), (180, 0, 0), m=bone, verts=5))
    for x in (-0.5, 0, 0.5):
        o.append(prim('cone', (x, -0.5, 1.15), (0.14, 0.14, 0.4), (180, 0, 0), m=ice, verts=5))
    return o


def boss_golem():
    stone, dark, lava, core = C('#6a6470', 0.95), C('#3c383e', 0.95), C('#ff6a1a', 0.4, 6), C('#ffd27a', 0.4, 9)
    o = [prim('cube', (0, 0, 1.15), (1.5, 1.0, 1.4), m=stone), prim('sphere', (0, -0.52, 1.2), (0.5, 0.2, 0.5), m=core)]
    for sx in (-1, 1):
        o.append(swing(prim('cube', (sx * 0.42, 0, 0.4), (0.6, 0.7, 0.55), m=dark), sx, 0.7))
        o.append(swing(prim('cube', (sx * 0.42, 0, 0.12), (0.7, 0.9, 0.24), m=stone), sx, 0.7))
        o.append(prim('cube', (sx * 1.0, 0, 1.75), (0.8, 0.8, 0.5), (0, 0, sx * 12), m=dark))
        o.append(swing(prim('cube', (sx * 1.1, 0, 1.0), (0.55, 0.6, 1.2), m=stone), -sx, 1.7))
        o.append(swing(prim('cube', (sx * 1.1, -0.1, 0.3), (0.8, 0.8, 0.6), m=dark), -sx, 1.7))
        o.append(prim('cube', (sx * 0.5, -0.52, 0.95), (0.05, 0.04, 0.6), (0, 0, sx * 20), m=lava))
        o.append(prim('cube', (sx * 0.3, -0.52, 1.6), (0.05, 0.04, 0.5), (0, 0, sx * -15), m=lava))
    o.append(prim('cube', (0, -0.05, 2.2), (0.9, 0.8, 0.7), m=dark))
    o.append(prim('cube', (0, -0.46, 2.22), (0.62, 0.06, 0.16), m=C('#120c0c')))
    o += eyes(2.22, -0.5, 0.18, 0.1, '#ffb03a', 10)
    for k in range(5):
        o.append(prim('cone', (-0.45 + k * 0.225, 0.05, 2.7 + (0.15 if k % 2 else 0)), (0.14, 0.14, 0.4), m=lava, verts=5))
    return o


def boss_troll():
    skin, belly, moss, wood = C('#6a8a4a', 0.9), C('#8aa65a', 0.9), C('#3f6a30', 0.95), C('#5a3a22')
    cloth, bone = C('#6a4a2a', 0.9), C('#f0e6c8')
    o = [prim('taper', (0, 0.05, 0.95), (1.12, 0.84, 0.85), m=skin, verts=12, top=1.3), prim('ico', (0, -0.34, 0.74), (0.95, 0.48, 0.8), m=belly)]
    for sx in (-1, 1):
        big_leg(o, sx, sx * 0.4, 0, 0.6, 0.5, 0.6, skin, C('#4a5a30'), swing, kneepivot=0.3)
        grip = hold if sx == 1 else swing
        big_arm(o, sx, sx * 1.05, 1.4, 1.0, 0.48, skin, skin, lambda part, grip=grip, sx=sx: grip(part, -sx, 1.5))
        o.append(prim('ico', (sx * 0.95, 0, 1.45), (0.72, 0.64, 0.5), m=moss))
        o.append(prim('ico', (sx * 0.62, 0.0, 1.85), (0.22, 0.12, 0.32), m=skin))
    o.append(prim('sphere', (0, -0.15, 1.8), (0.9, 0.8, 0.78), m=skin))
    o.append(prim('cyl', (0, 0, 1.45), (0.46, 0.4, 0.1), m=skin, verts=8))
    o.append(prim('ico', (0, -0.6, 1.72), (0.32, 0.26, 0.32), m=belly))
    o += eyes(1.86, -0.52, 0.2, 0.13, '#ffe27a', 7)
    o.append(prim('cube', (0, -0.55, 1.5), (0.5, 0.06, 0.1), m=C('#2a2018')))
    for sx in (-1, 1):
        o.append(prim('cone', (sx * 0.2, -0.55, 1.58), (0.09, 0.09, 0.3), m=bone, verts=5))
    o.append(prim('cube', (0, -0.5, 0.78), (1.3, 0.14, 0.4), m=cloth))
    club = [prim('cyl', (1.15, -0.4, 1.0), (0.22, 0.22, 1.7), (25, 0, 0), m=wood, verts=7),
            prim('taper', (1.15, -0.78, 1.5), (0.48, 0.48, 0.7), (25, 0, 0), m=wood, verts=7, top=1.5)]
    for part in club:
        hold(part, 1, 1.5)
    o += club
    return o


def boss_dragon():
    scale, belly, horn, glow, wing = C('#7a1e2a', 0.5), C('#e0b060', 0.7), C('#d8cfa8', 0.6), C('#ffb02a', 0.4, 9), C('#4a1020', 0.7)
    dark = C('#2a0a12', 0.6)
    o = [prim('sphere', (0, 0.3, 1.0), (1.5, 2.4, 1.2), m=scale), prim('sphere', (0, 0.1, 0.75), (1.0, 2.0, 0.7), m=belly)]
    for k in range(6):
        o.append(prim('cone', (0, 0.9 - k * 0.45, 1.6 - abs(k - 2) * 0.08), (0.16, 0.16, 0.4), m=horn, verts=4))
    # tail
    for k, (y, z, s) in enumerate(((1.8, 0.85, 0.7), (2.4, 0.75, 0.5), (2.9, 0.7, 0.36), (3.3, 0.7, 0.24))):
        o.append(prim('sphere', (0, y, z), (s, s * 1.4, s), m=scale))
    o.append(prim('cone', (0, 3.6, 0.75), (0.3, 0.5, 0.4), (-90, 0, 0), m=horn, verts=4))
    # neck and head, facing the camera
    o.append(prim('sphere', (0, -0.9, 1.5), (0.7, 0.9, 0.7), m=scale))
    o.append(prim('sphere', (0, -1.25, 1.95), (0.7, 0.8, 0.7), m=scale))
    o.append(prim('sphere', (0, -1.7, 2.1), (0.85, 1.0, 0.7), m=scale))
    o.append(prim('cone', (0, -2.25, 2.0), (0.55, 0.7, 0.4), (90, 0, 0), m=scale, verts=7))
    o.append(prim('cube', (0, -2.15, 1.82), (0.45, 0.5, 0.08), m=dark))
    for sx in (-1, 1):
        o.append(prim('cone', (sx * 0.28, -1.7, 2.6), (0.14, 0.14, 0.7), (-30, sx * 24, 0), m=horn, verts=5))
        o.append(prim('cone', (sx * 0.6, -1.6, 2.2), (0.1, 0.1, 0.55), (0, sx * 80, 0), m=horn, verts=5))
        o.append(prim('cone', (sx * 0.18, -2.35, 2.05), (0.06, 0.06, 0.2), (180, 0, 0), m=horn, verts=4))
    o += [prim('sphere', (sx * 0.34, -2.05, 2.3), (0.16, 0.12, 0.16), m=glow, verts=6) for sx in (-1, 1)]
    o.append(prim('cone', (0, -2.5, 2.1), (0.3, 0.2, 0.3), (90, 0, 0), m=glow, verts=6))
    # wings
    for sx in (-1, 1):
        pts = [(sx * 0.7, 0.2, 1.7), (sx * 2.4, 0.5, 3.0), (sx * 2.25, 0.7, 2.2), (sx * 2.1, 0.9, 1.6), (sx * 1.6, 0.9, 1.15), (sx * 0.8, 0.7, 1.1)]
        ids = list(range(len(pts)))
        o.append(poly(pts, [ids if sx > 0 else ids[::-1]], wing, 0.06))
        o.append(prim('cube', (sx * 1.6, 0.35, 2.4), (2.0, 0.1, 0.1), (0, sx * -26, 0), m=scale))
    # legs
    for sx in (-1, 1):
        for y in (-0.5, 1.1):
            leg = sx if y < 0 else -sx
            o.append(swing(prim('taper', (sx * 0.7, y, 0.58), (0.4, 0.44, 0.44), m=scale, verts=8, top=1.3), leg, 0.8))      # thigh
            o.append(swing(prim('taper', (sx * 0.7, y - 0.04, 0.2), (0.26, 0.3, 0.42), m=scale, verts=8, top=1.3), leg, 0.8))   # shin
            for k in (-1, 0, 1):   # three claws
                o.append(swing(prim('cone', (sx * 0.7 + k * 0.13, y - 0.32, 0.05), (0.1, 0.1, 0.28), (90, 0, 0), m=horn, verts=4), leg, 0.8))
    return o


# ---------------------------------------------------------------- hero portraits
def portrait_knight():
    return player()


# ---------------------------------------------------------------- more enemies
def _wolf(fur, dark, eye, belly):
    o = [prim('sphere', (0, 0.15, 0.62), (0.7, 1.35, 0.7), m=fur), prim('sphere', (0, 0.0, 0.5), (0.55, 1.0, 0.5), m=belly),
         prim('sphere', (0, -0.78, 0.86), (0.52, 0.56, 0.46), m=fur), prim('cone', (0, -1.12, 0.78), (0.26, 0.4, 0.22), (90, 0, 0), m=dark, verts=6),
         prim('cone', (0, 0.95, 0.7), (0.2, 0.2, 0.7), (-65, 0, 0), m=fur, verts=6)]
    for sx in (-1, 1):
        o.append(prim('cone', (sx * 0.18, -0.74, 1.15), (0.14, 0.1, 0.3), m=dark, verts=4))
        for y in (-0.4, 0.6):
            o.append(prim('sphere', (sx * 0.25, y, 0.52), (0.34, 0.4, 0.34), m=fur, verts=8))   # hip, fixed so the leg turns inside it
            leg = sx if y < 0 else -sx
            o.append(swing(prim('cyl', (sx * 0.26, y, 0.41), (0.25, 0.25, 0.3), m=fur, verts=8), leg, 0.52))        # upper leg
            o.append(swing(prim('sphere', (sx * 0.26, y, 0.27), (0.2, 0.2, 0.2), m=fur, verts=8), leg, 0.52))        # joint
            o.append(swing(prim('cyl', (sx * 0.26, y, 0.15), (0.15, 0.15, 0.28), m=fur, verts=8), leg, 0.52))        # lower leg
            o.append(swing(prim('sphere', (sx * 0.26, y - 0.04, 0.04), (0.26, 0.34, 0.12), m=dark, verts=7), sx if y < 0 else -sx, 0.52))   # paw
    o += [prim('sphere', (sx * 0.15, -1.0, 0.95), (0.08, 0.06, 0.08), m=eye, verts=5) for sx in (-1, 1)]
    return o


def wolf():
    return _wolf(C('#6a625a', 0.95), C('#2a2622', 0.9), C('#ffd23a', 0.4, 7), C('#9a9086', 0.95))


def frostwolf():
    return _wolf(C('#d8e4ee', 0.95), C('#7a90a8', 0.9), C('#7ae8ff', 0.4, 8), C('#f4f8fc', 0.95))


def gargoyle():
    stone, dark, eye = C('#7a7a84', 0.95), C('#4a4a54', 0.95), C('#ff3a2a', 0.4, 8)
    o = [prim('taper', (0, 0.03, 0.66), (0.66, 0.46, 0.7), m=stone, verts=10, top=1.35), prim('sphere', (0, -0.05, 1.45), (0.62, 0.56, 0.56), m=stone)]
    for sx in (-1, 1):
        o.append(prim('cone', (sx * 0.24, -0.02, 1.85), (0.14, 0.14, 0.4), (0, sx * 20, 0), m=dark, verts=5))
        o.append(swing(prim('taper', (sx * 0.24, 0, 0.25), (0.2, 0.2, 0.5), m=stone, verts=7, top=1.35), sx, 0.5))
        o.append(swing(prim('taper', (sx * 0.55, -0.05, 0.8), (0.16, 0.16, 0.7), (0, sx * 10, 0), m=stone, verts=7, top=1.5), -sx, 1.1))
        for k in (-1, 0, 1):   # claws
            o.append(swing(prim('cone', (sx * 0.58 + k * 0.06, -0.12, 0.4), (0.06, 0.06, 0.2), (180, 0, 0), m=dark, verts=4), -sx, 1.1))
    for sx in (-1, 1):
        pts = [(sx * 0.4, 0.3, 1.15), (sx * 1.5, 0.45, 1.75), (sx * 1.35, 0.5, 1.2), (sx * 1.0, 0.55, 0.9), (sx * 0.4, 0.4, 0.7)]
        ids = list(range(len(pts)))
        o.append(poly(pts, [ids if sx > 0 else ids[::-1]], dark, 0.05))
    o += eyes(1.5, -0.31, 0.15, 0.09, '#ff3a2a', 8)
    o.append(prim('cube', (0, -0.3, 1.28), (0.28, 0.05, 0.07), m=C('#1a1a1e')))
    return o


def ghoul():
    skin, rag, eye = C('#8a9a78', 0.95), C('#4a4034', 0.95), C('#d8ff6a', 0.4, 7)
    o = figure(skin, skin, rag, skin, head=0.46, hunch=34, limb=0.12, bulk=0.9)
    o.append(prim('cone', (0, -0.02, 0.42), (0.62, 0.4, 0.4), (180, 0, 0), m=rag, verts=7))   # a torn loincloth
    for x, ln in ((-0.2, 0.28), (0.0, 0.34), (0.2, 0.26)):
        o.append(prim('cube', (x, -0.19, 0.4 - ln / 2 + 0.1), (0.1, 0.04, ln), (0, 0, x * 40), m=rag))
    for sx in (-1, 1):
        for k in range(3):
            o.append(prim('cone', (sx * 0.4 + (k - 1) * 0.05, -0.12, 0.28), (0.04, 0.04, 0.2), (180, 0, 0), m=C('#e8e0c0'), verts=4))
    o += eyes(1.02, -0.22, 0.1, 0.09, '#d8ff6a', 8)
    o.append(prim('cube', (0, -0.24, 0.88), (0.22, 0.04, 0.07), m=C('#2a1a1a')))
    return o


def wraith():
    robe, dark, eye = C('#4a5a8a', 0.9, 0.4), C('#1a1e3a', 0.9), C('#9fe8ff', 0.4, 9)
    sleeve, wisp = C('#3a4876', 0.9, 0.3), C('#cfd8ff', 0.6, 2)
    o = [prim('cone', (0, 0, 0.85), (1.0, 0.86, 1.6), m=robe, verts=16),
         prim('sphere', (0, 0, 1.52), (0.82, 0.74, 0.86), m=dark, verts=14),                     # hood
         prim('sphere', (0, -0.2, 1.48), (0.54, 0.34, 0.5), m=C('#0a0a14', 0.9), verts=12),      # empty face
         prim('cone', (0, 0.22, 1.5), (0.4, 0.4, 0.5), (-55, 0, 0), m=dark, verts=8)]            # hood tip
    # A ragged hem: soft tatters round the bottom, each a different length
    for k in range(8):
        a = k / 8 * math.tau
        o.append(prim('cone', (math.cos(a) * 0.44, math.sin(a) * 0.38, 0.1), (0.24, 0.24, 0.36 + 0.14 * ((k * 3) % 4)), (180, 0, 0), m=robe, verts=6))
    for sx in (-1, 1):
        o.append(prim('cone', (sx * 0.56, -0.12, 0.92), (0.34, 0.3, 0.8), (0, sx * 150, 0), m=sleeve, verts=8))   # wide sleeve
        o.append(prim('sphere', (sx * 0.8, -0.22, 0.6), (0.22, 0.22, 0.22), m=wisp, verts=8))                    # ghostly hand
    o += eyes(1.5, -0.34, 0.14, 0.1, '#9fe8ff', 10)
    return o


def imp():
    skin, dark, eye = C('#c83a2a', 0.8), C('#6a1a14', 0.8), C('#ffe23a', 0.4, 8)
    o = figure(skin, skin, dark, skin, head=0.54, bulk=0.75, limb=0.14)
    for sx in (-1, 1):
        o.append(prim('cone', (sx * 0.2, -0.02, 1.34), (0.14, 0.14, 0.4), (0, sx * 18, 0), m=C('#2a1410'), verts=5))
        pts = [(sx * 0.3, 0.22, 0.95), (sx * 0.95, 0.3, 1.25), (sx * 0.8, 0.3, 0.8), (sx * 0.3, 0.25, 0.6)]
        ids = list(range(len(pts)))
        o.append(poly(pts, [ids if sx > 0 else ids[::-1]], dark, 0.04))
    o.append(prim('cone', (0, 0.4, 0.45), (0.12, 0.12, 0.8), (-60, 0, 0), m=skin, verts=5))
    o.append(prim('cone', (0, 0.78, 0.18), (0.18, 0.18, 0.22), (-100, 0, 0), m=dark, verts=4))
    o += eyes(1.02, -0.24, 0.12, 0.11, '#ffe23a', 9)
    o.append(prim('cube', (0, -0.26, 0.9), (0.26, 0.04, 0.08), m=C('#2a0e0a')))
    return o


def slime():
    gel, deep, eye = C('#36a046', 0.25, 0.2), C('#1f7a2e', 0.3, 0.1), C('#10281a', 0.5)
    o = [prim('sphere', (0, 0, 0.5), (1.3, 1.2, 1.0), m=gel), prim('sphere', (0, 0.05, 0.38), (0.8, 0.7, 0.5), m=deep)]
    o += eyes(0.62, -0.5, 0.2, 0.14, '#10281a', 0)
    o.append(prim('sphere', (0.35, -0.1, 0.55), (0.14, 0.14, 0.14), m=C('#eaffea', 0.2, 3), verts=6))
    o.append(prim('cube', (0, -0.57, 0.42), (0.3, 0.05, 0.06), m=eye))
    return o


def frog():
    skin, belly, eye = C('#4f9a3a', 0.8), C('#d8e8a0', 0.8), C('#ffe23a', 0.4, 3)
    o = [prim('sphere', (0, 0, 0.5), (1.0, 1.2, 0.8), m=skin), prim('sphere', (0, -0.1, 0.35), (0.8, 0.9, 0.5), m=belly),
         prim('sphere', (0, -0.55, 0.62), (0.8, 0.6, 0.5), m=skin)]
    for sx in (-1, 1):
        o.append(prim('sphere', (sx * 0.28, -0.62, 0.98), (0.3, 0.3, 0.3), m=skin, verts=8))
        o.append(prim('sphere', (sx * 0.28, -0.76, 1.0), (0.14, 0.1, 0.18), m=C('#1a1a10', 0.5), verts=6))
        o.append(swing(prim('cyl', (sx * 0.55, 0.3, 0.3), (0.3, 0.3, 0.6), m=skin, verts=8), sx, 0.6))
        o.append(swing(prim('cyl', (sx * 0.42, -0.5, 0.2), (0.14, 0.14, 0.4), m=skin, verts=6), -sx, 0.4))
    o.append(prim('cube', (0, -0.84, 0.5), (0.55, 0.05, 0.08), m=C('#2a3a1a')))
    return o


def wisp():
    glow, core, trail = C('#7ae8c0', 0.3, 5), C('#ffffff', 0.3, 10), C('#2a8a70', 0.4, 2)
    o = [prim('sphere', (0, 0, 0.9), (0.9, 0.9, 0.9), m=glow, verts=14), prim('sphere', (0, -0.1, 0.92), (0.45, 0.45, 0.45), m=core, verts=10)]
    for k, (x, y, z, s) in enumerate(((0, 0.5, 0.75, 0.5), (0.1, 0.9, 0.6, 0.36), (-0.1, 1.2, 0.5, 0.24))):
        o.append(prim('sphere', (x, y, z), (s, s * 1.3, s), m=trail, verts=8))
    o += eyes(0.98, -0.4, 0.16, 0.1, '#103a30', 0)
    return o


def cultist():
    robe, trim, hood, skin = C('#7a1a2a', 0.9), C('#2a0a12', 0.9), C('#4a0e1a', 0.9), C('#d8b898')
    o = figure(skin, robe, trim, robe, head=0.4, bulk=1.0, limb=0.15, holds=1)
    o.append(prim('cone', (0, 0, 0.5), (1.0, 0.85, 0.85), m=robe, verts=12))
    o.append(prim('cyl', (0, 0, 0.12), (0.96, 0.84, 0.06), m=trim, verts=12))
    o.append(prim('sphere', (0, 0.05, 1.02), (0.62, 0.58, 0.58), m=hood))
    o.append(prim('cone', (0, 0.2, 1.1), (0.34, 0.34, 0.5), (-65, 0, 0), m=hood, verts=7))
    o.append(prim('sphere', (0, -0.2, 1.0), (0.4, 0.2, 0.36), m=C('#0a0508', 0.9)))
    o += eyes(1.02, -0.28, 0.1, 0.07, '#ff5a2a', 8)
    o.append(slanted([
        prim('cube', (0, 0, 0.26), (0.05, 0.04, 0.4), m=C('#d0d0d8', 0.3)),
        prim('ico', (0, 0, 0.5), (0.16, 0.16, 0.16), m=C('#ff3a5a', 0.3, 8)),
    ], -1, (0.4, -0.1, 0.42)))
    return o


def whelp():
    scale, belly, horn, glow, wing = C('#8a3a1e', 0.5), C('#e0b060', 0.7), C('#d8cfa8', 0.6), C('#ffb02a', 0.4, 8), C('#5a2010', 0.7)
    o = [prim('sphere', (0, 0.1, 0.7), (0.9, 1.4, 0.8), m=scale), prim('sphere', (0, 0.0, 0.5), (0.6, 1.1, 0.5), m=belly),
         prim('sphere', (0, -0.65, 1.0), (0.46, 0.6, 0.5), m=scale), prim('sphere', (0, -0.95, 1.12), (0.5, 0.6, 0.44), m=scale),
         prim('cone', (0, -1.28, 1.08), (0.3, 0.4, 0.26), (90, 0, 0), m=scale, verts=6),
         prim('cone', (0, 1.1, 0.55), (0.3, 0.3, 0.9), (-80, 0, 0), m=scale, verts=6)]
    for sx in (-1, 1):
        o.append(prim('cone', (sx * 0.18, -0.9, 1.5), (0.1, 0.1, 0.34), (-25, sx * 20, 0), m=horn, verts=5))
        pts = [(sx * 0.4, 0.0, 1.0), (sx * 1.7, 0.3, 1.8), (sx * 1.5, 0.45, 1.2), (sx * 1.0, 0.5, 0.85), (sx * 0.4, 0.4, 0.7)]
        ids = list(range(len(pts)))
        o.append(poly(pts, [ids if sx > 0 else ids[::-1]], wing, 0.05))
        for y in (-0.35, 0.6):
            leg = sx if y < 0 else -sx
            o.append(prim('ico', (sx * 0.38, y, 0.5), (0.38, 0.44, 0.34), m=scale))          # hip
            o.append(swing(prim('taper', (sx * 0.4, y, 0.38), (0.22, 0.24, 0.3), m=scale, verts=7, top=1.35), leg, 0.56))   # thigh
            o.append(swing(prim('taper', (sx * 0.4, y - 0.04, 0.14), (0.16, 0.18, 0.26), m=scale, verts=7, top=1.3), leg, 0.56))   # shin
            for k in (-1, 0, 1):   # three claws
                o.append(swing(prim('cone', (sx * 0.4 + k * 0.08, y - 0.2, 0.03), (0.07, 0.07, 0.18), (90, 0, 0), m=horn, verts=4), leg, 0.56))
    o += [prim('sphere', (sx * 0.2, -1.12, 1.28), (0.1, 0.08, 0.1), m=glow, verts=5) for sx in (-1, 1)]
    return o


# ---------------------------------------------------------------- bosses
def boss_ogre():
    skin, belly, fur = C('#8f8a54'), C('#aaa56a'), C('#5c4a3a', 0.95)
    iron, dark, orange = C('#6a6f76', 0.5), C('#3a2a1a'), C('#e8761e', 0.6, 1.5)
    bone = C('#f0e6c8')
    o = [prim('taper', (0, 0.05, 0.92), (1.15, 0.86, 0.85), m=skin, verts=12, top=1.3)]
    o.append(prim('ico', (0, -0.34, 0.66), (1.0, 0.5, 0.8), m=belly))                        # belly
    for sx in (-1, 1):
        big_leg(o, sx, sx * 0.34, 0, 0.49, 0.46, 0.5, skin, dark, swing, kneepivot=0.25)
        grip = hold if sx == -1 else swing
        big_arm(o, sx, sx * 0.95, 1.3, 0.95, 0.5, skin, skin, lambda part, grip=grip, sx=sx: grip(part, -sx, 1.25))
        o.append(prim('ico', (sx * 0.92, 0, 1.34), (0.74, 0.64, 0.42), m=fur))        # fur mantle
        o.append(prim('ico', (sx * 0.5, 0.0, 1.68), (0.2, 0.12, 0.28), m=skin))  # ears
    o.append(prim('sphere', (0, -0.12, 1.64), (0.84, 0.72, 0.72), m=skin))              # head
    o.append(prim('cyl', (0, 0, 1.36), (0.4, 0.34, 0.1), m=skin, verts=8))              # neck
    o.append(prim('cube', (0, -0.42, 1.78), (0.62, 0.1, 0.12), m=dark))                 # brow
    o += eyes(1.68, -0.43, 0.18, 0.12, '#ff8a1e', 8)
    o.append(prim('ico', (0, -0.5, 1.56), (0.2, 0.16, 0.18), m=skin))      # nose
    o.append(prim('cube', (0, -0.47, 1.4), (0.46, 0.05, 0.09), m=dark))                 # mouth
    for sx in (-1, 1):
        o.append(prim('cone', (sx * 0.17, -0.48, 1.46), (0.09, 0.09, 0.22), m=bone, verts=6))  # tusks
    o.append(prim('torus', (0, -0.12, 1.96), (0.8, 0.72, 0.7), m=iron, verts=16))       # crown band
    for i in range(5):
        a = (i - 2) * 0.27
        o.append(prim('cone', (a, -0.12 - (0.3 - abs(a)) * 0.6, 2.12), (0.12, 0.12, 0.3), m=iron, verts=6))
    o.append(prim('cube', (0, -0.5, 0.8), (1.2, 0.12, 0.16), m=dark))                  # belt
    o.append(prim('cube', (0, -0.58, 0.8), (0.3, 0.08, 0.26), m=orange))
    club = [prim('cyl', (0, 0, 0), (0.2, 0.2, 1.4), m=C('#6a4a2a'), verts=8),
            prim('taper', (0, 0, 0.4), (0.34, 0.34, 0.6), m=C('#5a3a1e'), verts=8, top=1.5)]
    for i in range(6):
        club.append(prim('cone', (0.22 * (1 if i % 2 else -1), -0.12 + 0.12 * (i // 2), 0.5 + 0.2 * (i // 2)),
                         (0.1, 0.1, 0.22), (0, 90 if i % 2 else -90, 0), m=iron, verts=6))
    for part in club:
        hold(part, 1, 1.25)
    o.append(group(club, rot=(25, -20, 0), loc=(-0.94, -0.5, 0.95)))   # held in the left fist
    return o


def boss_lich():
    robe, trim, bone, blue = C('#4a5384', 0.9), C('#2c3050', 0.9), C('#e6e0c8'), C('#4cc8ff', 0.4, 9)
    o = [prim('cone', (0, 0, 0.8), (1.7, 1.2, 1.6), m=robe, verts=20)]
    o.append(prim('cyl', (0, 0, 0.1), (1.72, 1.22, 0.16), m=trim, verts=20))
    o.append(prim('cyl', (0, 0, 0.95), (0.9, 0.62, 0.12), m=blue, verts=14))              # glowing sash
    o.append(prim('taper', (0, 0.05, 1.1), (0.8, 0.55, 0.5), m=robe, verts=12, top=1.3))     # chest
    o.append(prim('sphere', (0, 0.1, 1.64), (0.86, 0.68, 0.8), m=trim))                   # hood
    o.append(prim('sphere', (0, -0.12, 1.6), (0.56, 0.48, 0.58), m=bone))                 # skull
    o.append(prim('cube', (0, -0.3, 1.38), (0.28, 0.08, 0.12), m=bone))                   # jaw
    o += eyes(1.64, -0.34, 0.14, 0.12, '#4cc8ff', 10)
    o.append(prim('cube', (0, -0.38, 1.54), (0.07, 0.05, 0.14), m=C('#1a1a24')))          # nose
    o.append(prim('torus', (0, -0.04, 2.0), (0.74, 0.62, 0.4), m=bone, verts=16))
    for i in range(7):
        a = (i - 3) * 0.16
        o.append(prim('cone', (a, -0.04 - (0.3 - abs(a)) * 0.2, 2.1 + (0.1 if i % 2 else 0)), (0.1, 0.1, 0.3 + (0.12 if i % 2 else 0)), m=bone, verts=6))
    o.append(prim('ico', (-0.82, 0, 1.3), (0.52, 0.46, 0.36), m=robe))                          # left shoulder
    o.append(prim('taper', (-0.95, -0.05, 0.98), (0.26, 0.26, 0.7), (0, 8, 0), m=robe, verts=8, top=1.5))    # left sleeve, wide at the cuff
    o.append(prim('cyl', (-0.97, -0.05, 0.66), (0.4, 0.4, 0.1), (0, 8, 0), m=blue, verts=10))    # glowing cuff
    hand(o, lambda part: part, -0.98, 0.58, 0.2, bone, -1)
    o.append(prim('ico', (0.82, 0, 1.3), (0.52, 0.46, 0.36), m=robe))                           # right shoulder
    o.append(prim('taper', (0.97, -0.1, 1.5), (0.22, 0.22, 0.7), (0, 30, 0), m=robe, verts=8, top=1.5))
    o.append(prim('cyl', (1.1, -0.1, 1.78), (0.34, 0.34, 0.1), (0, 30, 0), m=blue, verts=10))   # glowing cuff
    hand(o, lambda part: part, 1.16, 1.86, 0.2, bone, 1)
    o.append(prim('ico', (1.16, -0.12, 2.25), (0.44, 0.44, 0.44), m=blue))
    o.append(prim('cone', (1.16, -0.12, 2.62), (0.32, 0.32, 0.56), m=blue, verts=8))
    return o


def boss_demon():
    armor, trim, glow = C('#5a5264', 0.4), C('#2e2836', 0.5), C('#ff3a1e', 0.5, 9)
    horn, steel = C('#7a5a50', 0.6), C('#8a909a', 0.35)
    o = []
    for sx in (-1, 1):
        o.append(swing(prim('cube', (sx * 0.4, 0, 0.45), (0.5, 0.52, 0.3), m=trim), sx, 0.6))                 # thighs
        o.append(knee(prim('cube', (sx * 0.4, 0, 0.17), (0.46, 0.48, 0.34), m=trim), sx, 0.6, 0.3))         # shins
        o.append(knee(prim('cube', (sx * 0.4, -0.1, 0.06), (0.56, 0.7, 0.14), m=armor), sx, 0.6, 0.3))      # boots
    o.append(prim('cube', (0, 0, 0.92), (1.1, 0.74, 0.7), m=trim))                          # waist
    o.append(prim('cube', (0, -0.02, 1.4), (1.5, 0.84, 0.76), m=armor))                     # chest
    o.append(prim('sphere', (0, -0.4, 1.38), (0.34, 0.2, 0.34), m=glow))                    # core
    for sx in (-1, 1):
        o.append(prim('sphere', (sx * 1.0, 0, 1.68), (0.72, 0.68, 0.5), m=armor))          # pauldrons
        for k in range(3):
            o.append(prim('cone', (sx * (0.82 + k * 0.17), -0.02, 1.98 - k * 0.06), (0.11, 0.11, 0.32), (0, sx * (18 + k * 20), 0), m=steel, verts=6))
        grip = hold if sx == 1 else swing
        o.append(grip(prim('cube', (sx * 1.0, -0.1, 1.0), (0.38, 0.4, 0.8), m=trim), -sx, 1.7))             # arms
        hand(o, lambda part, grip=grip, sx=sx: grip(part, -sx, 1.7), sx * 1.0, 0.6, 0.3, armor, sx)        # fists
        o.append(prim('cube', (sx * 0.44, -0.43, 1.18), (0.05, 0.04, 0.5), (0, 0, sx * 18), m=glow))   # cracks
        o.append(prim('cone', (sx * 0.4, 0, 2.3), (0.22, 0.22, 0.8), (0, sx * 34, 0), m=horn, verts=8))
        o.append(prim('cone', (sx * 0.66, 0, 2.62), (0.15, 0.15, 0.5), (0, sx * 68, 0), m=horn, verts=8))
    o.append(prim('cube', (0, -0.06, 2.1), (0.84, 0.74, 0.62), m=armor))                    # helm
    o.append(prim('cube', (0, -0.44, 2.04), (0.58, 0.04, 0.2), m=C('#120e16')))             # visor
    for sx in (-1, 1):
        o.append(prim('cube', (sx * 0.17, -0.47, 2.06), (0.26, 0.05, 0.11), m=glow))         # eyes
    # The grip is in the fist, then the guard, then a shorter blade, tipped forward and a little out
    blade = [prim('cyl', (0, 0, 0.0), (0.1, 0.1, 0.5), m=horn, verts=8),
             prim('sphere', (0, 0, -0.28), (0.18, 0.18, 0.18), m=horn, verts=8),
             prim('cube', (0, 0, 0.3), (0.8, 0.14, 0.14), m=horn),
             prim('cube', (0, 0, 1.15), (0.34, 0.08, 1.7), m=steel, smooth=False),
             prim('cone', (0, 0, 2.15), (0.34, 0.08, 0.4), m=steel, verts=4),
             prim('cube', (0, -0.05, 1.15), (0.08, 0.04, 1.6), m=glow)]
    for part in blade:
        hold(part, -1, 1.7)
    o.append(group(blade, rot=(22, 38, 0), loc=(1.05, -0.2, 0.52)))
    return o


# ---------------------------------------------------------------- pickups
def crate():
    wood, band, dark = C('#a8742f'), C('#4a4f56', 0.45), C('#7a501f')
    o = [prim('cyl', (0, 0, 0.5), (0.95, 0.95, 1.0), m=wood, verts=14)]
    o.append(prim('cyl', (0, 0, 1.0), (0.9, 0.9, 0.06), m=dark, verts=14))
    for z in (0.18, 0.5, 0.82):
        o.append(prim('cyl', (0, 0, z), (1.0, 1.0, 0.1), m=band, verts=14))
    for i in range(6):
        a = i * 3.14159 / 3
        from math import sin, cos
        o.append(prim('cube', (sin(a) * 0.475, -cos(a) * 0.475, 0.5), (0.02, 0.02, 0.96), (0, 0, degrees(a)), m=dark))
    return o


def chest():
    wood, gold, glow = C('#6a3f1e'), C('#d4a93a', 0.35), C('#ffe27a', 0.5, 8)
    o = [prim('cube', (0, 0, 0.3), (1.1, 0.75, 0.6), m=wood)]
    o.append(prim('cyl', (0, 0, 0.6), (0.75, 0.75, 1.1), (0, 90, 0), m=wood, verts=16))
    for sx in (-1, 1):
        o.append(prim('cube', (sx * 0.5, 0, 0.3), (0.12, 0.8, 0.64), m=gold))
        o.append(prim('cyl', (sx * 0.5, 0, 0.62), (0.77, 0.77, 0.12), (0, 90, 0), m=gold, verts=16))
    o.append(prim('cube', (0, -0.39, 0.36), (1.12, 0.04, 0.1), m=gold))
    o.append(prim('cube', (0, -0.4, 0.46), (0.16, 0.05, 0.22), m=gold))
    o.append(prim('cube', (0, -0.43, 0.46), (0.05, 0.03, 0.1), m=glow))
    return o


def gem(color, glow):
    def build():
        m = C(color, 0.25, glow)
        return [prim('cone', (0, 0, 0.66), (0.55, 0.55, 0.5), m=m, verts=6),
                prim('cone', (0, 0, 0.28), (0.55, 0.55, 0.5), (180, 0, 0), m=m, verts=6)]
    return build


# ---------------------------------------------------------------- props
def prop_meadow_tree():
    bark, leaf, leaf2 = C('#5a3a22'), C('#3f7a34'), C('#4f8f3e')
    o = [prim('cyl', (0, 0, 0.5), (0.34, 0.34, 1.0), m=bark, verts=8)]
    for loc, s, m in (((0, 0, 1.5), 1.5, leaf), ((-0.5, -0.1, 1.3), 1.0, leaf2), ((0.5, 0, 1.4), 1.1, leaf2), ((0.1, -0.3, 1.9), 0.9, leaf)):
        o.append(prim('ico', loc, (s, s, s), m=m))
    return o


def prop_meadow_fence():
    wood = C('#8a5f34')
    o = []
    for x in (-0.8, 0, 0.8):
        o.append(prim('cube', (x, 0, 0.4), (0.14, 0.14, 0.8 if x else 0.55), m=wood))
    o.append(prim('cube', (-0.4, 0, 0.55), (1.0, 0.08, 0.12), m=wood))
    o.append(prim('cube', (0.45, 0, 0.35), (0.8, 0.08, 0.12), (0, 18, 0), m=wood))
    o.append(prim('cube', (-0.4, 0, 0.3), (1.0, 0.08, 0.12), m=wood))
    return o


def prop_meadow_haystack():
    hay, band = C('#d6b24a', 0.95), C('#a07a2a')
    return [prim('sphere', (0, 0, 0.4), (1.2, 1.2, 0.9), m=hay),
            prim('cone', (0, 0, 0.95), (1.0, 1.0, 0.8), m=hay, verts=14),
            prim('cyl', (0, 0, 0.56), (1.12, 1.12, 0.08), m=band, verts=14)]


def prop_meadow_rock():
    rock, moss = C('#7d8084', 0.95), C('#4f8a3a', 0.95)
    return [prim('ico', (0, 0, 0.35), (1.3, 1.0, 0.8), (0, 0, 20), m=rock),
            prim('ico', (0.5, -0.1, 0.2), (0.7, 0.6, 0.45), (0, 0, -10), m=rock),
            prim('ico', (-0.1, 0.05, 0.62), (0.8, 0.6, 0.22), (0, 0, 20), m=moss)]


def prop_court_pillar():
    stone, dark = C('#9a9890', 0.95), C('#6e6c66', 0.95)
    return [prim('cube', (0, 0, 0.12), (0.9, 0.9, 0.24), m=dark),
            prim('cyl', (0, 0, 0.9), (0.6, 0.6, 1.5), m=stone, verts=12),
            prim('cube', (0.1, 0, 1.68), (0.64, 0.6, 0.2), (0, 14, 0), m=dark),
            prim('cube', (0.55, -0.1, 0.14), (0.3, 0.26, 0.26), (0, 0, 30), m=stone)]


def prop_court_torch():
    iron, flame = C('#3d4046', 0.5), C('#ff9a2a', 0.5, 12)
    return [prim('cyl', (0, 0, 0.7), (0.12, 0.12, 1.4), m=iron, verts=8),
            prim('cyl', (0, 0, 1.45), (0.34, 0.34, 0.2), m=iron, verts=10),
            prim('cone', (0, 0, 1.2), (0.4, 0.4, 0.2), (180, 0, 0), m=iron, verts=10),
            prim('ico', (0, 0, 1.68), (0.34, 0.34, 0.4), m=flame),
            prim('cone', (0, 0, 2.0), (0.26, 0.26, 0.5), m=flame, verts=8),
            prim('cyl', (0, 0, 0.04), (0.5, 0.5, 0.08), m=iron, verts=10)]


def prop_court_banner():
    wood, red, gold = C('#5a3a22'), C('#a82a30', 0.9), C('#d4a93a', 0.4)
    return [prim('cyl', (0, 0, 0.9), (0.1, 0.1, 1.8), m=wood, verts=8),
            prim('cube', (0, 0, 1.78), (0.9, 0.08, 0.08), m=wood),
            poly([(-0.42, -0.02, 1.74), (0.42, -0.02, 1.74), (0.42, -0.02, 0.8), (0.18, -0.02, 0.98), (0, -0.02, 0.7), (-0.2, -0.02, 0.94), (-0.42, -0.02, 0.84)],
                 [(0, 1, 2, 3, 4, 5, 6)], red, 0.03),
            prim('sphere', (0, -0.06, 1.4), (0.2, 0.04, 0.2), m=gold, verts=8),
            prim('sphere', (0, 0, 1.84), (0.16, 0.16, 0.16), m=gold, verts=8)]


def prop_court_barrel():
    wood, band = C('#8a5a28'), C('#4a4f56', 0.45)
    o = []
    for x, y, z in ((-0.4, 0, 0.4), (0.4, 0, 0.4), (0, 0, 1.1)):
        o.append(prim('cyl', (x, y, z), (0.72, 0.72, 0.8), m=wood, verts=12))
        for dz in (-0.25, 0.25):
            o.append(prim('cyl', (x, y, z + dz), (0.76, 0.76, 0.07), m=band, verts=12))
    return o


def prop_grave_tombstone():
    stone, dark = C('#8d8f98', 0.95), C('#5a5c66')
    return [prim('cube', (0, 0, 0.5), (0.8, 0.22, 1.0), m=stone),
            prim('cyl', (0, 0, 1.0), (0.8, 0.8, 0.22), (90, 0, 0), m=stone, verts=14),
            prim('cube', (0, -0.12, 0.9), (0.08, 0.03, 0.4), m=dark),
            prim('cube', (0, -0.12, 0.98), (0.3, 0.03, 0.08), m=dark),
            prim('ico', (0.3, -0.2, 0.08), (0.5, 0.4, 0.16), m=C('#4a3f4f', 0.95))]


def prop_grave_tree():
    bark = C('#3a2f3a', 0.95)
    o = [prim('cone', (0, 0, 0.8), (0.52, 0.48, 1.6), m=bark, verts=7)]
    for x, z, ln, ang in ((-0.1, 0.9, 1.1, -52), (0.1, 1.1, 1.2, 50), (-0.05, 1.4, 0.9, -20), (0.05, 1.5, 0.8, 24)):
        o += branch(x, z, ln, ang, 0.2, bark, forks=1)
    return o


def prop_grave_cross():
    stone = C('#9a9ca4', 0.95)
    return [prim('cube', (0, 0, 0.12), (0.8, 0.5, 0.24), m=C('#6e707a')),
            prim('cube', (0, 0, 0.8), (0.24, 0.2, 1.3), m=stone),
            prim('cube', (0, 0, 1.1), (0.78, 0.2, 0.22), m=stone),
            prim('ico', (0.3, -0.2, 0.3), (0.3, 0.3, 0.2), m=C('#4a6a3a', 0.95))]


def prop_grave_lantern():
    iron, pale = C('#2e3036', 0.5), C('#cfe8ff', 0.4, 10)
    return [prim('cyl', (0, 0, 0.9), (0.1, 0.1, 1.8), m=iron, verts=8),
            prim('cube', (0.3, 0, 1.8), (0.7, 0.08, 0.08), m=iron),
            prim('cube', (0.6, 0, 1.6), (0.04, 0.04, 0.3), m=iron),
            prim('cube', (0.6, 0, 1.38), (0.28, 0.28, 0.3), m=pale),
            prim('cone', (0.6, 0, 1.62), (0.4, 0.4, 0.18), m=iron, verts=4),
            prim('cube', (0.6, 0, 1.2), (0.32, 0.32, 0.06), m=iron),
            prim('cyl', (0, 0, 0.04), (0.5, 0.5, 0.08), m=iron, verts=10)]


# ---------------------------------------------------------------- card icons
# Small, bold objects on a transparent square, one per skill and item
def icon_pulse():
    blue, deep = C('#4cc8ff', 0.3, 7), C('#2a6ad0', 0.4, 3)
    o = [prim('ico', (0.15, 0, 0.62), (0.7, 0.7, 0.7), m=blue)]
    o.append(prim('cone', (-0.2, 0, 0.33), (0.5, 0.5, 0.9), (0, -130, 0), m=deep, verts=8))
    for loc, s in (((0.7, 0, 0.95), 0.14), ((-0.4, 0, 0.9), 0.1), ((0.5, 0, 0.18), 0.12)):
        o.append(prim('ico', loc, (s, s, s), m=blue))
    return o


def icon_orb():
    return fx_boulder()


def fx_boulder():
    stone, dark, light = C('#7d8084', 0.95), C('#55585d', 0.95), C('#9a9da2', 0.95)
    return [prim('ico', (0, 0, 0.5), (1.0, 0.95, 0.9), (10, 20, 0), m=stone), prim('ico', (0.28, -0.3, 0.7), (0.5, 0.36, 0.4), m=dark),
            prim('ico', (-0.3, -0.22, 0.32), (0.4, 0.3, 0.3), m=dark), prim('ico', (-0.1, -0.15, 0.88), (0.46, 0.36, 0.3), m=light)]


def icon_blades():
    steel, hilt, gold = C('#c8d0d8', 0.25), C('#5a3a22'), C('#d4a93a', 0.4)
    o = []
    for sign in (-1, 1):
        sword = [prim('cube', (0, 0, 0.5), (0.2, 0.05, 1.0), m=steel),
                 prim('cone', (0, 0, 1.12), (0.2, 0.05, 0.28), m=steel, verts=4),
                 prim('cube', (0, 0, -0.02), (0.5, 0.1, 0.1), m=gold),
                 prim('cyl', (0, 0, -0.26), (0.1, 0.1, 0.4), m=hilt, verts=8),
                 prim('sphere', (0, 0, -0.5), (0.16, 0.16, 0.16), m=gold, verts=8)]
        o.append(group(sword, rot=(0, sign * 40, 0), loc=(0, sign * 0.04, 0.5)))
    return o


def icon_wave():
    steel, edge, gold = C('#e4eaf0', 0.2), C('#9aa8b8', 0.3), C('#d4a93a', 0.35)
    ring, ring2, rock = C('#ff6a2a', 0.4, 4), C('#ffd25a', 0.4, 5), C('#6a5a50', 0.95)
    o = [prim('torus', (0, 0, 0.06), (2.4, 2.4, 0.5), m=ring, verts=32), prim('torus', (0, 0, 0.1), (1.5, 1.5, 0.5), m=ring2, verts=28)]
    blade = [prim('cube', (0, 0, 0.8), (0.4, 0.1, 1.6), m=edge), prim('cube', (0.04, -0.04, 0.8), (0.2, 0.1, 1.56), m=steel),
             prim('cone', (0, 0, 1.78), (0.4, 0.1, 0.5), m=steel, verts=4),
             prim('cube', (0, 0, 0.0), (0.9, 0.2, 0.18), m=gold), prim('cyl', (0, 0, -0.3), (0.16, 0.16, 0.5), m=C('#6a4426'), verts=8),
             prim('sphere', (0, 0, -0.6), (0.24, 0.24, 0.24), m=gold, verts=8)]
    # Driven in point first: the hilt stays above the ground
    o.append(group(blade, rot=(180, 0, 0), loc=(0, -0.1, 2.15)))
    for x, y, z, sz in ((-0.9, -0.5, 0.5, 0.26), (0.95, -0.4, 0.7, 0.2), (0.5, -0.8, 0.3, 0.18), (-0.5, -0.9, 0.95, 0.14)):
        o.append(prim('ico', (x, y, z), (sz, sz, sz), m=rock))
    return o


def icon_pool():
    iron, flame, core = C('#3d4046', 0.5), C('#ff7a1e', 0.5, 8), C('#ffe27a', 0.4, 9)
    o = [prim('sphere', (0, 0, 0.3), (1.0, 0.9, 0.7), m=iron), prim('torus', (0, 0, 0.5), (0.85, 0.8, 0.7), m=iron, verts=18)]
    for x, h in ((-0.26, 0.7), (0, 1.0), (0.26, 0.6)):
        o.append(prim('cone', (x, -0.02, 0.62 + h / 2), (0.38, 0.3, h), m=flame, verts=8))
    o.append(prim('cone', (0, -0.1, 0.8), (0.22, 0.2, 0.55), m=core, verts=8))
    return o


def icon_meteor():
    rock, crack = C('#4a3a34', 0.95), C('#ff6a1a', 0.4, 5)
    deep, mid, core = C('#d8401a', 0.5, 2.5), C('#ff8a2a', 0.5, 3), C('#ffd25a', 0.4, 4)
    o = [prim('ico', (0.5, 0, 0.3), (1.5, 1.4, 1.3), m=rock), prim('cube', (0.45, -0.7, 0.45), (0.6, 0.05, 0.1), (0, 0, 25), m=crack),
         prim('cube', (0.8, -0.7, 0.12), (0.4, 0.05, 0.09), (0, 0, -30), m=crack)]
    # A tail of flame streams back up and to the left, hottest at the middle
    for ang, ln, w, m in ((-24, 2.3, 0.9, deep), (-52, 2.0, 0.8, deep), (-38, 2.0, 0.6, mid), (-38, 1.3, 0.34, core)):
        a = math.radians(ang)
        o.append(prim('cone', (0.5 + math.sin(a) * ln * 0.55, 0.15, 0.3 + math.cos(a) * ln * 0.55), (w, w * 0.6, ln), (0, ang, 0), m=m, verts=8))
    return o


def icon_might():
    red, gold, dark = C('#b3262e', 0.6), C('#d4a93a', 0.35), C('#3a2a22')
    o = [prim('cyl', (0, 0, 0.55), (1.1, 1.1, 0.12), (90, 0, 0), m=gold, verts=6),
         prim('cyl', (0, -0.05, 0.55), (0.9, 0.9, 0.1), (90, 0, 0), m=red, verts=6),
         prim('cube', (0, -0.12, 0.55), (0.18, 0.04, 0.8), m=gold), prim('cube', (0, -0.12, 0.7), (0.6, 0.04, 0.16), m=gold)]
    return o


def icon_haste():
    gold, sand, glass = C('#d4a93a', 0.35), C('#f2d27a', 0.9), C('#9fd8ff', 0.2)
    o = [prim('cone', (0, 0, 0.92), (0.8, 0.8, 0.8), (180, 0, 0), m=glass, verts=12),
         prim('cone', (0, 0, 0.3), (0.8, 0.8, 0.8), m=glass, verts=12),
         prim('cone', (0, 0, 0.18), (0.5, 0.5, 0.4), m=sand, verts=12),
         prim('cyl', (0, 0, 0.02), (1.0, 1.0, 0.12), m=gold, verts=12),
         prim('cyl', (0, 0, 1.2), (1.0, 1.0, 0.12), m=gold, verts=12),
         prim('cyl', (0, 0, 0.61), (0.14, 0.14, 0.7), m=sand, verts=8)]
    return o


def icon_area():
    gold, glass, wood = C('#d4a93a', 0.35), C('#6ad0ff', 0.2, 2), C('#5a3a22')
    tube = [prim('cyl', (0, 0, 0), (0.3, 0.3, 0.9), m=wood, verts=14),
            prim('cyl', (0, 0, 0.72), (0.5, 0.5, 0.6), m=gold, verts=14),
            prim('cyl', (0, 0, 1.04), (0.6, 0.6, 0.12), m=gold, verts=14),
            prim('cyl', (0, 0, 1.11), (0.5, 0.5, 0.04), m=glass, verts=14),
            prim('cyl', (0, 0, -0.5), (0.4, 0.4, 0.2), m=gold, verts=14)]
    return [group(tube, rot=(0, 55, 0), loc=(0, 0, 0.55))]


def icon_boots():
    leather, dark, gold = C('#7a4a28'), C('#3a2418'), C('#d4a93a', 0.4)
    boot = [prim('cyl', (0, 0, 0.8), (0.52, 0.52, 0.8), m=leather, verts=12),
            prim('cube', (0, -0.22, 0.28), (0.5, 0.95, 0.4), m=leather),
            prim('sphere', (0, -0.62, 0.3), (0.5, 0.4, 0.38), m=leather),
            prim('cube', (0, -0.22, 0.06), (0.54, 1.05, 0.12), m=dark),
            prim('cyl', (0, 0, 1.2), (0.6, 0.6, 0.12), m=dark, verts=12),
            prim('cube', (0, -0.27, 0.8), (0.14, 0.04, 0.5), m=gold)]
    return [group(boot, rot=(0, 0, 90), loc=(0, 0, 0))]


def icon_magnet():
    red, steel, spark = C('#d8323c', 0.35), C('#dfe5ec', 0.2), C('#8fe8ff', 0.3, 8)
    o = [prim('cube', (-0.55, 0, 1.0), (0.36, 0.32, 0.9), m=red), prim('cube', (0.55, 0, 1.0), (0.36, 0.32, 0.9), m=red),
         prim('cube', (-0.55, -0.02, 1.52), (0.4, 0.36, 0.34), m=steel), prim('cube', (0.55, -0.02, 1.52), (0.4, 0.36, 0.34), m=steel)]
    # The bend of the horseshoe is a row of blocks round half a circle
    for k in range(9):
        a = math.pi + math.pi * k / 8
        o.append(prim('cube', (0.55 * math.cos(a), 0, 0.55 + 0.55 * math.sin(a)), (0.36, 0.32, 0.36), (0, -math.degrees(a) - 90, 0), m=red))
    for x, z, sz in ((-0.55, 1.95, 0.2), (0.55, 1.95, 0.2), (0.0, 1.8, 0.14)):
        o.append(prim('ico', (x, -0.1, z), (sz, sz, sz), m=spark))
    return o


def icon_heart():
    red = C('#d8323c', 0.35)
    # One solid heart cut from the classic heart curve, so there is no seam where two lobes meet
    pts = []
    for i in range(48):
        t = 2 * math.pi * i / 48
        x = 16 * math.sin(t) ** 3
        z = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((x * 0.07, 0, 0.62 + z * 0.07))
    o = [poly(pts, [list(range(48))[::-1]], red, 0.5)]
    o.append(prim('ico', (-0.34, -0.3, 1.0), (0.22, 0.08, 0.13), m=C('#ffd0d0', 0.2)))
    return o


def icon_armor():
    steel, dark, gold = C('#aab3bd', 0.35), C('#3a424c'), C('#d4a93a', 0.4)
    o = [prim('sphere', (0, 0, 0.6), (1.05, 0.5, 1.2), m=steel), prim('sphere', (0, -0.1, 1.12), (0.46, 0.3, 0.2), m=dark),
         prim('cube', (0, -0.26, 0.6), (0.12, 0.05, 0.9), m=gold), prim('cube', (0, -0.26, 0.28), (0.9, 0.05, 0.1), m=gold)]
    for sx in (-1, 1):
        o.append(prim('sphere', (sx * 0.56, 0, 0.98), (0.6, 0.5, 0.46), m=steel))
        o.append(prim('cyl', (sx * 0.56, -0.2, 0.98), (0.4, 0.2, 0.05), (90, 0, 0), m=gold, verts=8))
    return o


def icon_herb():
    green, light, stem = C('#3f8a3a', 0.8), C('#6ac05a', 0.8), C('#2c5a26')
    o = [prim('cyl', (0, 0, 0.35), (0.08, 0.08, 0.7), m=stem, verts=6)]
    for rot, x, z, m in ((-35, -0.3, 0.8, green), (35, 0.3, 0.8, light), (0, 0, 1.05, green), (-60, -0.34, 0.45, light), (60, 0.34, 0.45, green)):
        o.append(prim('ico', (x, 0, z), (0.34, 0.1, 0.62), (0, rot, 0), m=m))
    return o


def icon_aegis():
    blue, gold, glow = C('#2a5ac8', 0.5), C('#d4a93a', 0.35), C('#9fe0ff', 0.3, 8)
    return [prim('cyl', (0, 0, 0.55), (1.1, 1.1, 0.12), (90, 0, 0), m=gold, verts=24),
            prim('cyl', (0, -0.05, 0.55), (0.92, 0.92, 0.1), (90, 0, 0), m=blue, verts=24),
            prim('sphere', (0, -0.1, 0.55), (0.3, 0.12, 0.3), m=gold, verts=10),
            prim('cube', (0, -0.11, 0.55), (0.1, 0.04, 0.7), m=glow), prim('cube', (0, -0.11, 0.55), (0.7, 0.04, 0.1), m=glow)]


def icon_wisdom():
    cover, pages, gold, gem = C('#2a4aa0', 0.7), C('#f0e6c8', 0.9), C('#d4a93a', 0.4), C('#ff4d5a', 0.3, 5)
    return [prim('cube', (0, 0, 0.5), (0.9, 0.34, 1.1), m=cover),
            prim('cube', (0.06, -0.02, 0.5), (0.82, 0.3, 1.02), m=pages),
            prim('cube', (-0.44, -0.04, 0.5), (0.12, 0.38, 1.12), m=cover),
            prim('cube', (0, -0.18, 0.5), (0.8, 0.04, 1.0), m=cover),
            prim('cube', (0, -0.21, 0.5), (0.5, 0.03, 0.08), m=gold), prim('cube', (0, -0.21, 0.5), (0.08, 0.03, 0.5), m=gold),
            prim('ico', (0, -0.24, 0.5), (0.18, 0.1, 0.18), m=gem)]


def icon_heal():
    glass, liquid, cork = C('#cfe8ff', 0.2), C('#3ad86a', 0.3, 4), C('#8a5a2a')
    return [prim('sphere', (0, 0, 0.42), (0.9, 0.7, 0.8), m=liquid), prim('cyl', (0, 0, 0.92), (0.28, 0.28, 0.4), m=glass, verts=12),
            prim('cyl', (0, 0, 1.18), (0.36, 0.36, 0.12), m=cork, verts=12), prim('ico', (-0.2, -0.3, 0.55), (0.2, 0.1, 0.2), m=C('#ffffff', 0.2, 2))]


def icon_random():
    white, pip = C('#f4f0e4', 0.5), C('#241a1a', 0.6)
    cube = [prim('cube', (0, 0, 0), (0.9, 0.9, 0.9), m=white)]
    for x, z in ((-0.2, -0.2), (0.2, 0.2), (0, 0), (-0.2, 0.2), (0.2, -0.2)):
        cube.append(prim('sphere', (x, -0.46, z), (0.14, 0.04, 0.14), m=pip, verts=8))
    for x, y in ((0, 0), (0.2, 0.2), (-0.2, -0.2)):
        cube.append(prim('sphere', (0.46, y * 0.5, x), (0.04, 0.14, 0.14), m=pip, verts=8))
    for x, y in ((-0.2, -0.2), (0.2, 0.2)):
        cube.append(prim('sphere', (x, y, 0.46), (0.14, 0.14, 0.04), m=pip, verts=8))
    return [group(cube, rot=(18, 0, -22), loc=(0, 0, 0.6))]


# ---------------------------------------------------------------- weapon effects
# Drawn pointing right (+X), the game turns them to face where they travel
def fx_pulse():
    blue, deep, white = C('#4cc8ff', 0.3, 8), C('#2a6ad0', 0.4, 4), C('#ffffff', 0.3, 10)
    return [prim('ico', (0.45, 0, 0.5), (0.6, 0.6, 0.6), m=blue), prim('ico', (0.5, -0.1, 0.52), (0.28, 0.28, 0.28), m=white),
            prim('cone', (-0.05, 0, 0.5), (0.5, 0.5, 1.0), (0, -90, 0), m=deep, verts=8)]


def fx_sword():
    steel, hilt, gold = C('#d8e0e8', 0.25), C('#5a3a22'), C('#d4a93a', 0.4)
    return [prim('cube', (0.15, 0, 0.5), (0.9, 0.05, 0.2), m=steel), prim('cone', (0.72, 0, 0.5), (0.2, 0.05, 0.3), (0, 90, 0), m=steel, verts=4),
            prim('cube', (-0.34, 0, 0.5), (0.08, 0.1, 0.5), m=gold), prim('cyl', (-0.5, 0, 0.5), (0.1, 0.1, 0.26), (0, 90, 0), m=hilt, verts=8)]


ICONS = {
    'icon-pulse': icon_pulse, 'icon-orb': icon_orb, 'icon-blades': icon_blades,
    'icon-wave': icon_wave, 'icon-pool': icon_pool, 'icon-meteor': icon_meteor, 'icon-might': icon_might,
    'icon-haste': icon_haste, 'icon-area': icon_area, 'icon-boots': icon_boots, 'icon-magnet': icon_magnet,
    'icon-heart': icon_heart, 'icon-armor': icon_armor, 'icon-herb': icon_herb, 'icon-aegis': icon_aegis,
    'icon-wisdom': icon_wisdom, 'icon-heal': icon_heal, 'icon-random': icon_random,
    'icon-slash': icon_slash, 'icon-throw': icon_throw, 'icon-arrow': icon_arrow, 'icon-barrage': icon_barrage,
    'icon-poison': icon_poison, 'icon-rain': icon_rain,
    'icon-bash': icon_bash, 'icon-banner': icon_banner, 'icon-chain': icon_chain, 'icon-frost': icon_frost,
    'icon-trap': icon_trap, 'icon-ricochet': icon_ricochet,
}


# ---------------------------------------------------------------- registry
ASSETS = {
    'knight': (player, 256), 'wizard': (wizard, 256), 'archer': (archer, 256),
    'wolf': (wolf, 256), 'frostwolf': (frostwolf, 256), 'gargoyle': (gargoyle, 256), 'ghoul': (ghoul, 256), 'wraith': (wraith, 256), 'imp': (imp, 256), 'slime': (slime, 256), 'frog': (frog, 256), 'wisp': (wisp, 256), 'cultist': (cultist, 256), 'whelp': (whelp, 256),
    'grunt': (grunt, 256), 'runner': (runner, 256), 'swarmer': (swarmer, 256),
    'bat': (bat, 256), 'brute': (brute, 256), 'bull': (bull, 256), 'elite': (elite, 256),
    'boss-ogre': (boss_ogre, 512), 'boss-lich': (boss_lich, 512), 'boss-demon': (boss_demon, 512),
    'crate': (crate, 256), 'chest': (chest, 256),
    'gem-1': (gem('#4dd2ff', 3), 128), 'gem-3': (gem('#b565ff', 4), 128),
    'gem-8': (gem('#ffd24d', 5), 128), 'gem-50': (gem('#ff4d5a', 6), 128),
    'prop-meadow-tree': (prop_meadow_tree, 256), 'prop-meadow-fence': (prop_meadow_fence, 256),
    'prop-meadow-haystack': (prop_meadow_haystack, 256), 'prop-meadow-rock': (prop_meadow_rock, 256),
    'prop-court-pillar': (prop_court_pillar, 256), 'prop-court-torch': (prop_court_torch, 256),
    'prop-court-banner': (prop_court_banner, 256), 'prop-court-barrel': (prop_court_barrel, 256),
    'prop-grave-tombstone': (prop_grave_tombstone, 256), 'prop-grave-tree': (prop_grave_tree, 256),
    'prop-grave-cross': (prop_grave_cross, 256), 'prop-grave-lantern': (prop_grave_lantern, 256),
}

ASSETS.update({'prop-snow-pine': (prop_snow_pine, 256), 'prop-snow-crystal': (prop_snow_crystal, 256), 'prop-snow-boulder': (prop_snow_boulder, 256), 'prop-snow-snowman': (prop_snow_snowman, 256), 'prop-ember-deadtree': (prop_ember_deadtree, 256), 'prop-ember-lavarock': (prop_ember_lavarock, 256), 'prop-ember-spike': (prop_ember_spike, 256), 'prop-ember-brazier': (prop_ember_brazier, 256), 'prop-swamp-tree': (prop_swamp_tree, 256), 'prop-swamp-reeds': (prop_swamp_reeds, 256), 'prop-swamp-mushroom': (prop_swamp_mushroom, 256), 'prop-swamp-log': (prop_swamp_log, 256), 'prop-keep-pillar': (prop_keep_pillar, 256), 'prop-keep-spire': (prop_keep_spire, 256), 'prop-keep-skulls': (prop_keep_skulls, 256), 'prop-keep-brazier': (prop_keep_brazier, 256),
               'boss-yeti': (boss_yeti, 512), 'boss-golem': (boss_golem, 512), 'boss-troll': (boss_troll, 512), 'boss-dragon': (boss_dragon, 512),
               'portrait-knight': (player, 256), 'portrait-wizard': (wizard, 256), 'portrait-archer': (archer, 256)})
ASSETS.update({name: (build, 128) for name, build in ICONS.items()})
ASSETS.update({'fx-pulse': (fx_pulse, 128), 'fx-sword': (fx_sword, 128), 'fx-orb': (fx_boulder, 128),
               'fx-arrow': (fx_arrow, 128)})

# Characters are 3D models, exported with --glb, and are not rendered to pictures
DIRECTIONAL = {'wolf', 'frostwolf', 'gargoyle', 'ghoul', 'wraith', 'imp', 'slime', 'frog', 'wisp', 'cultist', 'whelp', 'knight', 'wizard', 'archer', 'boss-yeti', 'boss-golem', 'boss-troll', 'boss-dragon', 'grunt', 'runner', 'swarmer', 'bat', 'brute', 'bull', 'elite',
               'boss-ogre', 'boss-lich', 'boss-demon'}
# Weapon effects, pickups and props are 3D models too. Weapons lie along +x so the game can point them anywhere
FLYERS = {'fx-pulse', 'fx-orb', 'fx-sword', 'fx-arrow', 'icon-meteor', 'crate', 'chest',
          'gem-1', 'gem-3', 'gem-8', 'gem-50'}
FLYERS |= {name for name in ASSETS if name.startswith('prop-')}


cam = setup()
for name, (build, res) in ASSETS.items():
    if ONLY and name not in ONLY:
        continue
    if GLB and name not in DIRECTIONAL | FLYERS:
        continue
    if not GLB and not INSPECT and (name in DIRECTIONAL or name in FLYERS - {'icon-meteor'}):
        continue
    if not GLB:
        for turn in TURNS:
            build()
            if turn is not None:
                group([o for o in made if o.parent is None], rot=(0, 0, turn))
            frame(cam, RES or res)
            suffix = '' if turn is None else '_t%d' % turn
            scene.render.filepath = os.path.join(OUT, name + suffix + '.png')
            bpy.ops.render.render(write_still=True)
            clear()
            print('rendered', name + suffix)
        continue
    build()
    os.makedirs(GLB, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in scene.objects:
        if o.type == 'MESH':
            o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(os.path.abspath(GLB), name + '.glb'), export_format='GLB',
                              use_selection=True, export_apply=True, export_yup=True,
                              export_cameras=False, export_lights=False)
    clear()
    print('exported', name)
