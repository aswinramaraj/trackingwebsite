"""Section 05, Who we serve: a home with a car, and a fleet depot further along the same road.

  blender -b --factory-startup -P assets-src/blender/build_serve.py -- $PWD [--preview]

The road runs along x at f = 0. Home (x = 0) and depot (x = 150) are both on the -f side; the visitor looks from +f.
Lamp and bay positions are written to src/components/3d/serve.meta.json. Vehicles other than the car come from FT_VEHICLE_FLEET_V01.
"""
import math
import os
import random
import sys

import bmesh
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ft_common import Builder, P, collection, export, material, reset, write_json  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
SITE, PREVIEW = args[0], "--preview" in args
LAMPS = [(x, -5.4) for x in range(-92, 250, 38)]
MASTS = [(122, -34), (178, -34)]
BAYS = [(116 + i * 6.2, -30.5) for i in range(12)]


def quad(b, x0, f0, x1, f1, z, mat):
    b.face([P(x0, f0, z), P(x1, f0, z), P(x1, f1, z), P(x0, f1, z)], mat)


def window(b, x, f, z, w, h, mat, frame=None):
    """On a wall that faces +f."""
    if frame:
        b.box((x, f + 0.02, z), (w + 0.24, 0.12, h + 0.24), frame)
    b.face([P(x - w / 2, f + 0.1, z - h / 2), P(x + w / 2, f + 0.1, z - h / 2), P(x + w / 2, f + 0.1, z + h / 2), P(x - w / 2, f + 0.1, z + h / 2)], mat)


def tree(b, m, x, f, s, rnd):
    b.box((x, f, s * 0.9), (0.22 * s, 0.22 * s, 1.8 * s), m["trunk"])
    for _ in range(4):
        cx, cf, cz, r = x + rnd.uniform(-0.8, 0.8) * s, f + rnd.uniform(-0.8, 0.8) * s, (2.3 + rnd.uniform(0, 1.3)) * s, rnd.uniform(0.8, 1.25) * s
        res = bmesh.ops.create_icosphere(b.bm, subdivisions=2, radius=r)
        for v in res["verts"]:
            v.co = v.co * rnd.uniform(0.92, 1.08) + P(cx, cf, cz)
        for fc in {fc for v in res["verts"] for fc in v.link_faces}:
            fc.material_index, fc.smooth = b.slot(m["leaf"]), True


def lamp(b, m, x, f):
    b.box((x, f, 3.4), (0.13, 0.13, 6.8), m["metal"])
    b.box((x, f + 0.9, 6.8), (0.11, 1.9, 0.09), m["metal"])
    b.box((x, f + 1.7, 6.72), (0.26, 0.6, 0.07), m["lamp"])


