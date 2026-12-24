/// <reference types="vite/client" />
import JSZip from "jszip";
import { SHOTS } from "./timeline";
import { FPS, TOTAL_FRAMES, OUT_W, OUT_H, PREVIEW_W, PREVIEW_H } from "./director";

const files = import.meta.glob(["/src/**/*.{ts,tsx,css}", "/index.html", "/package.json", "/vite.config.ts", "/tsconfig.json"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;

export function timelineJSON() {
  return {
    title: "Episode 05 — The Children Who Disappear",
    fps: FPS,
    totalFrames: TOTAL_FRAMES,
    duration: "1:59",
    output: { width: OUT_W, height: OUT_H, aspect: "9:16" },
    preview: { width: PREVIEW_W, height: PREVIEW_H },
    audio: "none (silent: no voice, speech, music, subtitles or on-screen text)",
    shots: SHOTS.map((s) => ({ id: s.id, name: s.name, set: s.set, light: s.light, start: s.t0, end: s.t1, startFrame: Math.round(s.t0 * FPS), endFrame: Math.min(TOTAL_FRAMES, Math.round(s.t1 * FPS)), beat: s.beat })),
  };
}

const README = `# Episode 05 — "The Children Who Disappear" (silent 3D animation)

Editable React + Three.js project. The whole film is a pure function of the frame number:
\`director.renderFrame(n)\` (n = 0..${TOTAL_FRAMES - 1}) produces the exact image for that frame.

## Run
    npm install
    npm run dev        # playable preview, frame scrubber, review checkpoints
    npm run build

URL parameters (for headless frame rendering): \`/?frame=1234&w=1440\` renders one frame at 1440x2560
(\`window.__renderFrame(n, width)\` is also exposed).

## Format
- ${FPS} fps, ${TOTAL_FRAMES} frames (1:59.00), 9:16 vertical
- Master output ${OUT_W}x${OUT_H}; review preview ${PREVIEW_W}x${PREVIEW_H}
- Silent: no voices, speech, music, subtitles or on-screen text. Dialogue from the script is only used as acting cues.

## Layout
- src/engine/rig.ts       blocky character rig (connected neck, 2-bone IK limbs, eye direction, face acting, red mark, mask, pendant)
- src/engine/world.ts     sets: bedroom + roof + garden + town fence, hall + stairs + cupboard (outside bolt), school courtyard, memory street
- src/engine/props.ts     biscuit packet, shoe, keys, chain, bottles, star bandage, torn sleeve, effects
- src/engine/timeline.ts  shot list + character / camera choreography (edit the numbers to re-block any beat)
- src/engine/director.ts  deterministic frame renderer, lighting presets (warm afternoon, blue night, pale sunrise)
- src/engine/exporter.ts  source ZIP / timeline.json / PNG / WebM export
- timeline.json           shot list with frame ranges

## Continuity
Leo navy sweater - Bunty mustard sweater with biscuit packet - Mom maroon cardigan - Dad grey sweater.
Maya (the Seeker) wears the yellow star pendant that matches the scratched family photograph and the bicycle memory.
The red wrist mark is always Bunty's right wrist. Bedroom: bed on the left wall, window on the back wall (screen-right of bed),
door in the front wall; the town fence lies straight out of the window (-Z).
`;

export async function buildSourceZip(): Promise<Blob> {
  const zip = new JSZip();
  const root = zip.folder("episode05-source")!;
  for (const [path, content] of Object.entries(files)) root.file(path.replace(/^\//, ""), content);
  root.file("README.md", README);
  root.file("timeline.json", JSON.stringify(timelineJSON(), null, 2));
  root.file(
    "tools/render-frames.mjs",
    `// node tools/render-frames.mjs  (needs: npm i -D playwright && npx playwright install chromium; run 'npm run dev' first)
import { chromium } from "playwright";
import fs from "fs";
const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1440, height: 2560 } });
fs.mkdirSync("frames", { recursive: true });
for (let f = 0; f < ${TOTAL_FRAMES}; f++) {
  await p.goto("http://localhost:5173/?frame=" + f + "&w=1440");
  await p.waitForFunction(() => window.__ready === true);
  await p.locator("canvas").screenshot({ path: "frames/f" + String(f).padStart(5, "0") + ".png" });
}
await b.close();
// then: ffmpeg -framerate ${FPS} -i frames/f%05d.png -c:v libx264 -pix_fmt yuv420p episode05_1440x2560.mp4
`,
  );
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}

export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
