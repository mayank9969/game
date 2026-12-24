// Set builders: upstairs bedroom + roof + garden + town fence, hall with cupboard,
// school courtyard, memory street. Every set is built in local coords and offset in the world.
import * as THREE from "three";
import { mat, rbox, starGeo } from "./rig";

export type V3 = [number, number, number];

export interface SetLights {
  hemi: THREE.HemisphereLight;
  key: THREE.DirectionalLight;
  lamp: THREE.PointLight;
  fill: THREE.PointLight;
}

export interface SetObj {
  id: string;
  group: THREE.Group;
  origin: V3;
  lights: SetLights;
  ground: (x: number, z: number) => number; // set-local coords
  groundSmooth: (x: number, z: number) => number;
  update: (s: Record<string, number>) => void;
  keyAnchor: V3; // where the key light aims (local)
  extra?: Record<string, THREE.Object3D>;
}

// ---------- textures ----------
function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, rx = 1, ry = 1) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const rnd = (() => {
  let s = 12345;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
})();

export function plankTex(c1 = "#a77a4c", c2 = "#8d6339", rx = 3, ry = 3) {
  return canvasTex(256, 256, (c, w, h) => {
    const n = 8;
    for (let i = 0; i < n; i++) {
      c.fillStyle = i % 2 ? c1 : c2;
      c.fillRect(0, (i * h) / n, w, h / n);
      for (let k = 0; k < 40; k++) {
        c.fillStyle = `rgba(0,0,0,${rnd() * 0.07})`;
        c.fillRect(rnd() * w, (i * h) / n + rnd() * (h / n), 20 + rnd() * 50, 1);
      }
      c.fillStyle = "rgba(0,0,0,.35)";
      c.fillRect(0, (i * h) / n, w, 2);
      c.fillRect(((i * 97) % w), (i * h) / n, 2, h / n);
    }
  }, rx, ry);
}
export function stripeTex(a: string, b: string, rx = 6, ry = 1, dots = false) {
  return canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = a;
    c.fillRect(0, 0, w, h);
    c.fillStyle = b;
    c.fillRect(0, 0, w / 2, h);
    if (dots) {
      c.fillStyle = "rgba(255,255,255,.25)";
      for (let i = 0; i < 6; i++) c.fillRect(w / 4 - 3, i * 22 + 6, 6, 6);
    }
    c.fillStyle = "rgba(0,0,0,.05)";
    for (let i = 0; i < 300; i++) c.fillRect(rnd() * w, rnd() * h, 2, 2);
  }, rx, ry);
}
function noiseTex(base: string, spots: string[], rx = 8, ry = 8, size = 128) {
  return canvasTex(size, size, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = spots[(rnd() * spots.length) | 0];
      c.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 2 + rnd() * 5);
    }
  }, rx, ry);
}
function brickTex(rx = 4, ry = 2, base = "#9b5a43") {
  return canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = "#cdbfae";
    c.fillRect(0, 0, w, h);
    const bh = h / 8;
    for (let r = 0; r < 8; r++)
      for (let i = -1; i < 5; i++) {
        const x = i * (w / 4) + (r % 2 ? w / 8 : 0);
        c.fillStyle = `hsl(${12 + rnd() * 8},${35 + rnd() * 12}%,${34 + rnd() * 10}%)`;
        if (base) c.fillStyle = c.fillStyle;
        c.fillRect(x + 2, r * bh + 2, w / 4 - 4, bh - 4);
      }
  }, rx, ry);
}
function tileRoofTex(rx = 6, ry = 3) {
  return canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = "#4a3b3a";
    c.fillRect(0, 0, w, h);
    for (let r = 0; r < 8; r++)
      for (let i = 0; i < 6; i++) {
        const x = i * (w / 6) + (r % 2 ? w / 12 : 0);
        c.fillStyle = `hsl(${8 + rnd() * 10},${22 + rnd() * 10}%,${26 + rnd() * 9}%)`;
        c.fillRect(x + 1, r * (h / 8) + 1, w / 6 - 2, h / 8 - 2);
        c.fillStyle = "rgba(0,0,0,.25)";
        c.fillRect(x + 1, r * (h / 8) + h / 8 - 4, w / 6 - 2, 3);
      }
  }, rx, ry);
}
function paveTex(rx = 10, ry = 10) {
  return canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = "#b9b2a4";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        c.fillStyle = `hsl(40,${8 + rnd() * 6}%,${64 + rnd() * 8}%)`;
        c.fillRect(i * 64 + 2, j * 64 + 2, 60, 60);
      }
    for (let i = 0; i < 200; i++) {
      c.fillStyle = "rgba(0,0,0,.05)";
      c.fillRect(rnd() * w, rnd() * h, 3, 2);
    }
  }, rx, ry);
}
function curtainTex(base: string) {
  return canvasTex(128, 64, (c, w, h) => {
    for (let i = 0; i < 8; i++) {
      const g = c.createLinearGradient((i * w) / 8, 0, ((i + 1) * w) / 8, 0);
      g.addColorStop(0, base);
      g.addColorStop(0.5, "rgba(255,255,255,.12)");
      g.addColorStop(1, "rgba(0,0,0,.28)");
      c.fillStyle = base;
      c.fillRect((i * w) / 8, 0, w / 8, h);
      c.fillStyle = g;
      c.fillRect((i * w) / 8, 0, w / 8, h);
    }
  });
}

// scratched family photograph texture (Mom, Dad, Leo, and the scratched-out sister w/ star pendant)
export function photoTexture() {
  return canvasTex(256, 200, (c, w, h) => {
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#c9d7e0");
    bg.addColorStop(1, "#a8b98f");
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#8fa56e";
    c.fillRect(0, h * 0.72, w, h * 0.28);
    const person = (x: number, y: number, s: number, shirt: string, skin: string, hair: string) => {
      c.fillStyle = shirt;
      c.fillRect(x - 22 * s, y, 44 * s, 56 * s);
      c.fillStyle = "#2c2f3c";
      c.fillRect(x - 20 * s, y + 56 * s, 17 * s, 40 * s);
      c.fillRect(x + 3 * s, y + 56 * s, 17 * s, 40 * s);
      c.fillStyle = skin;
      c.fillRect(x - 17 * s, y - 36 * s, 34 * s, 34 * s);
      c.fillStyle = hair;
      c.fillRect(x - 18 * s, y - 40 * s, 36 * s, 10 * s);
      c.fillStyle = "#222";
      c.fillRect(x - 10 * s, y - 24 * s, 5 * s, 5 * s);
      c.fillRect(x + 5 * s, y - 24 * s, 5 * s, 5 * s);
      c.fillRect(x - 7 * s, y - 11 * s, 14 * s, 3 * s);
    };
    person(60, 80, 1.2, "#7b7f88", "#d9a67e", "#4a3a2c"); // dad
    person(200, 80, 1.1, "#6d1c2c", "#e6b896", "#3a2216"); // mom
    person(112, 112, 0.8, "#1d2f66", "#e2b48c", "#2a1c14"); // leo
    // sister
    person(152, 108, 0.9, "#5e8f5a", "#e2b48c", "#2a1a12");
    // scratch out face
    c.save();
    c.strokeStyle = "#f2efe6";
    c.lineWidth = 2.5;
    for (let i = 0; i < 34; i++) {
      c.beginPath();
      c.moveTo(134 + rnd() * 36, 64 + rnd() * 34);
      c.lineTo(134 + rnd() * 36, 64 + rnd() * 34);
      c.stroke();
    }
    c.strokeStyle = "#6a5a4a";
    c.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) {
      c.beginPath();
      c.moveTo(136 + rnd() * 32, 66 + rnd() * 30);
      c.lineTo(136 + rnd() * 32, 66 + rnd() * 30);
      c.stroke();
    }
    c.restore();
    // yellow star pendant on sister (still clearly visible)
    c.fillStyle = "#ffd21f";
    c.strokeStyle = "#a66a00";
    c.lineWidth = 1.5;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 9 : 4;
      const x = 152 + Math.cos(a) * r,
        y = 118 + Math.sin(a) * r;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.closePath();
    c.fill();
    c.stroke();
    // white crease + dust
    c.strokeStyle = "rgba(255,255,255,.55)";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, 30);
    c.lineTo(256, 44);
    c.moveTo(30, 0);
    c.lineTo(50, 200);
    c.stroke();
  });
}

