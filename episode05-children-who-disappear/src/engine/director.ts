// Deterministic, frame-addressable renderer: renderFrame(n) fully defines the image for frame n.
import * as THREE from "three";
import { Rig, SPECS, type Pose, type V3 } from "./rig";
import { buildRoom, buildHall, buildCourtyard, buildMemory, type SetObj } from "./world";
import { makeProps } from "./props";
import { SHOTS, type Shot } from "./timeline";

export const FPS = 30;
export const TOTAL_FRAMES = 3570; // 1:59.00 @ 30fps
export const OUT_W = 1440;
export const OUT_H = 2560;
export const PREVIEW_W = 720;
export const PREVIEW_H = 1280;

export interface LightCfg {
  sky: [string, string];
  stars: number;
  hemi: [string, string, number];
  key: [string, number, V3]; // colour, intensity, direction toward the light (set-local)
  lamp: [string, number, V3];
  fill: [string, number, V3];
  exp: number;
  glow?: number; // horizon glow strength
}

export const PRESETS: Record<string, LightCfg> = {
  night: { sky: ["#04081a", "#18284f"], stars: 1, hemi: ["#5a74b8", "#1c2238", 0.85], key: ["#a9c2ff", 2.6, [0.3, 0.45, -1]], lamp: ["#ffb061", 6, [-1.05, 1.0, -2.0]], fill: ["#7f9ae0", 7, [0.2, 2.3, 0.4]], exp: 1.15, glow: 0 },
  morning: { sky: ["#8fa8c8", "#f0d9c2"], stars: 0, hemi: ["#d6e2f2", "#8a7a68", 1.1], key: ["#ffe4c0", 2.6, [0.35, 0.35, -1]], lamp: ["#ffcf9a", 0, [-1.05, 1.0, -2.0]], fill: ["#fff0dc", 6, [0, 2.3, 1]], exp: 1.1, glow: 0.5 },
  dawn: { sky: ["#2a3d66", "#d89a80"], stars: 0.3, hemi: ["#8496c0", "#3a3440", 0.9], key: ["#ffb890", 1.4, [0.5, 0.15, -1]], lamp: ["#ffb061", 3, [-1.05, 1.0, -2.0]], fill: ["#a8b8e8", 7, [0.2, 2.3, 0.4]], exp: 1.12, glow: 0.8 },
  sunrise: { sky: ["#8fb0dc", "#ffc690"], stars: 0, hemi: ["#f2e0cc", "#8a6c58", 1.0], key: ["#ffd49a", 4.6, [0.5, 0.2, -1]], lamp: ["#ffb061", 0, [-1.05, 1.0, -2.0]], fill: ["#ffe2c0", 4, [0.2, 2.3, 0.4]], exp: 1.15, glow: 1.2 },
  afternoon: { sky: ["#8ab4e0", "#f5e6c8"], stars: 0, hemi: ["#fff0d6", "#7a5a40", 1.0], key: ["#ffd9a0", 2.4, [0.8, 0.7, 0.6]], lamp: ["#ffb060", 10, [-2.2, 1.25, 1.7]], fill: ["#fff0d8", 7, [0, 2.4, 1.5]], exp: 1.1 },
  dusk: { sky: ["#3a4670", "#c98a78"], stars: 0, hemi: ["#8a9ac8", "#3a3040", 1.1], key: ["#8fa5e0", 0.9, [0.8, 0.6, 0.6]], lamp: ["#ffb060", 14, [-2.2, 1.25, 1.7]], fill: ["#ffc890", 10, [1.0, 1.8, 0.6]], exp: 1.1 },
  cupboard: { sky: ["#000", "#000"], stars: 0, hemi: ["#7a8cc8", "#2a2030", 1.2], key: ["#000", 0, [0, 1, 0]], lamp: ["#ffc07a", 7, [1.6, 0.12, -1.8]], fill: ["#9aaae0", 7, [1.7, 1.2, -3.0]], exp: 1.3 },
  cupboardOpen: { sky: ["#000", "#000"], stars: 0, hemi: ["#5568a0", "#1a1420", 0.4], key: ["#000", 0, [0, 1, 0]], lamp: ["#ffc888", 26, [1.6, 1.9, 0.4]], fill: ["#9aaae0", 6.0, [1.6, 1.1, -3.1]], exp: 1.15 },
  struggle: { sky: ["#3a4670", "#c98a78"], stars: 0, hemi: ["#9aaad8", "#3a3040", 1.5], key: ["#8fa5e0", 1.2, [0.8, 0.6, 0.6]], lamp: ["#ffc080", 34, [0.9, 1.9, 1.6]], fill: ["#ffd0a0", 10, [1.6, 1.2, -0.6]], exp: 1.15 },
  court: { sky: ["#5aa0e0", "#dcecf5"], stars: 0, hemi: ["#dce8ff", "#8a7a60", 1.05], key: ["#fff0cc", 3.4, [-0.6, 0.8, 0.7]], lamp: ["#fff", 0, [0, 3, 0]], fill: ["#fff4e0", 4, [0, 3, 2]], exp: 1.05 },
  memory: { sky: ["#ffd9a0", "#ffe9c2"], stars: 0, hemi: ["#ffe6bf", "#a8884a", 1.15], key: ["#ffd08a", 3.4, [-0.4, 0.5, 0.8]], lamp: ["#fff", 0, [0, 3, 0]], fill: ["#ffe8c0", 4, [0, 2, 2]], exp: 1.15, glow: 0.8 },
};

