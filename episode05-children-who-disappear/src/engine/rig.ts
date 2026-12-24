// Roblox-style blocky character rig with connected neck, 2-bone IK arms/legs,
// eye direction, restrained facial acting and contact marks.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type V3 = [number, number, number];

export interface CharSpec {
  id: string;
  scale: number;
  headScale?: number;
  skin: string;
  shirt: string;
  shirt2?: string; // accent stripe / cardigan front
  pants: string;
  shoes: string;
  hair: string;
  hairStyle: "short" | "long" | "bun" | "none" | "messy";
  glove?: string;
  coat?: string; // long coat colour (Seeker)
  hood?: boolean;
  mask?: boolean;
  pendant?: boolean;
  clip?: boolean; // yellow star hair clip
  pocket?: boolean;
  sleeve?: string;
}

export interface Face {
  brow: number; // raise
  tilt: number; // inner brow raised (worry) positive, lowered (anger) negative
  mouth: number; // open 0..1
  smile: number; // -1..1
  close: number; // eye close 0..1
  roll: number; // eye roll 0..1
}

export interface Pose {
  pos: V3; // ground point under hips
  yaw: number;
  tilt?: number; // rotate about local x (pi/2 = prone, -pi/2 = supine)
  crouch?: number; // 0..1
  y?: number; // absolute root height above ground (overrides crouch)
  lean?: number;
  twist?: number;
  lat?: number;
  look?: V3 | null;
  hd?: V3; // head yaw/pitch/roll offsets
  hL?: V3 | null;
  hR?: V3 | null;
  fL?: V3 | null;
  fR?: V3 | null;
  pL?: V3; // local pole hints
  pR?: V3;
  gait?: { phase: number; amp: number };
  face?: Partial<Face>;
  mark?: { armR?: number; armL?: number; legL?: number; legR?: number };
  mask?: number; // 0 worn, >0 removing, 1 in hand
  hood?: boolean;
  pendant?: number;
  shown?: boolean;
  handUp?: number;
  fb?: number; // foot base offset
  tear?: number; // left sleeve torn off
}

const FACE0: Face = { brow: 0, tilt: 0, mouth: 0, smile: 0, close: 0, roll: 0 };

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, rough = 0.78, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const key = color + rough + JSON.stringify(extra);
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02, ...extra });
    matCache.set(key, m);
  }
  return m;
}
export const rbox = (w: number, h: number, d: number, r = 0.025) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
function mesh(g: THREE.BufferGeometry, m: THREE.Material, cast = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = cast;
  o.receiveShadow = true;
  return o;
}

export function starShape(R: number, r: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    const x = Math.cos(a) * rad,
      y = Math.sin(a) * rad;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}
