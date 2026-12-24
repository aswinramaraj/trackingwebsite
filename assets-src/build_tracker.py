"""Illustrative model of a GT06N-style tracker. Not a CAD copy of the product.

    blender -b --factory-startup -P assets-src/build_tracker.py -- public/models/tracker.glb [preview.png]
"""
import math, os, sys
import bmesh, bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene


def mat(name, color, metal=0.0, rough=0.5, emit=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*color, 1); b.inputs["Emission Strength"].default_value = emit
    return m


SHELL = mat("shell", (0.022, 0.022, 0.023), 0.0, 0.42)
INSET = mat("inset", (0.010, 0.010, 0.011), 0.0, 0.6)
INK = mat("ink", (0.75, 0.75, 0.75), 0.0, 0.5)
PLUG = mat("plug", (0.6, 0.62, 0.62), 0.0, 0.5)
STEEL = mat("steel", (0.55, 0.58, 0.62), 1.0, 0.3)
LEDS = [mat("led_gps", (0.0, 0.55, 1.0), emit=4), mat("led_gsm", (0.05, 0.9, 0.35), emit=4), mat("led_power", (1.0, 0.12, 0.05), emit=4)]
WIRES = [mat("wire_red", (0.5, 0.02, 0.02), rough=0.45), mat("wire_black", (0.01, 0.01, 0.01), rough=0.45),
         mat("wire_orange", (0.75, 0.2, 0.01), rough=0.45), mat("wire_yellow", (0.75, 0.5, 0.02), rough=0.45)]


def box(loc, size, m, bevel=0.02, segs=4):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = segs; b.harden_normals = True
    bpy.ops.object.shade_smooth()
    return o


def cyl(loc, r, h, m, seg=32):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=loc, vertices=seg)
    o = bpy.context.object; o.data.materials.append(m)
    b = o.modifiers.new("b", "BEVEL"); b.width = min(r, h) * 0.2; b.segments = 2; b.limit_method = "ANGLE"
    return o


def text(body, loc, size, m):
    bpy.ops.object.text_add(location=loc); o = bpy.context.object
    o.data.body = body; o.data.size = size; o.data.extrude = 0.001; o.data.resolution_u = 3
    o.data.space_character = 1.08; o.data.align_y = "CENTER"; o.data.materials.append(m)
    return o


L, W, H = 2.1, 1.08, 0.33
box((0, 0, 0.085), (L, W, 0.155), SHELL, 0.055, 6)
box((0, 0, -0.085), (L, W, 0.155), SHELL, 0.055, 6)
box((0, 0, 0), (L - 0.03, W - 0.03, 0.05), INSET, 0.004, 1)
box((-0.16, 0, 0.163), (1.5, 0.8, 0.008), INSET, 0.003, 2)

# the FleetIndia logo, printed on the label
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "blender"))
from ft_brand import logo  # noqa: E402
bm, k = bmesh.new(), 1.16 / 525
for colour, poly in logo(os.path.join(HERE, "../public/brand/fleetindia.svg")):
    f = bm.faces.new([bm.verts.new((-0.82 + x * k, 0.05 + y * k, 0.1695)) for x, y in poly])
    f.material_index = 0 if colour in ("word", "#fff") else 1
    f.normal_update()
    if f.normal.z < 0:
        f.normal_flip()
bmesh.ops.triangulate(bm, faces=bm.faces)
me = bpy.data.meshes.new("logo"); bm.to_mesh(me); me.materials.append(INK); me.materials.append(mat("brand_red", (0.75, 0.03, 0.035)))
sc.collection.objects.link(bpy.data.objects.new("logo", me))
text("GT06N  VEHICLE TRACKER", (-0.8, -0.08, 0.169), 0.075, INK)
box((-0.5, -0.24, 0.168), (0.6, 0.008, 0.002), INK, 0)
for i, (m, t) in enumerate(zip(LEDS, ("GPS", "GSM", "PWR"))):
    y = 0.26 - i * 0.26
    cyl((0.78, y, 0.164), 0.032, 0.012, STEEL)
    cyl((0.78, y, 0.171), 0.021, 0.012, m)
    text(t, (0.84, y, 0.164), 0.055, INK)
for x in (-0.93, 0.95):
    for y in (-0.44, 0.44):
        cyl((x, y, 0.163), 0.03, 0.008, STEEL, 20)
for i in range(9):  # side grip ribs
    for s in (-1, 1):
        box((-0.45 + i * 0.075, s * (W / 2), 0.085), (0.03, 0.012, 0.085), INSET, 0.003, 1)
box((1.08, 0, 0), (0.1, 0.42, 0.18), PLUG, 0.02, 3)
box((1.17, 0, 0), (0.12, 0.36, 0.13), PLUG, 0.02, 3)
for i, m in enumerate(WIRES):
    y = -0.12 + i * 0.08
    c = bpy.data.curves.new("wire", "CURVE"); c.dimensions = "3D"; c.bevel_depth = 0.02; c.bevel_resolution = 3; c.resolution_u = 10
    sp = c.splines.new("BEZIER"); pts = [(1.2, y, 0), (1.75, y * 0.6, -0.04), (2.35, 0.32 + y * 0.5, 0.05 + 0.02 * i), (3.3, 0.18 + y * 0.8, -0.06)]
    sp.bezier_points.add(len(pts) - 1)
    for b, p in zip(sp.bezier_points, pts):
        b.co = p; b.handle_left_type = b.handle_right_type = "AUTO"
    o = bpy.data.objects.new("wire", c); sc.collection.objects.link(o); c.materials.append(m)

bpy.ops.object.select_all(action="SELECT")
bpy.context.view_layer.objects.active = next(o for o in sc.objects if o.type == "MESH")
bpy.ops.object.convert(target="MESH"); bpy.ops.object.join()
o = bpy.context.object; o.name = o.data.name = "tracker"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.export_scene.gltf(filepath=args[0], export_format="GLB", export_yup=True, export_draco_mesh_compression_enable=True,
                          export_texcoords=False, export_animations=False)
if len(args) > 1:
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    next(n for n in w.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (0.06, 0.1, 0.16, 1)
    for loc, e in (((2, 3, 3), 220), ((-3, -2, 2.5), 160)):
        l = bpy.data.lights.new("a", "AREA"); l.size = 2.5; l.energy = e
        a = bpy.data.objects.new("a", l); a.location = loc; a.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(a)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = (1.6, -3.8, 3.0); cam.rotation_euler = (Vector((0.5, 0, 0)) - cam.location).to_track_quat("-Z", "Y").to_euler(); cam.data.lens = 42
    sc.render.engine = "CYCLES"; sc.cycles.samples = 24; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 800, 500; sc.render.filepath = args[1]; bpy.ops.render.render(write_still=True)
