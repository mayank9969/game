# Wildbond Island: Sunmeadow

An original asset and motion trial, not a published game. This folder contains ten editable character designs, three custom animation rigs, one compact island, a Field Capsule, a 5-unit scale mannequin and a local browser review tool. No account, paid services, asset IDs, game save or internet connection is needed to review the built scene.

## Open locally

Keep the folder together. In a terminal **inside `wildbond-trial/`**, run `python3 -m http.server 8090 --bind 127.0.0.1` (Windows: `py -m http.server 8090 --bind 127.0.0.1`). Open **http://127.0.0.1:8090/demo/** in a WebGL 2 browser. Stop the local server with Ctrl+C. Do not double-click the HTML on disk: browsers generally restrict local binary fetches. The compiled viewer loads `../exports/` and `../previews/portraits/` from this same folder.

## Controls

- **Inspect:** choose a portrait, use the arrows, or press Left/Right. Drag to orbit, scroll/pinch to zoom. `1` front, `2` side, `3` back. The orbit button also has a turntable and step zoom. The person button stands the same 5-unit reference beside each creature. The sun switches to neutral light. The circular arrow resets the view.
- **Animation pilots:** use the Idle selector for all ten real GLB clips, speed and replay. The adjacent button or Space pauses. Static models have no motion selector. Height in the scale view is the bind-mesh Y extent, not necessarily the design landmark (e.g. shoulder or span).
- **Explore:** move with WASD, arrows or the touch stick. Hold Shift to run. Drag to look, scroll/pinch for camera distance. The location pin offers jumps including dock, camp, inspection garden, bridge, grass, clearing and gate. From camp, turn left for the garden or follow the trail forward across the bridge. `E` at the garden inspects; elsewhere it stages an encounter. Enter the grass with a companion for automatic encounter. The three pilots are selectable; the wild target swaps automatically to prevent a duplicate if necessary.
- **Demos:** the two selectors set ally and wild pilot. Click Encounter, Attack, Hit, Guard, Tired, Capture success, Capture failure, Send out, Recall or Heal / Level-up. Skip resolves a sequence. `R` or Reset demo cancels it, clears effects and restores the active mode. Change to Explore to walk again. The project has no real capture inventory or battle stats.
- **Top right:** sound, files, help. Short synthesized cues use Web Audio after a user gesture. The full archive link is only on the host page, not in its own extracted local copy.

## File map

| Directory | Contents |
| --- | --- |
| `source/creatures/` | One native Blender file per design, including pilot armatures, weights and actions |
| `source/environment/` | Island plus editable prop scenes |
| `source/*.mjs`, `source/native.py` | Parametric surface authorship, rigs, motions, export, scene assembly, printing and tests |
| `exports/creatures/` | One glTF 2.0 binary per creature. The viewer loads these, not screenshots |
| `exports/environment/` | `sunmeadow.glb`, standalone reusable props, hinged `field_capsule.glb`, `scale_figure.glb` |
| `animations/<id>/` | One self-contained rig + one take per GLB and `clips.json` with timing. The main pilot GLB includes all ten takes |
| `demo/` | Compiled local viewer, React/TypeScript and CSS source, navigation data |
| `previews/` | Rendered contact print, pilot closeups, gameplay camera and portraits |

`manifest.json` is measured from the actual binaries. `source/export-checks.json` records dimensions, triangles, sampled motion and checksums. `source/native-checks.json` records native reopen results. `animation-cues.json` describes the viewer timeline. See `STATUS.md` for the verification boundary.

## Editable files

Use Blender 4.5 LTS or a compatible newer version. Open `source/creatures/mosskip.blend` with File > Open. Use Material Preview for the embedded material factors and vertex pigment. Select the mesh and use Edit Mode for vertices, or the armature and Pose Mode for joints. In the Dope Sheet switch to Action Editor and choose the named action. Each clip starts at frame 0 and uses 30 fps. Set End to the `end` value in `animations/<id>/clips.json` for the chosen action. When making a looping playback range omit its duplicate final frame. The NLA tracks created by glTF import store the other takes; avoid playing several tracks together. The active pilot action is idle. Static sources have no rig and no action. The mannequin and the device are separate prop rigs.

