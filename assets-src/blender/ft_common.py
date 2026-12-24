"""Shared Blender helpers for FleetIndia assets.

Coordinates: `f` is the driving direction. It is Blender -Y and becomes +Z in three.js; x and up are unchanged.
"""
import json
import math
import os

import bmesh
import bpy
from mathutils import Vector


def P(x, f, z=0.0):
    return Vector((x, -f, z))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24
    return bpy.context.scene


def collection(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def material(name, color, metal=0.0, rough=0.6, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = emit
    return m


class Builder:
    """Collects geometry into one mesh with several materials (one draw call per material)."""

    def __init__(self, name, coll):
        self.name, self.coll, self.bm, self.mats = name, coll, bmesh.new(), []

    def slot(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def face(self, pts, mat, smooth=False):
        f = self.bm.faces.new([self.bm.verts.new(p) for p in pts])
        f.material_index, f.smooth = self.slot(mat), smooth
        return f

    def sweep(self, path, profile, mat, close=False, smooth=False):
        """Extrude a [(offset, height)] profile along an [(x, f)] path. Offsets are to the +x side when driving +f."""
        rings = []
        for i, (x, f) in enumerate(path):
            a, b = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
            d = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
            nx, nf = (b[1] - a[1]) / d, -(b[0] - a[0]) / d
            rings.append([self.bm.verts.new(P(x + nx * o, f + nf * o, h)) for o, h in profile])
        k = self.slot(mat)
        n = len(profile)
        for r0, r1 in zip(rings, rings[1:]):
            for i in range(n if close else n - 1):
                j = (i + 1) % n
                face = self.bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
                face.material_index, face.smooth = k, smooth

    def box(self, c, size, mat):
        x, f, z = c
        a, b, h = (s / 2 for s in size)
        v = [P(x + sx * a, f + sf * b, z + sz * h) for sx in (-1, 1) for sf in (-1, 1) for sz in (-1, 1)]
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (1, 5, 7, 3)):  # no underside
            self.face([v[i] for i in q], mat)

    def done(self, recalc=False, up=False):
        if recalc:
            bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        self.bm.normal_update()
        if up:  # flat surfaces must face the sky
            bmesh.ops.reverse_faces(self.bm, faces=[f for f in self.bm.faces if f.normal.z < -0.5])
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        ob = bpy.data.objects.new(self.name, me)
        self.coll.objects.link(ob)
        return ob


def bezier(pts, n=40):
    """Points on a Bezier of any degree, as (x, f)."""
    out = []
    for i in range(n + 1):
        t, q = i / n, [tuple(p) for p in pts]
        while len(q) > 1:
            q = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for a, b in zip(q, q[1:])]
        out.append(q[0])
    return out


def triangles(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons) if ob.type == "MESH" else 0


def export(objects, name, raw_dir, web_dir, uv=False, animated=False):
    """Uncompressed source export plus a Draco web build, and a re-import check of both."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    common = dict(export_format="GLB", use_selection=True, export_yup=True, export_apply=True, export_texcoords=uv,
                  export_cameras=False, export_lights=False, export_animations=animated)
    if animated:
        common.update(export_animation_mode="SCENE", export_force_sampling=True)
    raw, web = os.path.join(raw_dir, f"{name}.glb"), os.path.join(web_dir, f"{name}.glb")
    bpy.ops.export_scene.gltf(filepath=raw, **common)
    bpy.ops.export_scene.gltf(filepath=web, export_draco_mesh_compression_enable=not animated,
                              **({} if animated else dict(export_draco_mesh_compression_level=6)), **common)
    stats = {"objects": [o.name for o in objects], "triangles": sum(map(triangles, objects)),
             "source_bytes": os.path.getsize(raw), "web_bytes": os.path.getsize(web)}
    for path in (raw, web):  # an export only counts once it loads back intact
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=path)
        new = [o for o in bpy.data.objects if o not in before]
        got = sum(map(triangles, new))
        # Draco welding may drop a handful of zero-area triangles, never more
        assert abs(got - stats["triangles"]) <= max(4, stats["triangles"] * 0.01), (path, got, stats["triangles"])
        size = [max((o.matrix_world @ Vector(c))[i] for o in new if o.type == "MESH" for c in o.bound_box)
                - min((o.matrix_world @ Vector(c))[i] for o in new if o.type == "MESH" for c in o.bound_box) for i in range(3)] if got else [0, 0, 0]
        stats["size_m"] = [round(v, 2) for v in size]
        for o in new:
            bpy.data.objects.remove(o, do_unlink=True)
    return stats


def write_json(path, data):
    with open(path, "w") as fh:
        json.dump(data, fh, indent=1)
