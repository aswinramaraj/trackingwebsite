"""Section 02, The Visibility Gap: highway, distant city, GPS signal and camera path.

    blender -b --factory-startup -P assets-src/blender/build_visibility.py -- <website dir> [--preview]

The truck is reused from public/models/truck.glb; it is imported for the .blend file only.
"""
import math
import os
import random
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ft_common import Builder, P, bezier, collection, export, material, reset, write_json  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
SITE, PREVIEW = args[0], "--preview" in args
TILE = 240          # metres; the highway repeats seamlessly at this length
EDGE = 7.6          # guard rail beside our carriageway
MEDIAN = -9.2       # barrier between carriageways; the site's lamp posts stand here
OPPOSITE = -17.0    # centre of the opposite carriageway (India drives on the left)
PHASE = 48          # frames per story phase

# Slip roads as (x, f) control points. They leave the highway and fade out in the dark.
RAMPS = {
    "left_1": [(4.2, 6), (4.6, 60), (16, 118), (90, 142), (215, 160)],
    "left_2": [(4.2, 112), (4.8, 168), (18, 226), (96, 232), (215, 262)],
    "right_1": [(-20.4, 50), (-21, 108), (-36, 160), (-110, 176), (-225, 184)],
}


def palette():
    return {
        "asphalt": material("asphalt", (0.0389, 0.0389, 0.0401), 0, 0.85),
        "line": material("line", (0.4888, 0.4888, 0.5035), 0, 0.6),
        "rail": material("rail", (0.343, 0.343, 0.3533), 0.85, 0.42),
        "concrete": material("concrete", (0.1479, 0.1479, 0.1523), 0, 0.9),
        "ground": material("ground", (0.021, 0.021, 0.0216), 0, 1.0),
        "reflector": material("reflector", (0.5, 0.26, 0.08), 0, 0.5, 0.25),
        "foliage": material("foliage", (0.0273, 0.0273, 0.0281), 0, 1.0),
        "building": material("building", (0.0209, 0.0209, 0.0215), 0, 1.0),
        "window_warm": material("window_warm", (1.0, 0.66, 0.34), 0, 0.5, 1.0),
        "window_cool": material("window_cool", (1.0, 0.88, 0.74), 0, 0.5, 1.0),
        "signal": material("signal", (0.05, 0.7, 0.25), 0, 0.5, 1.0),
    }


def ramp_at(path, f):
    """x of a slip road at distance f, or None."""
    for (x0, f0), (x1, f1) in zip(path, path[1:]):
        if f0 <= f <= f1 and f1 > f0:
            return x0 + (x1 - x0) * (f - f0) / (f1 - f0)
    return None


def guard_rail(b, m, path):
    """W-beam on posts, with reflectors."""
    if len(path) < 2:
        return
    b.sweep(path, [(0, 0.46), (0.05, 0.53), (0, 0.61), (0.05, 0.69), (0, 0.78)], m["rail"])
    since = 4.0
    for (x0, f0), (x1, f1) in zip(path, path[1:]):
        since += math.hypot(x1 - x0, f1 - f0)
        if since >= 4:
            since = 0
            b.box((x0, f0, 0.36), (0.1, 0.12, 0.72), m["rail"])
            b.box((x0, f0, 0.84), (0.03, 0.06, 0.05), m["reflector"])