For procedural changes, use `source/<id>.mjs`, `source/motion.mjs`, `source/props.mjs` and `source/island.mjs`. See `source/NOTES.md` for the exact tools, rebuild commands, and test scripts. This was a programmatic modeling, export and rendering workflow, not manual modeling in a desktop application. Node.js, Three.js, three-mesh-bvh, glTF Transform, Khronos glTF Validator, Blender's real `bpy` module, React, TypeScript, Vite, Tailwind, Playwright, Chromium with WebGL 2 and Pillow were used. Shipped font, icon and framework notices are in `demo/licenses/`.

## Coordinates and materials

- Right-handed GLB, +Y up, nose along +Z. The Blender importer maps this to +Z up and the nose toward -Y. Origin at (0,0,0) below the creature. Riftwing has a built-in hover offset; do not add its full mesh height again. Skeleton root is `root`, unweighted, with body joints below. One design unit targets one Roblox stud, **not a verified conversion**. Measure against the 4.995-unit scale figure.
- Dimensions in the manifest are rest geometry bounds `[X, Y, Z]`, not animated bounds. Cragjaw, Red Panda and Roninlynx were designed by shoulder height rather than overall height. Crest, ears and tail can extend past it. Riftwing's target is spread width, not height. The lineup is individually framed; use Avatar scale for a common reference.
- Named glTF metallic/roughness materials, colored emission accents and embedded `COLOR_0` for short-distance occlusion and some surface pigment. No external image textures. Colors in `manifest.json` are linear RGBA factors; leave vertex colors enabled or painted features, including tail rings and wings, will be lost. One authored glTF mesh can have several material primitives, each of which Studio may turn into a MeshPart. The terrain and water are split into closed sections. The viewer batches repeated prop instances and adds its own lights, depth of field, contact shading and restrained movement. The island export is geometry, not a physics or scripting package.

## Playback contract

The master files are `exports/creatures/{mosskip,cindlet,riftwing}.glb`. Each has a custom weighted non-humanoid armature. Names are `<id>_<suffix>` and tracks use local bone transforms sampled at 30 fps, with a stationary root. Drive travel speed, world facing, banking on turns, follower spacing and throw trajectories separately. Idle and travel are the only looping creature clips. For actions, play once, then return to idle, or hold the last pose for tired. The viewer uses one live actor per pilot and never copies a follower into combat. Effects and UI do not count as motions.

| Suffix | Seconds | Playback |
| --- | ---: | --- |
| `idle` | 3.2 | loop |
| `travel` | 0.8; Riftwing 1.0 | loop, in place |
| `alert` | 0.6 | once |
| `entrance` | 1.2 | once |
| `attack` | 0.867 | once |
| `hit` | 0.4 | once |
| `guard` | 1.2 | entry, hold, release |
| `tired` | 1.067 | hold exhausted pose |
| `resistance` | 0.6 | once before draw-in |
| `happy` | 1.267 | reveal or recovery |

The capsule uses `field_capsule_open` and `field_capsule_close` (0.4 s each, sample and hold the endpoint). The scale figure's `scale_figure_walk` loops. The encounter lasts 4 s, capture failure 4.9 s and success 5.5 s, allowing the happy take to finish. Skip resolves the current outcome; reset discards it. These are review states, not ownership or XP data.

## Remaining Roblox steps

Studio was unavailable in the Linux workspace. No `.rbxl` or `.rbxlx` is included. **None of the following has been verified in Studio.** Work only in a separate, unpublished local test place.