export function starGeo(R: number, depth: number) {
  const g = new THREE.ExtrudeGeometry(starShape(R, R * 0.46), { depth, bevelEnabled: true, bevelSize: R * 0.06, bevelThickness: depth * 0.3, bevelSegments: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
}

let printTex: THREE.CanvasTexture | null = null;
export function handprintTexture() {
  if (printTex) return printTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  x.clearRect(0, 0, 128, 128);
  x.fillStyle = "#ff2630";
  x.strokeStyle = "#ffe0da";
  x.lineWidth = 5;
  const draw = (fill: boolean) => {
    const shapes: [number, number, number, number, number][] = [
      [40, 62, 50, 52, 14],
      [40, 22, 11, 52, 5],
      [53, 10, 11, 60, 5],
      [66, 10, 11, 60, 5],
      [79, 22, 11, 52, 5],
      [10, 64, 36, 13, 6],
    ];
    for (const [a, b, w, h, r] of shapes) {
      x.beginPath();
      x.roundRect(a, b, w, h, r);
      if (fill) x.fill();
      else x.stroke();
    }
  };
  draw(false);
  draw(true);
  printTex = new THREE.CanvasTexture(c);
  printTex.colorSpace = THREE.SRGBColorSpace;
  return printTex;
}

const Y = new THREE.Vector3(0, 1, 0);
const qa = new THREE.Quaternion(),
  qb = new THREE.Quaternion(),
  qc = new THREE.Quaternion(),
  qd = new THREE.Quaternion();
const eA = new THREE.Euler();
const mA = new THREE.Matrix4();

function qEuler(x: number, y: number, z: number, out: THREE.Quaternion) {
  eA.set(x, y, z, "YXZ");
  return out.setFromEuler(eA);
}

/** orient object so its +Y runs along `dir`, with +Z biased to `pole` */
function orientBone(o: THREE.Object3D, dir: THREE.Vector3, pole: THREE.Vector3) {
  const y = new THREE.Vector3().copy(dir).normalize();
  const z = new THREE.Vector3().copy(pole).addScaledVector(y, -pole.dot(y));
  if (z.lengthSq() < 1e-6) z.set(0, 0, 1).addScaledVector(y, -y.z);
  z.normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  mA.makeBasis(x, y, z);
  o.quaternion.setFromRotationMatrix(mA);
}

function ik2(root: THREE.Vector3, target: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3, mid: THREE.Vector3, end: THREE.Vector3) {
  const d = new THREE.Vector3().copy(target).sub(root);
  let dist = d.length();
  const maxD = (l1 + l2) * 0.998;
  if (dist > maxD) dist = maxD;
  if (dist < 0.05) dist = 0.05;
  d.normalize();
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
  const p = new THREE.Vector3().copy(pole).addScaledVector(d, -pole.dot(d));
  if (p.lengthSq() < 1e-6) p.set(0, -1, 0).addScaledVector(d, d.y);
  p.normalize();
  mid.copy(root).addScaledVector(d, a).addScaledVector(p, h);
  end.copy(root).addScaledVector(d, dist);
  return { p };
}

export const smooth = (x: number) => x * x * (3 - 2 * x);

export class Rig {
  spec: CharSpec;
  group = new THREE.Group();
  s: number;
  hs: number;
  root = new THREE.Vector3();
  head = new THREE.Vector3();
  chest = new THREE.Vector3();
  hand = [new THREE.Vector3(), new THREE.Vector3()]; // 0 = left (+x local), 1 = right
  handQ = [new THREE.Quaternion(), new THREE.Quaternion()];
  foot = [new THREE.Vector3(), new THREE.Vector3()];
  pocket = new THREE.Vector3();
  torsoQ = new THREE.Quaternion();
  headQ = new THREE.Quaternion();
  rootQ = new THREE.Quaternion();
  elbow = [new THREE.Vector3(), new THREE.Vector3()];

  private pelvis = new THREE.Group();
  private torso = new THREE.Group();
  private neck: THREE.Mesh;
  private headG = new THREE.Group();
  private eyes: { g: THREE.Group; pupil: THREE.Mesh }[] = [];
  private brows: THREE.Mesh[] = [];
  private mouthL!: THREE.Mesh;
  private mouthR!: THREE.Mesh;
  private mouthO!: THREE.Mesh;
  private faceG = new THREE.Group();
  private maskG = new THREE.Group();
  private hoodG = new THREE.Group();
  private pendantG = new THREE.Group();
  private upperArm: THREE.Group[] = [];
  private foreArm: THREE.Group[] = [];
  private upperLeg: THREE.Group[] = [];
  private lowerLeg: THREE.Group[] = [];
  private shoe: THREE.Group[] = [];
  private marks: THREE.Group[] = [];
  private sleeveM: THREE.Mesh[] = [];
  private bareM: THREE.Mesh[] = [];
  private l1a = 0.32;
  private l2a = 0.29;
  private l1l = 0.44;
  private l2l = 0.44;
  private seed: number;

  constructor(spec: CharSpec) {
    this.spec = spec;
    this.s = spec.scale;
    this.hs = spec.headScale ?? 1;
    this.seed = [...spec.id].reduce((a, c) => a + c.charCodeAt(0), 0);
    const s = this.s;
    const skin = mat(spec.skin, 0.7);
    const shirt = mat(spec.shirt, 0.9);
    const sleeve = mat(spec.sleeve ?? spec.shirt, 0.9);
    const pants = mat(spec.pants, 0.85);
    const glove = mat(spec.glove ?? spec.skin, spec.glove ? 0.6 : 0.7);
    const g = this.group;

    const pel = mesh(rbox(0.44 * s, 0.2 * s, 0.27 * s), pants);
    this.pelvis.add(pel);
    if (spec.coat) {
      const sk = mesh(rbox(0.5 * s, 0.5 * s, 0.32 * s, 0.05), mat(spec.coat, 0.95));
      sk.position.y = -0.2 * s;
      this.pelvis.add(sk);
    }
    g.add(this.pelvis);

    const tm = mesh(rbox(0.5 * s, 0.62 * s, 0.28 * s, 0.04), shirt);
    tm.position.y = 0.4 * s;
    this.torso.add(tm);
    if (spec.shirt2) {
      const front = mesh(rbox(0.16 * s, 0.6 * s, 0.01 * s, 0.004), mat(spec.shirt2, 0.9));
      front.position.set(0, 0.4 * s, 0.145 * s);
      front.castShadow = false;
      this.torso.add(front);
    }
    if (spec.pocket) {
      const pk = mesh(rbox(0.3 * s, 0.14 * s, 0.014 * s, 0.006), mat(new THREE.Color(spec.shirt).multiplyScalar(0.78).getStyle(), 0.9));
      pk.position.set(0, 0.2 * s, 0.145 * s);
      this.torso.add(pk);
    }
    if (spec.coat) {
      const collar = mesh(rbox(0.54 * s, 0.1 * s, 0.34 * s, 0.04), mat(spec.coat, 0.95));
      collar.position.y = 0.68 * s;
      this.torso.add(collar);
      const bt = mesh(rbox(0.52 * s, 0.07 * s, 0.3 * s, 0.02), mat("#0d0e12", 0.9));
      bt.position.y = 0.16 * s;
      this.torso.add(bt);
    }
    if (spec.pendant) {
      const chain = mesh(new THREE.TorusGeometry(0.09 * s, 0.007 * s, 4, 14, Math.PI), mat("#d9d3c0", 0.4, { metalness: 0.8 }), false);
      chain.rotation.z = Math.PI;
      chain.position.set(0, 0.72 * s, 0.14 * s);
      this.pendantG.add(chain);
      const star = mesh(starGeo(0.085 * s, 0.02 * s), mat("#ffd21f", 0.3, { emissive: "#c98a00", emissiveIntensity: 0.55, metalness: 0.3 }), false);
      star.position.set(0, 0.58 * s, 0.162 * s);
      this.pendantG.add(star);
      this.torso.add(this.pendantG);
    }
    g.add(this.torso);

    this.neck = mesh(new THREE.CylinderGeometry(0.07, 0.08, 1, 10), skin);
    g.add(this.neck);

    const H = 0.42;
    const hm = mesh(rbox(H, H, 0.4, 0.07), skin);
    this.headG.add(hm);
    this.buildHair(spec);
    this.buildFace();
    g.add(this.headG);
    this.headG.scale.setScalar(s * this.hs);

    if (spec.mask) {
      const mm = mesh(rbox(0.45, 0.46, 0.05, 0.03), mat("#ece8dd", 0.45));
      this.maskG.add(mm);
      const slit = mat("#0b0b0e", 0.9);
      for (const sx of [-1, 1]) {
        const e = mesh(rbox(0.1, 0.03, 0.02, 0.01), slit, false);
        e.position.set(sx * 0.1, 0.05, 0.028);
        e.rotation.z = -sx * 0.12;
        this.maskG.add(e);
      }
      const ridge = mesh(rbox(0.04, 0.15, 0.04, 0.015), mat("#f6f3ea", 0.45), false);
      ridge.position.set(0, -0.03, 0.035);
      this.maskG.add(ridge);
      const m2 = mesh(rbox(0.1, 0.012, 0.01, 0.004), slit, false);
      m2.position.set(0, -0.14, 0.03);
      this.maskG.add(m2);
      g.add(this.maskG);
      this.faceG.visible = false;
    }
    if (spec.hood) {
      const hm2 = mat(spec.coat ?? "#15161b", 0.95);
      const t = mesh(rbox(0.47, 0.14, 0.47, 0.05), hm2);
      t.position.y = 0.2;
      this.hoodG.add(t);
      const b = mesh(rbox(0.47, 0.44, 0.11, 0.05), hm2);
      b.position.set(0, -0.02, -0.2);
      this.hoodG.add(b);
      for (const sx of [-1, 1]) {
        const sd = mesh(rbox(0.06, 0.34, 0.4, 0.03), hm2);
        sd.position.set(sx * 0.225, 0.04, -0.02);
        this.hoodG.add(sd);
      }
      this.headG.add(this.hoodG);
    }

    for (let i = 0; i < 2; i++) {
      const ua = new THREE.Group();
      const um = mesh(rbox(0.16 * s, this.l1a * s, 0.16 * s, 0.035), sleeve);
      um.position.y = (this.l1a * s) / 2;
      ua.add(um);
      g.add(ua);
      this.upperArm.push(ua);

      const fa = new THREE.Group();
      const L2 = this.l2a * s;
      const sl = mesh(rbox(0.15 * s, (this.l2a - 0.1) * s, 0.15 * s, 0.03), sleeve);
      sl.position.y = ((this.l2a - 0.1) * s) / 2;
      fa.add(sl);
      this.sleeveM.push(sl);
      const bare = mesh(rbox(0.135 * s, (this.l2a - 0.08) * s, 0.135 * s, 0.03), skin);
      bare.position.y = ((this.l2a - 0.08) * s) / 2;
      bare.visible = false;
      fa.add(bare);
      this.bareM.push(bare);
      const hand = mesh(rbox(0.13 * s, 0.15 * s, 0.12 * s, 0.03), glove);
      hand.position.y = L2 - 0.045 * s;
      fa.add(hand);
      g.add(fa);
      this.foreArm.push(fa);

      const ul = new THREE.Group();
      const ulm = mesh(rbox(0.19 * s, this.l1l * s, 0.19 * s, 0.04), pants);
      ulm.position.y = (this.l1l * s) / 2;
      ul.add(ulm);
      g.add(ul);
      this.upperLeg.push(ul);

      const ll = new THREE.Group();
      const llm = mesh(rbox(0.17 * s, this.l2l * s * 0.8, 0.17 * s, 0.035), pants);
      llm.position.y = (this.l2l * s * 0.8) / 2;
      ll.add(llm);
      const sock = mesh(rbox(0.15 * s, this.l2l * s * 0.28, 0.15 * s, 0.03), spec.coat ? mat("#0e0f13") : skin);
      sock.position.y = this.l2l * s - this.l2l * s * 0.14;
      ll.add(sock);
      g.add(ll);
      this.lowerLeg.push(ll);

      const sh = new THREE.Group();
      const shm = mesh(rbox(0.19 * s, 0.1 * s, 0.33 * s, 0.04), mat(spec.shoes, 0.7));
      shm.position.set(0, -0.03 * s, 0.07 * s);
      sh.add(shm);
      const sole = mesh(rbox(0.2 * s, 0.03 * s, 0.34 * s, 0.01), mat("#efefea", 0.8), false);
      sole.position.set(0, -0.075 * s, 0.07 * s);
      sh.add(sole);
      g.add(sh);
      this.shoe.push(sh);
    }
    const bandMat = new THREE.MeshBasicMaterial({ color: "#b5121c" });
    const printMat = new THREE.MeshBasicMaterial({ map: handprintTexture(), transparent: true, depthWrite: false });
    for (let k = 0; k < 4; k++) {
      const mg = new THREE.Group();
      const isArm = k < 2;
      const w = (isArm ? 0.172 : 0.19) * s;
      const band = new THREE.Mesh(new THREE.BoxGeometry(w, (isArm ? 0.07 : 0.06) * s, w), bandMat);
      mg.add(band);
      const psz = (isArm ? 0.17 : 0.2) * s;
      for (let f = 0; f < 4; f++) {
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(psz, psz), printMat);
        const a = (f * Math.PI) / 2;
        pl.position.set(Math.sin(a) * (w / 2 + 0.004), 0, Math.cos(a) * (w / 2 + 0.004));
        pl.rotation.y = a;
        mg.add(pl);
      }
      mg.visible = false;
      this.marks.push(mg);
      g.add(mg);
    }
    this.group.traverse((o) => {
      o.frustumCulled = false;
    });
  }

  private buildHair(spec: CharSpec) {
    if (spec.hairStyle === "none") return;
    const hm = mat(spec.hair, 0.9);
    const add = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const m = mesh(rbox(w, h, d, 0.05), hm);
      m.position.set(x, y, z);
      this.headG.add(m);
    };
    add(0.45, 0.13, 0.45, 0, 0.2, 0);
    add(0.45, 0.28, 0.08, 0, 0.05, -0.2);
    add(0.06, 0.2, 0.34, -0.225, 0.1, -0.02);
    add(0.06, 0.2, 0.34, 0.225, 0.1, -0.02);
    add(0.4, 0.05, 0.05, 0, 0.17, 0.2);
    if (spec.hairStyle === "long") {
      add(0.46, 0.55, 0.1, 0, -0.1, -0.2);
      add(0.07, 0.4, 0.2, -0.225, -0.08, -0.1);
      add(0.07, 0.4, 0.2, 0.225, -0.08, -0.1);
    }
    if (spec.hairStyle === "bun") {
      const b = mesh(new THREE.SphereGeometry(0.11, 10, 8), hm);
      b.position.set(0, 0.3, -0.14);
      this.headG.add(b);
    }
    if (spec.hairStyle === "messy") {
      add(0.2, 0.1, 0.2, -0.1, 0.29, 0.02);
      add(0.16, 0.1, 0.16, 0.12, 0.28, -0.05);
    }
    if (spec.clip) {
      const c = mesh(starGeo(0.075, 0.025), mat("#ffd21f", 0.3, { emissive: "#c98a00", emissiveIntensity: 0.5 }), false);
      c.position.set(-0.24, 0.14, 0.12);
      c.rotation.y = -Math.PI / 2;
      this.headG.add(c);
    }
  }

  private buildFace() {
    const white = mat("#f4f4f0", 0.5);
    const dark = mat("#17110f", 0.6);
    for (const sx of [-1, 1]) {
      const eg = new THREE.Group();
      eg.position.set(sx * 0.1, 0.03, 0.2);
      const e = mesh(new THREE.SphereGeometry(0.052, 12, 8), white, false);
      e.scale.set(1, 1.05, 0.35);
      eg.add(e);
      const p = mesh(new THREE.SphereGeometry(0.03, 10, 8), dark, false);
      p.scale.set(1, 1, 0.4);
      p.position.z = 0.012;
      eg.add(p);
      this.eyes.push({ g: eg, pupil: p });
      this.faceG.add(eg);
      const b = mesh(rbox(0.11, 0.025, 0.02, 0.008), dark, false);
      b.position.set(sx * 0.1, 0.115, 0.205);
      this.brows.push(b);
      this.faceG.add(b);
    }
    const mm = mat("#3a1818", 0.7);
    this.mouthL = mesh(rbox(0.06, 0.022, 0.02, 0.008), dark, false);
    this.mouthR = mesh(rbox(0.06, 0.022, 0.02, 0.008), dark, false);
    this.mouthL.position.set(-0.03, -0.1, 0.205);
    this.mouthR.position.set(0.03, -0.1, 0.205);
    this.mouthO = mesh(rbox(0.08, 0.05, 0.015, 0.012), mm, false);
    this.mouthO.position.set(0, -0.105, 0.203);
    this.faceG.add(this.mouthL, this.mouthR, this.mouthO);
    this.headG.add(this.faceG);
  }

  /** apply a pose. ground(x,z) gives walkable surface height. */
  apply(p: Pose, tSec: number, ground: (x: number, z: number) => number) {
    const s = this.s;
    this.group.visible = p.shown !== false;
    if (p.shown === false) return;
    const tilt = p.tilt ?? 0;
    const upright = Math.abs(tilt) < 0.02;
    const legL = (this.l1l + this.l2l) * s;
    const ankleH = 0.06 * s;
    const amp = p.gait?.amp ?? 0;
    const ph = p.gait?.phase ?? 0;

    qEuler(0, p.yaw, 0, qa);
    qEuler(tilt, 0, 0, qb);
    this.rootQ.copy(qa).multiply(qb);
    const fwd = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    const side = new THREE.Vector3(Math.cos(p.yaw), 0, -Math.sin(p.yaw));

    const crouch = p.crouch ?? 0;
    const base = ankleH + legL * 0.985 + 0.05 * s;
    const rootH = p.y !== undefined ? p.y : base - crouch * 0.5 * legL;
    const bob = upright ? Math.abs(Math.cos(ph)) * -0.025 * s * amp : 0;
    this.root.set(p.pos[0], p.pos[1] + rootH + bob, p.pos[2]);

    this.pelvis.position.copy(this.root);
    this.pelvis.quaternion.copy(this.rootQ);
    qEuler(p.lean ?? 0, p.twist ?? 0, p.lat ?? 0, qc);
    this.torsoQ.copy(this.rootQ).multiply(qc);
    this.torso.position.copy(this.root);
    this.torso.quaternion.copy(this.torsoQ);
    const neckBase = new THREE.Vector3(0, 0.72 * s, 0).applyQuaternion(this.torsoQ).add(this.root);
    this.chest.set(0, 0.5 * s, 0).applyQuaternion(this.torsoQ).add(this.root);
    this.pocket.set(0, 0.22 * s, 0.17 * s).applyQuaternion(this.torsoQ).add(this.root);

    // head
    const hOff = (0.09 + 0.21 * this.hs) * s;
    const hc = new THREE.Vector3(0, hOff, 0).applyQuaternion(this.torsoQ).add(neckBase);
    const look = p.look ? new THREE.Vector3(p.look[0], p.look[1], p.look[2]) : hc.clone().addScaledVector(fwd, 2);
    const dir = look.clone().sub(hc).normalize();
    qd.copy(this.torsoQ).invert();
    const dl = dir.clone().applyQuaternion(qd);
    const yw = Math.atan2(dl.x, dl.z);
    const pt = Math.atan2(-dl.y, Math.hypot(dl.x, dl.z));
    const yawL = Math.max(-1.15, Math.min(1.15, yw * 0.88));
    const ptL = Math.max(-0.6, Math.min(0.65, pt * 0.85));
    const hd = p.hd ?? [0, 0, 0];
    qEuler(ptL + hd[1], yawL + hd[0], hd[2], qc);
    this.headQ.copy(this.torsoQ).multiply(qc);
    this.head.copy(neckBase).add(new THREE.Vector3(0, hOff, 0).applyQuaternion(this.headQ));
    this.headG.position.copy(this.head);
    this.headG.quaternion.copy(this.headQ);
    const nd = this.head.clone().sub(neckBase);
    this.neck.position.copy(neckBase).addScaledVector(nd, 0.5);
    this.neck.scale.set(s, nd.length(), s);
    this.neck.quaternion.setFromUnitVectors(Y, nd.clone().normalize());

    // eyes
    qd.copy(this.headQ).invert();
    const eh = dir.clone().applyQuaternion(qd);
    const f: Face = { ...FACE0, ...(p.face ?? {}) };
    const ex = Math.max(-1, Math.min(1, Math.atan2(eh.x, eh.z) / 0.5)) * 0.02;
    const ey = Math.max(-1, Math.min(1, Math.atan2(eh.y, eh.z) / 0.5)) * 0.016;
    const ba = ((tSec + this.seed * 0.37) % 3.6) / 3.6;
    const blink = Math.max(f.close, ba > 0.965 ? 1 - Math.abs((ba - 0.9825) / 0.0175) : 0);
    const rollA = -Math.PI / 2 + f.roll * Math.PI * 2;
    const rollW = f.roll > 0 ? Math.sin(Math.min(1, f.roll) * Math.PI) : 0;
    for (const e of this.eyes) {
      e.pupil.position.x = ex + Math.cos(rollA) * 0.024 * rollW;
      e.pupil.position.y = ey + Math.sin(rollA) * 0.02 * rollW + 0.014 * rollW;
      e.g.scale.y = 1 - 0.88 * blink;
    }
    for (let i = 0; i < 2; i++) {
      const sx = i === 0 ? -1 : 1;
      this.brows[i].position.y = 0.115 + f.brow * 0.035;
      this.brows[i].rotation.z = -sx * f.tilt * 0.45;
    }
    const sm = f.smile;
    this.mouthL.rotation.z = -sm * 0.55;
    this.mouthR.rotation.z = sm * 0.55;
    this.mouthL.position.y = this.mouthR.position.y = -0.1 + Math.max(0, sm) * 0.012;
    this.mouthO.visible = f.mouth > 0.05;
    this.mouthO.scale.set(1, 0.3 + f.mouth * 1.6, 1);
    this.mouthL.visible = this.mouthR.visible = f.mouth <= 0.05;

    // mask / hood / pendant
    const maskT = p.mask ?? 0;
    if (this.spec.mask) {
      this.faceG.visible = maskT > 0.02;
      this.maskG.visible = true;
      if (maskT < 0.001) {
        this.maskG.position.copy(this.head).add(new THREE.Vector3(0, 0, 0.225 * s * this.hs).applyQuaternion(this.headQ));
        this.maskG.quaternion.copy(this.headQ);
        this.maskG.scale.setScalar(s * this.hs);
      }
    }
    if (this.spec.hood) this.hoodG.visible = p.hood !== false;
    if (this.spec.pendant) this.pendantG.visible = (p.pendant ?? (this.spec.mask ? 0 : 1)) > 0.5;

    // arms
    const shW = 0.335 * s;
    for (let i = 0; i < 2; i++) {
      const sg = i === 0 ? 1 : -1;
      const sh = new THREE.Vector3(sg * shW, 0.65 * s, 0).applyQuaternion(this.torsoQ).add(this.root);
      const exp = i === 0 ? p.hL : p.hR;
      const target = new THREE.Vector3();
      if (exp) target.set(exp[0], exp[1], exp[2]);
      else {
        const arm = (this.l1a + this.l2a) * s * 0.92;
        const sw = Math.sin(ph + (i === 0 ? 0 : Math.PI)) * 0.13 * s * amp * -1;
        target.set(sg * 0.045 * s, -arm + (p.handUp ?? 0) * 0.2 * s, 0.04 * s + sw).applyQuaternion(this.rootQ).add(sh);
      }
      const pl = (i === 0 ? p.pL : p.pR) ?? [sg * 0.5, -0.6, -0.7];
      const pole = new THREE.Vector3(pl[0], pl[1], pl[2]).applyQuaternion(this.rootQ);
      const mid = new THREE.Vector3(),
        end = new THREE.Vector3();
      const r = ik2(sh, target, this.l1a * s, this.l2a * s, pole, mid, end);
      this.upperArm[i].position.copy(sh);
      orientBone(this.upperArm[i], mid.clone().sub(sh), r.p);
      this.foreArm[i].position.copy(mid);
      orientBone(this.foreArm[i], end.clone().sub(mid), r.p);
      this.hand[i].copy(end);
      this.handQ[i].copy(this.foreArm[i].quaternion);
      this.elbow[i].copy(mid);
    }
    // legs
    for (let i = 0; i < 2; i++) {
      const sg = i === 0 ? 1 : -1;
      const hip = new THREE.Vector3(sg * 0.11 * s, -0.05 * s, 0).applyQuaternion(this.rootQ).add(this.root);
      const exp = i === 0 ? p.fL : p.fR;
      const target = new THREE.Vector3();
      let footLift = 0;
      if (exp) target.set(exp[0], exp[1], exp[2]);
      else if (upright) {
        const ph2 = ph + (i === 0 ? 0 : Math.PI);
        const gs = Math.sin(ph2) * 0.22 * s * amp;
        footLift = Math.max(0, Math.cos(ph2)) * 0.11 * s * amp;
        target.set(p.pos[0], 0, p.pos[2]).addScaledVector(side, sg * 0.11 * s).addScaledVector(fwd, gs);
        target.y = ground(target.x, target.z) + ankleH + footLift + (p.fb ?? 0);
      } else {
        target.set(sg * 0.11 * s, -legL * 0.97, 0).applyQuaternion(this.rootQ).add(this.root);
      }
      const pl = new THREE.Vector3(sg * 0.1, 0.1, 1).applyQuaternion(this.rootQ);
      const mid = new THREE.Vector3(),
        end = new THREE.Vector3();
      const r = ik2(hip, target, this.l1l * s, this.l2l * s, pl, mid, end);
      this.upperLeg[i].position.copy(hip);
      orientBone(this.upperLeg[i], mid.clone().sub(hip), r.p);
      this.lowerLeg[i].position.copy(mid);
      orientBone(this.lowerLeg[i], end.clone().sub(mid), r.p);
      this.foot[i].copy(end);
      this.shoe[i].position.copy(end);
      qEuler(upright && !exp ? -footLift * 2.2 : 0, 0, 0, qc);
      this.shoe[i].quaternion.copy(upright ? qa : this.rootQ).multiply(qc);
    }
    this.sleeveM[0].visible = !p.tear;
    this.bareM[0].visible = !!p.tear;
    // marks
    const mk = p.mark ?? {};
    const lv = [mk.armL ?? 0, mk.armR ?? 0, mk.legL ?? 0, mk.legR ?? 0];
    for (let k = 0; k < 4; k++) {
      const g = this.marks[k];
      g.visible = lv[k] > 0.001;
      if (!g.visible) continue;
      const isArm = k < 2;
      const idx = k % 2;
      const bone = isArm ? this.foreArm[idx] : this.lowerLeg[idx];
      const len = (isArm ? this.l2a : this.l2l) * s;
      const off = isArm ? len - 0.12 * s : len - 0.1 * s;
      g.position.copy(bone.position).add(new THREE.Vector3(0, off, 0).applyQuaternion(bone.quaternion));
      g.quaternion.copy(bone.quaternion);
      const l = Math.min(1, lv[k]);
      const pulse = 1 + (1 - l) * 0.9;
      g.scale.set(pulse, 1, pulse);
    }
    // mask travelling to hand
    if (this.spec.mask && maskT >= 0.001) {
      const k = smooth(Math.min(1, maskT));
      const faceP = this.head.clone().add(new THREE.Vector3(0, 0, 0.225 * s * this.hs).applyQuaternion(this.headQ));
      const inHand = this.hand[1].clone().add(new THREE.Vector3(0, 0.02, 0.07 * s).applyQuaternion(this.handQ[1]));
      this.maskG.position.copy(faceP).lerp(inHand, k);
      qc.copy(this.headQ).slerp(this.handQ[1], k);
      this.maskG.quaternion.copy(qc);
      this.maskG.scale.setScalar(s * this.hs * (1 - 0.15 * k));
    }
  }
}