// ---------- helpers ----------
type Col = string | THREE.Material | THREE.Texture;
function toMat(c: Col, rough = 0.85): THREE.Material {
  if (c instanceof THREE.Material) return c;
  if (c instanceof THREE.Texture) return new THREE.MeshStandardMaterial({ map: c, roughness: rough });
  return mat(c, rough);
}
/** box: size, material, centre x/z with bottom y */
export function B(p: THREE.Object3D, size: V3, col: Col, pos: V3, o: { cast?: boolean; recv?: boolean; rot?: V3; round?: number; rough?: number } = {}) {
  const g = o.round ? rbox(size[0], size[1], size[2], o.round) : new THREE.BoxGeometry(size[0], size[1], size[2]);
  const m = new THREE.Mesh(g, toMat(col, o.rough));
  m.position.set(pos[0], pos[1] + size[1] / 2, pos[2]);
  if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
  m.castShadow = o.cast ?? true;
  m.receiveShadow = o.recv ?? true;
  p.add(m);
  return m;
}
function P(p: THREE.Object3D, w: number, h: number, col: Col, pos: V3, rotY = 0, o: { rotX?: number; rough?: number; double?: boolean } = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), toMat(col, o.rough));
  m.position.set(...pos);
  m.rotation.set(o.rotX ?? 0, rotY, 0);
  if (o.double) (m.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  m.receiveShadow = true;
  p.add(m);
  return m;
}
function cyl(p: THREE.Object3D, rt: number, rb: number, h: number, col: Col, pos: V3, o: { seg?: number; rot?: V3; cast?: boolean } = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, o.seg ?? 14), toMat(col));
  m.position.set(pos[0], pos[1] + h / 2, pos[2]);
  if (o.rot) m.rotation.set(...o.rot);
  m.castShadow = o.cast ?? true;
  m.receiveShadow = true;
  p.add(m);
  return m;
}
function sphere(p: THREE.Object3D, r: number, col: Col, pos: V3, sc: V3 = [1, 1, 1]) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), toMat(col));
  m.position.set(...pos);
  m.scale.set(...sc);
  m.castShadow = true;
  m.receiveShadow = true;
  p.add(m);
  return m;
}
const glassMat = () => new THREE.MeshStandardMaterial({ color: "#bcd8ea", roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
const brass = () => mat("#c9a24a", 0.35, { metalness: 0.7 });
const iron = () => mat("#1d1d20", 0.5, { metalness: 0.6 });

function mkLights(g: THREE.Group, shadowSize = 6): SetLights {
  const hemi = new THREE.HemisphereLight("#fff", "#444", 0.5);
  const key = new THREE.DirectionalLight("#fff", 1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera;
  sc.left = -shadowSize;
  sc.right = shadowSize;
  sc.top = shadowSize;
  sc.bottom = -shadowSize;
  sc.near = 0.5;
  sc.far = 40;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  const lamp = new THREE.PointLight("#ffb060", 0, 6, 1.6);
  const fill = new THREE.PointLight("#8fb0ff", 0, 8, 1.4);
  g.add(hemi, key, key.target, lamp, fill);
  return { hemi, key, lamp, fill };
}

function addBook(p: THREE.Object3D, x: number, y: number, z: number, h: number, col: string) {
  B(p, [0.04, h, 0.2], col, [x, y, z], { cast: false });
}

// ======================================================================
// UPSTAIRS BEDROOM + ROOF + GARDEN + FENCE + TOWN
// ======================================================================
export function buildRoom(variant: "A" | "B", origin: V3): SetObj {
  const g = new THREE.Group();
  g.position.set(...origin);
  const lights = mkLights(g, 7);
  const A = variant === "A";
  const wallpaper = A ? stripeTex("#c9d3da", "#bcc8d1", 14, 1) : stripeTex("#e6c9d2", "#dcb9c6", 14, 1, true);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallpaper, roughness: 0.95 });
  const trim = mat("#efe8da", 0.6);
  const woodDark = mat(A ? "#5b3c28" : "#a98a68", 0.7);
  const W = 2.4,
    H = 2.8;
  // floor
  B(g, [5.0, 0.12, 5.0], new THREE.MeshStandardMaterial({ map: plankTex(A ? "#a77a4c" : "#c6a273", A ? "#8d6339" : "#b08a5b", 4, 4), roughness: 0.75 }), [0, -0.12, 0], { cast: false });
  // back wall w/ window opening x[0,1.2] y[0.85,2.25]
  const wx0 = 0,
    wx1 = 1.2,
    wy0 = 0.85,
    wy1 = 2.25;
  const backZ = -2.5;
  B(g, [W + wx0 + 0.2, H, 0.2], wallMat, [(-W + wx0) / 2 - 0.1, 0, backZ]);
  B(g, [W - wx1 + 0.2, H, 0.2], wallMat, [(W + wx1) / 2 + 0.1, 0, backZ]);
  B(g, [wx1 - wx0, wy0, 0.2], wallMat, [(wx0 + wx1) / 2, 0, backZ]);
  B(g, [wx1 - wx0, H - wy1, 0.2], wallMat, [(wx0 + wx1) / 2, wy1, backZ]);
  // side walls & front wall (inward facing planes, hidden from outside)
  P(g, 5, H, wallMat, [-W, H / 2, 0], Math.PI / 2);
  P(g, 5, H, wallMat, [W, H / 2, 0], -Math.PI / 2);
  P(g, 5, 0.2, "#e7e1d3", [0, H, 0], 0, { rotX: Math.PI / 2 }).rotation.x = Math.PI / 2;
  // front wall with door gap x[1.1,2.1] y[0,2.1]
  const front = new THREE.Group();
  const fz = 2.4;
  const fp = (w: number, h: number, cx: number, cy: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
    m.position.set(cx, cy, fz);
    m.rotation.y = Math.PI;
    m.receiveShadow = true;
    front.add(m);
  };
  fp(W + 1.1, H, (-W + 1.1) / 2, H / 2);
  fp(W - 2.1, H, (W + 2.1) / 2, H / 2);
  fp(1.0, H - 2.1, 1.6, 2.1 + (H - 2.1) / 2);
  // hallway beyond the door (visible through the doorway)
  const hl = new THREE.Group();
  const hw = new THREE.MeshStandardMaterial({ color: "#d9cdb4", roughness: 1 });
  const hp = (w: number, h: number, pos: V3, ry: number, rx = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), hw);
    m.position.set(...pos);
    m.rotation.set(rx, ry, 0);
    m.receiveShadow = true;
    hl.add(m);
    return m;
  };
  hp(8, 6, [1.6, 0, 4.9], 0, -Math.PI / 2).material = new THREE.MeshStandardMaterial({ map: plankTex("#8a6a4a", "#7a5a3a", 2, 2), roughness: 0.8 });
  hp(8, 2.8, [1.6, 1.4, 7.8], Math.PI);
  hp(6, 2.8, [-0.9, 1.4, 4.9], Math.PI / 2);
  hp(6, 2.8, [4.1, 1.4, 4.9], -Math.PI / 2);
  hp(8, 6, [1.6, 2.8, 4.9], 0, Math.PI / 2);
  B(hl, [0.9, 1.1, 0.04], "#6b4a2e", [1.6, 0.9, 7.75], { cast: false });
  P(hl, 0.7, 0.9, "#c9d3b0", [1.6, 1.0, 7.72], Math.PI);
  B(hl, [0.7, 1.2, 0.5], "#4a3224", [-0.5, 0, 6.8], { cast: false });
  front.add(hl);
  g.add(front);
  // skirting
  B(g, [4.8, 0.12, 0.03], trim, [0, 0, -2.38], { cast: false });
  B(g, [0.03, 0.12, 4.8], trim, [-2.38, 0, 0], { cast: false });
  B(g, [0.03, 0.12, 4.8], trim, [2.38, 0, 0], { cast: false });
  B(g, [4.8, 0.06, 0.04], trim, [0, 2.74, -2.38], { cast: false });
  // door frame + door (hinge at x=2.1)
  B(g, [0.07, 2.12, 0.12], trim, [1.07, 0, 2.38]);
  B(g, [0.07, 2.12, 0.12], trim, [2.13, 0, 2.38]);
  B(g, [1.12, 0.07, 0.12], trim, [1.6, 2.1, 2.38]);
  const doorPivot = new THREE.Group();
  doorPivot.position.set(2.1, 0, 2.38);
  const doorPanel = B(doorPivot, [1.0, 2.05, 0.05], A ? "#e8e0cf" : "#d9bfc8", [-0.5, 0, 0], { round: 0.01 });
  // door details
  for (const dy of [0.35, 1.2]) B(doorPanel.parent!, [0.7, 0.6, 0.012], A ? "#d8cfbb" : "#cba9b6", [-0.5, dy + (dy > 1 ? 0.15 : 0), -0.03], { cast: false });
  const knob = sphere(doorPivot, 0.04, brass(), [-0.9, 1.0, -0.06]);
  knob.castShadow = false;
  const lock = B(doorPivot, [0.07, 0.16, 0.012], brass(), [-0.9, 0.86, -0.03], { cast: false });
  lock.castShadow = false;
  const keyInLock = new THREE.Group();
  keyInLock.position.set(-0.9, 0.95, -0.07);
  keyInLock.add(
    (() => {
      const m = new THREE.Mesh(rbox(0.015, 0.09, 0.015, 0.005), brass());
      m.position.y = -0.03;
      return m;
    })(),
  );
  const keyBow = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 12), brass());
  keyBow.position.set(0, 0.04, 0);
  keyInLock.add(keyBow);
  doorPivot.add(keyInLock);
  g.add(doorPivot);

  // window frame
  const frameMat = mat("#f2ede2", 0.55);
  B(g, [1.2 + 0.16, 0.08, 0.26], frameMat, [0.6, 0.78, -2.44]); // sill/bottom
  B(g, [0.08, 1.4 + 0.1, 0.24], frameMat, [-0.04, 0.82, -2.44]);
  B(g, [0.08, 1.4 + 0.1, 0.24], frameMat, [1.24, 0.82, -2.44]);
  B(g, [1.2 + 0.16, 0.08, 0.24], frameMat, [0.6, 2.25, -2.44]);
  B(g, [1.2, 0.07, 0.12], frameMat, [0.6, 1.12, -2.46]); // meeting rail
  B(g, [0.04, 0.27, 0.05], frameMat, [0.6, 0.85, -2.46], { cast: true }); // lower mullion
    B(g, [1.3, 0.04, 0.34], frameMat, [0.6, 0.76, -2.3]); // inner sill board
  const lowGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.27), glassMat());
  lowGlass.position.set(0.6, 0.985, -2.47);
  g.add(lowGlass);
  // top hinged pane (hinged at top edge y=2.25)
  const topPivot = new THREE.Group();
  topPivot.position.set(0.6, 2.22, -2.47);
  const topGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.0), glassMat());
  topGlass.position.y = -0.55;
  topPivot.add(topGlass);
  B(topPivot, [1.2, 0.04, 0.05], frameMat, [0, -1.07, 0]);
  B(topPivot, [0.04, 1.05, 0.05], frameMat, [-0.58, -1.07, 0]);
  B(topPivot, [0.04, 1.05, 0.05], frameMat, [0.58, -1.07, 0]);

  g.add(topPivot);
  // latch (on meeting rail, clearly visible)
  const latchBase = B(g, [0.12, 0.06, 0.05], brass(), [0.6, 1.145, -2.4]);
  latchBase.castShadow = false;
  const latchPivot = new THREE.Group();
  latchPivot.position.set(0.6, 1.175, -2.37);
  const latchBar = B(latchPivot, [0.22, 0.03, 0.035], brass(), [0.1, -0.015, 0]);
  latchBar.castShadow = false;
  sphere(latchPivot, 0.025, brass(), [0.22, 0, 0.01]);
  g.add(latchPivot);

  // curtains
  const curtMat = new THREE.MeshStandardMaterial({ map: curtainTex(A ? "#8c4a53" : "#6a8a9a"), roughness: 0.95 });
  B(g, [2.8, 0.03, 0.03], brass(), [0.6, 2.42, -2.3], { cast: false });
  const curL = new THREE.Mesh(new THREE.BoxGeometry(1, 1.9, 0.07), curtMat);
  const curR = new THREE.Mesh(new THREE.BoxGeometry(1, 1.9, 0.07), curtMat);
  curL.position.set(0, 1.45, -2.25);
  curR.position.set(0, 1.45, -2.25);
  curL.castShadow = curR.castShadow = true;
  g.add(curL, curR);
  const setCurtain = (c: number) => {
    const wL = 0.32 + 1.08 * c;
    curL.scale.x = wL;
    curL.position.x = -0.8 + wL / 2;
    const wR = 0.32 + 1.08 * c;
    curR.scale.x = wR;
    curR.position.x = 2.0 - wR / 2;
    curL.position.z = -2.25;
    curR.position.z = -2.2;
  };

  // radiator under window
  B(g, [1.0, 0.55, 0.1], "#f1efe8", [0.6, 0.12, -2.3], { round: 0.02 });
  for (let i = 0; i < 9; i++) B(g, [0.02, 0.5, 0.11], "#d9d6cc", [0.2 + i * 0.1, 0.14, -2.3], { cast: false });

  // bed (left wall) x[-2.4,-1.4] z[-2.4,-0.4]
  const bedX = -1.9;
  for (const [lx, lz] of [
    [-2.36, -2.36],
    [-1.44, -2.36],
    [-2.36, -0.44],
    [-1.44, -0.44],
  ])
    B(g, [0.07, 0.36, 0.07], woodDark, [lx, 0, lz]);
  B(g, [0.98, 0.07, 2.0], woodDark, [bedX, 0.34, -1.42]);
  B(g, [0.96, 0.2, 1.94], A ? "#e8e2d4" : "#f1e6ea", [bedX, 0.41, -1.42], { round: 0.04 });
  B(g, [0.04, 0.8, 1.0], woodDark, [-2.37, 0.34, -1.42]);
  const quilt = A ? "#3c6a7a" : "#d98ca2";
  B(g, [1.04, 0.12, 1.32], quilt, [bedX, 0.56, -1.05], { round: 0.05 });
  B(g, [1.06, 0.34, 0.07], quilt, [bedX + 0.52, 0.3, -1.05], { cast: false });
  B(g, [0.72, 0.14, 0.38], "#f4f1e8", [bedX, 0.6, -2.12], { round: 0.06 });
  B(g, [0.98, 0.5, 0.05], woodDark, [bedX, 0.34, -0.42]);
  if (!A) {
    // plush toy
    sphere(g, 0.12, "#d8a56a", [bedX + 0.1, 0.78, -1.95]);
    sphere(g, 0.08, "#d8a56a", [bedX + 0.1, 0.95, -1.95]);
  }
  // under-bed things: shoebox, slipper, toy car, dust bunny
  B(g, [0.34, 0.14, 0.22], "#b28d5e", [-2.15, 0, -1.0], { cast: false });
  B(g, [0.16, 0.06, 0.1], "#6b5aa0", [-1.75, 0, -1.9], { cast: false });
  B(g, [0.12, 0.05, 0.07], "#b5342a", [-1.65, 0, -2.2], { cast: false });
  // bedside table + lamp
  B(g, [0.5, 0.5, 0.4], woodDark, [-1.05, 0, -2.2], { round: 0.02 });
  B(g, [0.44, 0.02, 0.34], "#3a2619", [-1.05, 0.5, -2.2]);
  cyl(g, 0.05, 0.08, 0.04, brass(), [-1.05, 0.52, -2.2]);
  cyl(g, 0.012, 0.012, 0.22, brass(), [-1.05, 0.56, -2.2], { seg: 6 });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.2, 14, 1, true), new THREE.MeshStandardMaterial({ color: "#ffd9a0", emissive: "#ff9d45", emissiveIntensity: 0.9, side: THREE.DoubleSide, roughness: 1 }));
  shade.position.set(-1.05, 0.88, -2.2);
  g.add(shade);
  // clock + alarm (no text)
  B(g, [0.12, 0.09, 0.07], "#c04a3a", [-0.9, 0.52, -2.18], { cast: false });
  // wall shelf over bed with toys
  B(g, [0.28, 0.04, 1.2], woodDark, [-2.26, 1.55, -1.5]);
  const shelfCols = ["#c2493a", "#3f8fc0", "#e3b23c", "#5aa066"];
  for (let i = 0; i < 4; i++) B(g, [0.14, 0.14, 0.14], shelfCols[i], [-2.25, 1.59, -2.0 + i * 0.32], { round: 0.02 });
  // posters / frames on left wall
  B(g, [0.02, 0.6, 0.45], A ? "#e8d9a8" : "#f5c4d4", [-2.38, 1.8, -0.35], { cast: false });
  P(g, 0.4, 0.55, A ? "#2f6a8a" : "#c75a82", [-2.365, 2.1, -0.35], Math.PI / 2);
  // desk + chair (right-back corner)
  B(g, [0.85, 0.05, 0.6], woodDark, [1.9, 0.72, -2.15]);
  for (const [dx, dz] of [
    [1.52, -2.4],
    [2.3, -2.4],
    [1.52, -1.88],
    [2.3, -1.88],
  ])
    B(g, [0.05, 0.72, 0.05], woodDark, [dx, 0, dz]);
  B(g, [0.8, 0.2, 0.5], "#4a3224", [1.9, 0.5, -2.15], { cast: false });
  B(g, [0.4, 0.04, 0.4], "#7a4a3a", [1.85, 0.42, -1.5]);
  B(g, [0.4, 0.4, 0.04], "#7a4a3a", [1.85, 0.46, -1.32]);
  for (const [dx, dz] of [
    [1.67, -1.67],
    [2.03, -1.67],
    [1.67, -1.33],
    [2.03, -1.33],
  ])
    B(g, [0.03, 0.42, 0.03], "#3a2a22", [dx, 0, dz]);
  // desk items
  B(g, [0.3, 0.05, 0.22], "#c9a14a", [2.1, 0.77, -2.2], { cast: false });
  B(g, [0.28, 0.04, 0.2], "#4f7a9a", [2.1, 0.82, -2.2], { cast: false });
  sphere(g, 0.1, "#4b8ab0", [1.72, 0.9, -2.3]);
  cyl(g, 0.012, 0.012, 0.12, "#8a8a8a", [1.72, 0.75, -2.3], { seg: 6 });
  // wardrobe right wall x[1.8,2.4] z[-1.2,-0.1]
  B(g, [0.58, 2.05, 1.15], woodDark, [2.1, 0, -0.65], { round: 0.02 });
  B(g, [0.02, 1.9, 0.5], "#6e4a34", [1.8, 0.07, -0.95], { cast: false });
  B(g, [0.02, 1.9, 0.5], "#6e4a34", [1.8, 0.07, -0.37], { cast: false });
  sphere(g, 0.025, brass(), [1.78, 1.0, -0.78]);
  sphere(g, 0.025, brass(), [1.78, 1.0, -0.54]);
  // bookshelf front-left x[-2.4,-2.1] z[0.3,1.5]
  B(g, [0.3, 1.6, 1.2], woodDark, [-2.25, 0, 0.9]);
  for (let s = 0; s < 4; s++) {
    B(g, [0.28, 0.03, 1.16], "#3a2619", [-2.25, 0.35 + s * 0.38, 0.9], { cast: false });
    for (let k = 0; k < 8; k++) addBook(g, -2.25, 0.38 + s * 0.38, 0.4 + k * 0.1 + (k % 3) * 0.01, 0.22 + ((k * 7) % 5) * 0.02, ["#b3433a", "#3d6f9a", "#d6a93a", "#4f8a5e", "#8a5a9a"][(k + s) % 5]);
  }
  // rug
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.02, 32), new THREE.MeshStandardMaterial({ color: A ? "#4b7f86" : "#e8a9bb", roughness: 1 }));
  rug.position.set(0.7, 0.01, 0.5);
  rug.receiveShadow = true;
  g.add(rug);
  const rug2 = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.04, 6, 32), new THREE.MeshStandardMaterial({ color: A ? "#d9b45a" : "#fff0f4", roughness: 1 }));
  rug2.rotation.x = Math.PI / 2;
  rug2.position.set(0.7, 0.025, 0.5);
  g.add(rug2);
  // toys on floor
  B(g, [0.12, 0.05, 0.07], "#c04a3a", [0.5, 0.02, 1.3], { cast: false });
  B(g, [0.1, 0.1, 0.1], "#e0b53a", [0.8, 0.02, 1.0], { cast: false });
  // ceiling light fixture
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshStandardMaterial({ color: "#fff6dc", emissive: "#fff0c0", emissiveIntensity: 0.4 }));
  bulb.position.set(0, 2.62, 0);
  g.add(bulb);

  // ----- EXTERIOR -----
  const ext = new THREE.Group();
  g.add(ext);
  const gy = -3.0;
  // lower house wall (brick) below the window
  B(ext, [5.2, 3.0, 0.2], new THREE.MeshStandardMaterial({ map: brickTex(5, 3), roughness: 0.95 }), [0, gy, -2.5]);
  // porch roof slab sloping out
  const roofMat = new THREE.MeshStandardMaterial({ map: tileRoofTex(6, 3), roughness: 0.9 });
  const roof = new THREE.Group();
  roof.position.set(0.6, 0.4, -2.6);
  roof.rotation.x = -0.28; // slopes down away from the wall (toward -z)
  const slab = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 2.4), roofMat);
  slab.position.set(0, -0.06, -1.2);
  slab.castShadow = slab.receiveShadow = true;
  roof.add(slab);
  B(roof, [4.2, 0.1, 0.1], "#e8e2d4", [0, -0.1, -2.4]); // fascia/gutter
  B(roof, [0.08, 0.16, 2.4], "#d8d2c3", [-2.1, -0.1, -1.2]);
  B(roof, [0.08, 0.16, 2.4], "#d8d2c3", [2.1, -0.1, -1.2]);
  ext.add(roof);
  // porch posts + door below
  for (const px of [-1.35, 2.55]) B(ext, [0.12, 2.9, 0.12], "#f0eadd", [px, gy, -5.0]);
  B(ext, [1.0, 2.0, 0.06], "#3d5a6a", [0.6, gy, -2.38]);
  B(ext, [1.2, 0.08, 0.1], trim, [0.6, gy + 2.0, -2.4]);
  // ground & garden
  const grass = new THREE.MeshStandardMaterial({ map: noiseTex("#5d8a4a", ["#4f7a3e", "#6b9a55", "#58843f"], 20, 20), roughness: 1 });
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(60, 9.2), grass);
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, gy, -7.0);
  lawn.receiveShadow = true;
  ext.add(lawn);
  const slabPath = new THREE.MeshStandardMaterial({ color: "#a9a396", roughness: 1 });
  for (let i = 0; i < 6; i++) B(ext, [0.9, 0.04, 0.55], slabPath, [0.6 + Math.sin(i) * 0.1, gy, -5.6 - i * 0.95], { cast: false });
  // hedges, flower beds
  B(ext, [7, 0.8, 0.6], "#3f6d3a", [-5.5, gy, -4.8], { round: 0.25 });
  B(ext, [7, 0.8, 0.6], "#3f6d3a", [6.5, gy, -4.8], { round: 0.25 });
  for (let i = 0; i < 6; i++) sphere(ext, 0.12, ["#e56a7a", "#f0c040", "#d6d6f0"][i % 3], [-1.0 + i * 0.5, gy + 0.18, -3.2]);
  // tree
  cyl(ext, 0.2, 0.28, 2.4, "#5a3e2a", [-5.0, gy, -8.0]);
  sphere(ext, 1.5, "#3f7a3f", [-5.0, gy + 3.2, -8.0], [1, 0.9, 1]);
  sphere(ext, 1.1, "#4a8a46", [-4.0, gy + 2.8, -8.6]);
  sphere(ext, 1.1, "#3a7038", [-6.0, gy + 2.9, -7.6]);
  // shed
  B(ext, [1.8, 1.7, 1.4], "#7a5a3c", [4.8, gy, -7.5]);
  B(ext, [2.0, 0.15, 1.6], "#3b3a3e", [4.8, gy + 1.7, -7.5], { rot: [0.12, 0, 0] });
  // bank rising to fence line
  const bank = new THREE.Mesh(new THREE.BoxGeometry(60, 1.2, 1.8), grass);
  bank.position.set(0, gy + 0.6 + 0.0, -11.1);
  bank.rotation.x = 0.0;
  bank.receiveShadow = true;
  ext.add(bank);
  const slope = new THREE.Mesh(new THREE.PlaneGeometry(60, 2.4), grass);
  slope.rotation.x = -Math.PI / 2 + 0.5;
  slope.position.set(0, gy + 0.55, -10.0);
  ext.add(slope);
  const fy = gy + 1.2; // field level beyond fence (-1.8)
  const field = new THREE.Mesh(new THREE.PlaneGeometry(200, 120), new THREE.MeshStandardMaterial({ map: noiseTex("#6a9150", ["#5c8546", "#79a05a", "#6d8f4a"], 60, 36), roughness: 1 }));
  field.rotation.x = -Math.PI / 2;
  field.position.set(0, fy, -70);
  field.receiveShadow = true;
  ext.add(field);
  // TOWN FENCE: wooden pickets + rails + posts, clearly readable
  const fence = new THREE.Group();
  const fz0 = -11.2;
  const picket = mat("#d8cdb8", 0.8);
  for (let i = -26; i <= 26; i++) {
    const h = 1.5 + ((i * 7) % 3) * 0.03;
    const m = B(fence, [0.1, h, 0.04], picket, [i * 0.24, fy, fz0]);
    m.castShadow = false;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.1, 4), picket);
    tip.position.set(i * 0.24, fy + h + 0.04, fz0);
    tip.rotation.y = Math.PI / 4;
    fence.add(tip);
  }
  B(fence, [13, 0.08, 0.06], "#bfb39c", [0, fy + 0.35, fz0 - 0.05], { cast: false });
  B(fence, [13, 0.08, 0.06], "#bfb39c", [0, fy + 1.05, fz0 - 0.05], { cast: false });
  for (let i = -3; i <= 3; i++) B(fence, [0.16, 1.7, 0.16], "#a89a80", [i * 2.1, fy, fz0 - 0.04], { cast: false });
  ext.add(fence);
  // town: buildings, church, lit windows, hills
  const town = new THREE.Group();
  const wins = new THREE.MeshStandardMaterial({ color: "#ffd890", emissive: "#ffb347", emissiveIntensity: 0.9 });
  for (let i = 0; i < 26; i++) {
    const w = 3 + rnd() * 4,
      h = 4 + rnd() * 9,
      d = 4;
    const x = -48 + i * 3.8 + rnd() * 1.2;
    const z = -34 - rnd() * 8;
    const bc = ["#8a7b78", "#9a8a80", "#7a7d86", "#a08f7e", "#8c6f66"][i % 5];
    B(town, [w, h, d], bc, [x, fy, z], { cast: false });
    B(town, [w + 0.4, 0.8, d + 0.4], "#4a3b3d", [x, fy + h, z], { cast: false, rot: [0, 0, 0] });
    for (let r = 0; r < Math.floor(h / 2); r++)
      for (let c = 0; c < Math.floor(w / 1.4); c++)
        if (rnd() > 0.55) {
          const wm = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), wins);
          wm.position.set(x - w / 2 + 0.8 + c * 1.3, fy + 1.4 + r * 1.9, z + d / 2 + 0.02);
          town.add(wm);
        }
  }
  // church
  B(town, [4, 9, 4], "#a89c8e", [6, fy, -42], { cast: false });
  const spire = new THREE.Mesh(new THREE.ConeGeometry(3.2, 7, 4), mat("#4a4a52"));
  spire.position.set(6, fy + 12.5, -42);
  spire.rotation.y = Math.PI / 4;
  town.add(spire);
  const hills = new THREE.Mesh(new THREE.SphereGeometry(60, 16, 8), mat("#4d6a4a", 1));
  hills.scale.set(2.8, 0.35, 1);
  hills.position.set(-20, fy - 8, -110);
  town.add(hills);
  const hills2 = new THREE.Mesh(new THREE.SphereGeometry(60, 16, 8), mat("#58724e", 1));
  hills2.scale.set(2.5, 0.3, 1);
  hills2.position.set(60, fy - 8, -100);
  town.add(hills2);
  ext.add(town);

  const update = (s: Record<string, number>) => {
    // door: s.door (0 closed .. 1.75 rad open)
    doorPivot.rotation.y = -(s.door ?? 0);
    keyInLock.visible = (s.keyInLock ?? 1) > 0.5;
    topPivot.rotation.x = -(s.winTop ?? 0) * 0.75;
    latchPivot.rotation.y = (s.latch ?? 0) * 1.3;
    setCurtain(s.curtain ?? 0);
    front.visible = (s.frontWall ?? 1) > 0.5;
    ext.visible = (s.exterior ?? 1) > 0.5;
    shade.material = shade.material;
    (shade.material as THREE.MeshStandardMaterial).emissiveIntensity = (s.lampOn ?? 0) * 1.1;
    bulb.visible = true;
  };
  const roofY = (z: number) => 0.4 - Math.max(0, -2.6 - z) * Math.tan(0.28) + 0.0;
  const ground = (x: number, z: number) => {
    if (z > -2.5) return 0;
    if (z > -5.0 && x > -1.5 && x < 2.7) return Math.max(roofY(z), -3.0);
    if (z > -10.2) return -3.0;
    if (z > -11.0) return -3.0 + ((-10.2 - z) / 0.8) * 1.2;
    return -1.8;
  };
  return { id: "room" + variant, group: g, origin, lights, ground, groundSmooth: ground, update, keyAnchor: [0, 1, -1], extra: { shade, topPivot } };
}