1. In Studio open a new baseplate. Save locally as `Wildbond_Sunmeadow_Trial.rbxl` outside existing games. Remove the default baseplate before the island test. Keep a rollback copy. Do not purchase, publish or upload anything.
2. Use File > Import. First select **`animations/mosskip/mosskip_idle.glb`**, not the multi-clip browser master. In File General disable **Upload to Roblox** (normally on), leave Add to Workspace and Import Only As Model on, Set Pivot to Scene Origin on, Keep Zero Influence Bones on, Uses Cage off. Rig Type **Custom**, not R15. Turn off UGC validation. Keep Merge Meshes off, Ignore Vertex Colors off. Choose Scale Unit **Studs** and World Up **Top**. Start with World Forward **Front** and check the nose, since the source faces +Z and a Roblox CFrame normally looks toward -Z. If reversed, apply a single 180-degree Y rotation at the model wrapper, never to the individual skinned parts. Record and reuse this setting for creatures.
3. Check the preview for missing bones, warnings, normals and color. Import `exports/environment/scale_figure.glb` with the same rig/unit options. Compare the imported extent using `Model:GetExtentsSize()` or Studio's dimension readout. The figure should be about 5 studs, Mosskip about 2.58 including the leaf. If the figure reads H, use one uniform factor `5/H` on the assembled models (or fix the common import scale), then remeasure. Do not scale individual bones. Confirm the ground pivot and face direction before continuing.
4. Inspect the imported MeshParts and Bones in Explorer. Keep one non-humanoid `AnimationController` with an `Animator` under the assembled rig if the importer has not supplied it. For local tests, open the Avatar tab's Animation/Clip Editor on that rig and scrub the imported take. Check the leaf at 0, 0.8, 1.6, 2.4 and 3.2 seconds. If Studio only accepts FBX in **Import > From File**, open the corresponding single-clip GLB in a clean Blender scene, select its mesh and armature, set frame 0 to that clip's End and export FBX with Selected Objects, Mesh and Armature, Add Leaf Bones off, Bake Animation on, NLA Strips and All Actions off, Sampling Rate 1, Simplify 0. Import that take on the same rig. Confirm joint names, timing and skin deformation; do not publish. This FBX fallback is a proposed Studio step, not a delivered or tested FBX.
5. Repeat with each file in `animations/<pilot>/`. Use only one take per Studio import. Check the two loop seams and set loop playback accordingly. Confirm eye scale channels and limb translations are supported; replace with a rotation-based blink or rebake if the importer drops those channels. For the capsule, import its GLB as a Custom rig; if necessary isolate the two actions using the above Blender one-take method. Check that the hinged shutters rotate around their side pivots. The other seven creature GLBs use No Rig.
6. Import `exports/environment/sunmeadow.glb` separately as a static, anchored model with scene position, vertex colors and unmerged primitives preserved. Do not also place all standalone props over the instances already there. If Studio's scene or object budget is exceeded, split the linked island source in Blender by node group or region with transforms kept. Build simple anchored collision proxies for terrain, dock, bridge and blockers; disable collisions for grass, water, trim, companions and sky. Check the south dock, camp, route across the bridge, grass, clearing and closed gate. No Studio physics data is encoded in glTF.
7. Reimplement the temporary camera, locomotion and state timing from `demo/engine.ts`, `demo/walk.ts`, `demo/battle.ts`, `demo/navigation.json` and `animation-cues.json` in that local place if a native trial is required. Browser scripts are not Luau. Verify both capture outcomes, visibility, reset and follow on device. Do not invent animation IDs. Record any permissions or publishing requirement as a blocker before proceeding.

Importer settings and geometry guidance: [Studio Importer](https://create.roblox.com/docs/studio/importer) and [General specifications](https://create.roblox.com/docs/art/modeling/specifications). Tool references: [glTF Transform](https://gltf-transform.dev/), [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html), [Blender glTF](https://docs.blender.org/manual/en/4.5/addons/import_export/scene_gltf2.html).