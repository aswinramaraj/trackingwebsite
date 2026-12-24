"""Section 03, The Connected Journey: road network, fleet vehicles and the dashboard display.

    blender -b --factory-startup -P assets-src/blender/build_solution.py -- <website dir> [--preview]

The highway, truck, GPS signal and lighting are reused from Section 02. Markers, sky links and route light are
real-time shaders on the site (src/components/3d/SolutionScene.tsx), and the dashboard picture is loaded there too,
so real application data never enters Blender.
"""
import math
import os
import random
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ft_common import Builder, P, collection, export, material, reset, write_json  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
SITE, PREVIEW = args[0], "--preview" in args
TILE = 480            # metres; twice the highway tile
SPAN = 440            # half width of the network
HIGHWAY = -9.4        # centre of the two carriageways, which cross roads pass over
# The site moves vehicles along these same curves, so they are written to solution.meta.json.
ALONG = [{"x": -335, "a": 16, "p": 0.4}, {"x": -150, "a": 12, "p": 2.1}, {"x": 128, "a": 12, "p": 4.0}, {"x": 292, "a": 18, "p": 5.2}]
ACROSS = [{"f": 20, "a": 16, "p": 0.7}, {"f": 262, "a": 18, "p": 3.4}]


def smooth(a, b, v):
    t = min(1, max(0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


def ground(x, f):
    """Same hills as build_visibility.build_ground."""
    a, far = f / 240 * math.tau, max(0, abs(x) - 230) / 230
    return far * (9 + 7 * math.sin(a + x * 0.021) + 4 * math.sin(2 * a - x * 0.013))


def along_x(r, f):
    return r["x"] + r["a"] * math.sin(f / TILE * math.tau + r["p"])


def across_f(r, x):
    return r["f"] + r["a"] * smooth(60, 220, abs(x - HIGHWAY)) * math.sin(x * 0.011 + r["p"])


def across_h(x, f):
    """Flyover: 7.4 m over the highway, back on the ground 110 m away."""
    return ground(x, f) + 7.4 * (1 - smooth(26, 110, abs(x - HIGHWAY)))


def sweep3(b, path, profile, mat):
    """Like Builder.sweep, for paths of (x, f, height)."""
    rings = []
    for i, (x, f, h) in enumerate(path):
        p, q = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
        d = math.hypot(q[0] - p[0], q[1] - p[1]) or 1
        nx, nf = (q[1] - p[1]) / d, -(q[0] - p[0]) / d
        rings.append([b.bm.verts.new(P(x + nx * o, f + nf * o, h + z)) for o, z in profile])
    k = b.slot(mat)
    for r0, r1 in zip(rings, rings[1:]):
        for i in range(len(profile) - 1):
            b.bm.faces.new((r0[i], r0[i + 1], r1[i + 1], r1[i])).material_index = k


def build_network(coll, m):
    b = Builder("FT_ENV_CONNECTED_NETWORK_V01", coll)
    paths = []
    for r in ALONG:
        paths.append(([(along_x(r, f), f, ground(along_x(r, f), f)) for f in range(0, TILE + 1, 12)], False))
    for r in ACROSS:
        xs = [-SPAN + i * 10 for i in range(2 * SPAN // 10 + 1)]
        paths.append(([(x, across_f(r, x), across_h(x, across_f(r, x))) for x in xs], True))
    for path, over in paths:
        z = 0.34 if over else 0.22
        sweep3(b, path, [(-4.6, z), (4.6, z)], m["asphalt"])
        for o in (-4.2, 4.2):
            sweep3(b, path, [(o - 0.16, z + 0.05), (o + 0.16, z + 0.05)], m["edge"])
        for a, c in zip(path[::2], path[1::2]):
            sweep3(b, [a, c], [(-0.09, z + 0.05), (0.09, z + 0.05)], m["edge"])
        if over:  # deck sides and piers where the road is off the ground
            deck = [p for p in path if abs(p[0] - HIGHWAY) < 104]
            for o in (-4.7, 4.7):
                sweep3(b, deck, [(o, z - 1.0), (o, z + 0.75), (o + 0.02, z - 1.0)], m["concrete"])
            for x in (-31, 12.4, -52, 34):
                f = min(path, key=lambda p: abs(p[0] - x))[1]
                b.box((x, f, 2.9), (1.0, 6.4, 6.4), m["concrete"])
    ob = b.done(up=True)
    return ob, [p for p, _ in paths]


def build_town(coll, m, paths, ramps):
    b, rnd = Builder("FT_ENV_TOWN_V01", coll), random.Random(8)
    taken = [(p[0], p[1]) for path in paths for p in path]
    for r in ramps:
        for x, f in r:
            taken += [(x, f), (x, f + 240), (x, f - 240)]
    lots, tries = [], 0
    while len(lots) < 190 and tries < 9000:
        tries += 1
        x, f = rnd.uniform(-SPAN + 20, SPAN - 20), rnd.uniform(14, TILE - 14)
        if -48 < x < 34:
            continue
        w, d = rnd.uniform(9, 20), rnd.uniform(9, 20)
        near = min(math.hypot(x - a, f - c) for a, c in taken)
        if near < 17 or near > 62 or any(abs(x - a) < (w + e) / 2 + 4 and abs(f - c) < (d + g) / 2 + 4 for a, c, e, g in lots):
            continue
        lots.append((x, f, w, d))
        h, g = 4 + rnd.random() ** 2.4 * 26, ground(x, f)
        b.box((x, f, g + h / 2 - 0.4), (w, d, h + 0.8), m["building"])
        b.box((x + w * 0.18, f - d * 0.12, g + h + 0.6), (w * 0.3, d * 0.3, 1.4), m["building"])
        for _ in range(rnd.randint(2, 6)):
            side, z, t = rnd.randrange(4), g + rnd.uniform(1.4, h - 0.8), rnd.uniform(-0.4, 0.4)
            mat = m["window_warm"] if rnd.random() < 0.7 else m["window_cool"]
            if side < 2:
                s = 1 if side else -1
                xx, ff = x + s * (w / 2 + 0.06), f + t * d
                b.face([P(xx, ff - 0.8, z), P(xx, ff + 0.8, z), P(xx, ff + 0.8, z + 1.1), P(xx, ff - 0.8, z + 1.1)], mat)
            else:
                s = 1 if side == 3 else -1
                xx, ff = x + t * w, f + s * (d / 2 + 0.06)
                b.face([P(xx - 0.8, ff, z), P(xx + 0.8, ff, z), P(xx + 0.8, ff, z + 1.1), P(xx - 0.8, ff, z + 1.1)], mat)
    return b.done()


def shell(b, side, half, mat):
    """Side profile [(f, z, inset)] lofted across the width."""
    left = [P(-(half - i), f, z) for f, z, i in side]
    right = [P(half - i, f, z) for f, z, i in side]
    b.face(left, mat)
    b.face(right[::-1], mat)
    for i in range(len(side)):
        j = (i + 1) % len(side)
        b.face([left[i], left[j], right[j], right[i]], mat)


def wheels(b, m, axles, half, r):
    for f in axles:
        for s in (-1, 1):
            ring = [(math.cos(a) * r, math.sin(a) * r + r) for a in (math.tau * i / 12 for i in range(12))]
            outer, inner = [P(s * half, f + c, z) for c, z in ring], [P(s * (half - 0.24), f + c, z) for c, z in ring]
            b.face(outer, m["tyre"])
            for i in range(12):
                b.face([outer[i], outer[(i + 1) % 12], inner[(i + 1) % 12], inner[i]], m["tyre"])


def build_fleet(coll, m):
    car = Builder("FT_VEHICLE_FLEET_CAR_V01", coll)
    shell(car, [(-2.15, 0.32, 0.05), (-2.2, 0.72, 0.03), (-2.05, 0.98, 0.1), (-1.5, 1.02, 0.05), (0.95, 0.96, 0.05), (1.95, 0.78, 0.14), (2.2, 0.58, 0.12), (2.14, 0.3, 0.1)], 0.9, m["car_paint"])
    shell(car, [(-1.72, 1.0, 0.1), (-1.05, 1.4, 0.24), (0.05, 1.44, 0.24), (0.98, 0.96, 0.12)], 0.9, m["glass"])
    shell(car, [(-1.0, 1.41, 0.26), (-0.98, 1.46, 0.3), (0.0, 1.5, 0.3), (0.04, 1.45, 0.26)], 0.9, m["car_paint"])
    wheels(car, m, (-1.35, 1.35), 0.88, 0.33)
    van = Builder("FT_VEHICLE_FLEET_VAN_V01", coll)
    shell(van, [(-2.75, 0.4, 0.04), (-2.75, 2.35, 0.12), (-2.6, 2.45, 0.16), (1.1, 2.45, 0.16), (1.35, 2.3, 0.14), (2.05, 1.3, 0.1), (2.75, 1.05, 0.12), (2.8, 0.4, 0.08)], 1.0, m["white_paint"])
    shell(van, [(1.3, 2.28, 0.17), (1.42, 2.28, 0.17), (2.1, 1.33, 0.12), (1.98, 1.33, 0.12)], 1.0, m["glass"])
    wheels(van, m, (-1.75, 1.75), 0.98, 0.36)
    # a light stand-in for the hero truck, whose full model stays for close-ups
    truck = Builder("FT_VEHICLE_FLEET_TRUCK_V01", coll)
    shell(truck, [(-0.1, 0.7, 0), (-0.1, 3.5, 0.08), (1.2, 3.6, 0.12), (2.1, 3.1, 0.1), (2.55, 2.2, 0.05), (2.6, 0.6, 0.05)], 1.24, m["cab_paint"])
    shell(truck, [(2.16, 3.02, 0.14), (2.26, 3.02, 0.14), (2.62, 2.16, 0.12), (2.5, 2.16, 0.12)], 1.24, m["glass"])
    truck.box((0, -6.7, 2.55), (2.5, 11.8, 2.8), m["white_paint"])
    truck.box((0, -5.8, 0.95), (2.0, 12.4, 0.35), m["tyre"])
    wheels(truck, m, (1.45, -1.6, -9.4, -10.7, -12.0), 1.22, 0.5)
    return [b.done(recalc=True) for b in (car, van, truck)]


def build_display(coll, m, name, w, h):
    """A thin display standing in the sky, facing the way the visitor arrives from (-forward)."""
    b = Builder(name, coll)
    e, t, c = 0.55, 0.7, 0.5
    outline = [(-w / 2 - e + c, -h / 2 - e), (w / 2 + e - c, -h / 2 - e), (w / 2 + e, -h / 2 - e + c), (w / 2 + e, h / 2 + e - c), (w / 2 + e - c, h / 2 + e), (-w / 2 - e + c, h / 2 + e), (-w / 2 - e, h / 2 + e - c), (-w / 2 - e, -h / 2 - e + c)]
    front, back = [P(x, 0.02, z) for x, z in outline], [P(x, t, z) for x, z in outline]
    b.face(front, m["frame"])
    b.face(back[::-1], m["frame"])
    for i in range(8):
        j = (i + 1) % 8
        b.face([front[j], front[i], back[i], back[j]], m["frame"])
    frame = b.done(recalc=True)
    # the picture goes on this separate plane; UVs map it once, upright, as seen from -forward
    me = bpy.data.meshes.new(name.replace("COMMAND", "SCREEN"))
    # seen from -forward looking along +forward, screen left is +x
    me.from_pydata([P(w / 2, 0, -h / 2), P(-w / 2, 0, -h / 2), P(-w / 2, 0, h / 2), P(w / 2, 0, h / 2)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    for i, c2 in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = c2
    me.materials.append(m["screen"])
    screen = bpy.data.objects.new(me.name, me)
    coll.objects.link(screen)
    if me.polygons[0].normal.dot(P(0, -1, 0)) < 0:
        me.flip_normals()
    return [frame, screen]


def main():
    scene = reset()
    m = {
        "asphalt": material("net_asphalt", (0.050, 0.068, 0.092), 0, 0.8),
        "edge": material("net_edge", (0.30, 0.46, 0.60), 0, 0.6, 0.35),
        "concrete": material("net_concrete", (0.13, 0.16, 0.20), 0, 0.9),
        "building": material("net_building", (0.030, 0.050, 0.078), 0.1, 0.8),
        "window_warm": material("net_window_warm", (1.0, 0.66, 0.34), 0, 0.5, 0.9),
        "window_cool": material("net_window_cool", (0.45, 0.78, 1.0), 0, 0.5, 0.9),
        "car_paint": material("fleet_paint", (0.62, 0.66, 0.70), 0.35, 0.35),
        "white_paint": material("fleet_white", (0.78, 0.81, 0.84), 0.05, 0.45),
        "cab_paint": material("fleet_cab", (0.02, 0.09, 0.24), 0.4, 0.35),
        "glass": material("fleet_glass", (0.006, 0.010, 0.016), 0, 0.12),
        "tyre": material("fleet_tyre", (0.01, 0.01, 0.012), 0, 0.9),
        "frame": material("display_frame", (0.020, 0.030, 0.045), 0.8, 0.3),
        "screen": material("display_screen", (0.02, 0.03, 0.05), 0, 0.5),
    }
    env, fleet, desk = (collection(n) for n in ("FT_ENV_CONNECTED_NETWORK_V01", "FT_VEHICLE_FLEET_V01", "FT_ENV_COMMAND_CENTER_V01"))
    import json
    with open(os.path.join(SITE, "src/components/3d/visibility.meta.json")) as fh:
        ramps = list(json.load(fh)["ramps"].values())
    network, paths = build_network(env, m)
    town = build_town(env, m, paths, ramps)
    cars = build_fleet(fleet, m)
    wide = build_display(desk, m, "FT_ENV_COMMAND_WIDE_V01", 40, 30)
    tall = build_display(desk, m, "FT_ENV_COMMAND_TALL_V01", 22, 44)
    raw, web = os.path.join(SITE, "assets-src/exports"), os.path.join(SITE, "public/models")
    report = {
        "FT_ENV_CONNECTED_NETWORK_V01": export([network, town], "FT_ENV_CONNECTED_NETWORK_V01", raw, web),
        "FT_VEHICLE_FLEET_V01": export(cars, "FT_VEHICLE_FLEET_V01", raw, web),
        "FT_ENV_COMMAND_CENTER_V01": export(wide + tall, "FT_ENV_COMMAND_CENTER_V01", raw, web, uv=True),
    }
    write_json(os.path.join(raw, "FT_SOLUTION_V01.report.json"), report)
    write_json(os.path.join(SITE, "src/components/3d/solution.meta.json"), {"tile": TILE, "span": SPAN, "highway": HIGHWAY, "along": ALONG, "across": ACROSS})
    for k, v in report.items():
        print("REPORT", k, v)

    # arrange a readable .blend: neighbours of the highway scene, vehicles in a row, displays in the sky
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(raw, "FT_ENV_HIGHWAY_V01.glb"))
    ref = collection("FT_REF_HIGHWAY_V01")
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        ref.objects.link(o)
    for o, x in zip(cars, (-4.3, 0, 4.2)):
        o.location = P(x, 40)
    for o in wide:
        o.location = P(0, 60, 96)
    for o in tall:
        o.location = P(60, 60, 96)
    w = bpy.data.worlds.new("FT_WORLD_NIGHT")
    scene.world = w
    w.use_nodes = True
    next(n for n in w.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (0.02, 0.04, 0.08, 1)
    sun = bpy.data.objects.new("FT_LIGHT_MOON", bpy.data.lights.new("FT_LIGHT_MOON", "SUN"))
    sun.data.energy, sun.data.color, sun.rotation_euler = 2.0, (0.7, 0.85, 1), (0.7, 0.4, 0)
    scene.collection.objects.link(sun)
    cam = bpy.data.objects.new("FT_CAMERA_SOLUTION_V01", bpy.data.cameras.new("FT_CAMERA_SOLUTION_V01"))
    scene.collection.objects.link(cam)
    cam.data.clip_end, scene.camera = 3000, cam
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SITE, "assets-src/blend/FT_SCENE_SOLUTION_V01.blend"), compress=True)
    if PREVIEW:
        scene.render.engine = "CYCLES"
        scene.cycles.samples, scene.cycles.use_denoising = 12, True
        scene.render.resolution_x, scene.render.resolution_y = 640, 360
        scene.view_settings.exposure = 1.5
        for name, at, to in (("top", (60, -60, 330), (0, 190, 0)), ("fleet", (11, 52, 5), (0, 38, 1)), ("bridge", (40, -30, 16), (-9, 22, 5)), ("display", (20, -10, 98), (18, 60, 96))):
            cam.location = P(*at)
            cam.rotation_euler = (P(*to) - P(*at)).to_track_quat("-Z", "Y").to_euler()
            scene.render.filepath = os.path.join(SITE, f"assets-src/previews/FT_SOLUTION_{name}.png")
            bpy.ops.render.render(write_still=True)


main()