function lerpCfg(a: LightCfg, b: LightCfg, k: number): LightCfg {
  const lc = (x: string, y: string) => "#" + new THREE.Color(x).lerp(new THREE.Color(y), k).getHexString();
  const lv = (x: V3, y: V3): V3 => [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k];
  const n = (x: number, y: number) => x + (y - x) * k;
  return {
    sky: [lc(a.sky[0], b.sky[0]), lc(a.sky[1], b.sky[1])],
    stars: n(a.stars, b.stars),
    hemi: [lc(a.hemi[0], b.hemi[0]), lc(a.hemi[1], b.hemi[1]), n(a.hemi[2], b.hemi[2])],
    key: [lc(a.key[0], b.key[0]), n(a.key[1], b.key[1]), lv(a.key[2], b.key[2])],
    lamp: [lc(a.lamp[0], b.lamp[0]), n(a.lamp[1], b.lamp[1]), lv(a.lamp[2], b.lamp[2])],
    fill: [lc(a.fill[0], b.fill[0]), n(a.fill[1], b.fill[1]), lv(a.fill[2], b.fill[2])],
    exp: n(a.exp, b.exp),
    glow: n(a.glow ?? 0, b.glow ?? 0),
  };
}

export interface PropSpec {
  at?: V3;
  rot?: V3;
  scale?: number;
  hand?: [string, number];
  pocket?: string;
  off?: V3;
  upright?: boolean;
}
export interface CamSpec {
  pos: V3;
  target: V3;
  fov: number;
  roll: number;
}

const off = (v: V3, o: V3): V3 => [v[0] + o[0], v[1] + o[1], v[2] + o[2]];

