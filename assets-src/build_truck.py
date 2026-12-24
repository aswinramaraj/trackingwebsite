"""Builds the FleetIndia articulated truck and exports a Draco-compressed GLB.

    blender -b --factory-startup -P assets-src/build_truck.py -- public/models/truck.glb [preview.png]

Units are metres. `f` is forward (Blender -Y, which becomes +Z in glTF/three.js).
Everything static is joined into one mesh (one draw call per material); wheels
stay separate, share one mesh, and are named wheel_* so the site can spin them.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index("--") + 1:]
OUT = args[0]
PREVIEW = args[1] if len(args) > 1 else None

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
static = []


def mat(name, color, metal=0.0, rough=0.5, emit=None, strength=0.0, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if coat:
        b.inputs["Coat Weight"].default_value = coat
        b.inputs["Coat Roughness"].default_value = 0.08
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    return m


PAINT = mat("paint", (0.005, 0.10, 0.04), 0.55, 0.28, coat=1.0)
BODY = mat("trailer", (0.50, 0.50, 0.51), 0.25, 0.38)
TRIM = mat("trim", (0.014, 0.014, 0.015), 0.1, 0.55)
GLASS = mat("glass", (0.012, 0.012, 0.014), 0.4, 0.05, coat=1.0)
METAL = mat("metal", (0.5, 0.54, 0.58), 1.0, 0.3)
RUBBER = mat("rubber", (0.012, 0.012, 0.013), 0.0, 0.85)
HEAD = mat("lamp_head", (1, 1, 1), 0, 0.3, (0.85, 0.94, 1.0), 6)
AMBER = mat("lamp_amber", (1, 0.4, 0.05), 0, 0.4, (1.0, 0.36, 0.04), 3)
RED = mat("lamp_red", (0.8, 0.02, 0.02), 0, 0.4, (1.0, 0.03, 0.02), 3)
ACCENT = mat("accent", (0.05, 0.6, 0.2), 0, 0.4, (0.05, 0.6, 0.2), 1.2)


def P(x, f, z):
    return Vector((x, -f, z))


def finish(bm, name, material, bevel=0.0, segs=3, smooth=True, keep=False):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    me.materials.append(material)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    if bevel:
        mod = ob.modifiers.new("b", "BEVEL")
        mod.width = bevel
        mod.segments = segs
        mod.limit_method = "ANGLE"
        mod.angle_limit = math.radians(25)
        mod.harden_normals = True
    elif smooth:
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
        ob.select_set(False)
    if not keep:
        static.append(ob)
    return ob


def box(name, x, f, z, sx, sf, sz, material, bevel=0.01, rot=0.0, segs=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.transform(bm, matrix=Matrix.Diagonal((sx, sf, sz, 1)), verts=bm.verts)
    if rot:
        bmesh.ops.transform(bm, matrix=Matrix.Rotation(rot, 4, "X"), verts=bm.verts)
    bmesh.ops.translate(bm, vec=P(x, f, z), verts=bm.verts)
    return finish(bm, name, material, bevel, segs)


def extrude(name, pts, half, material, bevel=0.05, segs=4, taper=None):
    """Side profile [(f, z)...] extruded across the width; taper(f, z) scales it."""
    bm = bmesh.new()
    rows = []
    for s in (-1, 1):
        rows.append([bm.verts.new(P(s * half * (taper(f, z) if taper else 1), f, z)) for f, z in pts])
    bm.faces.new(rows[0])
    bm.faces.new(list(reversed(rows[1])))
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((rows[0][i], rows[0][j], rows[1][j], rows[1][i]))
    return finish(bm, name, material, bevel, segs)


def cyl(name, x, f, z, r, length, material, axis="X", seg=28, bevel=0.01):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=length)
    if axis != "Z":
        bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.pi / 2, 4, "Y" if axis == "X" else "X"), verts=bm.verts)
    bmesh.ops.translate(bm, vec=P(x, f, z), verts=bm.verts)
    return finish(bm, name, material, bevel, 2)


def panel(name, corners, material, thick=0.015, bevel=0.06, side=0):
    """Thin rounded slab through four coplanar corners (windows, windscreen)."""
    bm = bmesh.new()
    vs = [bm.verts.new(c) for c in corners]
    face = bm.faces.new(vs)
    if bevel:
        bmesh.ops.bevel(bm, geom=vs, offset=bevel, segments=5, affect="VERTICES", profile=0.5)
    bm.faces.ensure_lookup_table()
    face = bm.faces[0]
    face.normal_update()
    n = face.normal.copy()
    if side and n.x * side < 0:
        n.negate()
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, vec=n * thick, verts=[v for v in ext["geom"] if isinstance(v, bmesh.types.BMVert)])
    return finish(bm, name, material, 0, smooth=False)


# ---------------------------------------------------------------- cab
def cab_taper(f, z):
    t = 1.0
    if z > 2.1:
        t -= (z - 2.1) * 0.045
    if f > 2.0:
        t -= (f - 2.0) * 0.16
    return t


cab = [(0.0, 1.12), (0.0, 3.5), (0.35, 3.72), (1.15, 3.78), (1.72, 3.62), (2.06, 3.28), (2.33, 2.06),
       (2.40, 1.82), (2.42, 1.12)]
extrude("cab", cab, 1.24, PAINT, 0.075, 5, cab_taper)

# bumper with a chin, wrapping the front wheel
extrude("bumper", [(1.86, 0.42), (1.86, 1.1), (2.45, 1.1), (2.5, 0.95), (2.46, 0.5), (2.34, 0.36), (1.95, 0.34)],
        1.245, PAINT, 0.05, 4, lambda f, z: 1 - max(0, f - 2.1) * 0.12)
box("chin", 0, 2.42, 0.4, 2.1, 0.12, 0.09, TRIM, 0.02)

# windscreen: follows the slope between (2.06, 3.28) and (2.33, 2.06)
def slope(t, out=0.006):
    f0, z0, f1, z1 = 2.33, 2.06, 2.06, 3.28
    f, z = f0 + (f1 - f0) * t, z0 + (z1 - z0) * t
    ln = math.hypot(f1 - f0, z1 - z0)
    return f + out * (z1 - z0) / ln, z - out * (f1 - f0) / ln


b, t = slope(0.05), slope(0.95)
panel("windscreen", [P(-1.1, *b), P(1.1, *b), P(1.04, *t), P(-1.04, *t)], GLASS, 0.012, 0.1)
visor_f, visor_z = slope(1.02, 0.12)
box("visor", 0, visor_f, visor_z, 2.16, 0.3, 0.035, TRIM, 0.014, rot=math.radians(14))
for s in (-0.5, 0.5):
    f, z = slope(0.13, 0.03)
    box("wiper", s, f, z, 0.72, 0.02, 0.022, TRIM, 0.004)

# grille: dark inset, slats, accent line, badge bar
box("grille", 0, 2.40, 1.52, 1.86, 0.06, 0.72, TRIM, 0.03)
for i in range(6):
    box("slat", 0, 2.437, 1.25 + i * 0.105, 1.74, 0.03, 0.034, METAL if i == 5 else PAINT, 0.008)
box("accent_front", 0, 2.45, 1.92, 1.5, 0.014, 0.018, ACCENT, 0.003)
box("intake", 0, 2.485, 0.72, 1.3, 0.04, 0.3, TRIM, 0.02)
for i in range(3):
    box("intake_slat", 0, 2.508, 0.63 + i * 0.09, 1.2, 0.014, 0.018, METAL, 0.004)

for s in (-1, 1):
    # headlamp housing, L-shaped daytime light, projector lenses
    box("lamp_house", s * 0.93, 2.43, 0.9, 0.44, 0.1, 0.27, GLASS, 0.03)
    box("drl_h", s * 0.93, 2.488, 1.005, 0.38, 0.012, 0.02, HEAD, 0.004)
    box("drl_v", s * 1.115, 2.482, 0.905, 0.02, 0.014, 0.2, HEAD, 0.004)
    for k in (0.84, 0.99):
        cyl("lens", s * k, 2.485, 0.89, 0.052, 0.02, HEAD, "F", 20, 0.004)
    box("fog", s * 0.9, 2.49, 0.55, 0.22, 0.02, 0.05, METAL, 0.01)
    # doors: window, shut lines, handle, steps
    x = s * 1.243
    panel("side_glass", [P(x, 0.95, 2.2), P(x, 2.1, 2.2), P(x * 0.965, 1.86, 3.02), P(x * 0.965, 0.95, 3.02)], GLASS, 0.012, 0.07, side=s)
    for f in (0.84, 2.17):
        box("shut", x, f, 1.68, 0.006, 0.012, 1.0, TRIM, 0)
    box("shut_h", x, 1.5, 1.18, 0.006, 1.33, 0.012, TRIM, 0)
    box("handle", s * 1.255, 0.98, 1.98, 0.03, 0.2, 0.035, TRIM, 0.01)
    box("cab_vent", x, 0.42, 1.9, 0.008, 0.42, 0.9, TRIM, 0.002)
    for i in range(7):
        box("vent_slat", s * 1.249, 0.42, 1.55 + i * 0.115, 0.012, 0.38, 0.02, PAINT, 0.004)
    # mirrors
    box("mirror_arm", s * 1.31, 2.1, 3.0, 0.2, 0.05, 0.04, TRIM, 0.01)
    box("mirror", s * 1.42, 2.08, 2.66, 0.1, 0.2, 0.62, PAINT, 0.04, segs=3)
    box("mirror_glass", s * 1.42, 1.975, 2.66, 0.07, 0.006, 0.54, GLASS, 0.002)
    # roof markers and front corner
    box("roof_mark", s * 0.72, 1.98, 3.47, 0.14, 0.04, 0.025, AMBER, 0.006)
    # front wheel arch
    bm = bmesh.new()
    prev = None
    for i in range(15):
        a = math.pi * i / 14
        c, sn = math.cos(a), math.sin(a)
        ring = [bm.verts.new(P(s * xx, 1.22 + c * r, 0.52 + sn * r)) for xx, r in ((0.88, 0.6), (1.25, 0.6), (1.25, 0.67), (0.88, 0.67))]
        if prev:
            for k in range(4):
                bm.faces.new((prev[k], prev[(k + 1) % 4], ring[(k + 1) % 4], ring[k]))
        prev = ring
    finish(bm, "arch", TRIM)
    # chassis side: tank, battery box, skirt
    box("skirt", s * 1.2, -0.72, 0.72, 0.06, 1.75, 0.62, PAINT, 0.03)
    box("skirt_line", s * 1.234, -0.72, 0.98, 0.008, 1.6, 0.014, ACCENT, 0.002)
    box("step", s * 1.12, 0.36, 0.62, 0.26, 0.42, 0.05, METAL, 0.01)
    # side deflector between cab and trailer
    box("deflector", s * 1.2, -0.27, 2.35, 0.035, 0.56, 2.3, PAINT, 0.015)

box("roof_mark_c", 0, 1.98, 3.47, 0.14, 0.04, 0.025, AMBER, 0.006)
# roof air deflector rising to the trailer height
extrude("fairing", [(-0.42, 3.55), (-0.42, 4.02), (0.1, 3.98), (0.8, 3.86), (1.25, 3.74), (1.25, 3.6)], 1.1, PAINT, 0.05, 4,
        lambda f, z: 1 - max(0, f) * 0.09)

# ---------------------------------------------------------------- chassis
for s in (-0.42, 0.42):
    box("rail", s, -1.4, 0.95, 0.09, 7.0, 0.22, TRIM, 0.01)
cyl("fifth", 0, -2.0, 1.1, 0.45, 0.08, TRIM, "Z", 24)
for f in (1.22, -2.35):
    cyl("axle", 0, f, 0.52, 0.09, 2.0, TRIM)

# ---------------------------------------------------------------- trailer
T0, T1 = -0.72, -13.2
mid, length = (T0 + T1) / 2, T0 - T1
box("box", 0, mid, 2.62, 2.5, length, 2.78, BODY, 0.035, segs=3)
for s in (-1, 1):
    for z in (1.27, 3.98):
        box("edge", s * 1.245, mid, z, 0.05, length + 0.02, 0.1, METAL, 0.012)
    for f in (T0, T1):
        box("corner", s * 1.235, f, 2.62, 0.07, 0.07, 2.78, METAL, 0.015)
    for i in range(1, 12):
        box("seam", s * 1.2515, T0 - i * length / 12, 2.62, 0.005, 0.014, 2.6, METAL, 0)
    box("side_skirt", s * 1.2, -5.95, 0.78, 0.04, 4.9, 0.72, BODY, 0.02)
    box("skirt_accent", s * 1.223, -5.95, 1.1, 0.008, 4.8, 0.02, ACCENT, 0.002)
    for i in range(7):
        box("side_mark", s * 1.272, -1.5 - i * 1.85, 1.27, 0.012, 0.12, 0.03, AMBER, 0.003)
    box("leg", s * 0.75, -3.25, 0.72, 0.12, 0.12, 0.8, METAL, 0.01)
    # rear lamps and doors
    box("rear_lamp", s * 0.98, T1 - 0.05, 0.98, 0.4, 0.03, 0.09, RED, 0.008)
    box("rear_top", s * 1.0, T1 - 0.03, 3.95, 0.16, 0.02, 0.035, RED, 0.005)
    for k in (0.3, 0.86):
        cyl("lockbar", s * k, T1 - 0.06, 2.6, 0.018, 2.5, METAL, "Z", 10, 0)
    box("mudflap", s * 0.98, T1 + 0.55, 0.62, 0.5, 0.02, 0.6, RUBBER, 0)
box("nose_top", 0, T0, 3.98, 2.5, 0.05, 0.1, METAL, 0.012)
box("door_gap", 0, T1 - 0.02, 2.6, 0.014, 0.05, 2.6, TRIM, 0)
box("rear_bumper", 0, T1 - 0.02, 0.98, 2.44, 0.06, 0.2, TRIM, 0.02)
box("under", 0, mid - 0.5, 1.1, 1.0, length - 1.6, 0.16, TRIM, 0.01)
TRAILER_AXLES = (-9.1, -10.4, -11.7)
for f in TRAILER_AXLES:
    cyl("axle", 0, f, 0.52, 0.09, 2.0, TRIM)

# the FleetIndia logo on both sides; its white parts are drawn dark, because the trailer is white
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "blender"))
from ft_brand import logo  # noqa: E402

BRAND = mat("brand_red", (0.70, 0.022, 0.026), 0, 0.45)
LOGO = logo(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../public/brand/fleetindia.svg"))
LOGO_SCALE = 8.6 / 525
for s in (-1, 1):
    me = bpy.data.meshes.new("wordmark")
    bm = bmesh.new()
    for colour, poly in LOGO:
        face = bm.faces.new([bm.verts.new(((x - 262) * LOGO_SCALE, (y - 50) * LOGO_SCALE, 0)) for x, y in poly])
        face.material_index = 0 if colour in ("word", "#fff") else 1
        face.normal_update()
        if face.normal.z < 0:
            face.normal_flip()
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(TRIM)
    me.materials.append(BRAND)
    ob = bpy.data.objects.new("wordmark", me)
    scene.collection.objects.link(ob)
    ob.matrix_world = Matrix.Translation(P(s * 1.262, mid + 0.1, 2.72)) @ Matrix.Rotation(s * math.pi / 2, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "X")
    static.append(ob)

# ---------------------------------------------------------------- join static parts
bpy.ops.object.select_all(action="DESELECT")
for ob in static:
    ob.select_set(True)
bpy.context.view_layer.objects.active = static[0]
bpy.ops.object.convert(target="MESH")
bpy.ops.object.join()
body = bpy.context.view_layer.objects.active
body.name = body.data.name = "truck_body"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.object.select_all(action="DESELECT")
static.clear()


# ---------------------------------------------------------------- wheels (axis = X, outer face +X)
def lathe(name, prof, material, seg=40):
    bm = bmesh.new()
    rings = [[bm.verts.new((x, math.cos(a) * r, math.sin(a) * r)) for a in (2 * math.pi * i / seg for i in range(seg))] for x, r in prof]
    for a, b_ in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((a[i], a[j], b_[j], b_[i]))
    return finish(bm, name, material)


W = 0.15
lathe("tyre", [(-W, 0.3), (-W, 0.46), (-W * 0.86, 0.505), (-0.06, 0.52), (-0.055, 0.508), (-0.045, 0.508), (-0.04, 0.52), (0.04, 0.52),
               (0.045, 0.508), (0.055, 0.508), (0.06, 0.52), (W * 0.86, 0.505), (W, 0.46), (W, 0.3)], RUBBER)
lathe("rim", [(W, 0.305), (W + 0.012, 0.295), (W - 0.02, 0.28), (0.05, 0.265), (0.03, 0.2), (0.06, 0.15), (0.1, 0.13), (0.13, 0.09), (0.135, 0.0001)], METAL)
for i in range(10):
    a = 2 * math.pi * i / 10
    ob = cyl("nut", 0, 0, 0, 0.014, 0.05, METAL, "X", 6, 0)
    ob.data.transform(Matrix.Translation((0.075, math.cos(a) * 0.165, math.sin(a) * 0.165)))
    ob = cyl("hole", 0, 0, 0, 0.026, 0.012, TRIM, "X", 12, 0)
    ob.data.transform(Matrix.Translation((0.041, math.cos(a + 0.31) * 0.23, math.sin(a + 0.31) * 0.23)))
for ob in static:
    ob.select_set(True)
bpy.context.view_layer.objects.active = static[0]
bpy.ops.object.convert(target="MESH")
bpy.ops.object.join()
proto = bpy.context.view_layer.objects.active
proto.data.name = "wheel"
bpy.ops.object.select_all(action="DESELECT")
n = 0
for f in (1.22, -2.35, *TRAILER_AXLES):
    for s in (-1, 1):
        w = proto if n == 0 else bpy.data.objects.new("wheel", proto.data)
        if n:
            scene.collection.objects.link(w)
        w.name = f"wheel_{n}"
        w.location = P(s * 1.07, f, 0.52)
        w.rotation_euler = (0, 0, 0 if s > 0 else math.pi)
        n += 1

tris = sum(len(p.vertices) - 2 for p in body.data.polygons) + n * sum(len(p.vertices) - 2 for p in proto.data.polygons)
print("TRIANGLES", tris)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_apply=True,
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
                          export_draco_position_quantization=14, export_texcoords=False, export_animations=False)

if PREVIEW:
    w = bpy.data.worlds.new("w")
    scene.world = w
    w.use_nodes = True
    next(x for x in w.node_tree.nodes if x.type == "BACKGROUND").inputs[0].default_value = (0.05, 0.08, 0.13, 1)
    for loc, size, power in (((7, -6, 6), 5, 900), ((-8, 2, 7), 8, 1300), ((9, 9, 5), 6, 900)):
        li = bpy.data.lights.new("a", "AREA")
        li.size, li.energy = size, power
        o = bpy.data.objects.new("a", li)
        o.location = loc
        o.rotation_euler = (Vector((0, 4, 1.8)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(o)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.lens = 38
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 960, 540
    for i, (loc, tgt) in enumerate((((6.2, -8.6, 1.6), (0, 0.8, 1.9)), ((12.5, 4.5, 3.2), (0, 4.8, 1.9)))):
        cam.location = loc
        cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = PREVIEW.replace(".png", f"_{i}.png")
        bpy.ops.render.render(write_still=True)
