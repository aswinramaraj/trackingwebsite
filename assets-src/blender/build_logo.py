"""The En Vaahan pin as a solid object, and the picture of it used beside the name.

  blender -b --factory-startup -P assets-src/blender/build_logo.py -- $PWD

Run scripts/build-logo.py and scripts/logo-png.mjs first: they draw the art this wraps around the body.
The art is projected straight through, so the pin looks right from the front and the back.
"""
import math
import os
import sys

import bpy

SITE = sys.argv[sys.argv.index("--") + 1]
ART = os.path.join(SITE, "assets-src/brand")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
# traced units: box (60, 72) 1396 x 1816, round part centre (758, 765) radius 690, tip at y 1882
S = 1 / 908
turn = math.acos(690 / (1882 - 765))
side = [(690 * math.sin(a), 765 - 690 * math.cos(a)) for a in (i / 44 * (math.pi - turn) for i in range(45))]
(x0, y0), (x1, y1) = side[-1], (0, 1882)
side += [(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t) for t in (i / 20 for i in range(1, 20))] + [(16, 1866), (0, 1874)]
SEG, DEPTH = 72, 0.72
verts, faces, uv = [], [], []
for r, y in side:
    for k in range(SEG):
        a = math.tau * k / SEG
        verts.append((r * math.cos(a) * S, r * math.sin(a) * DEPTH * S, (980 - y) * S))
        uv.append((0.5 + (r * math.cos(a) * 0.992 - 0) / 1396, 1 - (y * 0.996 + 2 - 72) / 1816))
for i in range(len(side) - 1):
    for k in range(SEG):
        a, b = i * SEG + k, i * SEG + (k + 1) % SEG
        faces.append((a, a + SEG, b + SEG, b))
me = bpy.data.meshes.new("EV_LOGO_PIN")
me.from_pydata(verts, [], faces)
layer = me.uv_layers.new(name="UVMap")
for loop in me.loops:
    layer.data[loop.index].uv = uv[loop.vertex_index]
me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
pin = bpy.data.objects.new("EV_LOGO_PIN", me)
scene.collection.objects.link(pin)
bpy.context.view_layer.objects.active = pin
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=1e-5)
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode="OBJECT")

m = bpy.data.materials.new("pin")
m.use_nodes = True
n, link = m.node_tree.nodes, m.node_tree.links
b = next(x for x in n if x.type == "BSDF_PRINCIPLED")
tex = n.new("ShaderNodeTexImage")
tex.image = bpy.data.images.load(os.path.join(ART, "pin-colour.png"))
tex.extension = "EXTEND"
link.new(tex.outputs["Color"], b.inputs["Base Color"])
b.inputs["Roughness"].default_value = 0.3
me.materials.append(m)
pin.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(SITE, "public/models/EV_LOGO_PIN_V01.glb"), export_format="GLB", use_selection=True, export_yup=True,
                          export_image_format="WEBP", export_image_quality=88, export_draco_mesh_compression_enable=True, export_animations=False)
print("REPORT", sum(len(p.vertices) - 2 for p in me.polygons), "triangles")

# ---- the picture: raised stripes, lacquer, soft studio light, nothing behind it
high = n.new("ShaderNodeTexImage")
high.image = bpy.data.images.load(os.path.join(ART, "pin-height.png"))
high.image.colorspace_settings.name = "Non-Color"
high.extension = "EXTEND"
bump = n.new("ShaderNodeBump")
bump.inputs["Strength"].default_value = 0.8
bump.inputs["Distance"].default_value = 0.09
link.new(high.outputs["Color"], bump.inputs["Height"])
link.new(bump.outputs["Normal"], b.inputs["Normal"])
b.inputs["Coat Weight"].default_value = 0.6
b.inputs["Coat Roughness"].default_value = 0.12
link.new(tex.outputs["Color"], b.inputs["Emission Color"])
b.inputs["Emission Strength"].default_value = 0.16
w = bpy.data.worlds.new("w")
scene.world = w
w.use_nodes = True
next(x for x in w.node_tree.nodes if x.type == "BACKGROUND").inputs[0].default_value = (0.42, 0.42, 0.45, 1)
from mathutils import Vector  # noqa: E402
for loc, size, power in (((-1.8, -3.2, 2.6), 1.3, 48), ((3.2, -2.4, 0.6), 1.6, 16), ((0.4, 2.4, 2.4), 1.6, 40)):
    li = bpy.data.lights.new("a", "AREA")
    li.size, li.energy = size, power
    o = bpy.data.objects.new("a", li)
    o.location = loc
    o.rotation_euler = (Vector((0, 0, 0.1)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(o)
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
cam.data.type, cam.data.ortho_scale = "ORTHO", 2.03
cam.location, cam.rotation_euler = (0, -6, 0), (math.pi / 2, 0, 0)
scene.collection.objects.link(cam)
scene.camera = cam
scene.render.engine = "CYCLES"
scene.cycles.samples, scene.cycles.use_denoising = 48, True
scene.render.film_transparent = True
scene.view_settings.view_transform = "Standard"
scene.render.resolution_x, scene.render.resolution_y = 620, 800
for name, yaw in (("pin-3d", 0), ("pin-3d-turned", 0.6)):
    pin.rotation_euler = (0, 0, yaw)
    scene.render.filepath = os.path.join(ART, f"{name}.png")
    bpy.ops.render.render(write_still=True)
pin.rotation_euler = (0, 0, 0)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SITE, "assets-src/blend/EV_LOGO_PIN_V01.blend"), compress=True)