export class Api {
  set!: SetObj;
  t = 0;
  lt = 0;
  poses: Record<string, Pose> = {};
  props: Record<string, PropSpec> = {};
  state: Record<string, number> = {};
  cam: CamSpec = { pos: [0, 1.5, 3], target: [0, 1, 0], fov: 45, roll: 0 };
  light: LightCfg = PRESETS.night;
  fade = 0;
  vig = 0;
  vigColor = "#000000";
  clips: Record<string, number> = {};
  fx: Record<string, { at: V3; s: number; o: number }> = {};
  constructor(public d: Director) {}
  begin(set: SetObj, t: number, lt: number) {
    this.set = set;
    this.t = t;
    this.lt = lt;
    this.poses = {};
    this.props = {};
    this.state = {};
    this.clips = {};
    this.fx = {};
    this.fade = 0;
    this.vig = 0;
    this.vigColor = "#000000";
  }
  private O(v: V3): V3 {
    return off(v, this.set.origin);
  }
  /** character pose in set-local coordinates. pos[1] = NaN => auto ground */
  c(id: string, p: Partial<Pose> & { pos: V3; yaw: number }) {
    const q: Pose = { ...p, pos: [...p.pos] as V3 };
    if (!Number.isFinite(q.pos[1])) q.pos[1] = this.set.groundSmooth(q.pos[0], q.pos[2]);
    q.pos = this.O(q.pos);
    for (const k of ["hL", "hR", "fL", "fR", "look"] as const) {
      const v = q[k];
      if (v) q[k] = this.O(v as V3);
    }
    this.poses[id] = q;
  }
  prop(id: string, s: PropSpec) {
    this.props[id] = s;
  }
  st(o: Record<string, number>) {
    Object.assign(this.state, o);
  }
  camera(pos: V3, target: V3, fov = 45, roll = 0) {
    // Allow visibly wider environmental masters while retaining tighter portrait inserts.
    this.cam = { pos: this.O(pos), target: this.O(target), fov: Math.max(20, Math.min(72, fov)), roll };
  }
  lightOf(a: string, b?: string, k = 0) {
    this.light = b ? lerpCfg(PRESETS[a], PRESETS[b], Math.max(0, Math.min(1, k))) : PRESETS[a];
  }
  dissolve(id: string, h: number) {
    this.clips[id] = h;
  }
  hide(...ids: string[]) {
    for (const i of ids) delete this.poses[i];
  }
  fxAt(id: string, at: V3, s = 1, o = 1) {
    this.fx[id] = { at: this.O(at), s, o };
  }
  // ---- joints in set-local coordinates (from the previous solve) ----
  private loc(v: THREE.Vector3): V3 {
    const o = this.set.origin;
    return [v.x - o[0], v.y - o[1], v.z - o[2]];
  }
  hand(id: string, i: number): V3 {
    return this.loc(this.d.rigs[id].hand[i]);
  }
  foot(id: string, i: number): V3 {
    return this.loc(this.d.rigs[id].foot[i]);
  }
  head(id: string): V3 {
    return this.loc(this.d.rigs[id].head);
  }
  chest(id: string): V3 {
    return this.loc(this.d.rigs[id].chest);
  }
  root(id: string): V3 {
    return this.loc(this.d.rigs[id].root);
  }
  pocketOf(id: string): V3 {
    return this.loc(this.d.rigs[id].pocket);
  }
  rel(id: string, o: V3): V3 {
    const r = this.d.rigs[id];
    return this.loc(new THREE.Vector3(...o).applyQuaternion(r.torsoQ).add(r.root));
  }
}

