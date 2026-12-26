"""The En Vaahan logo as a flat label for 3D models (drawn by scripts/build-logo.py and scripts/logo-png.mjs)."""
import os

import bpy

BRAND = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../brand")


def label(name, picture, width, matrix, scene):
    """A see-through picture of the logo, `width` metres wide, centred on the origin of `matrix` and facing its +Z."""
    img = bpy.data.images.load(os.path.join(BRAND, picture), check_existing=True)
    h = width * img.size[1] / img.size[0]
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-width / 2, -h / 2, 0), (width / 2, -h / 2, 0), (width / 2, h / 2, 0), (-width / 2, h / 2, 0)], [], [(0, 1, 2, 3)])
    layer = me.uv_layers.new(name="UVMap")
    for loop, uv in zip(me.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        layer.data[loop.index].uv = uv
    m = bpy.data.materials.get("logo_" + picture) or bpy.data.materials.new("logo_" + picture)
    if not m.get("done"):
        m.use_nodes, m["done"] = True, True
        m.surface_render_method = "BLENDED"
        b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = img
        m.node_tree.links.new(t.outputs["Color"], b.inputs["Base Color"])
        m.node_tree.links.new(t.outputs["Alpha"], b.inputs["Alpha"])
        b.inputs["Roughness"].default_value = 0.45
    me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    ob.matrix_world = matrix
    scene.collection.objects.link(ob)
    return ob