def house(b, m, x, f, w, d, h, rnd, lit=0.6):
    """A simple neighbour: flat roof, parapet, water tank, a few windows."""
    b.box((x, f, h / 2), (w, d, h), m["wall2"])
    b.box((x, f, h + 0.25), (w + 0.4, d + 0.4, 0.5), m["trim"])
    b.box((x + w * 0.25, f - d * 0.2, h + 1.1), (1.7, 1.7, 1.3), m["trim"])
    for floor in range(int(h // 3.1)):
        for i in range(int(w // 3)):
            window(b, x - w / 2 + 1.7 + i * 3, f + d / 2, 1.7 + floor * 3.1, 1.3, 1.3, m["warm"] if rnd.random() < lit * 0.6 else m["dark"], m["trim"])


def build_street(c, m):
    b, rnd = Builder("FT_ENV_STREET_V01", c), random.Random(4)
    quad(b, -190, -170, 330, 60, -0.03, m["ground"])
    quad(b, -190, -4, 330, 4, 0.02, m["asphalt"])
    for f in (-3.75, 3.75):
        quad(b, -190, f - 0.07, 330, f + 0.07, 0.035, m["line"])
    for x in range(-188, 330, 9):
        quad(b, x, -0.07, x + 4, 0.07, 0.035, m["line"])
    for f0, f1 in ((-6.4, -4), (4, 6.4)):  # pavements, open at the two entrances on the home side
        for x0, x1 in (((-190, 2.6), (9.4, 144), (156, 330)) if f0 < 0 else ((-190, 330),)):
            b.box(((x0 + x1) / 2, (f0 + f1) / 2, 0.07), (x1 - x0, f1 - f0, 0.14), m["pave"])
    for x, f in LAMPS:
        lamp(b, m, x, f)
    for x, w, d, h in ((-24, 11, 11, 6.4), (-42, 13, 12, 9.4), (-62, 12, 11, 6.4), (-83, 14, 13, 9.4), (25, 12, 11, 6.4), (44, 14, 12, 9.4), (64, 12, 12, 6.4), (84, 15, 13, 9.4), (225, 18, 14, 9.4), (252, 14, 14, 12.5)):
        house(b, m, x, -21 - rnd.uniform(0, 3), w, d, h, rnd)
        b.box((x, -7.6, 0.6), (w + 4, 0.22, 1.2), m["wall2"])
        tree(b, m, x - w / 2 - 1.6, -11, rnd.uniform(0.9, 1.4), rnd)
    for _ in range(95):  # the town behind
        x, f, h = rnd.uniform(-180, 320), rnd.uniform(-165, -75), 5 + rnd.random() ** 2 * 26
        w, d = rnd.uniform(9, 19), rnd.uniform(9, 16)
        b.box((x, f, h / 2), (w, d, h), m["wall2"])
        for _ in range(rnd.randint(2, 7)):
            xx, z = x + rnd.uniform(-0.4, 0.4) * w, rnd.uniform(1.5, h - 1)
            b.face([P(xx - 0.6, f + d / 2 + 0.08, z), P(xx + 0.6, f + d / 2 + 0.08, z), P(xx + 0.6, f + d / 2 + 0.08, z + 1), P(xx - 0.6, f + d / 2 + 0.08, z + 1)], m["warm"] if rnd.random() < 0.75 else m["cool"])
    for x in list(range(-100, 100, 23)) + list(range(205, 260, 21)):
        tree(b, m, x + rnd.uniform(-4, 4), 9 + rnd.uniform(0, 5), rnd.uniform(0.7, 1.1), rnd)
    return b.done()


def build_home(c, m):
    b, rnd = Builder("FT_ENV_HOME_V01", c), random.Random(7)
    quad(b, -11, -31, 11, -7.4, 0.02, m["garden"])
    quad(b, 2.8, -23, 9.2, -4, 0.05, m["paving"])
    for f in range(-22, -4, 3):
        quad(b, 2.8, f, 9.2, f + 0.05, 0.06, m["joint"])
    # ground floor, upper floor set forward over the entrance, stair tower
    b.box((-4, -21, 1.65), (12, 11, 3.3), m["wall"])
    b.box((-5.2, -20.2, 5.0), (9.6, 11.6, 3.2), m["wall"])
    b.box((0.9, -22.5, 4.0), (2.8, 6, 8.0), m["feature"])
    b.box((-4, -21, 3.38), (12.7, 12.9, 0.2), m["trim"])
    b.box((-5.2, -20.2, 6.72), (10.2, 12.2, 0.26), m["trim"])
    b.box((-7.4, -22, 7.6), (1.8, 1.8, 1.5), m["trim"])
    window(b, -7.2, -15.5, 1.75, 3.2, 1.9, m["warm"], m["trim"])
    window(b, -2.9, -15.5, 1.25, 1.2, 2.4, m["door"], m["trim"])
    window(b, 0.7, -15.5, 1.75, 1.5, 1.7, m["warm"], m["trim"])
    window(b, -7.6, -14.4, 4.95, 2.6, 2.0, m["warm"], m["trim"])
    window(b, -3.0, -14.4, 4.95, 2.6, 2.0, m["dark"], m["trim"])
    window(b, 0.9, -19.5, 6.0, 0.7, 2.6, m["warm"])
    # balcony with a thin rail
    b.box((-5.2, -13.5, 3.5), (9.6, 1.9, 0.16), m["trim"])
    b.box((-5.2, -12.6, 4.45), (9.6, 0.06, 0.06), m["metal"])
    for i in range(21):
        b.box((-10 + i * 0.48, -12.6, 4.0), (0.035, 0.035, 0.86), m["metal"])
    b.box((-2.9, -14.7, 3.0), (0.5, 0.3, 0.1), m["lamp"])
    # boundary wall, pillars, sliding gate standing open
    for x0, x1 in ((-11, 2.4), (9.6, 11)):
        b.box(((x0 + x1) / 2, -7.4, 0.65), (x1 - x0, 0.24, 1.3), m["wall"])
        b.box(((x0 + x1) / 2, -7.4, 1.34), (x1 - x0, 0.36, 0.08), m["trim"])
    for x in (-11, 11):
        b.box((x, -19, 0.65), (0.24, 23, 1.3), m["wall"])
    for x in (2.5, 9.5):
        b.box((x, -7.4, 0.95), (0.5, 0.5, 1.9), m["feature"])
        b.box((x, -7.4, 1.98), (0.3, 0.3, 0.16), m["lamp"])
    for i in range(16):
        b.box((-4.1 + i * 0.4, -7.75, 0.75), (0.05, 0.05, 1.3), m["metal"])
    for z in (0.14, 1.4):
        b.box((-1.1, -7.75, z), (6.3, 0.06, 0.06), m["metal"])
    tree(b, m, -9, -10.5, 1.15, rnd)
    tree(b, m, 10, -26, 1.3, rnd)
    for x in (-6.5, -5.4, -4.3, 0.4, 1.4):
        res = bmesh.ops.create_icosphere(b.bm, subdivisions=2, radius=0.42)
        for v in res["verts"]:
            v.co += P(x, -14.3 if x < 0 else -14.2, 0.35)
        for fc in {fc for v in res["verts"] for fc in v.link_faces}:
            fc.material_index, fc.smooth = b.slot(m["leaf"]), True
    return b.done()


def build_depot(c, m):
    b, rnd = Builder("FT_ENV_DEPOT_V01", c), random.Random(2)
    quad(b, 104, -62, 196, -7.4, 0.015, m["yard"])
    quad(b, 144.5, -8, 155.5, -4, 0.03, m["yard"])
    b.box((150, -54, 4.6), (74, 15, 9.2), m["shed"])
    b.box((150, -54, 9.4), (75, 16, 0.5), m["trim"])
    b.box((150, -46.42, 8.3), (74, 0.08, 0.34), m["accent"])
    for i in range(38):  # ribbed cladding
        b.box((114 + i * 1.95, -46.44, 6.3), (0.09, 0.1, 3.6), m["trim"])
    for i in range(9):  # loading doors
        x = 119 + i * 7.75
        lit = i in (1, 2, 5, 7)
        b.box((x, -46.35, 2.35), (4.5, 0.3, 4.7), m["trim"])
        b.face([P(x - 1.95, -46.15, 0.5), P(x + 1.95, -46.15, 0.5), P(x + 1.95, -46.15, 4.3), P(x - 1.95, -46.15, 4.3)], m["warm"] if lit else m["door2"])
        b.box((x, -45.9, 0.35), (4.2, 0.6, 0.7), m["metal"])
        b.box((x, -46.1, 5.15), (0.7, 0.2, 0.14), m["lamp"])
    for i in range(13):  # bay lines
        x = BAYS[0][0] - 3.1 + i * 6.2
        quad(b, x - 0.07, -38, x + 0.07, -23, 0.03, m["line"])
    # fence and gate
    for x0, x1 in ((104, 143.5), (156.5, 196)):
        for z in (0.5, 1.9):
            b.box(((x0 + x1) / 2, -7.4, z), (x1 - x0, 0.05, 0.05), m["metal"])
        for i in range(int((x1 - x0) / 0.55)):
            b.box((x0 + i * 0.55, -7.4, 1.05), (0.035, 0.035, 2.1), m["metal"])
    for x in (104, 196):
        b.box((x, -34.5, 1.05), (0.08, 54, 2.1), m["trim"])
    b.box((158.6, -11, 1.45), (2.8, 3.2, 2.9), m["wall"])
    b.box((158.6, -11, 3.0), (3.6, 4.0, 0.2), m["trim"])
    window(b, 158.6, -9.4, 1.8, 1.8, 1.1, m["warm"], m["trim"])
    b.box((156.2, -8.6, 0.55), (0.34, 0.34, 1.1), m["accent"])
    b.box((156.2, -8.6, 3.6), (0.12, 0.12, 5.4), m["line"])  # barrier, raised
    for x, f in MASTS:
        b.box((x, f, 6.5), (0.3, 0.3, 13), m["metal"])
        b.box((x, f + 0.3, 13), (3.2, 0.5, 0.35), m["lamp"])
    for x in (107, 111, 189, 193):
        tree(b, m, x, -12, rnd.uniform(0.9, 1.2), rnd)
    return b.done()


# Car body: stations along the length. f, belt height, top height, half width at the top, half width at the waist
STATIONS = [(-2.1, 0.80, 0.84, 0.66, 0.80), (-2.02, 0.98, 1.05, 0.68, 0.86), (-1.72, 1.02, 1.40, 0.62, 0.89), (-1.25, 1.02, 1.54, 0.61, 0.90), (-0.45, 1.00, 1.58, 0.62, 0.90),
            (0.22, 0.98, 1.52, 0.60, 0.90), (1.02, 0.95, 1.00, 0.66, 0.89), (1.55, 0.88, 0.94, 0.66, 0.88), (1.95, 0.77, 0.82, 0.62, 0.84), (2.1, 0.60, 0.64, 0.55, 0.77)]


def build_car(c, m):
    body = bmesh.new()
    mats = [m["car"], m["glass"], m["black"]]
    rings = []
    for f, belt, top, wt, w in STATIONS:
        half = [(w * 0.93, 0.26), (w, 0.44), (w * 1.0, 0.70), (w * 0.965, belt), (wt, top - 0.045), (wt * 0.55, top), (0, top + 0.012)]
        pts = half + [(-x, z) for x, z in half[-2::-1]]
        rings.append([body.verts.new(P(x, f, z)) for x, z in pts])
    n = len(rings[0])
    for s, (r0, r1) in enumerate(zip(rings, rings[1:])):
        for i in range(n - 1):
            face = body.faces.new((r0[i], r0[i + 1], r1[i + 1], r1[i]))
            side, top = i in (3, n - 5), 4 <= i <= n - 6
            face.material_index = 1 if (side and 2 <= s <= 4) or (top and s in (1, 5)) else 2 if i in (0, n - 2) else 0
            face.smooth = True
    for r in (rings[0], rings[-1]):
        fc = body.faces.new(r)
        fc.material_index, fc.smooth = 0, True
    crease = body.edges.layers.float.new("crease_edge")
    for e in body.edges:
        kinds = {fc.material_index for fc in e.link_faces}
        if len(kinds) > 1:
            e[crease] = 0.75
        elif len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.6:
            e[crease] = 0.35
    bmesh.ops.recalc_face_normals(body, faces=body.faces)
    me = bpy.data.meshes.new("FT_VEHICLE_CAR_V01")
    body.to_mesh(me)
    body.free()
    for x in mats:
        me.materials.append(x)
    shell = bpy.data.objects.new("FT_VEHICLE_CAR_V01", me)
    c.objects.link(shell)
    sub = shell.modifiers.new("sub", "SUBSURF")
    sub.levels = sub.render_levels = 2

    b = Builder("car_parts", c)
    turn = [(math.cos(math.tau * i / 28), math.sin(math.tau * i / 28)) for i in range(28)]
    for f in (-1.32, 1.34):  # dark arches, flat where the sill is
        for s in (-1, 1):
            b.face([P(s * 0.905, f + a * 0.41, max(0.27, 0.33 + z * 0.41)) for a, z in turn], m["black"])
    for s in (-1, 1):
        b.box((s * 0.60, 2.035, 0.70), (0.34, 0.09, 0.085), m["head"])
        b.box((s * 0.66, -2.075, 0.90), (0.30, 0.08, 0.09), m["tail"])
        b.box((s * 0.95, 0.72, 1.02), (0.17, 0.13, 0.12), m["car"])
        b.box((s * 0.905, 0.02, 0.86), (0.012, 0.16, 0.025), m["rim"])
        b.box((s * 0.905, -0.78, 0.87), (0.012, 0.16, 0.025), m["rim"])
        b.box((s * 0.905, -0.36, 0.66), (0.012, 0.012, 0.62), m["black"])
        b.box((s * 0.892, -0.38, 1.24), (0.03, 0.07, 0.44), m["black"])
    b.box((0, 2.085, 0.46), (0.95, 0.06, 0.15), m["black"])
    b.box((0, -2.10, 0.62), (0.46, 0.03, 0.11), m["plate"])
    b.box((0, 2.12, 0.60), (0.42, 0.03, 0.09), m["plate"])
    b.box((0, -2.03, 0.36), (1.4, 0.16, 0.14), m["black"])
    parts = b.done(recalc=True)
    bpy.ops.object.select_all(action="DESELECT")
    shell.select_set(True)
    bpy.context.view_layer.objects.active = shell
    bpy.ops.object.convert(target="MESH")
    parts.select_set(True)
    bpy.ops.object.join()
    return bpy.context.object


def build_wheel(c, m):
    """One wheel around the axle line, outer side +x. The site places four and turns them."""
    b = Builder("FT_VEHICLE_WHEEL_V01", c)
    turn = [(math.cos(math.tau * i / 28), math.sin(math.tau * i / 28)) for i in range(28)]

    def band(r0, x0, r1, x1, mat):
        for (a, z), (a1, z1) in zip(turn, turn[1:] + turn[:1]):
            b.face([P(x0, a * r0, z * r0), P(x0, a1 * r0, z1 * r0), P(x1, a1 * r1, z1 * r1), P(x1, a * r1, z * r1)], mat, True)
    band(0.33, 0.70, 0.33, 0.93, m["tyre"])
    band(0.33, 0.93, 0.235, 0.937, m["tyre"])
    band(0.235, 0.934, 0.20, 0.91, m["rim"])
    b.face([P(0.908, a * 0.2, z * 0.2) for a, z in turn], m["black"])
    for k in range(5):
        a = math.tau * k / 5 + 0.3
        da, dz, na, nz = math.cos(a), math.sin(a), -math.sin(a), math.cos(a)
        b.face([P(0.925, da * r + na * w, dz * r + nz * w) for r, w in ((0.0, -0.045), (0.215, -0.024), (0.215, 0.024), (0.0, 0.045))], m["rim"])
    return b.done()


def main():
    scene = reset()
    g = lambda v, w=1.0: (v * w, v, v / w)  # noqa: E731  grey, w > 1 is warmer
    m = {
        "ground": material("serve_ground", g(0.030), 0, 0.95), "asphalt": material("serve_asphalt", g(0.045), 0, 0.72), "yard": material("serve_yard", g(0.060), 0, 0.85),
        "line": material("serve_line", g(0.55), 0, 0.6), "pave": material("serve_pave", g(0.13), 0, 0.9), "garden": material("serve_garden", (0.022, 0.042, 0.026), 0, 1),
        "paving": material("serve_paving", g(0.17, 1.05), 0, 0.8), "joint": material("serve_joint", g(0.06), 0, 0.9),
        "wall": material("serve_wall", g(0.50, 1.04), 0, 0.85), "wall2": material("serve_wall2", g(0.13, 1.02), 0, 0.9), "feature": material("serve_feature", (0.16, 0.10, 0.065), 0, 0.8),
        "trim": material("serve_trim", g(0.075), 0.1, 0.6), "metal": material("serve_metal", g(0.10), 0.8, 0.4), "shed": material("serve_shed", g(0.26), 0.2, 0.6), "door2": material("serve_shutter", g(0.17), 0.4, 0.5),
        "door": material("serve_door", (0.17, 0.085, 0.04), 0, 0.5), "dark": material("serve_window_dark", g(0.015), 0.2, 0.12),
        "warm": material("serve_window_warm", (1.0, 0.62, 0.30), 0, 0.5, 1.0), "cool": material("serve_window_cool", (1.0, 0.88, 0.74), 0, 0.5, 0.7), "lamp": material("serve_lamp", (1.0, 0.82, 0.58), 0, 0.4, 3.0),
        "accent": material("serve_accent", (0.03, 0.2, 0.75), 0, 0.5, 0.8), "trunk": material("serve_trunk", (0.05, 0.035, 0.025), 0, 1), "leaf": material("serve_leaf", (0.028, 0.065, 0.036), 0, 1),
        "car": material("car_paint", (0.62, 0.63, 0.64), 0.35, 0.28), "glass": material("car_glass", g(0.010), 0.3, 0.06), "black": material("car_black", g(0.012), 0, 0.6), "tyre": material("car_tyre", g(0.012), 0, 0.9),
        "rim": material("car_rim", g(0.55), 0.9, 0.3), "head": material("car_head", (1.0, 0.95, 0.86), 0, 0.3, 1.0), "tail": material("car_tail", (0.9, 0.03, 0.02), 0, 0.3, 1.0), "plate": material("car_plate", g(0.7), 0, 0.5),
    }
    c = collection("FT_SCENE_SERVE_V01")
    raw, web = os.path.join(SITE, "assets-src/exports"), os.path.join(SITE, "public/models")
    world = [build_street(c, m), build_home(c, m), build_depot(c, m)]
    car, wheel = build_car(c, m), build_wheel(c, m)
    print("REPORT", export(world, "FT_ENV_SERVE_V01", raw, web))
    print("REPORT", export([car, wheel], "FT_VEHICLE_CAR_V01", raw, web))
    write_json(os.path.join(SITE, "src/components/3d/serve.meta.json"), {"lamps": [[x, f + 1.7] for x, f in LAMPS], "masts": MASTS, "bays": [[round(x, 2), f] for x, f in BAYS]})
    car.location = P(6, -15.5, 0.05)
    for f in (-1.32, 1.34):
        for r in (0, math.pi):
            o = wheel if (f, r) == (-1.32, 0) else wheel.copy()
            if o is not wheel:
                c.objects.link(o)
            o.location, o.rotation_euler = P(6, -15.5 + f, 0.38), (0, 0, r)
    w = bpy.data.worlds.new("FT_WORLD")
    scene.world = w
    w.use_nodes = True
    next(n for n in w.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (0.05, 0.055, 0.06, 1)
    for loc, e, size, col in ((P(14, 4, 14), 2600, 9, (1, 1, 1)), (P(-2.9, -11, 3.4), 160, 1.2, (1, 0.7, 0.4)), (P(150, -20, 24), 9000, 20, (1, 0.9, 0.8))):
        li = bpy.data.lights.new("FT_LIGHT", "AREA")
        li.energy, li.size, li.color = e, size, col
        o = bpy.data.objects.new("FT_LIGHT", li)
        o.location = loc
        c.objects.link(o)
        o.rotation_euler = (P(6, -15, 0) - loc if loc.x < 100 else P(0, 0, -1)).to_track_quat("-Z", "Y").to_euler()
    cam = bpy.data.objects.new("FT_CAMERA_SERVE_V01", bpy.data.cameras.new("FT_CAMERA_SERVE_V01"))
    c.objects.link(cam)
    scene.camera = cam
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SITE, "assets-src/blend/FT_SCENE_SERVE_V01.blend"), compress=True)
    if PREVIEW:
        scene.view_settings.exposure = 1.2
        scene.render.engine = "CYCLES"
        scene.cycles.samples, scene.cycles.use_denoising = 12, True
        scene.render.resolution_x, scene.render.resolution_y = 900, 560
        for i, (pos, look, lens) in enumerate(((P(12.5, -7.5, 2.3), P(5.8, -15.5, 0.75), 45), (P(10.6, -13.6, 1.1), P(6, -15.4, 0.7), 40), (P(13, 9, 6), P(1, -16, 2.4), 32), (P(150, 32, 26), P(150, -30, 2), 28))):
            cam.location, cam.data.lens = pos, lens
            cam.rotation_euler = (look - pos).to_track_quat("-Z", "Y").to_euler()
            scene.render.filepath = os.path.join(SITE, f"assets-src/previews/serve_{i}.png")
            bpy.ops.render.render(write_still=True)


main()