const skyVS = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `;
const skyFS = `varying vec3 vDir; uniform vec3 top; uniform vec3 hor; uniform float stars; uniform float glow;
float h(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
void main(){ float y = clamp(vDir.y,0.0,1.0); vec3 c = mix(hor, top, pow(y,0.55));
 c += vec3(1.0,0.62,0.35)*glow*pow(max(0.0,1.0-abs(vDir.y)*2.6),3.0)*smoothstep(-1.0,-0.2,-vDir.z)*0.6;
 vec3 q = floor(vDir*180.0); float s = step(0.9965, h(q))*stars*smoothstep(0.05,0.4,vDir.y); c += vec3(s);
 gl_FragColor = vec4(c,1.0); }`;

export class Director {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(45, 9 / 16, 0.05, 600);
  sets: Record<string, SetObj>;
  rigs: Record<string, Rig> = {};
  props: Record<string, THREE.Object3D>;
  api: Api;
  shots: Shot[] = SHOTS;
  sky: THREE.Mesh;
  fadeQuad: THREE.Mesh;
  vigQuad: THREE.Mesh;
  planes: Record<string, THREE.Plane> = {};
  fxObjs: Record<string, THREE.Object3D> = {};
  w = PREVIEW_W;
  h = PREVIEW_H;
  frame = 0;
  debugCam: CamSpec | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.localClippingEnabled = true;
    this.setSize(PREVIEW_W, PREVIEW_H);

    this.sets = {
      roomA: buildRoom("A", [0, 0, 0]),
      hall: buildHall([40, 0, 0]),
      roomB: buildRoom("B", [100, 0, 0]),
      court: buildCourtyard([140, 0, 0]),
      memory: buildMemory([-60, 0, 0]),
    };
    for (const s of Object.values(this.sets)) this.scene.add(s.group);

    for (const [id, spec] of Object.entries(SPECS)) {
      const rig = new Rig(spec);
      const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100);
      this.planes[id] = plane;
      rig.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : (m.material as THREE.Material).clone();
        }
      });
      this.rigs[id] = rig;
      this.scene.add(rig.group);
    }
    this.props = makeProps();
    for (const p of Object.values(this.props)) {
      p.visible = false;
      this.scene.add(p);
    }
    for (const id of ["beam", "glow"]) this.fxObjs[id] = this.props[id];

    const skyMat = new THREE.ShaderMaterial({
      vertexShader: skyVS,
      fragmentShader: skyFS,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, stars: { value: 0 }, glow: { value: 0 } },
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);

    this.scene.add(this.camera);
    const mkQuad = (color: string, map?: THREE.Texture) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false }));
      m.renderOrder = 999;
      m.position.z = -0.2;
      m.frustumCulled = false;
      this.camera.add(m);
      return m;
    };
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const x = c.getContext("2d")!;
    const g = x.createRadialGradient(128, 128, 60, 128, 128, 180);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(1, "rgba(255,255,255,1)");
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
    this.vigQuad = mkQuad("#000000", new THREE.CanvasTexture(c));
    this.fadeQuad = mkQuad("#000000");
    this.api = new Api(this);
  }

  setSize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  shotAt(frame: number): Shot {
    const t = frame / FPS;
    for (const s of this.shots) if (t >= s.t0 - 1e-6 && t < s.t1 - 1e-6) return s;
    return this.shots[this.shots.length - 1];
  }

  private commit(shot: Shot, final: boolean) {
    const a = this.api;
    const set = this.sets[shot.set];
    for (const s of Object.values(this.sets)) s.group.visible = s === set;
    set.update(a.state);
    // lights
    const cfg = a.light;
    const o = set.origin;
    const L = set.lights;
    L.hemi.color.set(cfg.hemi[0]);
    L.hemi.groundColor.set(cfg.hemi[1]);
    L.hemi.intensity = cfg.hemi[2];
    L.key.color.set(cfg.key[0]);
    L.key.intensity = cfg.key[1];
    const anchor = new THREE.Vector3(o[0] + set.keyAnchor[0], set.keyAnchor[1], o[2] + set.keyAnchor[2]);
    L.key.target.position.copy(anchor);
    L.key.position.copy(anchor).add(new THREE.Vector3(...cfg.key[2]).normalize().multiplyScalar(18));
    L.lamp.color.set(cfg.lamp[0]);
    L.lamp.intensity = cfg.lamp[1];
    L.lamp.position.set(o[0] + cfg.lamp[2][0], cfg.lamp[2][1], o[2] + cfg.lamp[2][2]);
    L.fill.color.set(cfg.fill[0]);
    L.fill.intensity = cfg.fill[1];
    L.fill.position.set(o[0] + cfg.fill[2][0], cfg.fill[2][1], o[2] + cfg.fill[2][2]);
    this.renderer.toneMappingExposure = cfg.exp;
    const sm = this.sky.material as THREE.ShaderMaterial;
    sm.uniforms.top.value.set(cfg.sky[0]);
    sm.uniforms.hor.value.set(cfg.sky[1]);
    sm.uniforms.stars.value = cfg.stars;
    sm.uniforms.glow.value = cfg.glow ?? 0;
    // characters
    for (const [id, rig] of Object.entries(this.rigs)) {
      const p = a.poses[id];
      if (!p) {
        rig.group.visible = false;
        continue;
      }
      rig.apply(p, a.t, (x, z) => set.ground(x - o[0], z - o[2]) + o[1]);
      const h = a.clips[id];
      const plane = this.planes[id];
      if (h !== undefined) plane.constant = h;
      rig.group.traverse((ob) => {
        const m = ob as THREE.Mesh;
        if (!m.isMesh) return;
        const apply = (mm: THREE.Material) => {
          const want = h !== undefined ? [plane] : null;
          if ((mm.clippingPlanes === null) !== (want === null)) {
            mm.clippingPlanes = want;
            mm.needsUpdate = true;
          }
        };
        if (Array.isArray(m.material)) m.material.forEach(apply);
        else apply(m.material);
      });
    }
    // props
    for (const [id, obj] of Object.entries(this.props)) {
      if (id === "beam" || id === "glow") continue;
      const s = a.props[id];
      obj.visible = !!s;
      if (!s) continue;
      obj.scale.setScalar(s.scale ?? 1);
      const rot = new THREE.Euler(...(s.rot ?? [0, 0, 0]));
      if (s.hand) {
        const r = this.rigs[s.hand[0]];
        const q = r.handQ[s.hand[1]];
        const offv = new THREE.Vector3(...(s.off ?? [0, 0, 0])).applyQuaternion(q);
        obj.position.copy(r.hand[s.hand[1]]).add(offv);
        if (s.upright) obj.quaternion.setFromEuler(rot);
        else obj.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(rot));
      } else if (s.pocket) {
        const r = this.rigs[s.pocket];
        obj.position.copy(r.pocket).add(new THREE.Vector3(...(s.off ?? [0, 0, 0])).applyQuaternion(r.torsoQ));
        obj.quaternion.copy(r.torsoQ).multiply(new THREE.Quaternion().setFromEuler(rot));
      } else if (s.at) {
        obj.position.set(...off(s.at, o));
        obj.quaternion.setFromEuler(rot);
      }
    }
    // fx
    for (const id of ["beam", "glow"]) {
      const f = a.fx[id];
      const obj = this.fxObjs[id];
      obj.visible = !!f;
      if (f) {
        obj.position.set(...f.at);
        obj.scale.setScalar(f.s);
        obj.traverse((ob) => {
          const m = ob as THREE.Mesh;
          if (m.isMesh) (m.material as THREE.MeshBasicMaterial).opacity = f.o * ((m.material as THREE.MeshBasicMaterial).userData.o0 ?? ((m.material as THREE.MeshBasicMaterial).userData.o0 = (m.material as THREE.MeshBasicMaterial).opacity));
        });
      }
    }
    // Camera finish: retain the authored angle, add a restrained eased push-in per setup.
    const c = this.debugCam ?? a.cam;
    const cameraPosition = new THREE.Vector3(...c.pos);
    const cameraTarget = new THREE.Vector3(...c.target);
    if (!this.debugCam) {
      const p = Math.max(0, Math.min(1, a.lt / Math.max(0.001, shot.t1 - shot.t0)));
      const eased = p * p * (3 - 2 * p);
      cameraPosition.lerp(cameraTarget, 0.022 * eased);
    }
    this.camera.position.copy(cameraPosition);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(cameraTarget);
    if (c.roll) this.camera.rotateZ(c.roll);
    this.camera.fov = c.fov;
    this.camera.updateProjectionMatrix();
    this.sky.position.copy(this.camera.position);
    const hgt = 2 * 0.2 * Math.tan((c.fov * Math.PI) / 360);
    for (const q of [this.fadeQuad, this.vigQuad]) q.scale.set(hgt * this.camera.aspect * 1.02, hgt * 1.02, 1);
    (this.fadeQuad.material as THREE.MeshBasicMaterial).opacity = a.fade;
    const vm = this.vigQuad.material as THREE.MeshBasicMaterial;
    vm.opacity = a.vig;
    vm.color.set(a.vigColor);
    this.fadeQuad.visible = a.fade > 0.001;
    this.vigQuad.visible = a.vig > 0.001;
    void final;
  }

  /** Render the exact image for a given frame number (0-based). */
  renderFrame(frame: number) {
    frame = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(frame)));
    this.frame = frame;
    const t = frame / FPS;
    const shot = this.shotAt(frame);
    const set = this.sets[shot.set];
    for (let pass = 0; pass < 3; pass++) {
      this.api.begin(set, t, t - shot.t0);
      this.api.lightOf(shot.light);
      shot.update(t - shot.t0, this.api, t);
      this.commit(shot, pass === 2);
    }
    this.renderer.render(this.scene, this.camera);
  }
}
