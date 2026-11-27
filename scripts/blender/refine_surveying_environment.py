import argparse
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Vector


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_INPUT = PROJECT_ROOT / "frontend/public/models/surveying/surveying_environment.glb"
DEFAULT_OUTPUT = PROJECT_ROOT / "frontend/public/models/surveying/surveying_environment_refined.glb"
FOLIAGE_MATERIALS = {"Leaf_A", "Leaf_B", "Leaf_C", "Leaf_Conifer"}
PILE_MATERIALS = {"Pile_Gravel", "Pile_Sand", "Pile_Soil"}


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    return parser.parse_args(argv)


def separate_material_faces(source, material_names, object_name):
    material_indices = {
        index
        for index, material in enumerate(source.data.materials)
        if material and material.name in material_names
    }
    if not material_indices:
        raise RuntimeError(f"No matching materials found for {object_name}")

    bpy.ops.object.select_all(action="DESELECT")
    source.select_set(True)
    bpy.context.view_layer.objects.active = source
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_mode(type="FACE")
    mesh = bmesh.from_edit_mesh(source.data)
    for face in mesh.faces:
        face.select = face.material_index in material_indices
    mesh.select_flush_mode()
    bmesh.update_edit_mesh(source.data)

    existing = set(bpy.context.scene.objects)
    bpy.ops.mesh.separate(type="SELECTED")
    bpy.ops.object.mode_set(mode="OBJECT")
    separated = [
        obj
        for obj in bpy.context.scene.objects
        if obj not in existing and obj.type == "MESH"
    ]
    if len(separated) != 1:
        raise RuntimeError(f"Expected one separated mesh for {object_name}, found {len(separated)}")
    separated[0].name = object_name
    return separated[0]


def apply_subdivision(obj, levels):
    modifier = obj.modifiers.new(name="NatureDetailSubdivision", type="SUBSURF")
    modifier.levels = levels
    modifier.render_levels = levels
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=modifier.name)


def smooth_mesh(obj):
    for polygon in obj.data.polygons:
        polygon.use_smooth = True


def create_clast_material(name, color):
    material = bpy.data.materials.new(name=name)
    material.diffuse_color = (*color, 1.0)
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1.0)
    shader.inputs["Roughness"].default_value = 0.9
    return material