// ======================================================================
// HALL (ground floor) with stairs + narrow cupboard beneath
// ======================================================================
export function buildHall(origin: V3): SetObj {
  const g = new THREE.Group();
  g.position.set(...origin);
  const lights = mkLights(g, 7);
  const wall = new THREE.MeshStandardMaterial({ map: stripeTex("#e8d6b4", "#e0cba3", 12, 1), roughness: 0.95 });
  const wainscot = mat("#5b7a78", 0.8);
  const trim = mat("#efe8da", 0.6);
  const woodDark = mat("#5b3c28", 0.7);
  const bz = -3.6;
  const X0 = -2.7,
    X1 = 2.7,
    HH = 2.9;
  B(g, [5.6, 0.12, 6.4], new THREE.MeshStandardMaterial({ map: plankTex("#a2754a", "#8a5f38", 4, 5), roughness: 0.7 }), [0, -0.12, -0.5], { cast: false });
  B(g, [5.6, HH, 0.2], wall, [0, 0, bz - 0.1]);
  P(g, 6.4, HH, wall, [X0, HH / 2, -0.5], Math.PI / 2);
  P(g, 6.4, HH, wall, [X1, HH / 2, -0.5], -Math.PI / 2);
  const ceil = P(g, 5.6, 6.4, "#efe8d8", [0, HH, -0.5], 0, { rotX: Math.PI / 2 });
  ceil.rotation.x = Math.PI / 2;
  // wainscot on back/left/right
  B(g, [5.4, 0.9, 0.03], wainscot, [0, 0, bz + 0.015], { cast: false });
  B(g, [5.4, 0.04, 0.05], trim, [0, 0.9, bz + 0.02], { cast: false });
  B(g, [0.03, 0.9, 6.2], wainscot, [X0 + 0.015, 0, -0.5], { cast: false });
  B(g, [0.03, 0.9, 6.2], wainscot, [X1 - 0.015, 0, -0.5], { cast: false });
  B(g, [5.4, 0.1, 0.03], trim, [0, 0, bz + 0.03], { cast: false });

  // stairs: 12 steps from x=-0.9
  const steps = 12,
    run = 0.3,
    rise = 0.215,
    sx0 = -0.9;
  const stairMat = mat("#b88a5c", 0.7);
  for (let i = 0; i < steps; i++) {
    const x = sx0 + i * run + run / 2;
    const top = (i + 1) * rise;
    const bottom = x < 0.6 ? 0 : top - 0.4;
    B(g, [run, top - bottom, 1.6], stairMat, [x, bottom, -2.8]);
    B(g, [run + 0.02, 0.03, 1.62], "#d4a874", [x, top - 0.01, -2.8], { cast: false });
  }
  // balustrade on stairs front edge z=-2.0
  const slopeA = rise / run;
  const rail = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(steps * run, steps * rise), 0.06, 0.07), woodDark);
  rail.position.set(sx0 + (steps * run) / 2, (steps * rise) / 2 + 0.9, -2.0);
  rail.rotation.z = Math.atan(slopeA);
  rail.castShadow = true;
  g.add(rail);
  for (let i = 0; i <= steps; i += 1) {
    const x = sx0 + i * run;
    if (x > 0.5 && x < 2.2) continue; // do not block the cupboard door
    B(g, [0.04, 0.85, 0.04], woodDark, [x, i * rise + 0.02, -2.0], { cast: false });
  }
  // newel post
  B(g, [0.12, 1.1, 0.12], woodDark, [sx0 - 0.08, 0, -2.0]);
  sphere(g, 0.07, woodDark, [sx0 - 0.08, 1.15, -2.0]);

  // cupboard: interior x[0.7,2.5] z[-3.6,-2.0], door opening x[1.1,2.1] h 1.35
  const cupMat = mat("#d9c9a4", 0.9);
  B(g, [0.04, 2.0, 1.6], cupMat, [0.68, 0, -2.8]); // left inner wall
  B(g, [0.04, 2.0, 1.6], cupMat, [2.52, 0, -2.8]); // right inner wall
  B(g, [1.84, 0.08, 1.6], '#b9a98a', [1.6, 1.9, -2.8], { cast: false }); // ceiling
  B(g, [0.4, 2.1, 0.06], wall, [0.9, 0, -2.0]); // left front strip x[0.7,1.1]
  B(g, [0.4, 2.1, 0.06], wall, [2.3, 0, -2.0]); // right strip x[2.1,2.5]
  B(g, [1.0, 0.75, 0.06], wall, [1.6, 1.35, -2.0]); // lintel
  B(g, [0.06, 1.4, 0.1], trim, [1.08, 0, -1.97]);
  B(g, [0.06, 1.4, 0.1], trim, [2.12, 0, -1.97]);
  B(g, [1.1, 0.06, 0.1], trim, [1.6, 1.36, -1.97]);
  // cupboard floor (inside) + dark interior walls
  B(g, [1.8, 0.02, 1.6], "#6a4a30", [1.6, 0, -2.8], { cast: false });
  // inside contents
  B(g, [0.5, 0.12, 0.4], "#8a3a44", [0.98, 0.0, -3.3], { round: 0.05 }); // cushion
  B(g, [0.5, 0.1, 0.35], "#4a6a8a", [0.96, 0.12, -3.3], { round: 0.05 });
  B(g, [0.5, 0.3, 0.3], "#b5a48a", [2.2, 0, -3.4], { cast: false }); // box
  B(g, [0.3, 0.2, 0.4], "#6a8a5a", [2.2, 0.3, -3.4], { cast: false });
  cyl(g, 0.04, 0.04, 0.16, "#2a2a2e", [1.2, 0, -3.45]); // torch
  // door (hinge at x=1.1, opens toward +z)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(1.1, 0, -1.96);
  B(doorPivot, [1.0, 1.32, 0.05], "#9b7448", [0.5, 0.04, 0], { round: 0.01 });
  B(doorPivot, [0.8, 1.0, 0.012], "#85613a", [0.5, 0.2, 0.03], { cast: false });
  B(doorPivot, [0.8, 1.0, 0.012], "#85613a", [0.5, 0.2, -0.03], { cast: false });
  sphere(doorPivot, 0.035, brass(), [0.9, 0.7, 0.06]);
  // outside bolt (clearly visible): base plate, sliding bar, knob, catch on frame
  B(doorPivot, [0.5, 0.11, 0.02], iron(), [0.6, 0.62, 0.035], { cast: false });
  const bolt = new THREE.Group();
  bolt.position.set(0.5, 0.675, 0.06);
  const bar = B(bolt, [0.44, 0.045, 0.035], "#3a3a40", [0.0, -0.022, 0], { round: 0.008 });
  bar.castShadow = false;
  B(bolt, [0.04, 0.09, 0.05], iron(), [-0.17, -0.045, 0.0], { cast: false });
  for (const bx of [0.4, 0.82]) {
    const guide = B(doorPivot, [0.05, 0.1, 0.05], iron(), [bx, 0.625, 0.06], { cast: false });
    guide.castShadow = false;
  }
  doorPivot.add(bolt);
  g.add(doorPivot);
  B(g, [0.12, 0.14, 0.04], iron(), [2.17, 0.61, -1.93], { cast: false }); // catch plate on frame
  // light strip decals (under-door)
  const stripTex = canvasTex(64, 64, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "rgba(255,220,150,1)");
    gr.addColorStop(0.15, "rgba(255,200,120,.55)");
    gr.addColorStop(1, "rgba(255,190,100,0)");
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
  });
  const stripIn = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.55), new THREE.MeshBasicMaterial({ map: stripTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  stripIn.rotation.x = -Math.PI / 2;
  stripIn.position.set(1.6, 0.006, -2.27);
  g.add(stripIn);
  const stripLine = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.03), new THREE.MeshBasicMaterial({ color: "#ffe3a8", transparent: true, opacity: 0 }));
  stripLine.position.set(1.6, 0.02, -2.0);
  g.add(stripLine);
  const stripShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.04), new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0 }));
  stripShadow.position.set(1.6, 0.022, -2.0);
  g.add(stripShadow);

  // family photograph (scratched) + key hook board on back wall left
  const photoG = new THREE.Group();
  photoG.position.set(-1.85, 1.35, bz + 0.05);
  B(photoG, [0.7, 0.56, 0.04], "#6b4a2e", [0, -0.28, 0], { round: 0.01 });
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.47), new THREE.MeshStandardMaterial({ map: photoTexture(), roughness: 0.4 }));
  photo.position.set(0, 0, 0.025);
  photoG.add(photo);
  g.add(photoG);
  // other framed pictures
  B(g, [0.3, 0.38, 0.03], "#6b4a2e", [-2.45, 1.4, bz + 0.03], { cast: false });
  P(g, 0.24, 0.3, "#b5c8a0", [-2.45, 1.57, bz + 0.05]);
  // key hook board
  const kb = new THREE.Group();
  kb.position.set(-1.2, 1.02, bz + 0.05);
  B(kb, [0.5, 0.26, 0.04], woodDark, [0, 0, 0], { round: 0.01 });
  const hookKeys: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const hx = -0.18 + i * 0.12;
    cyl(kb, 0.01, 0.01, 0.04, brass(), [hx, 0.18, 0.04], { rot: [Math.PI / 2, 0, 0], seg: 6 });
    const key = new THREE.Group();
    key.position.set(hx, 0.17, 0.07);
    const shaft = new THREE.Mesh(rbox(0.018, 0.11, 0.012, 0.004), i === 1 ? brass() : mat("#b9bcc2", 0.4, { metalness: 0.7 }));
    shaft.position.y = -0.07;
    key.add(shaft);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.008, 6, 12), i === 1 ? brass() : mat("#b9bcc2", 0.4, { metalness: 0.7 }));
    key.add(bow);
    if (i === 1) {
      const tag = new THREE.Mesh(rbox(0.05, 0.05, 0.01, 0.005), mat("#c32a2a", 0.6));
      tag.position.set(0.0, -0.12, 0);
      key.add(tag);
    }
    kb.add(key);
    hookKeys.push(key);
  }
  g.add(kb);
  // clock above stairs
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 20), mat("#efe8da", 0.5));
  clock.rotation.x = Math.PI / 2;
  clock.position.set(0.6, 2.35, bz + 0.05);
  g.add(clock);
  B(g, [0.015, 0.14, 0.01], "#222", [0.6, 2.3, bz + 0.09], { cast: false });
  B(g, [0.1, 0.015, 0.01], "#222", [0.64, 2.35, bz + 0.09], { cast: false });

  // front door on right wall x=2.7, z[0.2,1.2]
  const fdFrame = mat("#e8dfcc", 0.6);
  B(g, [0.14, 2.15, 0.07], fdFrame, [2.64, 0, 0.17]);
  B(g, [0.14, 2.15, 0.07], fdFrame, [2.64, 0, 1.23]);
  B(g, [0.14, 0.08, 1.1], fdFrame, [2.64, 2.1, 0.7]);
  const fdPivot = new THREE.Group();
  fdPivot.position.set(2.66, 0, 1.2);
  B(fdPivot, [0.05, 2.05, 1.0], "#2f4f6a", [0, 0, -0.5], { round: 0.01 });
  B(fdPivot, [0.03, 0.5, 0.5], "#c9a24a", [-0.03, 1.3, -0.5], { cast: false }); // glass pane warm
  sphere(fdPivot, 0.04, brass(), [-0.06, 1.0, -0.9]);
  g.add(fdPivot);
  // door behind it (dusk)

  // back door on left wall z[-1.6,-0.6] with key hole
  B(g, [0.14, 2.15, 0.07], fdFrame, [-2.64, 0, -1.65]);
  B(g, [0.14, 2.15, 0.07], fdFrame, [-2.64, 0, -0.55]);
  B(g, [0.14, 0.08, 1.2], fdFrame, [-2.64, 2.1, -1.1]);
  B(g, [0.05, 2.05, 1.0], "#5a6a55", [-2.66, 0, -1.1], { round: 0.01 });
  B(g, [0.03, 0.1, 0.2], brass(), [-2.62, 1.0, -0.78], { cast: false });
  // furniture: sideboard, lamp, coat pegs, shoes, plant, rug
  B(g, [0.4, 0.8, 1.4], woodDark, [-2.45, 0, 1.4], { round: 0.02 });
  cyl(g, 0.05, 0.07, 0.04, brass(), [-2.45, 0.8, 1.7]);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.22, 14, 1, true), new THREE.MeshStandardMaterial({ color: "#ffd9a0", emissive: "#ff9d45", emissiveIntensity: 0.8, side: THREE.DoubleSide }));
  shade.position.set(-2.45, 1.05, 1.7);
  g.add(shade);
  sphere(g, 0.2, "#4a7a4a", [-2.45, 1.0, 1.0]);
  cyl(g, 0.14, 0.1, 0.25, "#b5603a", [-2.45, 0.8, 1.0]);
  const rugH = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.02, 3.2), new THREE.MeshStandardMaterial({ color: "#7a2f38", roughness: 1 }));
  rugH.position.set(-0.1, 0.01, 0.0);
  rugH.receiveShadow = true;
  g.add(rugH);
  B(g, [2.2, 0.025, 2.8], "#d6b36a", [-0.1, 0.02, 0.0], { cast: false }).scale.set(0.8, 0.5, 0.8);
  // coats on pegs right wall
  B(g, [0.04, 0.12, 1.0], woodDark, [2.66, 1.6, -1.2], { cast: false });
  B(g, [0.12, 0.8, 0.4], "#3a4a6a", [2.58, 0.8, -0.9], { cast: false });
  B(g, [0.12, 0.7, 0.35], "#6a4a3a", [2.58, 0.85, -1.45], { cast: false });
  B(g, [0.4, 0.1, 0.5], "#2a2a2e", [2.4, 0, -0.6], { cast: false });
  // sun patch decals (afternoon light through unseen window)
  const patchTex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = "rgba(255,226,150,.0)";
    c.clearRect(0, 0, w, h);
    c.fillStyle = "rgba(255,214,130,.85)";
    c.fillRect(6, 6, 54, 54);
    c.fillRect(68, 6, 54, 54);
    c.fillRect(6, 68, 54, 54);
    c.fillRect(68, 68, 54, 54);
  });
  const patchMat = new THREE.MeshBasicMaterial({ map: patchTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.22 });
  const patchFloor = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), patchMat);
  patchFloor.rotation.set(-Math.PI / 2, 0, 0.5);
  patchFloor.position.set(-0.8, 0.03, -0.6);
  g.add(patchFloor);
  const patchWall = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), patchMat);
  patchWall.position.set(-1.7, 1.4, bz + 0.04);
  g.add(patchWall);

  const stairY = (x: number) => (x <= sx0 ? 0 : x >= sx0 + steps * run ? steps * rise : (x - sx0) / run);
  const onStairs = (x: number, z: number) => z < -2.0 && z > -3.6 && x > sx0 - 0.05 && x < 0.68;
  const ground = (x: number, z: number) => {
    if (!onStairs(x, z)) return 0;
    const s = Math.min(steps, Math.floor(stairY(x)) + 1);
    return x <= sx0 ? 0 : s * rise;
  };
  const groundSmooth = (x: number, z: number) => (onStairs(x, z) ? Math.max(0, Math.min(steps * rise, stairY(x) * rise + 0.0)) : 0);

  const update = (s: Record<string, number>) => {
    doorPivot.rotation.y = -(s.cupDoor ?? 0);
    bolt.position.x = 0.5 + (s.bolt ?? 0) * 0.5; // 0 retracted .. 1 locked
    fdPivot.rotation.y = (s.front ?? 0);
    hookKeys[1].visible = (s.keyOnHook ?? 1) > 0.5;
    const st = s.strip ?? 0;
    (stripIn.material as THREE.MeshBasicMaterial).opacity = st * 0.85;
    (stripLine.material as THREE.MeshBasicMaterial).opacity = st;
    (stripShadow.material as THREE.MeshBasicMaterial).opacity = (s.stripShadow ?? 0) * 0.9;
    stripShadow.position.x = 1.2 + (s.stripShadowX ?? 0) * 0.8;
    patchMat.opacity = (s.patch ?? 0.22);
    (shade.material as THREE.MeshStandardMaterial).emissiveIntensity = (s.lampOn ?? 0.8);
    photoG.visible = true;
  };
  return { id: "hall", group: g, origin, lights, ground, groundSmooth, update, keyAnchor: [0, 1, -1] };
}

