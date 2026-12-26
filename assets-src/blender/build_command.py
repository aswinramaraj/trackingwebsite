"""Section 04, Inside En Vaahan: the room that forms around the dashboard display.

  blender -b --factory-startup -P assets-src/blender/build_command.py -- $PWD [--preview]

Everything is placed relative to the centre of the display (HUB in SolutionScene.tsx). `f` points away from the visitor.
The dashboard itself comes from build_dashboard.py; run that first.
"""
import json
import math
import os
import sys

import bpy

SITE = sys.argv[sys.argv.index("--") + 1]
PREVIEW = "--preview" in sys.argv
sys.path.insert(0, os.path.join(SITE, "assets-src/blender"))
from ft_common import P, Builder, collection, export, material, reset, write_json  # noqa: E402

HUB = (0, 60, 98)  # x, f, height in the shared world
FLOOR, CEIL, HALF, BACK, FRONT = -24, 27, 64, 9, -112
TABLE = (-40, -16)  # f, height

# Camera keys: phase, position and target in three.js world coordinates (x, up, f), lens. The first is section 03's last frame.
CAMERA = {
    "wide": [(0, (0, 97.5, -13), (0, 97.5, 60), 38), (0.6, (0, 104, -46), (0, 91, 60), 42), (1.05, (0, 103, -42), (0, 91.5, 60), 42), (1.6, (0, 98.5, 6), (0, 97.5, 60), 38), (2, (0, 97.5, 30), (0, 97.5, 60), 38)],
    "tall": [(0, (0, 98.5, -27), (0, 97.5, 60), 50), (0.6, (0, 105, -50), (0, 92, 60), 54), (1.05, (0, 104, -47), (0, 92.5, 60), 54), (1.6, (0, 98.5, -8), (0, 97.5, 60), 50), (2, (0, 97.5, 18), (0, 97.5, 60), 50)],
}


def build_room(coll, m):
    b = Builder("FT_ENV_COMMAND_ROOM_V01", coll)
    deep, mid = BACK - FRONT, (BACK + FRONT) / 2
    b.face([P(-HALF, FRONT, FLOOR), P(HALF, FRONT, FLOOR), P(HALF, BACK, FLOOR), P(-HALF, BACK, FLOOR)], m["floor"])
    b.face([P(-HALF, FRONT, CEIL), P(-HALF, BACK, CEIL), P(HALF, BACK, CEIL), P(HALF, FRONT, CEIL)], m["panel"])
    for x in (-24, 24):  # two light lines lead to the display
        b.box((x, mid, FLOOR + 0.05), (0.22, deep, 0.1), m["accent"])
    # raised step under the display
    b.box((0, BACK - 6, FLOOR + 0.9), (58, 11, 1.8), m["metal"])
    b.box((0, BACK - 11.6, FLOOR + 1.7), (58, 0.12, 0.16), m["accent"])
    # window wall behind the display: columns and rails, open to the city
    for x in (-61, -46, -31, 31, 46, 61):
        b.box((x, BACK, (FLOOR + CEIL) / 2), (1.5, 1.6, CEIL - FLOOR), m["metal"])
    for h, s in ((FLOOR + 1.2, 2.4), (CEIL - 1.6, 3.2), (8, 0.5)):
        b.box((0, BACK, h), (HALF * 2, 0.9, s), m["metal"])
    # side walls: ribs, recessed panels and one thin line of light
    for s in (-1, 1):
        x = s * HALF
        q = [P(x, FRONT, FLOOR), P(x, BACK, FLOOR), P(x, BACK, CEIL), P(x, FRONT, CEIL)]
        b.face(q if s < 0 else q[::-1], m["panel"])
        for i in range(9):
            b.box((x - s * 1.1, FRONT + 6 + i * 14, (FLOOR + CEIL) / 2), (2.2, 1.6, CEIL - FLOOR), m["metal"])
        b.box((x - s * 0.5, mid, -8), (0.5, deep, 0.25), m["light"])
        b.box((x - s * 0.8, mid, FLOOR + 1), (1.6, deep, 2), m["metal"])
    # ceiling beams with slim lamps
    for i in range(8):
        f = FRONT + 10 + i * 14
        b.box((0, f, CEIL - 1.1), (HALF * 2, 1.8, 2.2), m["metal"])
        for s in (-1, 1):
            c = [P(s * 31 - 11, f - 0.14, CEIL - 2.24), P(s * 31 - 11, f + 0.14, CEIL - 2.24), P(s * 31 + 11, f + 0.14, CEIL - 2.24), P(s * 31 + 11, f - 0.14, CEIL - 2.24)]
            b.face(c, m["light"])
    # desks along both sides, facing the display
    for s in (-1, 1):
        for f, x in ((-26, 42), (-46, 44), (-66, 46)):
            x *= s
            b.box((x, f, FLOOR + 5), (19, 5, 0.5), m["metal"])
            for e in (-8.6, 8.6):
                b.box((x + e, f, FLOOR + 2.4), (0.6, 4.2, 4.8), m["panel"])
            for k in (-1, 0, 1):
                cx = x + k * 6
                b.box((cx, f + 1.2, FLOOR + 7.9), (5.4, 0.25, 3.3), m["panel"])
                y = f + 1.06
                b.face([P(cx + 2.5, y, FLOOR + 6.45), P(cx - 2.5, y, FLOOR + 6.45), P(cx - 2.5, y, FLOOR + 9.35), P(cx + 2.5, y, FLOOR + 9.35)], m["monitor"])
    return b.done()


