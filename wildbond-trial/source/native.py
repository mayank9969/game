"""Rebuild editable Blender scenes from the authored trial surfaces and rigs."""
from pathlib import Path
import json, sys, struct, bpy
from mathutils import Vector

root = Path(__file__).resolve().parent.parent
subset = sys.argv[1:]
if '--' in subset:
    subset = subset[subset.index('--') + 1:]
report = {}
for glb in sorted((root / 'exports').glob('*/*.glb')):
    name = glb.stem
    if subset and name not in subset:
        continue
    dest = root / 'source' / glb.parent.stem / (name + '.blend')
    dest.parent.mkdir(exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start = 0
    scene.unit_settings.system = 'NONE'
    scene.view_settings.view_transform = 'Standard'
    bpy.ops.import_scene.gltf(filepath=str(glb),import_pack_images=True,disable_bone_shape=True)
    data = glb.read_bytes()
    index = json.loads(data[20:20+struct.unpack_from('<I', data, 12)[0]])
    for material in index['materials']:
        target = bpy.data.materials.get(material['name'])
        if target:
            target.diffuse_color = material.get('pbrMetallicRoughness',{}).get('baseColorFactor',[1,1,1,1])
    for action in bpy.data.actions:
        action.use_fake_user = True
    scene.frame_end = int(max([a.frame_range[1] for a in bpy.data.actions] or [90]))
    scene.frame_set(0)
    for obj in bpy.data.objects:
        if obj.type == 'ARMATURE':
            obj.data.display_type = 'STICK'
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != 'VIEW_3D':
                continue
            view = area.spaces.active
            view.overlay.show_floor = False
            view.overlay.show_extras = False
            view.shading.color_type = 'MATERIAL'
            view.shading.type = 'MATERIAL'
            view.region_3d.view_rotation = Vector((-0.507,1,-0.24 if name != 'sunmeadow' else -1.12)).to_track_quat('-Z','Y')
            view.region_3d.view_distance = 160 if name == 'sunmeadow' else (10 if name in ['cragjaw','riftwing','lumenhart'] else 6)
            view.region_3d.view_location = (0,0,1.3)
            if glb.parent.stem == 'environment' and name != 'sunmeadow':
                bounds = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type=='MESH' for c in o.bound_box]
                low = Vector(min(c[j] for c in bounds) for j in range(3))
                high = Vector(max(c[j] for c in bounds) for j in range(3))
                view.region_3d.view_location = (low + high) * .5
                view.region_3d.view_distance = max(high - low) * 1.65
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(dest),load_ui=False)
    objects = bpy.data.objects
    result = {
        'tool': 'Blender bpy ' + bpy.app.version_string,
        'reopened': True,
        'objects': len(objects),
        'meshObjects': sum(o.type == 'MESH' for o in objects),
        'joints': sum(len(a.bones) for a in bpy.data.armatures),
        'actions': [a.name for a in bpy.data.actions],
        'materials': len(bpy.data.materials),
    }
    assert result['meshObjects']
    if result['joints']:
        rig = next(o for o in objects if o.type == 'ARMATURE')
        body = next(o for o in objects if o.type == 'MESH' and o.find_armature())
        def coords(frame):
            bpy.context.scene.frame_set(frame)
            evaluated = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
            return [v.co.copy() for v in evaluated.data.vertices]
        delta = max((v-w).length for v,w in zip(coords(0),coords(9)))
        result['activeAction'] = rig.animation_data.action.name
        result['maxVertexDeltaFrames0_9'] = round(delta, 5)
        assert delta > 0.001
        assert len(result['actions']) > 0
    print(name, result, flush=True)
    report[name] = result
if report:
    path = root / 'source' / 'native-checks.json'
    previous = json.loads(path.read_text()) if path.is_file() else {}
    path.write_text(json.dumps({**previous, **report},indent=2)+'\n')