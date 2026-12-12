# Wildbond Island — asset and animation trial

A stylized creature-collection asset trial with ten GLB creature models, three animated pilots, a Sunmeadow island, and a React/Three.js browser review scene.

This branch contains the project supplied in the two `wildbond-island-asset-trial` ZIPs. Their file contents were identical; one copy was imported.

## Review the assets

![Creature lineup](wildbond-trial/previews/lineup.jpg)

![Sunmeadow island](wildbond-trial/previews/island.jpg)

The ten creatures are Mosskip, Pebblip, Cindlet, Cragjaw, Riftwing, Lumenhart, Rinsecoon, Kettlecrow, Red Panda, and Roninlynx. The Mosskip, Cindlet, and Riftwing GLBs each contain a skin and ten animation entries. The other seven are static model-review assets.

## Open the standalone review scene

From the repository root, run:

```sh
python -m http.server 8090 --bind 127.0.0.1
```

Then open [the local asset viewer](http://127.0.0.1:8090/wildbond-trial/demo/).

The supplied React/Vite source project can also be opened with:

```sh
npm ci
npm run dev
```

Dependency installation and viewer execution were not performed as part of this repository import.

## Files

- [Original trial README](wildbond-trial/README.md)
- [Original verification and handoff](wildbond-trial/STATUS.md)
- [Asset manifest](wildbond-trial/manifest.json)
- [Animation cues](wildbond-trial/animation-cues.json)
- [Creature GLBs](wildbond-trial/exports/creatures/)
- [Environment and prop GLBs](wildbond-trial/exports/environment/)
- [Procedural authoring source](wildbond-trial/source/)
- [Import observations](IMPORT-NOTES.md)

## Important delivery gaps

The supplied README/manifest reference native Blender `.blend` files, but neither ZIP contains those files. Procedural authoring scripts and GLB exports are present. Recover or regenerate the native sources before relying on this repository as a complete native-source handoff.

No Roblox place file or Luau implementation is included. The browser scene and GLBs have not been verified in Roblox Studio during this import. Import scale, materials, animation playback, collisions, and device performance remain to be checked.
