"""The FleetIndia dashboard as a solid object: every panel of the real app is its own raised slab.

  blender -b --factory-startup -P assets-src/blender/build_dashboard.py -- $PWD [--preview]

Positions and sizes come from src/components/3d/dashboard.meta.json, measured in the running app by scripts/capture-app.mjs.
The slab faces show the matching part of public/images/app-ui*.webp, so text stays exactly what the app draws.
The origin is the centre of the dashboard; the visitor looks along +f, so left on the screen is +x and "nearer" is -f.
"""
import json
import math
import os
import sys

import bmesh
import bpy

SITE = sys.argv[sys.argv.index("--") + 1]
PREVIEW = "--preview" in sys.argv
sys.path.insert(0, os.path.join(SITE, "assets-src/blender"))
from ft_common import P, collection, export, material, reset  # noqa: E402

WIDTH = {"wide": 44.0, "tall": 22.0}
GAP, THICK, BEVEL = 0.45, 0.7, 0.13


def rounded(x, y, w, h, r, n=7):
    """Rounded rectangle outline in app pixels, clockwise on screen from the top left."""
    r = max(0.01, min(r, w / 2 - 0.01, h / 2 - 0.01))
    out = []
    for cx, cy, a in ((x + r, y + r, 180), (x + w - r, y + r, 270), (x + w - r, y + h - r, 0), (x + r, y + h - r, 90)):
        for i in range(n):
            t = math.radians(a + 90 * i / (n - 1))
            out.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return out


def slab(bm, uv, page, scale, origin, rect, r, back, front, bevel):
    """One slab between two depths. Material 0 is the picture, 1 the edge."""
    W, H = page
    ox, oy = origin
    at = lambda p, d: P((ox - p[0]) * scale, -d, (oy - p[1]) * scale)  # noqa: E731
    b = bevel / scale
    x, y, w, h = rect
    outer, inner = rounded(x, y, w, h, r), rounded(x + b, y + b, w - 2 * b, h - 2 * b, r - b)
    rings = [[bm.verts.new(at(p, d)) for p in pts] for pts, d in ((outer, back), (outer, front - bevel), (inner, front))]
    face = bm.faces.new(rings[2])
    for loop, p in zip(face.loops, inner):
        loop[uv].uv = (p[0] / W, 1 - p[1] / H)
    n = len(outer)
    sides = []
    for a, c in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            f = bm.faces.new((a[i], a[j], c[j], c[i]))
            f.material_index, f.smooth = 1, True
            sides.append(f)
    return face, sides


def build(coll, m, key, data):
    out, page = [], (data["w"], data["h"])
    scale = WIDTH[key] / data["w"]

    def make(name, origin, parts, depth):
        me = bpy.data.meshes.new(f"FT_UI_{key.upper()}_{name}_V01")
        bm = bmesh.new()
        uv = bm.loops.layers.uv.new("UVMap")
        for rect, r, back, front, bevel in parts:
            slab(bm, uv, page, scale, origin, rect, r, back, front, bevel)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.normal_update()
        for f in bm.faces:  # pictures must face the visitor (+y in Blender is -f)
            if f.material_index == 0 and f.normal.y < 0:
                f.normal_flip()
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bm.to_mesh(me)
        bm.free()
        me.materials.append(m["face"])
        me.materials.append(m["rim"])
        ob = bpy.data.objects.new(me.name, me)
        ob.location = P((page[0] / 2 - origin[0]) * scale, -depth, (page[1] / 2 - origin[1]) * scale)
        coll.objects.link(ob)
        out.append(ob)

    pad = 1.0 / scale
    make("BOARD", (page[0] / 2, page[1] / 2), [((-pad, -pad, page[0] + 2 * pad, page[1] + 2 * pad), 34 if key == "wide" else 26, -1.1, 0, 0.18)], 0)
    for p in data["panels"]:
        x, y, w, h = p["rect"]
        thick = 0.04 if p["name"] == "GREET" else THICK
        parts = [(p["rect"], max(p["r"], 1), 0, thick, 0.01 if p["name"] == "GREET" else BEVEL)]
        for q in p["layers"]:
            parts.append((q["rect"], q["r"], thick - 0.02, thick + q["d"] * 0.42, min(0.06, q["d"] * 0.14)))
        make(p["name"], (x + w / 2, y + h / 2), parts, 0.02 if p["name"] == "GREET" else GAP)
    return out


def main():
    scene = reset()
    m = {"face": material("ui_face", (0.03, 0.03, 0.03), 0, 0.5), "rim": material("ui_rim", (0.10, 0.10, 0.105), 0.7, 0.28)}
    with open(os.path.join(SITE, "src/components/3d/dashboard.meta.json")) as fh:
        meta = json.load(fh)
    c = collection("FT_UI_DASHBOARD_V01")
    wide, tall = build(c, m, "wide", meta["wide"]), build(c, m, "tall", meta["tall"])
    print("REPORT", export(wide + tall, "FT_UI_DASHBOARD_V01", os.path.join(SITE, "assets-src/exports"), os.path.join(SITE, "public/models"), uv=True))
    for o in tall:
        o.location.x += 45
    w = bpy.data.worlds.new("FT_WORLD")
    scene.world = w
    w.use_nodes = True
    next(n for n in w.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (0.05, 0.05, 0.05, 1)
    img = bpy.data.images.load(os.path.join(SITE, "public/images/app-ui.webp"))
    nt = m["face"].node_tree
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    nt.links.new(tex.outputs["Color"], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 1
    lamp = bpy.data.objects.new("FT_LIGHT_KEY", bpy.data.lights.new("FT_LIGHT_KEY", "AREA"))
    lamp.data.energy, lamp.data.size = 30000, 20
    lamp.location = P(-10, -30, 40)
    lamp.rotation_euler = (P(0, 0, 0) - P(-10, -30, 40)).to_track_quat("-Z", "Y").to_euler()
    cam = bpy.data.objects.new("FT_CAMERA_DASHBOARD_V01", bpy.data.cameras.new("FT_CAMERA_DASHBOARD_V01"))
    for o in (lamp, cam):
        scene.collection.objects.link(o)
    scene.camera = cam
    cam.location = P(24, -38, 10)
    cam.rotation_euler = (P(2, 0, -1) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = 34
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SITE, "assets-src/blend/FT_SCENE_DASHBOARD_V01.blend"), compress=True)
    if PREVIEW:
        scene.view_settings.view_transform = "Standard"
        scene.render.engine = "CYCLES"
        scene.cycles.samples, scene.cycles.use_denoising = 16, True
        scene.render.resolution_x, scene.render.resolution_y = 1280, 800
        scene.render.filepath = os.path.join(SITE, "assets-src/previews/dashboard.png")
        bpy.ops.render.render(write_still=True)


main()