def build_highway(coll, m, paths):
    b = Builder("FT_ENV_HIGHWAY_V01", coll)
    straight = [(0, i * 20) for i in range(TILE // 20 + 1)]
    at = lambda x: [(x, f) for _, f in straight]  # noqa: E731
    # opposite carriageway, median and our verge; the wet lanes under the truck are the site's own surface
    b.sweep(at(OPPOSITE), [(-7.4, -0.03), (7.4, -0.03)], m["asphalt"])
    b.sweep(at(0), [(-7.6, -0.05), (7.9, -0.05)], m["asphalt"])
    for x in (OPPOSITE - 6.4, OPPOSITE + 6.4):
        b.sweep(at(x), [(-0.08, 0.0), (0.08, 0.0)], m["line"])
    for x in (OPPOSITE - 2.1, OPPOSITE + 2.1):
        for i in range(TILE // 10):
            b.sweep([(x, i * 10), (x, i * 10 + 3.6)], [(-0.065, 0.0), (0.065, 0.0)], m["line"])
    b.sweep(at(MEDIAN), [(-0.34, 0), (-0.3, 0.12), (-0.12, 0.34), (-0.08, 0.86), (0.08, 0.86), (0.12, 0.34), (0.3, 0.12), (0.34, 0)], m["concrete"])
    # slip roads
    for path in paths.values():
        b.sweep(path, [(-3.7, -0.04), (3.7, -0.04)], m["asphalt"], smooth=True)
        clear = [p for p in path if p[0] > EDGE + 4.6 or p[0] < OPPOSITE - 11.5]
        for o in (-3.3, 3.3):
            b.sweep(clear, [(o - 0.07, 0.0), (o + 0.07, 0.0)], m["line"])
    b.done(up=True)
    r = Builder("FT_ENV_BARRIER_V01", coll)

    def main_rail(x, gap):
        run = []
        for i in range(TILE // 2 + 1):
            f = i * 2
            # leave the mouth of every slip road open, including one reaching in from the previous tile
            hit = any(abs(c - x) < gap for p in paths.values() for c in (ramp_at(p, f), ramp_at(p, f + TILE)) if c is not None)
            if hit:
                guard_rail(r, m, run)
                run = []
            else:
                run.append((x, f))
        guard_rail(r, m, run)

    main_rail(EDGE, 4.6)
    main_rail(OPPOSITE - 7.6, 4.6)
    for path in paths.values():
        for o in (-4.1, 4.1):
            edge = []
            for i, (x, f) in enumerate(path[:-1]):
                d = math.hypot(path[i + 1][0] - x, path[i + 1][1] - f)
                nx, nf = (path[i + 1][1] - f) / d, -(path[i + 1][0] - x) / d
                q = (x + nx * o, f + nf * o)
                if q[0] > EDGE + 0.8 or q[0] < OPPOSITE - 8.4:
                    edge.append(q)
            guard_rail(r, m, edge)
    r.done()


def build_ground(coll, m):
    """Low rolling land beside the road. Heights repeat every tile, so the seam is invisible."""
    b = Builder("FT_ENV_GROUND_V01", coll)
    xs = [-460, -320, -240, -180, -130, -90, -60, -40, -28, -9.2, 9, 24, 40, 60, 90, 130, 180, 240, 320, 460]

    def h(x, f):
        a = f / TILE * math.tau
        # flat where roads run; hills only grow far away
        far = max(0, abs(x) - 230) / 230
        return -0.12 + far * (9 + 7 * math.sin(a + x * 0.021) + 4 * math.sin(2 * a - x * 0.013))

    n = 16
    for i in range(n):
        f0, f1 = i * TILE / n, (i + 1) * TILE / n
        for x0, x1 in zip(xs, xs[1:]):
            b.face([P(x0, f0, h(x0, f0)), P(x0, f1, h(x0, f1)), P(x1, f1, h(x1, f1)), P(x1, f0, h(x1, f0))], m["ground"], True)
    b.done(up=True)


def build_tree(coll, m):
    import bmesh
    b = Builder("FT_ENV_TREE_V01", coll)
    b.slot(m["foliage"])
    rnd = random.Random(4)
    for x, f, z, s in ((0, 0, 3.7, 1.7), (1.3, 0.5, 2.9, 1.15), (-1.2, -0.5, 3.1, 1.2), (0.3, 0.9, 5.0, 1.1), (-0.5, 1.2, 3.2, 1.1), (0.7, -1.2, 3.5, 1.15), (-0.6, -0.3, 4.9, 1.0)):
        geom = bmesh.ops.create_icosphere(b.bm, subdivisions=2, radius=s)
        for v in geom["verts"]:
            v.co *= rnd.uniform(0.86, 1.12)
            v.co += P(x, f, z)
    for face in b.bm.faces:
        face.smooth = True
    b.box((0, 0, 1), (0.28, 0.28, 2.2), m["foliage"])
    ob = b.done(recalc=True)
    ob.location = P(26, 20)
    return ob


def build_city(coll, m):
    b = Builder("FT_ENV_CITY_DISTANT_V01", coll)
    rnd = random.Random(21)
    for i in range(190):
        a = rnd.uniform(-1.15, 1.15) if i < 150 else rnd.uniform(1.5, 4.7)
        dist = rnd.uniform(430, 640)
        x, f = math.sin(a) * dist, math.cos(a) * dist
        centre = math.exp(-(a * 1.9) ** 2)
        w, hgt = rnd.uniform(14, 30), rnd.uniform(8, 20) + centre * rnd.uniform(10, 74)
        # box turned to face the highway
        tx, tf, ux, uf = -x / dist, -f / dist, -f / dist, x / dist
        base = [(x + ux * w * s + tx * w * k * 0.6, f + uf * w * s + tf * w * k * 0.6) for s, k in ((-0.5, 1), (0.5, 1), (0.5, -1), (-0.5, -1))]
        for (x0, f0), (x1, f1) in zip(base, base[1:] + base[:1]):
            b.face([P(x0, f0, -2), P(x1, f1, -2), P(x1, f1, hgt), P(x0, f0, hgt)], m["building"])
        b.face([P(px, pf, hgt) for px, pf in base], m["building"])
        for _ in range(int(3 + hgt / 7)):
            s, z = rnd.uniform(-0.42, 0.42) * w, rnd.uniform(3, hgt - 1.5)
            cx, cf = x + ux * s + tx * (w * 0.6 + 0.3), f + uf * s + tf * (w * 0.6 + 0.3)
            b.face([P(cx - ux * 0.55, cf - uf * 0.55, z), P(cx + ux * 0.55, cf + uf * 0.55, z), P(cx + ux * 0.55, cf + uf * 0.55, z + 1), P(cx - ux * 0.55, cf - uf * 0.55, z + 1)],
                   m["window_warm"] if rnd.random() < 0.7 else m["window_cool"])
    return b.done()


def build_signal(coll, m):
    """Dome and ground disc around the truck. The site animates them with a shader, driven by UVs."""
    objs = []
    for name, make in (("FT_FX_GPS_SIGNAL_V01", lambda: bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1)),
                       ("FT_FX_GPS_RING_V01", lambda: bpy.ops.mesh.primitive_plane_add(size=2))):
        make()
        ob = bpy.context.object
        ob.name = ob.data.name = name
        ob.data.materials.append(m["signal"])
        for c in list(ob.users_collection):
            c.objects.unlink(ob)
        coll.objects.link(ob)
        bpy.ops.object.shade_smooth()
        ob.location = P(0, -4.5, 0)
        ob.hide_render = True
        objs.append(ob)
    objs[0].scale = (7, 11, 7)
    objs[1].scale = (16, 16, 1)
    return objs


# Camera story. One row per keyed moment: phase, camera (x, forward, up), target, field of view.
# Phases: 0 descent · 1 truck running · 2 blackout · 3 introduction · 4 truck marked · 5 end
SHOTS = [
    (0.0, (0, -96, 330), (0, 24, 0), 40),
    (0.6, (30, -84, 150), (0, 34, 0), 40),
    (1.0, (36, -62, 58), (0, 20, 0), 40),
    (1.35, (23, -34, 16), (0, 6, 1), 40),
    (1.7, (17, -4, 6), (0, -3, 2), 40),
    (2.0, (11.5, 13, 2.8), (0, -1.5, 2.5), 38),   # close on the headlights when everything goes dark
    (3.0, (10.5, 12, 2.4), (0, -1.5, 2.5), 38),
    (3.9, (17, 13, 13), (0, -5, 1.6), 38),        # moves unseen, to frame the whole truck
    (4.6, (15.5, 11.5, 11), (0, -5, 1.6), 38),
    (5.0, (14.5, 10.5, 10), (0, -5, 1.6), 38),    # section 03 continues from exactly here
]


def build_camera(coll):
    cam = bpy.data.objects.new("FT_CAMERA_VISIBILITY_V01", None)
    tgt = bpy.data.objects.new("FT_CAMERA_TARGET_V01", None)
    view = bpy.data.objects.new("FT_CAMERA_PREVIEW_V01", bpy.data.cameras.new("FT_CAMERA_PREVIEW_V01"))
    for o in (cam, tgt, view):
        coll.objects.link(o)
    view.parent = cam
    con = view.constraints.new("TRACK_TO")
    con.target, con.track_axis, con.up_axis = tgt, "TRACK_NEGATIVE_Z", "UP_Y"
    view.data.sensor_fit = "VERTICAL"
    view.data.clip_end = 2000
    for phase, (x, f, z), (tx, tf, tz), fov in SHOTS:
        frame = phase * PHASE
        cam.location, tgt.location = P(x, f, z), P(tx, tf, tz)
        cam.keyframe_insert("location", frame=frame)
        tgt.keyframe_insert("location", frame=frame)
        view.data.angle = math.radians(fov)
        view.data.keyframe_insert("lens", frame=frame)
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 0, 5 * PHASE
    for name, frame in (("DESCENT", 0), ("A_TRUCK_RUNNING", 1), ("B_BLACKOUT", 2), ("C_FLEETINDIA", 3), ("D_TRUCK_MARKED", 4)):
        sc.timeline_markers.new(name, frame=frame * PHASE)
    sc.camera = view
    return cam, tgt


def dress_blend(site):
    """Truck, lights and a second tile, for a usable .blend. None of this is exported."""
    truck = collection("FT_VEHICLE_TRUCK_V01")
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(site, "public/models/truck.glb"))
    for o in [o for o in bpy.data.objects if o not in before]:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        truck.objects.link(o)
        o.name = "FT_VEHICLE_TRUCK_V01_" + o.name
    light = collection("FT_LIGHTING_V01")
    for i, f in enumerate(range(-80, 201, 40)):
        l = bpy.data.lights.new(f"FT_LIGHT_LAMP_{i:02d}", "POINT")
        l.energy, l.color, l.shadow_soft_size = 1400, (1, 0.82, 0.6), 0.4
        o = bpy.data.objects.new(l.name, l)
        o.location = P(-6.6, f, 8)
        light.objects.link(o)
    for s in (-0.92, 0.92):
        l = bpy.data.lights.new("FT_LIGHT_HEADLAMP", "SPOT")
        l.energy, l.spot_size, l.spot_blend = 9000, 0.9, 1
        o = bpy.data.objects.new(l.name, l)
        o.location = P(s, 2.7, 0.95)
        o.rotation_euler = (P(s, 30, 0) - o.location).to_track_quat("-Z", "Y").to_euler()
        light.objects.link(o)
    sun = bpy.data.objects.new("FT_LIGHT_MOON", bpy.data.lights.new("FT_LIGHT_MOON", "SUN"))
    sun.data.energy, sun.data.color, sun.rotation_euler = 0.5, (0.6, 0.8, 1), (0.8, 0.3, 0)
    light.objects.link(sun)
    w = bpy.data.worlds.new("FT_WORLD_NIGHT")
    bpy.context.scene.world = w
    w.use_nodes = True
    next(n for n in w.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (0.004, 0.010, 0.022, 1)


def main():
    scene = reset()
    m = palette()
    env, fx, camc = (collection(n) for n in ("FT_ENVIRONMENT", "FT_EFFECTS", "FT_CAMERA"))
    paths = {k: bezier(v, 44) for k, v in RAMPS.items()}
    build_highway(env, m, paths)
    build_ground(env, m)
    tree, city = build_tree(env, m), build_city(env, m)
    signal = build_signal(fx, m)
    rig = build_camera(camc)

    raw, web = os.path.join(SITE, "assets-src/exports"), os.path.join(SITE, "public/models")
    D = bpy.data.objects
    home = {o: o.location.copy() for o in (tree, *signal)}
    scale = {o: o.scale.copy() for o in signal}
    for o in home:
        o.location = (0, 0, 0)
    for o in scale:
        o.scale = (1, 1, 1)
    report = {
        "FT_ENV_HIGHWAY_V01": export([D["FT_ENV_HIGHWAY_V01"], D["FT_ENV_BARRIER_V01"], D["FT_ENV_GROUND_V01"]], "FT_ENV_HIGHWAY_V01", raw, web),
        "FT_ENV_DRESSING_V01": export([tree, city], "FT_ENV_DRESSING_V01", raw, web),
        "FT_FX_GPS_SIGNAL_V01": export(signal, "FT_FX_GPS_SIGNAL_V01", raw, web, uv=True),
        "FT_CAMERA_VISIBILITY_V01": export(list(rig), "FT_CAMERA_VISIBILITY_V01", raw, web, animated=True),
    }
    for o, v in home.items():
        o.location = v
    for o, v in scale.items():
        o.scale = v
    write_json(os.path.join(raw, "FT_VISIBILITY_V01.report.json"), report)
    write_json(os.path.join(SITE, "src/components/3d/visibility.meta.json"), {
        "tile": TILE, "framesPerPhase": PHASE, "fps": scene.render.fps, "opposite": OPPOSITE,
        "fov": [[p, fov] for p, _, _, fov in SHOTS],
        "ramps": {k: [[round(x, 2), round(f, 2)] for x, f in v[::2]] for k, v in paths.items()},
    })
    for k, v in report.items():
        print("REPORT", k, v)
    dress_blend(SITE)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SITE, "assets-src/blend/FT_SCENE_VISIBILITY_V01.blend"), compress=True)
    if PREVIEW:
        scene.render.engine = "CYCLES"
        scene.cycles.samples, scene.cycles.use_denoising = 12, True
        scene.render.resolution_x, scene.render.resolution_y = 640, 360
        scene.view_settings.exposure = 1.2
        for phase in (1.0, 1.5, 2.0, 4.4):
            scene.frame_set(int(phase * PHASE))
            scene.render.filepath = os.path.join(SITE, f"assets-src/previews/FT_VISIBILITY_{phase:.1f}.png")
            bpy.ops.render.render(write_still=True)


main()