export const SPECS: Record<string, CharSpec> = {
  leo: { id: "leo", scale: 0.66, headScale: 1.12, skin: "#e2b48c", shirt: "#1d2f66", shirt2: "#2c448d", pants: "#2b3140", shoes: "#d8d8d2", hair: "#2a1c14", hairStyle: "short" },
  bunty: { id: "bunty", scale: 0.6, headScale: 1.12, skin: "#c98f63", shirt: "#dba51c", pants: "#5a4332", shoes: "#c43b2a", hair: "#16110e", hairStyle: "messy", pocket: true },
  mom: { id: "mom", scale: 0.84, skin: "#e6b896", shirt: "#6d1c2c", shirt2: "#e9dcc4", pants: "#2b2a33", shoes: "#3b2a22", hair: "#3a2216", hairStyle: "bun" },
  dad: { id: "dad", scale: 0.92, skin: "#d9a67e", shirt: "#7b7f88", shirt2: "#5a5e66", pants: "#2d3340", shoes: "#2a211c", hair: "#4a3a2c", hairStyle: "short" },
  maya: { id: "maya", scale: 0.76, skin: "#e2b48c", shirt: "#14151a", coat: "#14151a", sleeve: "#14151a", glove: "#0c0c10", pants: "#1b1c22", shoes: "#0f0f12", hair: "#2a1a12", hairStyle: "long", hood: true, mask: true, pendant: true },
  girl: { id: "girl", scale: 0.66, headScale: 1.1, skin: "#ecc3a0", shirt: "#c4202a", shirt2: "#e8e0d0", sleeve: "#c4202a", pants: "#3a3d52", shoes: "#2a2a30", hair: "#5a3419", hairStyle: "long", clip: true },
  girlDad: { id: "girlDad", scale: 0.92, skin: "#c99a74", shirt: "#2f5a58", pants: "#33322e", shoes: "#241c18", hair: "#1c1411", hairStyle: "short" },
  leoY: { id: "leoY", scale: 0.46, headScale: 1.2, skin: "#e2b48c", shirt: "#3b78b8", pants: "#3b3f4f", shoes: "#c4c4bc", hair: "#2a1c14", hairStyle: "short" },
  mayaY: { id: "mayaY", scale: 0.56, headScale: 1.15, skin: "#e2b48c", shirt: "#8cb86a", pants: "#4a5a7a", shoes: "#a8483a", hair: "#2a1a12", hairStyle: "long", pendant: true },
  kidA: { id: "kidA", scale: 0.62, headScale: 1.12, skin: "#b98055", shirt: "#4f8a6b", pants: "#3a3a48", shoes: "#c9c9c0", hair: "#1a120d", hairStyle: "short" },
  kidB: { id: "kidB", scale: 0.58, headScale: 1.12, skin: "#ecc3a0", shirt: "#7a4aa0", pants: "#44485a", shoes: "#2a2a30", hair: "#a2672c", hairStyle: "long" },
  kidC: { id: "kidC", scale: 0.64, headScale: 1.1, skin: "#8d5a3b", shirt: "#d86b2f", pants: "#2e3446", shoes: "#e8e8e0", hair: "#0f0b09", hairStyle: "messy" },
  kidD: { id: "kidD", scale: 0.56, headScale: 1.14, skin: "#dca880", shirt: "#3f9fc4", pants: "#585040", shoes: "#d0d0c8", hair: "#6b4a2a", hairStyle: "short" },
};