def build_wall(coll, m):
    """Two smaller screens beside the main one, turned towards the visitor. LEFT and RIGHT as the visitor sees them."""
    out, w, h, a = [], 25, 18.75, math.radians(30)
    for name, s in (("LEFT", 1), ("RIGHT", -1)):  # looking along +f, screen left is +x
        cx, cf = s * 38, -8
        ux, uf = math.cos(a) * s, -math.sin(a)  # along the screen, outwards and towards the visitor
        nx, nf = -math.sin(a) * s, -math.cos(a)  # facing the visitor
        at = lambda u, v, d: P(cx + ux * u + nx * d, cf + uf * u + nf * d, v + 1)  # noqa: E731
        b = Builder(f"FT_ENV_DISPLAY_WALL_{name}_V01", coll)
        ring = [(-w / 2 - .4, -h / 2 - .4), (w / 2 + .4, -h / 2 - .4), (w / 2 + .4, h / 2 + .4), (-w / 2 - .4, h / 2 + .4)]
        front, back = [at(u, v, 0) for u, v in ring], [at(u, v, -0.5) for u, v in ring]
        b.face(front, m["frame"])
        b.face(back[::-1], m["frame"])
        for i in range(4):
            j = (i + 1) % 4
            b.face([front[j], front[i], back[i], back[j]], m["frame"])
        b.box((cx - nx * 0.9, cf - nf * 0.9, 17), (0.5, 0.5, 20), m["metal"])  # hangs from the ceiling
        out.append(b.done(recalc=True))
        left = s  # +u is outwards: screen left on the left screen, screen right on the right one
        me = bpy.data.meshes.new(f"FT_ENV_DISPLAY_PICTURE_{name}_V01")
        me.from_pydata([at(left * w / 2, -h / 2, .06), at(-left * w / 2, -h / 2, .06), at(-left * w / 2, h / 2, .06), at(left * w / 2, h / 2, .06)], [], [(0, 1, 2, 3)])
        uv = me.uv_layers.new(name="UVMap")
        for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
            uv.data[i].uv = c
        me.materials.append(m["screen"])
        ob = bpy.data.objects.new(me.name, me)
        coll.objects.link(ob)
        out.append(ob)
    return out