// ======================================================================
// SCHOOL COURTYARD
// ======================================================================
export function buildCourtyard(origin: V3): SetObj {
  const g = new THREE.Group();
  g.position.set(...origin);
  const lights = mkLights(g, 9);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshStandardMaterial({ map: paveTex(18, 14), roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);
  // school building along back
  const bz = -6;
  B(g, [18, 5.6, 0.6], new THREE.MeshStandardMaterial({ map: brickTex(9, 3), roughness: 0.95 }), [0, 0, bz - 0.3]);
  B(g, [18.4, 0.4, 1.2], "#e8e2d4", [0, 5.6, bz - 0.2]);
  B(g, [18, 0.5, 0.7], "#d6cfbf", [0, 0, bz + 0.02], { cast: false });
  for (let i = -3; i <= 3; i++) {
    if (i === 1) continue;
    B(g, [1.6, 1.5, 0.12], "#f0ebde", [i * 2.5, 1.6, bz + 0.05], { cast: false });
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.3), new THREE.MeshStandardMaterial({ color: "#7aa2bf", roughness: 0.2, metalness: 0.2 }));
    gl.position.set(i * 2.5, 2.25, bz + 0.12);
    g.add(gl);
    B(g, [0.05, 1.3, 0.05], "#f0ebde", [i * 2.5, 1.6, bz + 0.14], { cast: false });
    B(g, [1.4, 0.05, 0.05], "#f0ebde", [i * 2.5, 2.2, bz + 0.14], { cast: false });
    B(g, [1.6, 0.06, 0.3], "#d6cfbf", [i * 2.5, 1.52, bz + 0.2], { cast: false });
  }
  // double doors at x=2.5
  B(g, [2.0, 2.5, 0.2], "#3d5a7a", [2.5, 0, bz + 0.1]);
  B(g, [0.04, 2.4, 0.22], "#e8e2d4", [2.5, 0, bz + 0.1], { cast: false });
  B(g, [2.4, 0.15, 0.4], "#e8e2d4", [2.5, 2.5, bz + 0.15]);
  B(g, [2.6, 0.2, 1.0], "#e8e2d4", [2.5, 0.0, bz + 0.7], { cast: false });
  // school bell on wall above door
  const bellG = new THREE.Group();
  bellG.position.set(2.5, 3.5, bz + 0.5);
  B(g, [0.08, 0.08, 0.5], "#2a2a2e", [2.5, 3.6, bz + 0.3]);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.34, 0.45, 20, 1, true), new THREE.MeshStandardMaterial({ color: "#c9a24a", roughness: 0.3, metalness: 0.8, side: THREE.DoubleSide }));
  bell.position.y = -0.3;
  bellG.add(bell);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), brass());
  cap.position.y = -0.05;
  bellG.add(cap);
  const clap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mat("#2a2a2e"));
  clap.position.y = -0.55;
  bellG.add(clap);
  g.add(bellG);
  // side wall + gate (right), railings
  for (let i = 0; i < 24; i++) B(g, [0.05, 1.5, 0.05], "#2f3a2f", [8.5, 0, -5 + i * 0.5], { cast: false });
  B(g, [0.05, 0.05, 12], "#2f3a2f", [8.5, 1.45, 1.0], { cast: false });
  B(g, [0.05, 0.05, 12], "#2f3a2f", [8.5, 0.3, 1.0], { cast: false });
  // trees in planters
  for (const tx of [-5.5, 6]) {
    B(g, [1.4, 0.4, 1.4], "#8a8272", [tx, 0, bz + 1.6]);
    cyl(g, 0.12, 0.16, 2.0, "#5a3e2a", [tx, 0.4, bz + 1.6]);
    sphere(g, 1.1, "#4f8f45", [tx, 3.0, bz + 1.6], [1, 0.9, 1]);
    sphere(g, 0.8, "#5da04e", [tx + 0.6, 2.7, bz + 1.9]);
  }
  // benches
  for (const bx of [-5, 5.2]) {
    B(g, [1.8, 0.06, 0.5], "#a9763f", [bx, 0.45, -1.2]);
    B(g, [1.8, 0.4, 0.05], "#a9763f", [bx, 0.5, -1.45]);
    B(g, [0.06, 0.45, 0.5], "#2a2a2e", [bx - 0.8, 0, -1.2]);
    B(g, [0.06, 0.45, 0.5], "#2a2a2e", [bx + 0.8, 0, -1.2]);
  }
  // hopscotch
  for (let i = 0; i < 6; i++) B(g, [0.6, 0.01, 0.6], i % 2 ? "#d9d36a" : "#e68a6a", [-3.2, 0.005, 2.5 - i * 0.62], { cast: false });
  // basketball hoop
  cyl(g, 0.06, 0.06, 3.0, "#555a62", [-7.5, 0, -2]);
  B(g, [1.0, 0.7, 0.04], "#eeeeee", [-7.5, 2.7, -1.7]);
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 6, 16), mat("#d9622a"));
  hoop.rotation.x = Math.PI / 2;
  hoop.position.set(-7.5, 2.7, -1.4);
  g.add(hoop);
  // storage box (cubby) with hinged lid; front gap y[0.45,0.8] for shoes
  const box = new THREE.Group();
  box.position.set(0, 0, -3.8);
  const bw = 1.3,
    bd = 0.95;
  const boxMat = mat("#3f78a8", 0.7);
  B(box, [bw, 0.06, bd], boxMat, [0, 0, 0]); // floor
  B(box, [0.06, 1.0, bd], boxMat, [-bw / 2 + 0.03, 0, 0]);
  B(box, [0.06, 1.0, bd], boxMat, [bw / 2 - 0.03, 0, 0]);
  B(box, [bw, 1.0, 0.06], boxMat, [0, 0, -bd / 2 + 0.03]);
  B(box, [bw, 0.45, 0.06], boxMat, [0, 0, bd / 2 - 0.03]); // lower front
  B(box, [bw, 0.2, 0.06], boxMat, [0, 0.8, bd / 2 - 0.03]); // upper front lip
  B(box, [bw - 0.1, 0.01, bd - 0.1], "#1a1a22", [0, 0.07, 0], { cast: false });
  for (const bx of [-0.45, 0.45]) B(box, [0.12, 0.02, 0.07], "#e8e2d4", [bx, 0.9, bd / 2 - 0.01], { cast: false });
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 1.0, -bd / 2);
  B(lidPivot, [bw + 0.06, 0.07, bd + 0.06], "#4d8ac0", [0, 0, bd / 2], { round: 0.015 });
  B(lidPivot, [0.5, 0.04, 0.06], "#e8e2d4", [0, 0.07, bd - 0.05], { cast: false });
  box.add(lidPivot);
  g.add(box);
  // stack of crates / bags / water fountain
  B(g, [0.5, 0.35, 0.4], "#c48a3a", [2.8, 0, -4.8]);
  B(g, [0.5, 0.35, 0.4], "#4f8a6a", [2.6, 0.35, -4.8]);
  B(g, [0.45, 0.5, 0.2], "#b5382a", [-2.4, 0, -5.2]);
  B(g, [0.45, 0.5, 0.2], "#2a5aa0", [-2.0, 0, -5.3]);
  // bin
  cyl(g, 0.3, 0.26, 0.8, "#4a5a50", [-4.0, 0, -5.2]);

  const update = (s: Record<string, number>) => {
    lidPivot.rotation.x = -(s.lid ?? 0);
    bellG.rotation.z = Math.sin((s.bellT ?? 0) * 38) * (s.bell ?? 0) * 0.5;
    clap.position.x = -Math.sin((s.bellT ?? 0) * 38) * (s.bell ?? 0) * 0.2;
  };
  return { id: "court", group: g, origin, lights, ground: () => 0, groundSmooth: () => 0, update, keyAnchor: [0, 1, -2] };
}

