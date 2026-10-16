"""
Turns the palette texture of an imported mesh into per corner colors, in linear space.
"""
import numpy as np


def to_linear(value):
    return np.where(value <= 0.04045, value / 12.92, ((value + 0.055) / 1.055) ** 2.4)


def material_color(material):
    if material and material.use_nodes:
        for node in material.node_tree.nodes:
            if node.type == 'BSDF_PRINCIPLED':
                return np.array(node.inputs['Base Color'].default_value)
    return np.array([0.6, 0.6, 0.6, 1.0])


def texture_of(material):
    if material and material.use_nodes:
        for node in material.node_tree.nodes:
            if node.type == 'TEX_IMAGE' and node.image:
                return node.image
    return None


def baked_colors(mesh):
    count = len(mesh.loops)
    colors = np.tile(material_color(mesh.materials[0] if mesh.materials else None), (count, 1))
    layer = mesh.uv_layers.active
    if layer is None:
        return colors
    uv = np.empty(count * 2, dtype=np.float32)
    layer.data.foreach_get('uv', uv)
    uv = uv.reshape(count, 2)
    slot_of_loop = np.zeros(count, dtype=int)
    for polygon in mesh.polygons:
        slot_of_loop[polygon.loop_start:polygon.loop_start + polygon.loop_total] = polygon.material_index
    for slot, material in enumerate(mesh.materials):
        loops = slot_of_loop == slot
        image = texture_of(material)
        if image is None:
            colors[loops] = material_color(material)
            continue
        width, height = image.size
        pixels = np.empty(width * height * 4, dtype=np.float32)
        image.pixels.foreach_get(pixels)
        pixels = pixels.reshape(height, width, 4)
        x = np.clip((uv[loops, 0] * width).astype(int), 0, width - 1)
        y = np.clip((uv[loops, 1] * height).astype(int), 0, height - 1)
        sample = pixels[y, x].copy()
        sample[:, :3] = to_linear(sample[:, :3])
        colors[loops] = sample
    return colors