def add_stockpile_surface_clasts(environment):
    mesh = environment.data
    depsgraph = bpy.context.evaluated_depsgraph_get()
    rng = random.Random(87431)
    base = bmesh.new()
    bmesh.ops.create_icosphere(base, subdivisions=2, radius=1.0)
    base.verts.ensure_lookup_table()
    base.verts.index_update()
    base_vertices = [vertex.co.copy() for vertex in base.verts]
    base_faces = [[vertex.index for vertex in face.verts] for face in base.faces]
    base.free()

    material_specs = {
        "Pile_Gravel": ((0.31, 0.32, 0.30), 50),
        "Pile_Sand": ((0.55, 0.40, 0.23), 36),
        "Pile_Soil": ((0.24, 0.15, 0.10), 38),
    }
    all_vertices = []
    all_faces = []
    face_material_indices = []
    materials = []
    inverse = environment.matrix_world.inverted()
    normal_matrix = environment.matrix_world.to_3x3().inverted().transposed()

    for material_index, source_material in enumerate(mesh.materials):
        if not source_material or source_material.name not in material_specs:
            continue

        material_name = source_material.name
        base_color, target_count = material_specs[material_name]
        face_indices = [
            polygon.index
            for polygon in mesh.polygons
            if polygon.material_index == material_index
        ]
        vertex_indices = {vertex for face_index in face_indices for vertex in mesh.polygons[face_index].vertices}
        coordinates = [environment.matrix_world @ mesh.vertices[index].co for index in vertex_indices]
        min_x = min(point.x for point in coordinates)
        max_x = max(point.x for point in coordinates)
        min_y = min(point.y for point in coordinates)
        max_y = max(point.y for point in coordinates)

        variant_colors = [
            tuple(min(1.0, channel * scale) for channel in base_color)
            for scale in (0.78, 1.0, 1.2)
        ]
        material_start = len(materials)
        for variant_index, color in enumerate(variant_colors):
            materials.append(create_clast_material(f"{material_name}_Clast_{variant_index}", color))

        accepted = 0
        attempts = 0
        while accepted < target_count and attempts < target_count * 80:
            attempts += 1
            x = rng.uniform(min_x, max_x)
            y = rng.uniform(min_y, max_y)
            ray_origin = Vector((x, y, 24.0))
            local_origin = inverse @ ray_origin
            local_direction = (inverse.to_3x3() @ Vector((0.0, 0.0, -1.0))).normalized()
            hit, local_position, local_normal, polygon_index = environment.ray_cast(
                local_origin,
                local_direction,
                distance=60.0,
                depsgraph=depsgraph,
            )
            if not hit or polygon_index < 0:
                continue
            hit_material = mesh.materials[mesh.polygons[polygon_index].material_index]
            if not hit_material or hit_material.name != material_name:
                continue

            world_normal = (normal_matrix @ local_normal).normalized()
            if world_normal.z < 0.42:
                continue

            position = environment.matrix_world @ local_position
            radius = rng.uniform(0.026, 0.065)
            yaw = rng.uniform(0.0, 6.283185307179586)
            rotation = Euler((0.0, 0.0, yaw), "XYZ").to_matrix()
            shape = Vector((rng.uniform(0.78, 1.22), rng.uniform(0.62, 1.0), rng.uniform(0.48, 0.82)))
            center = position + world_normal * radius * 0.25
            offset = len(all_vertices)
            for vertex in base_vertices:
                local = Vector((vertex.x * shape.x, vertex.y * shape.y, vertex.z * shape.z)) * radius
                point = center + rotation @ local
                all_vertices.append(tuple(point))
            all_faces.extend([[offset + index for index in face] for face in base_faces])
            variant_index = rng.randrange(3)
            face_material_indices.extend([material_start + variant_index] * len(base_faces))
            accepted += 1

        print(f"[CLASTS] {material_name}: {accepted}/{target_count} surface stones")

    if not all_faces:
        raise RuntimeError("No stockpile surface stones were generated")

    clast_mesh = bpy.data.meshes.new("Surveying_Stockpile_Clasts_Mesh")
    clast_mesh.from_pydata(all_vertices, [], all_faces)
    clast_mesh.materials.clear()
    for material in materials:
        clast_mesh.materials.append(material)
    for polygon, material_index in zip(clast_mesh.polygons, face_material_indices):
        polygon.material_index = material_index
        polygon.use_smooth = True
    clast_mesh.update()
    clast_object = bpy.data.objects.new("Surveying_Stockpile_Clasts", clast_mesh)
    bpy.context.scene.collection.objects.link(clast_object)


def refine_environment(input_path, output_path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(input_path))

    environments = [
        obj
        for obj in bpy.context.scene.objects
        if obj.type == "MESH"
        and {material.name for material in obj.data.materials if material}
        & (FOLIAGE_MATERIALS | PILE_MATERIALS | {"Tree_Bark"})
    ]
    if len(environments) != 1:
        raise RuntimeError(f"Expected one combined surveying environment mesh, found {len(environments)}")

    environment = environments[0]
    add_stockpile_surface_clasts(environment)
    trunks = separate_material_faces(environment, {"Tree_Bark"}, "Surveying_Tree_Trunks")
    foliage = separate_material_faces(environment, FOLIAGE_MATERIALS, "Surveying_Foliage")

    smooth_mesh(trunks)
    apply_subdivision(foliage, 1)
    smooth_mesh(foliage)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="SELECT")
    bpy.context.view_layer.objects.active = environment
    bpy.ops.export_scene.gltf(
        filepath=str(output_path),
        export_format="GLB",
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
    )

    print(f"[SURVEYING NATURE REFINED] {output_path}")
    for obj in (trunks, foliage):
        print(f"[MESH] {obj.name}: {len(obj.data.vertices)} vertices, {len(obj.data.polygons)} faces")


def main():
    args = parse_args()
    if not args.input.is_file():
        raise FileNotFoundError(args.input)
    refine_environment(args.input, args.output)


if __name__ == "__main__":
    main()
