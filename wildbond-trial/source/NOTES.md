# Working with the source

The modeling source is the set of parametric surface definitions, skeletal bindings, curves and assembly rules in this directory. The native meshes are editable Blender scenes made by importing those GLBs programmatically with the Blender 4.5.6 LTS Python module. They are not placeholder files. Manual `.blend` changes do not round-trip back into the parameter files. Work on a copy, because regeneration overwrites outputs with the same names.

## Editing

`sculpt.mjs` builds oriented closed rings, superellipses, profiled coats and tapered shapes with transported section frames. A local XZ contour in `loft` is `[height, half width, half depth, z, x]`. A `sweep` section is `[x, y, z, width radius, depth radius, roll degrees]`. `stamp` contours are wrapped over a support surface. `features.mjs` holds shared eyes, markings, legs and paws. Each creature's ID names its individual module. Bindings are named joints or normalized local weight maps. `motion.mjs` contains the rig-specific profiles, key poses and sole contact correction; `export.mjs` constructs the binary, calculates normals and short-range ray-occlusion color, and groups primitives by material. `build.mjs` produces both the master GLBs and self-contained one-animation variants.

`land.mjs` provides height, route, grass and water sampling to both the generator and viewer. `props.mjs`, `garden.mjs`, `terrain.mjs` and `island.mjs` author the island and the props. Sunmeadow reuses mesh references at 1,673 placements. Its roughly 224 x 182 land envelope is surrounded by sea and sky geometry. Do not scale the entire ocean to 220 studs. `demo/navigation.json` records sampled obstacles. Reusable prop coordinates are local, with the bridge deck and dock surface above the baseline, and structural supports extending below it.

## Optional regeneration

The built viewer and `.blend` files do not require a Node install. For regeneration the tested environment was Linux x64, Node 20.20.2 and Python 3.11. Use a disposable copy. From inside the trial, install only the dependencies you need, using npm in a local development directory. A Python virtual environment is recommended. The browser automation scripts use Linux Chromium and require its system libraries, including NSS. The native script requires the runtime libraries of `bpy`, including OpenGL and X client libraries. They require no desktop GUI.

```sh
npm install --no-save three@0.180.0 three-mesh-bvh@0.9.2 @gltf-transform/core@4.3.0 gltf-validator@2.0.0-dev.3.10 react@19.2.6 react-dom@19.2.6 vite@7.3.7 @vitejs/plugin-react@5.1.1 tailwindcss@4.1.17 @tailwindcss/vite@4.1.17 vite-plugin-singlefile@2.3.0 lucide-react@1.91.0 @fontsource-variable/nunito@5.3.1 @fontsource-variable/fredoka@5.3.1 playwright-core@1.56.1 @sparticuz/chromium@141.0.0
python3 -m pip install bpy==4.5.6 numpy==1.26.4
node source/build.mjs
node source/island.mjs
python3 source/native.py
node source/inspect.mjs
node source/portraits.mjs
node source/previews.mjs
node source/test-viewer.mjs
node source/bundle.mjs
node source/check-delivery.mjs
```

`node source/build.mjs mosskip` and `python3 source/native.py mosskip` restrict the build to an ID. Node 20+ is required. Use `node source/bundle.mjs` after any viewer or manifest changes. For interactive development use `npx vite --host 127.0.0.1` in the trial directory and open `/demo/viewer.html`. For the delivered build use only the local server instructions in the main README. `demo/index.html` is the compiled file, not the handwritten source. The outer workspace's React `App` mounts `demo/Trial.tsx`; its static `/files` mirror is outside the portable demo. `source/studio.html`, `source/lineup.html` and `demo/viewer.html` are build inputs. Intermediate frames go to `.tools/`. `source/poses.mjs`, `screen.mjs` and `stills.mjs` are supplementary review scripts. The optional `contact.py` uses Pillow 11.3.

## Interpreting checks

The source checks are reopening and evaluation tests, not a Blender GUI playblast. GLB checks use glTF Validator, NodeIO and Three.js independently. `inspect.mjs` counts indexed triangles, checks two uses per edge within a primitive, checks for root weights and compares measured poses between the master and single-take binaries. Two uses of an edge does not establish absence of all self-intersection. The clips do not animate camera, world actor or effects. Rigid detail groups and overlapping anatomical shells are intentional. `test-viewer.mjs` uses deterministic simulation deltas in a WebGL 2 browser. `check-delivery.mjs` serves a directory on loopback, uses the real render clock, and checks compiled entry points and links. No result is a Studio compatibility certification.