// ======================================================================
// MEMORY: sunny street, fallen bicycle
// ======================================================================
export function buildMemory(origin: V3): SetObj {
  const g = new THREE.Group();
  g.position.set(...origin);
  const lights = mkLights(g, 6);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshStandardMaterial({ map: noiseTex("#79a85a", ["#6a984c", "#88b564", "#73a050"], 18, 14), roughness: 1 }));
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  g.add(grass);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(40, 3.4), new THREE.MeshStandardMaterial({ color: "#6d6d72", roughness: 1 }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.01, 2.2);
  road.receiveShadow = true;
  g.add(road);
  B(g, [40, 0.1, 0.25], "#b9b4a8", [0, 0, 0.45]);
  B(g, [40, 0.01, 1.4], "#c9c3b4", [0, 0.0, -0.4], { cast: false }); // pavement
  // fence + hedge + house
  B(g, [24, 1.2, 0.5], "#4f8a45", [0, 0, -4.6], { round: 0.2 });
  for (let i = -20; i <= 20; i++) B(g, [0.1, 0.9, 0.04], "#f2ede2", [i * 0.3, 0, -3.6], { cast: false });
  B(g, [6, 3.2, 3], "#e8c7a0", [-4, 0, -8]);
  B(g, [6.4, 0.2, 3.4], "#8a4a3a", [-4, 3.2, -8]);
  cyl(g, 0.2, 0.28, 2.6, "#5a3e2a", [4.5, 0, -5.2]);
  sphere(g, 1.7, "#5a9a4a", [4.5, 3.5, -5.2]);
  sphere(g, 1.2, "#69aa55", [5.6, 3.0, -4.9]);
  // bicycle on its side near (0,0,0.0)
  const bike = new THREE.Group();
  bike.position.set(-0.3, 0.12, -0.2);
  bike.rotation.set(0, 0.5, 0);
  const red = mat("#d0342a", 0.5);
  for (const wx of [-0.5, 0.5]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 8, 24), mat("#222"));
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(wx, 0.0, 0);
    wheel.castShadow = true;
    bike.add(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 8), mat("#999"));
    hub.position.set(wx, 0, 0);
    bike.add(hub);
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.004, 0.004), mat("#aaa"));
      sp.rotation.y = (i * Math.PI) / 6;
      sp.position.set(wx, 0, 0);
      bike.add(sp);
    }
  }
  B(bike, [0.9, 0.04, 0.04], red, [0, 0.0, 0.0], { rot: [0, 0.0, 0.25] });
  B(bike, [0.5, 0.04, 0.04], red, [0.0, 0.0, 0.0], { rot: [0, 0.0, -0.8] });
  B(bike, [0.04, 0.04, 0.45], "#222", [0.5, 0.3, 0.0]);
  B(bike, [0.18, 0.05, 0.1], "#222", [-0.45, 0.17, 0.0]);
  g.add(bike);
  const update = () => {};
  return { id: "memory", group: g, origin, lights, ground: () => 0, groundSmooth: () => 0, update, keyAnchor: [0, 0.5, 0] };
}

export { starGeo };