def build_table(coll, m):
    """A map table: the same demo routes the visitor uses a moment later, as raised light."""
    b, (f0, h0) = Builder("FT_ENV_DIGITAL_MAP_V01", coll), TABLE
    W, D, c = 46, 25, 4
    ring = [(-W / 2 + c, -D / 2), (W / 2 - c, -D / 2), (W / 2, -D / 2 + c), (W / 2, D / 2 - c), (W / 2 - c, D / 2), (-W / 2 + c, D / 2), (-W / 2, D / 2 - c), (-W / 2, -D / 2 + c)]
    top, low = [P(x, f0 + f, h0) for x, f in ring], [P(x * 0.93, f0 + f * 0.9, h0 - 1.6) for x, f in ring]
    b.face(top, m["table"])
    for i in range(8):
        j = (i + 1) % 8
        b.face([low[i], low[j], top[j], top[i]], m["metal"])
    inner = [(x * 0.965, f0 + f * 0.945) for x, f in ring]
    b.sweep(inner + inner[:1], [(-0.09, h0 + 0.05), (0.09, h0 + 0.05)], m["accent"])
    b.box((0, f0, (FLOOR + h0 - 1.6) / 2), (20, 9, h0 - 1.6 - FLOOR), m["panel"])
    with open(os.path.join(SITE, "src/lib/demo/routes.json")) as fh:
        lines = [r["coordinates"] for r in json.load(fh).values()]
    xs, ys = [p[0] for l in lines for p in l], [p[1] for l in lines for p in l]
    k = math.cos(math.radians(11))
    scale = min((W - 7) / ((max(xs) - min(xs)) * k), (D - 5) / (max(ys) - min(ys)))
    cx, cy = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2
    for i, line in enumerate(lines):  # east is the visitor's right (-x), north is away from them (+f)
        pts, last = [], None
        for lon, lat in line:
            p = (-(lon - cx) * k * scale, f0 + (lat - cy) * scale)
            if last is None or math.dist(p, last) > 0.35:
                pts.append(p)
                last = p
        b.sweep(pts, [(-0.16, h0 + 0.12 + i * 0.01), (0.16, h0 + 0.12 + i * 0.01)], m["route"])
        x, f = pts[len(pts) * (3 + i) // 10]
        n = 12
        b.face([P(x + 0.34 * math.cos(q * math.tau / n), f + 0.34 * math.sin(q * math.tau / n), h0 + 0.3) for q in range(n)], m["pin"])
    return b.done(recalc=False)


def main():
    scene = reset()
    m = {
        "floor": material("room_floor", (0.0212, 0.0212, 0.0218), 0.4, 0.35), "panel": material("room_panel", (0.0327, 0.0327, 0.0337), 0.2, 0.7),
        "metal": material("room_metal", (0.0618, 0.0618, 0.0637), 0.5, 0.45), "table": material("room_table", (0.0169, 0.0169, 0.0174), 0.2, 0.4),
        "frame": material("display_frame", (0.029, 0.029, 0.0299), 0.8, 0.3), "screen": material("display_screen", (0.0293, 0.0293, 0.0302), 0, 0.5),
        "accent": material("room_accent", (0.03, 0.23, 0.85), 0, 0.5, 1.0), "light": material("room_light", (0.5919, 0.5919, 0.6097), 0, 0.5, 0.7),
        "monitor": material("room_monitor", (0.01, 0.03, 0.09), 0, 0.5, 0.7), "route": material("map_route", (0.06, 0.33, 0.95), 0, 0.5, 1.0), "pin": material("map_pin", (0.93, 0.97, 1.0), 0, 0.5, 1.0),
    }
    room_c, wall_c, map_c = (collection(n) for n in ("FT_ENV_COMMAND_ROOM_V01", "FT_ENV_DISPLAY_WALL_V01", "FT_ENV_DIGITAL_MAP_V01"))
    room, wall, table = build_room(room_c, m), build_wall(wall_c, m), build_table(map_c, m)
    raw, web = os.path.join(SITE, "assets-src/exports"), os.path.join(SITE, "public/models")
    report = {
        "FT_ENV_COMMAND_ROOM_V01": export([room, table], "FT_ENV_COMMAND_ROOM_V01", raw, web),
        "FT_ENV_DISPLAY_WALL_V01": export(wall, "FT_ENV_DISPLAY_WALL_V01", raw, web, uv=True),
    }
    write_json(os.path.join(raw, "FT_COMMAND_V01.report.json"), report)
    shots = {k: [{"p": p, "pos": a, "look": t, "fov": fov} for p, a, t, fov in v] for k, v in CAMERA.items()}
    write_json(os.path.join(SITE, "src/components/3d/command.meta.json"), shots)
    for k, v in report.items():
        print("REPORT", k, v)

    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(raw, "FT_UI_DASHBOARD_V01.glb"))
    ref = collection("FT_REF_DISPLAY_V01")
    for o in [o for o in bpy.data.objects if o not in before]:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        ref.objects.link(o)
        o.hide_render = o.hide_viewport = "TALL" in o.name
    w = bpy.data.worlds.new("FT_WORLD_NIGHT")
    scene.world = w
    w.use_nodes = True
    next(n for n in w.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (0.02, 0.04, 0.08, 1)
    lamp = bpy.data.objects.new("FT_LIGHT_DISPLAY", bpy.data.lights.new("FT_LIGHT_DISPLAY", "AREA"))
    lamp.data.energy, lamp.data.size, lamp.data.color = 60000, 34, (0.7, 0.88, 1)
    lamp.location, lamp.rotation_euler = P(0, -2, 0), (P(0, -60, -8) - P(0, -2, 0)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(lamp)
    cam = bpy.data.objects.new("FT_CAM_COMMAND_CENTER_V01", bpy.data.cameras.new("FT_CAM_COMMAND_CENTER_V01"))
    scene.collection.objects.link(cam)
    scene.camera, cam.data.clip_end, cam.data.sensor_fit, cam.rotation_mode = cam, 2000, "VERTICAL", "QUATERNION"
    local = lambda v: P(v[0] - HUB[0], v[2] - HUB[1], v[1] - HUB[2])  # noqa: E731
    for p, a, t, fov in CAMERA["wide"]:
        cam.location, cam.data.angle = local(a), math.radians(fov)
        cam.rotation_quaternion = (local(t) - local(a)).to_track_quat("-Z", "Y")
        for path in ("location", "rotation_quaternion"):
            cam.keyframe_insert(path, frame=1 + p * 96)
        cam.data.keyframe_insert("lens", frame=1 + p * 96)
    scene.frame_end = 193
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SITE, "assets-src/blend/FT_SCENE_COMMAND_V01.blend"), compress=True)
    if PREVIEW:
        scene.render.engine = "CYCLES"
        scene.cycles.samples, scene.cycles.use_denoising = 16, True
        scene.render.resolution_x, scene.render.resolution_y = 960, 600
        scene.frame_set(90)
        scene.render.filepath = os.path.join(SITE, "assets-src/previews/command_wide.png")
        bpy.ops.render.render(write_still=True)


main()
