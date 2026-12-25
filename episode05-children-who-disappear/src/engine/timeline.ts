// The Episode 05 shot list + character / camera choreography (1:59 @ 30fps).
// Every shot is a pure function of local time `t` (seconds) -> poses, props, camera, light.
import type { Api } from "./director";
import type { Face, V3 } from "./rig";

export interface Shot {
  id: string;
  name: string;
  beat: string; // script beat
  t0: number;
  t1: number;
  set: "roomA" | "roomB" | "hall" | "court" | "memory";
  light: string;
  update: (t: number, a: Api, g: number) => void;
}

// ---------------- helpers ----------------
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sm = (x: number) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const sg = (t: number, a: number, b: number) => sm((t - a) / (b - a));
const PI = Math.PI;
const A = (x: number, z: number): V3 => [x, NaN, z];
const v3l = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const angL = (a: number, b: number, k: number) => {
  let d = ((b - a + PI) % (2 * PI)) - PI;
  if (d < -PI) d += 2 * PI;
  return a + d * k;
};
/** smooth keyed scalar */
function K(t: number, ...k: [number, number][]) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 0; i < k.length - 1; i++) {
    if (t < k[i + 1][0]) return lerp(k[i][1], k[i + 1][1], sm((t - k[i][0]) / (k[i + 1][0] - k[i][0])));
  }
  return k[k.length - 1][1];
}
function KV(t: number, ...k: [number, V3][]): V3 {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 0; i < k.length - 1; i++) {
    if (t < k[i + 1][0]) return v3l(k[i][1], k[i + 1][1], sm((t - k[i][0]) / (k[i + 1][0] - k[i][0])));
  }
  return k[k.length - 1][1];
}
const yawTo = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(tx - fx, tz - fz);

// faces
const FC: Record<string, Partial<Face>> = {
  calm: {},
  worry: { brow: 0.4, tilt: 0.8, smile: -0.35 },
  fear: { brow: 0.9, tilt: 1, mouth: 0.45, smile: -0.4 },
  grin: { brow: 0.2, smile: 0.9 },
  smirk: { brow: 0.1, smile: 0.5 },
  sad: { brow: 0, tilt: 0.9, smile: -0.7 },
  stern: { brow: -0.2, tilt: -0.6, smile: -0.4 },
  cold: { brow: -0.3, tilt: -0.3, smile: -0.1, close: 0.25 },
  gasp: { brow: 1, tilt: 0.3, mouth: 0.7 },
  urgent: { brow: 0.7, tilt: 0.7, mouth: 0.6, smile: -0.2 },
  cry: { brow: 0.3, tilt: 1, mouth: 0.35, smile: -0.9, close: 0.3 },
};
function fm(a: string, b: string, k: number, extra: Partial<Face> = {}): Partial<Face> {
  const A_ = { brow: 0, tilt: 0, mouth: 0, smile: 0, close: 0, roll: 0, ...FC[a] };
  const B_ = { brow: 0, tilt: 0, mouth: 0, smile: 0, close: 0, roll: 0, ...FC[b] };
  const o: Partial<Face> = {};
  for (const key of Object.keys(A_) as (keyof Face)[]) o[key] = lerp(A_[key], B_[key], clamp(k));
  return { ...o, ...extra };
}

/** waypoint path with automatic walking gait. pts: [t, x, z, stop?, yaw?] */
type PP = [number, number, number, number?, number?];
function pathAt(pts: PP[], t: number, scale: number, yaw0 = 0) {
  const n = pts.length;
  // yaw bookkeeping
  const heading: number[] = [];
  const startYaw: number[] = [];
  const endYaw: number[] = [];
  let cur = pts[0][4] ?? yaw0;
  const dist: number[] = [0];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1][1] - pts[i][1],
      dz = pts[i + 1][2] - pts[i][2];
    const len = Math.hypot(dx, dz);
    startYaw[i] = cur;
    if (len > 0.05) {
      heading[i] = Math.atan2(dx, dz);
      cur = heading[i];
    } else {
      heading[i] = NaN;
      cur = pts[i + 1][4] ?? cur;
    }
    endYaw[i] = cur;
    dist[i + 1] = dist[i] + len;
  }
  const seg = (tt: number) => {
    if (tt <= pts[0][0]) return { i: 0, u: 0 };
    for (let i = 0; i < n - 1; i++) if (tt < pts[i + 1][0]) return { i, u: (tt - pts[i][0]) / (pts[i + 1][0] - pts[i][0]) };
    return { i: n - 2, u: 1 };
  };
  const ease = (i: number, u: number) => {
    const a = !!pts[i][3],
      b = !!pts[i + 1][3];
    if (a && b) return sm(u);
    if (a) return u * u;
    if (b) return 1 - (1 - u) * (1 - u);
    return u;
  };
  const dAt = (tt: number) => {
    const { i, u } = seg(tt);
    const len = dist[i + 1] - dist[i];
    return dist[i] + len * ease(i, u);
  };
  const { i, u } = seg(t);
  const e = ease(i, u);
  const x = lerp(pts[i][1], pts[i + 1][1], e),
    z = lerp(pts[i][2], pts[i + 1][2], e);
  const dd = dAt(t);
  const sp = Math.abs(dAt(t + 0.04) - dAt(t - 0.04)) / 0.08;
  const amp = clamp(sp / 0.9) ;
  let yaw: number;
  const tt = t - pts[i][0];
  if (Number.isNaN(heading[i])) yaw = angL(startYaw[i], endYaw[i], sm(u));
  else yaw = angL(startYaw[i], heading[i], sm(clamp(tt / 0.35)));
  if (t >= pts[n - 1][0]) yaw = endYaw[n - 2];
  return { pos: A(x, z), yaw, gait: { phase: dd / (0.22 * scale), amp } };
}

const SC: Record<string, number> = { leo: 0.66, bunty: 0.6, mom: 0.84, dad: 0.92, maya: 0.76, girl: 0.66, girlDad: 0.92, leoY: 0.46, mayaY: 0.56, kidA: 0.62, kidB: 0.58, kidC: 0.64, kidD: 0.56 };
/** character on a path */
function walker(a: Api, id: string, pts: PP[], t: number, extra: Record<string, unknown> = {}, yaw0 = 0) {
  const p = pathAt(pts, t, SC[id], yaw0);
  a.c(id, { ...p, ...(extra as object) } as never);
  return p;
}

// =====================================================================
// SHOT BUILDERS
// =====================================================================
const shots: Shot[] = [];
const S = (s: Shot) => shots.push(s);

// ---------- 0:00-0:07 OPENING ----------
function s01(t: number, a: Api) {
  // continuous under-bed action 0..5.3 (room B, night). x=-1.9 is the bed centre line.
  a.st({ frontWall: 1, curtain: 0.12, winTop: 0.6, lampOn: 0 });
  const p = K(t, [0, 0], [2.1, 0], [2.9, 0.22], [3.15, 0.12], [4.05, 1]);
  const fz = lerp(0.1, 1.0, p);
  // father kneels at the foot end, reaching under the bed
  const reach = K(t, [0, 0.0], [0.6, 1]);
  const bowed = sg(t, 3.9, 4.6);
  a.c("girlDad", {
    pos: A(-1.9, fz),
    yaw: PI,
    y: 0.42,
    lean: lerp(0.9, 1.15, bowed),
    fL: [-2.02, 0.07, fz + 0.5],
    fR: [-1.78, 0.07, fz + 0.5],
    hL: bowed > 0.01 ? v3l([-2.0, 0.11, fz - 0.5], add(a.chest("girl"), [0, 0.12, 0.0]), bowed) : [-2.0, 0.11, fz - 0.5],
    hR: bowed > 0.01 ? v3l([-1.8, 0.11, fz - 0.5], add(a.head("girl"), [0, 0.13, 0.04]), bowed) : [-1.8, 0.11, fz - 0.5],
    look: bowed > 0.3 ? add(a.head("girl"), [0, 0.2, 0]) : [-1.9, 0.2, fz - 1.0],
    face: fm("worry", "fear", sg(t, 1.6, 2.2)),
    pL: [0.6, -0.4, -0.6],
    pR: [-0.6, -0.4, -0.6],
  });
  // girl hides prone, head toward the foot end
  const zr = fz - 1.3;
  const lookSeeker = t < 3.4 ? [-1.2, 0.35, -1.7] : [-1.9, 0.2, 0.9];
  a.c("girl", {
    pos: A(-1.9, zr),
    yaw: 0,
    tilt: PI / 2,
    y: 0.11,
    hL: a.hand("girlDad", 1),
    hR: a.hand("girlDad", 0),
    look: lookSeeker as V3,
    face: fm("worry", "fear", sg(t, 1.4, 1.9)),
    mark: { legL: K(t, [1.7, 0], [1.72, 0.05], [2.1, 1]) },
  });
  // the Seeker slides in from the window, kneels, grips the ankle, then withdraws
  const seekerPts: PP[] = [
    [0, 0.5, -1.75, 1, -PI / 2],
    [1.5, -1.15, -1.9, 1, -PI / 2],
    [3.6, -1.15, -1.9, 1, -PI / 2],
    [5.3, 0.5, -2.1, 1],
  ];
  const ankle = a.foot("girl", 0);
  const grip = t < 3.1 ? v3l([-1.0, 0.13, -1.55], ankle, sg(t, 0.9, 1.7)) : v3l(ankle, [-1.0, 0.25, -1.6], sg(t, 3.1, 3.8));
  const standing = sg(t, 3.5, 4.1);
  const sk = pathAt(seekerPts, t, SC.maya, -PI / 2);
  a.c("maya", {
    ...sk,
    crouch: lerp(K(t, [0.0, 0.1], [1.0, 0.1], [1.6, 0.6]), 0.0, standing),
    lean: lerp(0.55, 0.15, standing),
    hR: t < 3.9 ? grip : undefined,
    look: t < 3.5 ? add(ankle, [0, 0.1, 0]) : undefined,
    face: {},
  });
  a.camera(KV(t, [0, [-0.25, 0.14, 0.5]], [5.3, [-0.35, 0.17, 0.9]]), KV(t, [0, [-1.75, 0.17, -1.75]], [5.3, [-1.85, 0.19, -1.0]]), 50);
  a.lightOf("night");
  void reach;
}
S({ id: "s01a", name: "Under the bed – the handprint", beat: "0:00–0:05 Gloved hand catches ankle; red handprint; father pulls and shields", t0: 0, t1: 5.3, set: "roomB", light: "night", update: (t, a) => s01(t, a) });

S({
  id: "s01b",
  name: "Window – the Seeker withdraws",
  beat: "0:05–0:07 Cut on window movement",
  t0: 5.3,
  t1: 7.0,
  set: "roomB",
  light: "night",
  update: (t, a) => {
    a.st({ frontWall: 1, curtain: 0.12 + 0.07 * Math.sin(t * 3), winTop: K(t, [0, 0.7], [0.4, 0.7], [1.5, 0.2]) });
    const p = pathAt([[0, 0.65, -1.7, 1, PI], [1.1, 0.6, -2.95, 1]], t, SC.maya, PI);
    a.c("maya", { ...p, crouch: 0.45, lean: 0.7 });
    a.camera(KV(t, [0, [0.6, 1.45, -0.2]], [1.7, [0.6, 1.5, -0.5]]), [0.6, 1.5, -2.5], 38);
    a.lightOf("night");
  },
});

// ---------- 0:07-0:15 EMPTY ROOM ----------
S({
  id: "s02",
  name: "Empty room – next morning",
  beat: "0:07–0:15 Father on floor with one shoe; Leo and Mom in doorway; Mom covers eyes and leads him away",
  t0: 7,
  t1: 15,
  set: "roomB",
  light: "morning",
  update: (t, a) => {
    const door = K(t, [0, 0], [0.9, 0], [1.9, 1.65]);
    a.st({ door, frontWall: 1, curtain: 0, winTop: 0, keyInLock: 0 });
    a.camera(KV(t, [0, [0.9, 1.42, -2.0]], [8, [0.95, 1.38, -1.5]]), [1.05, 1.0, 1.8], 55);
    // father sits on the floor holding one little shoe
    const dad: V3 = [0.55, 0, 0.6];
    a.c("girlDad", {
      pos: A(dad[0], dad[2]),
      yaw: PI - 0.15,
      y: 0.14,
      lean: 0.45 + 0.04 * Math.sin(t * 1.2),
      fL: [dad[0] - 0.17, 0.06, dad[2] - 0.55],
      fR: [dad[0] + 0.13, 0.06, dad[2] - 0.62],
      hL: [dad[0] - 0.09, 0.4, dad[2] - 0.3],
      hR: [dad[0] + 0.08, 0.38, dad[2] - 0.3],
      look: t < 3 ? [dad[0], 0.4, dad[2] - 0.32] : t < 3.8 ? add(a.head("leo"), [0, 0, 0]) : [dad[0], 0.4, dad[2] - 0.32],
      face: fm("sad", "sad", 0),
      pL: [0.6, -0.2, 0.4],
      pR: [-0.6, -0.2, 0.4],
    });
    a.prop("shoe", { at: [dad[0], 0.34, dad[2] - 0.32], rot: [0.5, 0.7 + 0.1 * Math.sin(t), 0.1] });
    const lp: PP[] = [[0, 1.55, 2.85, 1, PI], [4.7, 1.55, 2.85, 1, PI], [5.5, 1.55, 2.85, 1, 0], [7.6, 1.55, 5.4]];
    const mp: PP[] = [[0, 1.75, 3.45, 1, PI], [3.5, 1.75, 3.45, 1, PI], [4.0, 1.7, 3.2, 1, PI], [4.7, 1.7, 3.2, 1, PI], [5.5, 1.7, 3.2, 1, 0], [7.8, 1.7, 5.9]];
    const cover = sg(t, 3.8, 4.3);
    const closeEyes = sg(t, 4.1, 4.4);
    const lw = walker(a, "leo", lp, t, {
      look: t < 4.9 ? add(a.head("girlDad"), [0, -0.1, 0]) : undefined,
      face: fm("worry", "sad", closeEyes, { close: closeEyes * 0.95 }),
      handUp: 0,
    });
    void lw;
    walker(a, "mom", mp, t, {
      look: t < 4.9 ? add(a.head("girlDad"), [0, 0, 0]) : undefined,
      hR: cover > 0.01 ? v3l(a.rel("mom", [-0.2, 0.1, 0.25]), add(a.head("leo"), [0, 0.01, 0.12 * Math.cos(a.hand("mom", 1)[0] * 0)]), cover) : undefined,
      hL: cover > 0.01 ? v3l(a.rel("mom", [0.2, 0.0, 0.25]), add(a.chest("leo"), [0, 0.12, 0]), cover) : undefined,
      face: fm("worry", "sad", 0.7),
    });
    a.lightOf("morning");
  },
});

// ---------- 0:15-0:24 BUNTY'S HIDING TEST ----------
S({
  id: "s03",
  name: "Courtyard – the hiding test",
  beat: "0:15–0:24 Bunty squeezed in storage box, shoes out; Leo closes lid, notices, reopens; Bunty climbs out",
  t0: 15,
  t1: 24,
  set: "court",
  light: "court",
  update: (t, a) => {
    const lid = K(t, [0, 0.5], [1.5, 0.5], [2.4, 0.0], [4.2, 0.0], [5.2, 0.55], [5.9, 1.75]);
    a.st({ lid });
    a.camera(KV(t, [0, [1.9, 0.95, -0.1]], [9, [1.5, 1.0, -0.6]]), KV(t, [0, [-0.3, 0.72, -3.5]], [9, [-0.2, 0.8, -3.2]]), 58);
    // Bunty inside the box (hip seated), shoes poking out of the gap
    const rise = sg(t, 5.2, 6.1);
    const climb = [
      [6.3, -3.65, 0.06],
      [7.0, -3.34, 0.46],
      [7.6, -2.9, 0.0],
    ];
    let bpos: V3, byaw = 0;
    if (t < 6.3) bpos = [0, 0, -3.65];
    else {
      const z = t < 7.0 ? lerp(climb[0][1], climb[1][1], sg(t, 6.3, 7.0)) : t < 7.6 ? lerp(climb[1][1], climb[2][1], sg(t, 7.0, 7.6)) : lerp(-2.9, -2.55, sg(t, 7.6, 8.4));
      bpos = [0, 0, z];
    }
    const by = t < 6.3 ? 0.06 : t < 7.0 ? lerp(0.06, 0.46, sg(t, 6.3, 7.0)) : t < 7.6 ? lerp(0.46, 0, sg(t, 7.0, 7.6)) : 0;
    const hidden = t < 6.3;
    byaw = lerp(0, 0.5, sg(t, 7.6, 8.5));
    a.c("bunty", {
      pos: [bpos[0], by, bpos[2]],
      yaw: byaw,
      y: hidden ? lerp(0.17, 0.34, rise) : undefined,
      lean: hidden ? lerp(1.0, 0.15, rise) : lerp(0.2, 0.0, sg(t, 7.4, 8)),
      fb: by,
      crouch: !hidden ? K(t, [6.3, 0.4], [7.0, 0.5], [7.6, 0.2], [8.0, 0.0]) : 0,
      fL: hidden ? [0.1, 0.46, -3.2] : undefined,
      fR: hidden ? [-0.1, 0.44, -3.2] : undefined,
      hL: hidden ? [0.2, 0.42, -3.42] : t > 8.4 ? add(a.hand("bunty", 0), [0, 0, 0]) : undefined,
      hR: t > 8.0 ? v3l(a.rel("bunty", [-0.15, -0.2, 0.2]), add(a.head("bunty"), [-0.28, -0.4, 0.55]), sg(t, 8.0, 8.5)) : hidden ? [-0.2, 0.42, -3.42] : undefined,
      look: t < 2.4 ? [-0.5, 0.9, -1] : add(a.head("leo"), [0, 0, 0]),
      face: t < 5.2 ? fm("grin", "grin", 0, { smile: 0.2, brow: 0.3 }) : fm("grin", "grin", 0),
      pL: [0.5, 0.4, -0.2],
      pR: [-0.5, 0.4, -0.2],
    });
    a.prop("packet", { pocket: "bunty", off: [0.0, 0.1, 0.0], rot: [0.3, 0, 0.15] });
    if (t > 8.2) a.prop("biscuit1", { hand: ["bunty", 1], off: [0, 0.06, 0.0], rot: [1.2, 0, 0] });
    // Leo
    const lpos: PP[] = [
      [0, -2.4, -1.3, 1, 0.8],
      [1.4, -0.95, -2.95, 1, 1.9],
      [4.0, -0.95, -2.95, 1, 1.9],
      [4.6, -1.1, -2.4, 1, 1.5],
      [5.0, -1.1, -2.4, 1, 1.5],
      [5.5, -0.95, -2.95, 1, 1.9],
      [9, -0.95, -2.95, 1, 1.9],
    ];
    const lp = pathAt(lpos, t, SC.leo, 1.9);
    const corner = (th: number): V3 => [-0.5, 1.0 + 0.95 * Math.sin(th) * 0.9 + 0.04, -4.275 + 0.95 * Math.cos(th)];
    const onLid = (t > 1.4 && t < 2.9) || (t > 5.0 && t < 5.9);
    const looking = t > 3.0 && t < 5.0;
    const eyeRoll = K(t, [7.9, 0], [8.8, 1]);
    a.c("leo", {
      ...lp,
      hL: onLid ? add(corner(lid), [0.05, 0.0, 0.1]) : undefined,
      hR: onLid ? add(corner(lid), [0.35, 0.0, 0.1]) : t > 8.9 ? add(a.head("bunty"), [0.0, -0.18, 0.1]) : undefined,
      look: looking ? [0.1, 0.45, -3.3] : t < 7 ? undefined : add(a.head("bunty"), [0, 0, 0]),
      lean: onLid ? 0.25 : 0,
      face: fm(t < 3 ? "smirk" : "calm", t > 7.5 ? "smirk" : "worry", 0.6, { roll: t > 7.9 && t < 8.9 ? eyeRoll : 0, brow: looking ? 0.7 : 0.1, tilt: looking ? 0.4 : 0 }),
    });
    a.lightOf("court");
  },
});

// ---------- 0:24-0:32 BISCUIT CALLBACK ----------
function s04(t: number, a: Api) {
  // t in 0..8 (global 24..32)
  const take = sg(t, 0.8, 1.2);
  const eat = sg(t, 1.6, 2.1);
  const tap = t > 2.4 && t < 3.6 ? Math.abs(Math.sin((t - 2.4) * 5.2)) : 0; // two taps
  const give = sg(t, 3.9, 4.6);
  a.c("bunty", {
    pos: A(0.25, -2.45),
    yaw: -0.35,
    look: add(a.head("leo"), [0, 0, 0]),
    hL: t > 2.3 && t < 3.7 ? v3l(a.hand("leo", 1), a.hand("leo", 1), 1) : undefined,
    hR: t > 3.6 && t < 6 ? add(a.rel("bunty", [-0.2, 0.0, 0.42]), [0, 0.08, 0]) : undefined,
    face: t < 2 ? fm("grin", "grin", 0) : t < 3.6 ? fm("worry", "stern", 0.4, { brow: 0.4 }) : fm("stern", "smirk", sg(t, 4.5, 5.2)),
  });
  // Bunty's left hand taps Leo's wrist twice
  const wrist = a.hand("leo", 1);
  const tapPose: V3 = [wrist[0] + 0.0, wrist[1] + 0.03 + 0.07 * (1 - tap), wrist[2] + 0.05];
  if (t > 2.3 && t < 3.7) a.c("bunty", { pos: A(0.25, -2.45), yaw: -0.35, look: a.head("leo"), hL: tapPose, hR: add(a.rel("bunty", [-0.2, 0.0, 0.42]), [0, 0.08, 0]), face: fm("worry", "stern", 0.5, { brow: 0.4 }) });
  // Leo
  const takeP = v3l(a.pocketOf("bunty"), [0, 0, 0], 0);
  const packetHandL: V3 = t < 0.8 ? takeP : t < 1.6 ? v3l(takeP, add(a.head("leo"), [-0.1, 0.0, 0.1]), take) : t < 3.9 ? v3l(add(a.head("leo"), [0.0, -0.0, 0.15]), add(a.head("leo"), [0.04, 0.02, 0.1]), eat) : v3l(add(a.head("leo"), [0.0, -0.0, 0.15]), a.rel("bunty", [-0.2, 0.0, 0.42]), give);
  a.c("leo", {
    pos: A(-0.75, -2.55),
    yaw: 0.65,
    lean: -0.12 * eat * (1 - give),
    hd: [0, -0.5 * eat * (1 - sg(t, 3.0, 3.6)), 0],
    hR: packetHandL,
    hL: undefined,
    look: t < 3.6 ? undefined : add(a.head("bunty"), [0, 0, 0]),
    face: t < 3.5 ? fm("smirk", "grin", take, { mouth: eat * 0.0 }) : fm("smirk", "calm", 0.5, { roll: t > 4.8 ? K(t, [4.8, 0], [5.6, 1]) : 0 }),
  });
  a.prop("packet", t < 0.8 ? { pocket: "bunty", off: [0, 0.1, 0], rot: [0.3, 0, 0.15] } : t < 6.3 ? { hand: ["leo", 1], off: [0, 0.07, 0.03], rot: [0.2 + eat * 1.3 * (1 - sg(t, 3.0, 3.6)), 0, 0] } : { hand: ["bunty", 1], off: [0, 0.07, 0.02], rot: [0.2, 0, 0] });
}
S({
  id: "s04a",
  name: "Biscuit callback – the packet",
  beat: "0:24–0:28.5 Leo takes whole packet; Bunty taps wrist twice, palm out; Leo returns",
  t0: 24,
  t1: 28.6,
  set: "court",
  light: "court",
  update: (t, a) => {
    s04(t, a);
    a.camera(KV(t, [0, [-0.1, 1.0, -0.2]], [4.6, [0.0, 0.98, -0.5]]), [-0.1, 0.9, -2.5], 36);
    a.st({});
  },
});
S({
  id: "s04b",
  name: "School bell",
  beat: "0:28.5–0:29.5 Bell interrupts",
  t0: 28.6,
  t1: 29.6,
  set: "court",
  light: "court",
  update: (t, a) => {
    a.st({ bell: K(t, [0, 0.2], [0.2, 1], [1, 1]), bellT: t });
    a.camera([2.5, 2.4, -1.8], [2.5, 3.2, -5.6], 30);
  },
});
S({
  id: "s04c",
  name: "Mom arrives",
  beat: "0:29.5–0:32 Mom takes Leo's hand, gestures Bunty to come",
  t0: 29.6,
  t1: 32.0,
  set: "court",
  light: "court",
  update: (t, a) => {
    a.st({ bell: K(t, [0, 1], [0.8, 0]), bellT: t + 2 });
    const g = 7.6; // continuity with s04 end state (time near 7.0)
    void g;
    const mom = pathAt([[0, 3.6, -1.3, 0, -PI / 2], [1.5, 0.15, -1.35, 1, -PI / 2]], t, SC.mom);
    a.c("mom", {
      ...mom,
      yaw: t < 1.5 ? mom.yaw : angL(-PI / 2, yawTo(0.15, -1.35, -0.75, -2.55), sg(t, 1.5, 1.9)),
      hL: t > 1.4 ? a.hand("leo", 1) : undefined,
      hR: t > 1.9 ? add(a.rel("mom", [-0.25, 0.15, 0.35]), [0, 0.2 * Math.sin(t * 7) * (t < 2.3 ? 1 : 0.3), 0]) : undefined,
      look: t > 1.5 ? add(a.head("bunty"), [0, 0, 0]) : undefined,
      face: fm("worry", "stern", 0.4),
    });
    a.c("leo", {
      pos: A(-0.75, -2.55),
      yaw: 0.65,
      look: add(a.head("mom"), [0, 0, 0]),
      hR: t > 1.4 ? v3l(add(a.hand("leo", 1), [0, 0, 0]), a.hand("mom", 0), 1) : undefined,
      face: fm("calm", "worry", 0.5),
    });
    a.c("bunty", { pos: A(0.25, -2.45), yaw: -0.35, look: add(a.head("mom"), [0, 0, 0]), face: fm("worry", "worry", 0.5) });
    a.prop("packet", { hand: ["bunty", 1], off: [0, 0.07, 0.02], rot: [0.2, 0, 0] });
    a.camera([-0.3, 1.05, 0.2], [0.0, 0.95, -2.4], 48);
  },
});

// ---------- 0:32-0:41 THE CUPBOARD CLUE (hall) ----------
const MC = { pos: [-0.2, 1.45, 6.6] as V3, target: [0.0, 1.05, -2.2] as V3, fov: 48 };
function s05(u: number, a: Api) {
  const doorA = K(u, [0, 1.05], [2.2, 1.05], [2.8, 0], [4.8, 0], [5.3, 1.05], [7.0, 1.05], [7.3, 0]);
  const bolt = u < 3.0 ? 0 : u < 7.2 ? K(u, [3.0, 0], [3.5, 1], [3.9, 1], [4.2, 0]) : K(u, [7.4, 0], [7.8, 1]);
  const jiggle = u > 7.85 && u < 8.1 ? Math.sin((u - 7.85) * 50) * 0.02 : 0;
  a.st({ cupDoor: doorA, bolt: bolt + jiggle, keyOnHook: u < 8.45 ? 1 : 0, strip: 0, lampOn: 0.9, patch: 0.2 });
  const edge = (): V3 => [1.1 + Math.cos(doorA), 0.7, -1.96 + Math.sin(doorA)];
  const knob = (b: number): V3 => [1.1 + 0.5 + b * 0.5 - 0.17, 0.63, -1.87];
  // Mom
  const momP: PP[] = [[0, 3.4, -0.5, 0, PI], [0.9, 1.75, -1.35, 1, PI]];
  const mp = pathAt(momP, u, SC.mom, PI);
  const placing = u >= 0.9 && u < 2.4;
  const c1 = K(u, [0.9, 0], [1.3, 0.4], [2.3, 0.4], [2.7, 0.3]);
  const b1: V3 = [1.35, 0.14, -2.45],
    b2: V3 = [1.8, 0.14, -2.45];
  const holdA: V3 = a.rel("mom", [0.2, 0.02, 0.32]),
    holdB: V3 = a.rel("mom", [-0.2, 0.02, 0.32]);
  const tmpL = KV(u, [0.9, holdA], [1.4, b1], [1.9, b1], [2.3, holdA]);
  const tmpR = KV(u, [1.5, holdB], [1.95, b2], [2.3, b2], [2.5, holdB]);
  const closing = u > 2.3 && u < 3.0;
  const boltPhase = u >= 3.0 && u < 4.4;
  const reopen = u > 4.8 && u < 5.5;
  const pointIn = u > 5.4 && u < 6.9;
  const dadBolt = u >= 7.3 && u < 8.1;
  a.c("mom", {
    ...mp,
    crouch: u < 4.4 ? c1 : 0,
    lean: u < 4.4 ? K(u, [0.9, 0], [1.3, 0.75], [2.3, 0.75], [2.7, 0.35], [3.0, 0.45], [4.3, 0.45], [4.6, 0]) : 0,
    yaw: PI,
    hL: placing ? tmpL : closing || reopen ? edge() : undefined,
    hR: placing ? tmpR : boltPhase ? knob(bolt) : pointIn ? [1.5, 0.7, -1.2] : closing || reopen ? edge() : undefined,
    look: u > 4.9 ? [1.3, 0.5, -2.4] : u > 2.5 ? [1.6, 0.7, -1.9] : undefined,
    face: u > 5.2 ? fm("worry", "stern", 0.5, { smile: -0.5, close: 0.15 }) : fm("worry", "worry", 0.2),
  });
  if (u < 2.0) a.prop("bottle1", { hand: ["mom", 0], off: [0, 0.07, 0.02], rot: [0, 0, 0] });
  else a.prop("bottle1", { at: b1, rot: [0, 0, 0] });
  if (u < 2.3) a.prop("bottle2", { hand: ["mom", 1], off: [0, 0.07, 0.02], rot: [0, 0, 0] });
  else a.prop("bottle2", { at: b2, rot: [0, 0, 0] });
  // Leo + Bunty
  const lp: PP[] = [[0, -2.9, -1.6, 0, 0.8], [1.6, -1.85, -3.0, 1, PI], [4.6, -1.85, -3.0, 1, PI], [5.0, -1.85, -3.0, 1, 1.15], [5.6, -1.2, -1.7], [6.5, 1.3, -1.55], [7.1, 1.5, -2.7, 1]];
  const bp: PP[] = [[0, -3.0, -1.3, 0, 0.8], [1.5, -1.25, -1.7, 1, 1.2], [4.9, -1.25, -1.7, 1, 1.2], [5.7, 0.1, -1.55], [6.5, 1.2, -1.5], [7.2, 1.85, -2.85, 1]];
  const inCup = (x: number) => (x > 1.0 ? 0.3 : 0);
  const lpp = pathAt(lp, u, SC.leo, 0.8);
  a.c("leo", {
    ...lpp,
    crouch: inCup(lpp.pos[0]),
    look: u < 4.6 ? [-1.85, 1.65, -3.55] : add(a.head("mom"), [0, 0, 0]),
    hd: [0, 0, 0],
    face: u < 2.6 ? fm("calm", "calm", 0) : u < 4.6 ? fm("calm", "worry", sg(u, 2.6, 3.6), { brow: 0.4 * sg(u, 2.6, 3.4) }) : fm("worry", "worry", 1),
  });
  const bpp = pathAt(bp, u, SC.bunty, 0.8);
  a.c("bunty", {
    ...bpp,
    crouch: inCup(bpp.pos[0]),
    look: u < 5 ? add(a.head("leo"), [0, 0, 0]) : add(a.head("mom"), [0, 0, 0]),
    face: fm("calm", "worry", 0.4),
  });
  a.prop("packet", { pocket: "bunty", off: [0, 0.1, 0], rot: [0.3, 0, 0.15] });
  // Dad
  if (u < 8.1) {
    const dp: PP[] = [[0, 3.3, 0.8, 0], [5.7, 3.3, 0.8, 1, PI], [6.0, 3.3, 0.8, 0, PI], [7.0, 2.15, -1.0, 1, -2.72]];
    const dpp = pathAt(dp, u, SC.dad, PI);
    a.c("dad", {
      ...dpp,
      yaw: u > 7.0 ? -2.72 : dpp.yaw,
      lean: dadBolt ? 0.35 : 0,
      hR: dadBolt ? knob(bolt) : undefined,
      hL: dadBolt ? add(edge(), [0, 0, 0]) : undefined,
      look: dadBolt ? [1.6, 0.7, -1.9] : undefined,
      face: fm("stern", "stern", 1),
      shown: u > 5.9,
    });
  } else {
    const grab = sg(u, 8.2, 8.55);
    const pocketPt = a.rel("dad", [-0.3, -0.1, 0.12]);
    const toPocket = sg(u, 8.7, 9.0);
    a.c("dad", {
      pos: A(-1.25, -2.95),
      yaw: PI,
      lean: 0.1,
      hR: u < 8.55 ? v3l([-1.15, 1.08, -3.3], [-1.2, 1.16, -3.52], grab) : v3l(a.rel("dad", [0.0, 0.4, 0.3]), pocketPt, toPocket),
      look: u < 8.6 ? [-1.2, 1.2, -3.5] : pocketPt,
      face: fm("stern", "stern", 1),
    });
    const hook: V3 = [-1.2, 1.15, -3.5];
    const kp = a.hand("dad", 1);
    a.prop("backKey", u < 8.55 ? { at: v3l(hook, hook, 0) } : { hand: ["dad", 1], off: [0, -0.01, 0.03], rot: [0, 0, 0] });
    if (toPocket > 0.7) a.prop("backKey", { at: [kp[0], kp[1] - 0.2, kp[2]], scale: 0.0001 });
  }
}
const hallCam = (a: Api, pos: V3, tgt: V3, fov: number) => a.camera(pos, tgt, fov);
S({ id: "s05a", name: "Cupboard – master", beat: "0:32–0:34.6 Mom prepares the narrow cupboard (stable master)", t0: 32, t1: 34.6, set: "hall", light: "afternoon", update: (t, a) => { s05(t, a); hallCam(a, MC.pos, MC.target, MC.fov); } });
S({ id: "s05b", name: "Insert – outside bolt", beat: "0:34.6–0:35.7 Outside bolt shown", t0: 34.6, t1: 35.7, set: "hall", light: "afternoon", update: (t, a) => { s05(t + 2.6, a); hallCam(a, KV(t, [0, [0.3, 0.85, -0.7]], [1.1, [0.5, 0.85, -0.8]]), [1.65, 0.66, -1.9], 28); } });
S({ id: "s05c", name: "Insert – scratched photograph", beat: "0:35.7–0:36.9 Leo spots the scratched-out sister", t0: 35.7, t1: 36.9, set: "hall", light: "afternoon", update: (t, a) => { s05(t + 3.7, a); hallCam(a, KV(t, [0, [-1.25, 1.42, -1.75]], [1.2, [-1.4, 1.5, -2.2]]), [-1.82, 1.48, -3.55], KV(t, [0, [0, 34, 0]], [1.2, [0, 28, 0]])[1]); } });
S({ id: "s05d", name: "Master – look to Mom", beat: "0:36.9–0:39.3 Leo looks from image to Mom; Mom avoids; directs him in", t0: 36.9, t1: 39.3, set: "hall", light: "afternoon", update: (t, a) => { s05(t + 4.9, a); hallCam(a, MC.pos, MC.target, MC.fov); } });
S({ id: "s05e", name: "Insert – Dad bolts the door", beat: "0:39.3–0:40.1 Dad checks the bolt", t0: 39.3, t1: 40.1, set: "hall", light: "afternoon", update: (t, a) => { s05(t + 7.3, a); hallCam(a, [0.4, 0.9, -0.7], [1.65, 0.66, -1.9], 28); } });
S({ id: "s05f", name: "Insert – the key", beat: "0:40.1–0:41 Back-door key disappears into Dad's pocket", t0: 40.1, t1: 41, set: "hall", light: "afternoon", update: (t, a) => { s05(t + 8.1, a); hallCam(a, [-0.45, 1.3, -2.55], KV(t, [0, [-1.25, 1.15, -3.45]], [0.9, [-1.35, 0.95, -3.0]]), 30); } });

// ---------- 0:41-0:50 THE HOUSE IS BREACHED ----------
function kidsInCupboard(a: Api, t: number, extra = 0) {
  const flinch = (t0: number) => Math.exp(-Math.max(0, t - t0) * 5) * (t > t0 ? 1 : 0);
  const knock = t > 1.9 ? 1 : 0;
  const crash = flinch(3.5);
  const knockHit = flinch(1.9) * 0.4;
  a.c("leo", {
    pos: A(1.2, -2.85),
    yaw: 0.15,
    y: 0.22,
    lean: 0.12 + crash * 0.12,
    fL: [1.3, 0.06, -2.25],
    fR: [1.05, 0.06, -2.3],
    hL: [1.35, 0.35, -2.6],
    hR: a.hand("bunty", 1),
    look: t < 1.9 ? [1.3, 0.2, -2.3] : [1.6, 0.15, -2.0],
    face: t < 1.9 ? fm("calm", "worry", 0.4) : fm("worry", "fear", clamp(0.3 + crash * 0.7 + knockHit)),
    pL: [0.6, 0.2, 0.2],
  });
  a.c("bunty", {
    pos: A(1.62, -2.85),
    yaw: -0.15,
    y: 0.22,
    lean: 0.1 + crash * 0.12,
    fL: [1.72, 0.06, -2.25],
    fR: [1.5, 0.06, -2.3],
    hL: [1.78, 0.38, -2.55],
    hR: v3l([1.55, 0.3, -2.65], a.hand("leo", 1), clamp(knock * 0.0 + sg(t, 2.6, 3.0))),
    look: t < 1.9 ? add(a.head("leo"), [0, 0, 0]) : [1.6, 0.15, -2.0],
    face: t < 1.9 ? fm("calm", "worry", 0.5) : fm("worry", "fear", clamp(0.5 + crash * 0.5)),
    pL: [-0.6, 0.2, 0.2],
  });
  a.prop("packet", { hand: ["bunty", 0], off: [0, 0.07, 0.02], rot: [0.2, 0.0, 0.0] });
  void extra;
}
S({
  id: "s06a",
  name: "Cupboard – two-shot",
  beat: "0:41–0:45.3 Leo and Bunty shoulder to shoulder; strip of light; knock stops them; crash; footsteps",
  t0: 41,
  t1: 45.3,
  set: "hall",
  light: "cupboard",
  update: (t, a) => {
    const tt = t;
    const crash = tt > 3.5 ? Math.exp(-(tt - 3.5) * 4) : 0;
    const steps = tt > 3.7 ? clamp((tt - 3.7) / 0.6) : 0;
    a.st({ cupDoor: 0, bolt: 1, strip: 1 - 0.3 * crash, stripShadow: steps > 0 && steps < 1 ? 1 : 0, stripShadowX: steps, lampOn: 0 });
    kidsInCupboard(a, tt);
    a.camera(KV(t, [0, [2.4, 0.6, -2.2]], [4.3, [2.3, 0.57, -2.3]]), [1.4, 0.5, -2.8], 62);
    a.lightOf("cupboard");
  },
});
S({
  id: "s06b",
  name: "Door opens – the silhouette",
  beat: "0:45.3–0:50 Bolt slides; door opens; Seeker centered in the opening",
  t0: 45.3,
  t1: 50.0,
  set: "hall",
  light: "cupboard",
  update: (t, a) => {
    const open = K(t, [2.3, 0], [3.0, 1.45]);
    a.st({ cupDoor: open, bolt: K(t, [1.2, 1], [1.6, 0]), strip: 1 - sg(t, 2.3, 2.8), stripShadow: t > 0 && t < 1.2 ? 1 : 0, stripShadowX: 0.5, lampOn: 0 });
    kidsInCupboard(a, 4.5 + 0 * t);
    a.c("leo", {
      pos: A(1.2, -2.85), yaw: 0.0, y: 0.22, lean: 0.15, fL: [1.3, 0.06, -2.25], fR: [1.05, 0.06, -2.3], hL: [1.35, 0.35, -2.6], hR: a.hand("bunty", 1),
      look: [1.6, 0.9, -1.5], face: fm("worry", "fear", sg(t, 2.4, 3.2)), pL: [0.6, 0.2, 0.2],
    });
    a.c("bunty", {
      pos: A(1.62, -2.85), yaw: 0.0, y: 0.22, lean: 0.15, fL: [1.72, 0.06, -2.25], fR: [1.5, 0.06, -2.3], hL: [1.78, 0.38, -2.55], hR: [1.55, 0.3, -2.65],
      look: [1.6, 0.9, -1.5], face: fm("worry", "fear", sg(t, 2.4, 3.2)), pL: [-0.6, 0.2, 0.2],
    });
    a.prop("packet", { hand: ["bunty", 0], off: [0, 0.07, 0.02], rot: [0.2, 0.0, 0.0] });
    // the Seeker, still, centered in the doorway
    a.c("maya", { pos: A(1.6, -1.45), yaw: PI, look: [1.45, 0.7, -3.0], face: {}, lean: 0.04 + 0.01 * Math.sin(t * 2) });
    a.camera(KV(t, [0, [1.42, 1.1, -3.5]], [4.7, [1.45, 1.05, -3.35]]), [1.6, 0.75, -1.5], 68);
    a.lightOf("cupboard", "cupboardOpen", sg(t, 2.3, 3.0));
  },
});

// ---------- 0:50-0:59 BUNTY IS MARKED ----------
function s07(u: number, a: Api) {
  // u: 0..9 (global 50..59)
  a.st({ cupDoor: 1.45, bolt: 0, strip: 0, lampOn: 1, front: 0.0 });
  const hit = 1.1; // tackle contact time
  const pushed = sg(u, hit, hit + 0.8);
  const grab = u > 3.0 ? sg(u, 3.0, 3.3) : 0;
  const free = sg(u, 5.0, 5.6);
  const exitT = sg(u, 5.6, 7.0);
  // Seeker
  const sx = u < hit ? 1.6 : lerp(1.6, 0.75, pushed);
  const sz = u < hit ? -1.5 : lerp(-1.5, -0.8, pushed);
  const struggle = u > hit + 0.8 && u < 5.0 ? Math.sin(u * 9) * 0.03 : 0;
  const reach = K(u, [0.3, 0], [0.9, 1], [1.1, 0.0]);
  const sk: V3 = [sx + struggle, 0, sz - struggle];
  const seekerPos: V3 = u < 5.6 ? sk : v3l([0.75, 0, -0.8], [2.6, 0, 0.6], exitT);
  const bHandR = a.hand("bunty", 1);
  a.c("maya", {
    pos: A(seekerPos[0], seekerPos[2]),
    yaw: u < hit ? PI : u < 5.6 ? angL(PI, yawTo(sx, sz, 0.1, -0.4), 0.6) : yawTo(0.75, -0.8, 2.6, 0.6),
    lean: 0.2 + 0.15 * reach + 0.2 * pushed,
    crouch: 0.15,
    hR: u < hit ? v3l([1.7, 0.8, -1.7], [1.35, 0.55, -2.5], reach) : u < 3.0 ? add(a.chest("dad"), [0.06, 0.1, 0.0]) : undefined,
    hL: u > 2.9 && u < 5.6 ? v3l(a.rel("maya", [0.3, 0.1, 0.2]), v3l(bHandR, bHandR, 1), grab) : undefined,
    look: u < 2.8 ? add(a.head("dad"), [0, 0, 0]) : add(a.head("bunty"), [0, 0, 0]),
    mask: 0,
  });
  // Dad's run and tackle
  const dp: PP[] = [[0, 2.95, 0.7, 0, -2.0], [hit, 1.95, -1.15]];
  const dpp = u < hit ? pathAt(dp, u, SC.dad, -2.0) : null;
  const dx = u < hit ? dpp!.pos[0] : lerp(1.95, 1.1, pushed);
  const dz = u < hit ? dpp!.pos[2] : lerp(-1.15, -0.95, pushed);
  const dadFree = u > 5.0;
  const dadPos: V3 = u < 5.0 ? [dx, 0, dz] : v3l([1.1, 0, -0.95], [0.6, 0, -0.3], free);
  a.c("dad", {
    ...(u < hit ? dpp! : { gait: { phase: 0, amp: 0 } }),
    pos: A(dadPos[0], dadPos[2]),
    yaw: u < hit ? dpp!.yaw : yawTo(dx, dz, 0.75, -0.8),
    lean: u < hit ? K(u, [0.6, 0.2], [hit, 0.9]) : u < 5 ? 0.55 : 0.2,
    crouch: u < 5 ? 0.25 : 0,
    hL: u > hit - 0.15 && u < 5.0 ? add(a.rel("maya", [0.3, 0.0, 0.0]), [0, 0.0, 0]) : dadFree ? add(a.hand("bunty", 0), [0, 0, 0]) : undefined,
    hR: u > hit - 0.15 && u < 5.0 ? add(a.rel("maya", [-0.3, 0.0, 0.0]), [0, 0, 0]) : dadFree ? bHandR : undefined,
    look: add(a.head("maya"), [0, 0, 0]),
    face: fm("stern", "stern", 1, { mouth: 0.2 }),
  });
  // Leo (cupboard, shocked), later emerges and is led up the stairs by Mom
  const leoP: PP[] = [[0, 1.2, -2.85, 1, 0], [4.8, 1.2, -2.85, 1, 0], [5.4, 1.4, -2.7], [6.0, 1.6, -1.55], [7.0, -0.35, -1.5], [7.6, -0.55, -2.55], [8.3, 0.0, -2.7], [9, 0.9, -2.8]];
  const lw = pathAt(leoP, u, SC.leo, 0);
  const leoSit = u < 4.8;
  a.c("leo", {
    ...lw,
    y: leoSit ? 0.22 : undefined,
    fL: leoSit ? [1.3, 0.06, -2.25] : undefined,
    fR: leoSit ? [1.05, 0.06, -2.3] : undefined,
    look: u < 4.8 ? add(a.head("maya"), [0, 0, 0]) : undefined,
    hL: u > 6.0 && u < 8.9 ? a.hand("mom", 0) : undefined,
    face: fm("fear", "fear", 1),
    pL: [0.6, 0.2, 0.2],
  });
  // Bunty: climbs out, tries to escape past them, caught by the wrist
  const bunP: PP[] = [[0, 1.62, -2.85, 1, 0], [1.5, 1.62, -2.85, 1, 0], [2.0, 1.75, -2.3], [2.6, 1.55, -0.55], [3.1, 0.9, -0.35, 1, 3.1], [5.1, 0.9, -0.35, 1, 3.1], [5.9, 0.35, -0.45], [6.6, -0.3, -1.5], [7.6, -0.7, -2.6, 1], [9, -0.1, -2.7]];
  const bp = pathAt(bunP, u, SC.bunty, 0);
  const sitB = u < 1.5;
  const pulledBack = u > 3.0 && u < 5.0 ? 1 : 0;
  a.c("bunty", {
    ...bp,
    y: sitB ? 0.22 : undefined,
    fL: sitB ? [1.72, 0.06, -2.25] : undefined,
    fR: sitB ? [1.5, 0.06, -2.3] : undefined,
    lean: pulledBack ? -0.25 : 0.1,
    hR: u > 2.7 && u < 5.0 ? add(a.hand("maya", 0), [0, 0, 0]) : u > 5 && u < 5.6 ? a.hand("dad", 0) : undefined,
    hL: u > 6.0 && u < 8.9 ? a.hand("mom", 1) : undefined,
    look: u < 2.5 ? add(a.head("maya"), [0, 0, 0]) : undefined,
    face: fm("fear", "fear", 1, { mouth: 0.5 }),
    mark: { armR: K(u, [3.2, 0], [3.35, 0.02], [3.7, 1]) },
  });
  a.prop("packet", { hand: ["bunty", 0], off: [0, 0.07, 0.02], rot: [0.2, 0, 0] });
  // Mom arrives from the stairs side and takes the boys up
  const momP: PP[] = [[0, -0.7, -1.2, 1, 0.5], [5.4, -0.7, -1.2, 1, 0.5], [6.1, -0.2, -1.4], [7.0, -0.6, -1.9, 1, -PI / 2 + 0.3], [8.6, 0.8, -2.8]];
  const mm = pathAt(momP, u, SC.mom, 0.5);
  a.c("mom", {
    ...mm,
    hL: u > 5.8 ? v3l(a.rel("mom", [0.25, 0.1, 0.3]), a.hand("leo", 1), sg(u, 5.8, 6.4)) : undefined,
    hR: u > 5.8 ? v3l(a.rel("mom", [-0.25, 0.1, 0.3]), a.hand("bunty", 0), sg(u, 5.8, 6.4)) : undefined,
    look: add(a.head("bunty"), [0, 0, 0]),
    face: fm("fear", "stern", 0.4),
    shown: u > 4.2,
  });
}
S({
  id: "s07a",
  name: "Tackle – lateral track",
  beat: "0:50–0:53.2 Seeker reaches for Leo; Dad tackles from the side",
  t0: 50,
  t1: 53.2,
  set: "hall",
  light: "dusk",
  update: (t, a) => {
    s07(t, a);
    a.camera(KV(t, [0, [-0.3, 1.0, 3.0]], [3.2, [1.5, 1.0, 3.0]]), KV(t, [0, [0.9, 0.8, -1.4]], [3.2, [1.1, 0.8, -1.2]]), 56);
    a.lightOf("struggle");
  },
});
S({
  id: "s07b",
  name: "The wrist – red mark",
  beat: "0:53.2–0:55 Seeker catches Bunty's wrist; red mark appears at contact",
  t0: 53.2,
  t1: 55.0,
  set: "hall",
  light: "dusk",
  update: (t, a) => {
    s07(t + 3.2, a);
    a.camera(KV(t, [0, [2.58, 0.95, 0.5]], [1.8, [2.5, 0.95, 0.3]]), KV(t, [0, [0.85, 0.6, -0.5]], [1.8, [0.8, 0.58, -0.45]]), 52);
    a.lightOf("struggle");
  },
});
S({
  id: "s07c",
  name: "Dad pulls Bunty free",
  beat: "0:55–0:59 Dad pulls Bunty free; Mom gets the boys upstairs",
  t0: 55.0,
  t1: 59.0,
  set: "hall",
  light: "dusk",
  update: (t, a) => {
    s07(t + 5.0, a);
    a.camera(KV(t, [0, [0.2, 1.3, 4.2]], [4, [-0.1, 1.3, 4.6]]), KV(t, [0, [0.7, 0.9, -1.2]], [4, [0.2, 1.2, -2.2]]), 58);
    a.lightOf("struggle");
  },
});

// ---------- BEDROOM (room A) – night ----------
function bedroomBase(a: Api, t: number, o: { door?: number; curtain?: number; winTop?: number; latch?: number; key?: number } = {}) {
  a.st({ door: o.door ?? 0, curtain: o.curtain ?? 0, winTop: o.winTop ?? 0, latch: o.latch ?? 0, keyInLock: o.key ?? 1, frontWall: 1, lampOn: 0.9 });
  void t;
}
const BED_EDGE: V3 = [-1.45, 0, -1.0];
function s08(u: number, a: Api) {
  // u: 0..9 (global 59..68)
  bedroomBase(a, u, { key: u < 8.0 ? 1 : 0 });
  const hear = sg(u, 3.4, 3.8);
  const crash1 = u > 4.4 ? Math.exp(-(u - 4.4) * 4) : 0;
  const crash2 = u > 6.6 ? Math.exp(-(u - 6.6) * 3.5) : 0;
  // Bunty sits on the bed edge, rubs at the mark, pulls back
  const rub = u > 1.6 && u < 3.2 ? Math.sin((u - 1.6) * 14) * 0.03 : 0;
  const pull = sg(u, 1.2, 1.6) * (1 - sg(u, 3.0, 3.4));
  a.c("bunty", {
    pos: A(-1.5, -0.95),
    yaw: PI / 2,
    y: 0.32,
    lean: 0.25 - 0.15 * pull,
    fL: [-1.0, 0.05, -0.8],
    fR: [-1.0, 0.05, -1.1],
    hR: add(a.rel("bunty", [-0.1, -0.1, 0.35 - 0.15 * pull]), [0, rub, 0]),
    hL: [-1.6, 0.55, -0.7],
    look: u < 3.3 ? add(a.hand("bunty", 1), [0, 0, 0]) : [0.0, 0.6, 0.8],
    face: fm("fear", "fear", 1, { mouth: 0.2 }),
    mark: { armR: 1 },
  });
  // Mom kneels, checking Bunty's marked wrist; later blocks Leo
  const blockT = sg(u, 4.6, 5.4);
  const mpos: V3 = v3l([-1.05, 0, -0.95], [1.1, 0, 1.15], blockT);
  const rubRed = u > 7.0 && u < 7.9 ? Math.sin((u - 7.0) * 12) * 0.04 : 0;
  a.c("mom", {
    pos: A(mpos[0], mpos[2]),
    yaw: u < 4.2 ? -PI / 2 : angL(-PI / 2, yawTo(1.1, 1.15, 0.5, -0.3), sg(u, 4.4, 5.2)),
    y: u < 3.9 ? 0.5 : undefined,
    crouch: 0,
    lean: u < 3.9 ? 0.35 : 0,
    fL: u < 3.9 ? [-1.25, 0.06, -1.25] : undefined,
    fR: u < 3.9 ? [-1.2, 0.07, -0.7] : undefined,
    hL: u < 3.5 ? add(a.hand("bunty", 1), [0, 0, 0]) : u > 7.0 && u < 7.9 ? v3l(a.rel("mom", [0.15, -0.1, 0.1]), a.rel("mom", [0.25, -0.15, 0.05]), 0.5 + rubRed * 10) : u > 7.9 ? a.rel("mom", [0.2, -0.08, 0.12]) : undefined,
    hR: u > 7.9 ? v3l(a.rel("mom", [-0.2, -0.2, 0.1]), a.rel("mom", [-0.28, -0.1, 0.05]), 0) : u > 5.0 && u < 7.0 ? [1.35, 0.9, 1.6] : undefined,
    look: u < 3.6 ? add(a.hand("bunty", 1), [0, 0, 0]) : u < 7.0 ? add(a.head("leo"), [0, 0, 0]) : add(a.hand("mom", 0), [0, 0, 0]),
    face: u < 3.6 ? fm("worry", "worry", 0.8) : fm("worry", "stern", 0.8, { smile: -0.5 }),
  });
  if (u > 6.9 && u < 9.1) a.prop("smear", { hand: ["mom", 0], off: [0, 0.02, 0.06], rot: [0, 0, 0] });
  if (u < 8.0) a.prop("bedKey", { at: [1.2, 0.97, 2.3], rot: [0, 0, 1.57] });
  else if (u < 8.8) a.prop("bedKey", { hand: ["mom", 1], off: [0, 0.03, 0.03], rot: [0, 0, 0] });
  // Leo turns toward the door
  const toDoor = sg(u, 3.8, 4.4);
  const lp: PP[] = [[0, 0.15, 0.7, 1, 2.5], [3.7, 0.15, 0.7, 1, 2.5], [4.4, 0.15, 0.7, 1, 0.2], [5.1, 0.7, 1.35, 1], [5.5, 0.7, 1.35, 1, 0.2], [9, 0.7, 1.35, 1, 0.3]];
  const lw = pathAt(lp, u, SC.leo, 2.5);
  a.c("leo", {
    ...lw,
    look: u < 3.7 ? add(a.head("bunty"), [0, 0, 0]) : u < 7.0 ? [1.5, 1.2, 2.4] : add(a.hand("mom", 0), [0, 0, 0]),
    hd: [0, 0, 0],
    lean: crash2 * 0.1,
    face: fm("worry", "fear", clamp(hear + crash1 * 0.5 + crash2 * 0.5)),
  });
  void toDoor;
  void BED_EDGE;
}
const bedCam = (a: Api, p: V3, tg: V3, f: number) => a.camera(p, tg, f);
S({ id: "s08a", name: "Bedroom – Mom checks the wrist", beat: "0:59–1:02.6 Mom checks Bunty's wrist; Bunty rubs it, pulls back", t0: 59, t1: 62.6, set: "roomA", light: "night", update: (t, a) => { s08(t, a); bedCam(a, KV(t, [0, [-1.2, 1.2, 2.3]], [3.6, [-1.1, 1.18, 2.1]]), [-1.2, 0.75, -0.8], 54); a.lightOf("night"); } });
S({ id: "s08w", name: "Insert – window, roof and fence at night", beat: "1:02.6–1:03.8 Establish window, roof, town fence", t0: 62.6, t1: 63.8, set: "roomA", light: "night", update: (t, a) => { s08(t + 3.6, a); a.hide("leo", "mom", "bunty"); bedCam(a, KV(t, [0, [0.6, 1.5, -0.9]], [1.2, [0.6, 1.5, -1.2]]), [0.6, -0.5, -12], 30); a.lightOf("night"); } });
S({ id: "s08b", name: "Mom blocks the door", beat: "1:03.8–1:06.3 Leo turns to door; Mom blocks route; final crash", t0: 63.8, t1: 66.3, set: "roomA", light: "night", update: (t, a) => { s08(t + 4.8, a); bedCam(a, KV(t, [0, [-0.3, 1.35, -1.9]], [2.5, [-0.1, 1.3, -1.6]]), KV(t, [0, [1.2, 1.1, 2.0]], [2.5, [1.1, 1.1, 2.0]]), 52); a.lightOf("night"); } });
S({ id: "s08c", name: "Mom's hand – red, key", beat: "1:06.3–1:08 Mom wipes red from palm, pockets bedroom key; Leo watches her hand", t0: 66.3, t1: 68, set: "roomA", light: "night", update: (t, a) => { s08(t + 7.3, a); bedCam(a, KV(t, [0, [0.1, 1.2, 0.35]], [1.7, [0.35, 1.18, 0.6]]), KV(t, [0, [1.1, 0.95, 1.6]], [1.7, [1.2, 0.85, 1.8]]), 30); a.lightOf("night"); } });

// ---------- 1:08-1:17 MAYA AT THE WINDOW ----------
function mayaWin(a: Api, t: number, o: { mask: number; pose?: Partial<import("./rig").Pose>; hood?: boolean; pend?: number } = { mask: 0 }) {
  a.c("maya", { pos: A(0.62, -2.95), yaw: 0, lean: 0.12, mask: o.mask, hood: o.hood ?? o.mask < 0.6, pendant: o.pend ?? (o.mask > 0.5 ? 1 : 0), look: [0.2, 1.3, -1.0], ...(o.pose ?? {}) });
  void t;
}
function s09(u: number, a: Api) {
  // u: 0..9 (global 68..77)
  const mk = K(u, [2.5, 0], [3.8, 1]);
  bedroomBase(a, u, { winTop: 0, key: 0 });
  const tap = u > 0.35 && u < 1.0 ? Math.abs(Math.sin((u - 0.35) * 14)) : 0;
  const pointB = sg(u, 5.2, 5.7) * (1 - sg(u, 6.6, 7.0));
  const pointL = sg(u, 6.8, 7.3);
  const handTap: V3 = [0.5, 1.45 + 0.04 * (1 - tap), -2.52 + 0.0];
  const pendantPt: V3 = [0.62, 1.2, -2.6];
  void pendantPt;
  mayaWin(a, u, {
    mask: mk,
    pose: {
      hR: u < 1.4 ? handTap : u < 5.2 ? undefined : pointB > 0.05 || pointL < 0.01 ? v3l([0.5, 1.1, -2.7], [-0.6, 1.2, -1.2], pointB) : v3l([-0.6, 1.2, -1.2], [0.7, 1.4, -2.4], pointL),
      hL: u > 3.0 && u < 5.0 ? undefined : undefined,
      look: u < 1.8 ? [0.2, 1.3, -1.0] : u < 5.2 ? add(a.head("leo"), [0, 0, 0]) : u < 6.8 ? add(a.head("bunty"), [0, 0, 0]) : add(a.head("leo"), [0, 0, 0]),
      face: fm("calm", "urgent", sg(u, 5.0, 5.6)),
    },
  });
  // everyone turns at the tap
  const turn = sg(u, 0.5, 1.0);
  const reachLatch = sg(u, 1.6, 2.4) * (1 - sg(u, 2.9, 3.3));
  const pullAway = sg(u, 2.9, 3.4);
  const leoPos = v3l(v3l([0.15, 0, 0.7], [0.55, 0, -1.75], sg(u, 1.4, 2.4)), [-0.35, 0, -0.55], pullAway);
  a.c("leo", {
    pos: A(leoPos[0], leoPos[2]),
    yaw: angL(2.5, PI, turn),
    hR: reachLatch > 0.02 ? v3l(a.rel("leo", [-0.2, -0.2, 0.3]), [0.62, 1.2, -2.35], reachLatch) : undefined,
    look: u < 7.4 ? add(a.head("maya"), [0, -0.05, 0]) : add(a.head("maya"), [0, 0, 0]),
    lean: reachLatch * 0.2,
    face: fm("worry", "gasp", sg(u, 3.8, 4.6), { brow: 0.6 + 0.4 * sg(u, 4.6, 5.3), tilt: 0.7, mouth: 0.4 * sg(u, 4.8, 5.4) }),
  });
  const momPos = v3l([1.1, 0, 1.15], [0.4, 0, -1.55], sg(u, 2.6, 3.6));
  a.c("mom", {
    pos: A(momPos[0], momPos[2]),
    yaw: u < 0.9 ? angL(2.2, PI, sg(u, 0.5, 0.9)) : PI,
    hL: u > 2.5 && u < 3.5 ? v3l(a.rel("mom", [0.3, 0.1, 0.3]), a.hand("leo", 1), sg(u, 2.5, 3.0)) : u >= 3.5 ? [0.55, 1.0, -1.9] : undefined,
    hR: u >= 3.5 ? [0.0, 1.0, -1.9] : undefined,
    look: add(a.head("maya"), [0, 0, 0]),
    face: fm("fear", "stern", sg(u, 3.5, 4.5), { smile: -0.5 }),
  });
  a.c("bunty", {
    pos: A(-1.0, 0.1),
    yaw: PI,
    y: undefined,
    hR: u > 4.0 ? add(a.rel("bunty", [-0.1, -0.05, 0.4]), [0, 0.2, 0]) : undefined,
    look: u < 0.5 ? undefined : add(a.head("maya"), [0, 0, 0]),
    mark: { armR: 1 },
    face: fm("fear", "fear", 1),
  });
  void a;
}
S({ id: "s09a", name: "The tap", beat: "1:08–1:10.5 A tap; everyone turns; Seeker on the roof; Mom pulls Leo from latch", t0: 68, t1: 70.8, set: "roomA", light: "night", update: (t, a) => { s09(t, a); bedCam(a, KV(t, [0, [-1.3, 1.45, 0.3]], [2.8, [-1.1, 1.45, 0.0]]), [0.6, 1.3, -2.7], 48); a.lightOf("night"); } });
S({ id: "s09b", name: "The mask comes off", beat: "1:10.8–1:13 Seeker removes the mask", t0: 70.8, t1: 73.2, set: "roomA", light: "night", update: (t, a) => { s09(t + 2.8, a); bedCam(a, KV(t, [0, [-0.9, 1.55, -1.2]], [2.4, [-0.5, 1.55, -1.6]]), [0.62, 1.5, -2.9], KV(t, [0, [0, 30, 0]], [2.4, [0, 20, 0]])[1]); a.lightOf("night"); } });
S({ id: "s09c", name: "Pendant reveal – Maya", beat: "1:13.2–1:14.4 Yellow star pendant, matching the photograph", t0: 73.2, t1: 74.5, set: "roomA", light: "night", update: (t, a) => { s09(t + 5.2, a); bedCam(a, KV(t, [0, [-0.6, 1.45, -1.5]], [1.3, [-0.3, 1.45, -1.9]]), [0.62, 1.5, -2.9], 20); a.lightOf("night"); } });
S({ id: "s09d", name: "Maya points – mark, latch", beat: "1:14.5–1:16 Maya points at Bunty's mark then urgently at the latch", t0: 74.5, t1: 76.1, set: "roomA", light: "night", update: (t, a) => { s09(t + 6.5, a); bedCam(a, [-0.9, 1.5, -1.0], [0.4, 1.4, -2.8], 42); a.lightOf("night"); } });
S({ id: "s09e", name: "Leo recognises her", beat: "1:16.1–1:17 Leo recognises Maya; Mom pulls him back", t0: 76.1, t1: 77, set: "roomA", light: "night", update: (t, a) => { s09(t + 8.1, a); bedCam(a, KV(t, [0, [-1.0, 1.38, -1.75]], [0.9, [-0.9, 1.38, -1.6]]), [-0.35, 1.32, -0.55], 26); a.lightOf("night"); } });

// ---------- 1:17-1:26 THE MEMORY ----------
function s10(u: number, a: Api) {
  // u 0..9 (global 77..86)
  const leoReach = sg(u, 6.2, 6.9);
  const latchT = sg(u, 7.2, 7.6);
  const pull = sg(u, 7.6, 8.2);
  bedroomBase(a, u, { winTop: K(u, [7.5, 0], [8.2, 0.75]), latch: latchT, key: 0 });
  const palm = sg(u, 0.2, 1.0);
  mayaWin(a, u, {
    mask: 1,
    pose: {
      pos: A(0.62, -2.62),
      lean: 0.08,
      hR: v3l([0.5, 1.0, -2.7], [0.58, 1.52, -2.505], palm),
      hL: [0.8, 1.15, -2.7],
      look: add(a.head("leo"), [0, 0, 0]),
      face: fm("urgent", "sad", 0.5, { tilt: 0.7, brow: 0.5 }),
    },
  });
  a.prop("scar", { hand: ["maya", 1], off: [0, 0.0, 0.065], rot: [0, 0, 0] });
  const lp = v3l(v3l([-0.35, 0, -0.55], [-0.35, 0, -0.55], 0), [0.6, 0, -1.78], leoReach);
  const lp2 = v3l(lp, [-0.4, 0, -0.5], pull);
  a.c("leo", {
    pos: A(lp2[0], lp2[2]),
    yaw: PI,
    hR: leoReach > 0.01 && pull < 0.5 ? [0.64, 1.52, -2.4] : undefined,
    look: add(a.head("maya"), [0, 0, 0]),
    lean: 0.25 * leoReach * (1 - pull),
    face: fm("worry", "gasp", 0.5),
  });
  const mm = v3l([0.4, 0, -1.55], [0.4, 0, -1.2], pull);
  a.c("mom", {
    pos: A(mm[0], mm[2]),
    yaw: PI,
    hL: pull > 0.02 ? a.hand("leo", 0) : undefined,
    look: add(a.head("maya"), [0, 0, 0]),
    face: fm("fear", "stern", 0.5),
  });
  a.c("bunty", { pos: A(-1.0, 0.1), yaw: PI, hR: add(a.rel("bunty", [-0.1, -0.05, 0.4]), [0, 0.2, 0]), look: add(a.head("maya"), [0, 0, 0]), mark: { armR: 1 }, face: fm("fear", "fear", 1) });
}
S({ id: "s10a", name: "Maya's palm on the glass", beat: "1:17–1:19.5 Maya presses palm to glass; old scar", t0: 77, t1: 79.5, set: "roomA", light: "night", update: (t, a) => { s10(t, a); bedCam(a, KV(t, [0, [-0.7, 1.5, -1.5]], [2.5, [-0.4, 1.5, -1.9]]), [0.58, 1.5, -2.8], 24); a.lightOf("night"); } });
S({
  id: "s10m",
  name: "Memory – the star bandage",
  beat: "1:19.5–1:23.2 Young Leo applies a star bandage to Maya's scraped palm beside the fallen bicycle",
  t0: 79.5,
  t1: 83.2,
  set: "memory",
  light: "memory",
  update: (t, a) => {
    a.vig = 0.55 * 1;
    a.vigColor = "#6a3a10";
    a.fade = 0.5 * (1 - sg(t, 0, 0.4)) + 0.5 * sg(t, 3.3, 3.7);
    // Maya (older girl) sits on the kerb with a scraped palm held out; Leo kneels beside her
    const press = sg(t, 1.2, 2.0);
    a.c("mayaY", {
      pos: A(0.5, 0.15),
      yaw: -1.2,
      y: 0.17,
      lean: 0.15,
      fL: [0.15, 0.04, 0.45],
      fR: [0.2, 0.04, 0.0],
      hR: [0.07, 0.3, 0.12],
      hL: [0.3, 0.2, 0.0],
      look: add(a.hand("leoY", 1), [0, 0, 0]),
      face: fm("sad", "smirk", sg(t, 2.4, 3.2), { close: 0 }),
    });
    a.c("leoY", {
      pos: A(-0.1, 0.1),
      yaw: 1.55,
      crouch: 0.6,
      lean: 0.2,
      fL: [-0.25, 0.04, 0.0],
      fR: [-0.1, 0.04, 0.3],
      hL: [0.05, 0.3, 0.2],
      hR: v3l([-0.1, 0.45, 0.0], [0.07, 0.31, 0.1], press),
      look: [0.07, 0.3, 0.12],
      face: fm("worry", "smirk", sg(t, 2.2, 3.0), { brow: 0.3 }),
    });
    a.prop("bandage", t < 1.2 ? { hand: ["leoY", 1], off: [0, 0.03, 0.02], rot: [0, 0, 0] } : { at: [0.07, 0.315, 0.12], rot: [0, 0.3, 0] });
    a.camera(KV(t, [0, [0.7, 0.85, 2.3]], [3.7, [0.5, 0.7, 1.9]]), [0.2, 0.38, 0.12], 40);
    a.lightOf("memory");
  },
});
S({ id: "s10b", name: "Back to now – Leo reaches for the latch", beat: "1:23.2–1:26 Leo reaches for the latch; Mom pulls him away; Maya stays visible", t0: 83.2, t1: 86, set: "roomA", light: "night", update: (t, a) => { s10(t + 6.2, a); bedCam(a, KV(t, [0, [-1.2, 1.4, -0.1]], [2.8, [-1.0, 1.4, -0.2]]), [0.6, 1.4, -2.5], 50); a.lightOf("night"); } });

// ---------- 1:26-1:34 THE MISSED CONTACT ----------
function s11(u: number, a: Api) {
  // u 0..8 (global 86..94)
  const doorOpen = K(u, [0.8, 0], [1.6, 1.6]);
  bedroomBase(a, u, { door: doorOpen, winTop: K(u, [5.6, 0.75], [6.8, 0.0]), latch: u < 6.8 ? 1 : 0, key: 0 });
  const reachM = sg(u, 2.6, 3.8) * (1 - sg(u, 4.6, 5.2));
  const mayaHand: V3 = v3l([0.58, 1.5, -2.55], [0.6, 1.68, -1.98], reachM);
  const tearT = sg(u, 4.4, 4.7);
  mayaWin(a, u, {
    mask: 1,
    pose: {
      pos: A(0.62, -2.6),
      lean: 0.2 + 0.4 * reachM,
      hR: u < 6.9 ? mayaHand : undefined,
      hL: u > 4.5 && u < 6.9 ? undefined : undefined,
      look: add(a.head("leo"), [0, 0, 0]),
      face: fm("urgent", "urgent", 1),
    },
  });
  // Dad enters, sees Maya, blocks the route
  const dadP: PP[] = [[0, 1.6, 3.7, 0, PI], [1.5, 1.6, 2.2], [2.4, 1.2, 0.6], [3.3, 0.85, -1.0], [4.6, 0.8, -1.35, 1, PI], [6, 0.8, -1.35, 1, PI]];
  const dp = pathAt(dadP, u, SC.dad, PI);
  a.c("dad", {
    ...dp,
    look: u < 1.4 ? undefined : add(a.head("maya"), [0, 0, 0]),
    hL: u > 4.4 && u < 5.0 ? a.hand("leo", 0) : u > 6.0 ? [0.5, 1.5, -2.3] : undefined,
    hR: u > 6.0 ? [0.8, 1.2, -2.35] : undefined,
    lean: u > 6 ? 0.2 : 0,
    face: fm("stern", "gasp", sg(u, 1.4, 1.8), { brow: 0.4 }),
  });
  // Leo, Mom: Leo steps forward toward Maya; Dad pulls him away before the touch
  const approach = sg(u, 2.0, 3.8);
  const yank = sg(u, 4.3, 4.9);
  const lpos = v3l(v3l([-0.4, 0, -0.5], [0.58, 0, -1.55], approach), [-0.1, 0, -0.5], yank);
  a.c("leo", {
    pos: A(lpos[0], lpos[2]),
    yaw: PI,
    lean: 0.3 * approach * (1 - yank) - 0.2 * yank,
    hL: u < 4.3 ? v3l(a.rel("leo", [0.25, -0.3, 0.1]), [0.6, 1.62, -2.05], approach) : u < 5.4 ? v3l([0.6, 1.62, -2.05], [0.1, 1.2, -1.2], yank) : undefined,
    hR: u < 4.3 ? v3l(a.rel("leo", [-0.25, -0.3, 0.1]), [0.55, 1.4, -2.1], approach * 0.6) : undefined,
    look: add(a.head("maya"), [0, 0, 0]),
    tear: u > 4.6 ? 1 : 0,
    face: fm("worry", "gasp", approach),
  });
  a.c("mom", {
    pos: A(1.55, -0.7),
    yaw: PI,
    hL: undefined,
    look: add(a.head("maya"), [0, 0, 0]),
    face: fm("fear", "fear", 1),
  });
  a.c("bunty", { pos: A(-1.6, 1.3), yaw: PI, hR: add(a.rel("bunty", [-0.1, -0.05, 0.4]), [0, 0.2, 0]), look: add(a.head("maya"), [0, 0, 0]), mark: { armR: 1 }, face: fm("fear", "fear", 1) });
  if (tearT > 0.01 && u < 7.2) a.prop("sleeve", { hand: ["maya", 1], off: [0, 0.03, 0.05], rot: [0.3, 0.2, 0] });
  void tearT;
}
S({ id: "s11a", name: "Dad unlocks and enters", beat: "1:26–1:28.4 Dad unlocks the bedroom door and enters", t0: 86, t1: 88.4, set: "roomA", light: "night", update: (t, a) => { s11(t, a); bedCam(a, [-0.5, 1.4, -1.6], [1.5, 1.0, 2.2], 52); a.lightOf("night"); } });
S({ id: "s11b", name: "Maya reaches – Dad pulls Leo", beat: "1:28.4–1:32 Maya reaches through the open top; Dad pulls Leo away; sleeve tears", t0: 88.4, t1: 91.8, set: "roomA", light: "night", update: (t, a) => { s11(t + 2.4, a); bedCam(a, KV(t, [0, [-1.4, 1.45, 0.4]], [3.4, [-1.2, 1.45, 0.0]]), [0.5, 1.5, -2.0], 50); a.lightOf("night"); } });
S({ id: "s11c", name: "Close – no touch, torn sleeve", beat: "1:31.8–1:32.8 Maya catches only the sleeve; no mark on skin", t0: 91.8, t1: 92.8, set: "roomA", light: "night", update: (t, a) => { s11(t + 5.8, a); bedCam(a, [-0.8, 1.6, -1.1], [0.55, 1.55, -2.2], 24); a.lightOf("night"); } });
S({ id: "s11d", name: "Dad shuts the window", beat: "1:32.8–1:34 Dad closes the window and stays in front", t0: 92.8, t1: 94, set: "roomA", light: "night", update: (t, a) => { s11(t + 6.8, a); bedCam(a, [-1.2, 1.45, -0.3], [0.6, 1.4, -2.3], 40); a.lightOf("night", "dawn", 0.5); } });

// ---------- 1:34-1:42 BUNTY DISAPPEARS ----------
function s12(u: number, a: Api) {
  // u 0..8 (global 94..102)
  const dawnK = sg(u, 0, 3.4);
  bedroomBase(a, u, { winTop: 0, latch: 1, key: 0, curtain: 0 });
  const sunT = sg(u, 3.2, 4.8); // sun reaches the mark
  const vanish = sg(u, 5.2, 6.6);
  const drop = u > 5.6;
  const bun: V3 = [-1.95, 0, 1.95];
  const hold = sg(u, 0.6, 1.4);
  a.c("bunty", {
    pos: A(bun[0], bun[2]),
    yaw: 1.9,
    crouch: 0.18,
    hR: v3l(a.rel("bunty", [-0.2, -0.2, 0.3]), [-1.75, 0.62, 1.62], hold),
    hL: drop ? undefined : add(a.rel("bunty", [0.2, -0.15, 0.25]), [0, 0, 0]),
    look: u < 4 ? add(a.head("leo"), [0, 0, 0]) : [-1.6, 0.62, 1.62],
    mark: { armR: 1 },
    face: fm("fear", "sad", sg(u, 3.4, 5)),
    shown: vanish < 0.999,
  });
  if (vanish < 0.999) a.dissolve("bunty", lerp(1.6, -0.05, vanish));
  if (u > 5.2 && u < 6.9) a.fxAt("glow", [bun[0], lerp(1.2, 0, vanish), bun[2]], 1.2, 1 - sg(u, 6.0, 6.9));
  // packet in Bunty's left hand until it falls
  if (u < 5.8) a.prop("packet", { hand: ["bunty", 0], off: [0, 0.07, 0.02], rot: [0.2, 0, 0] });
  else {
    const fall = sg(u, 5.8, 6.15);
    a.prop("packet", { at: [lerp(-1.7, -1.6, fall), lerp(0.5, 0.025, fall * fall), lerp(1.62, 1.65, fall)], rot: [lerp(0.2, -1.5, fall), 0.4, 0.0] });
  }
  const leoReach = sg(u, 6.4, 7.1);
  a.c("leo", {
    pos: A(-1.75, 1.2),
    yaw: 0.5,
    crouch: 0.15,
    hR: a.hand("bunty", 1),
    hL: u > 6.3 ? v3l(a.rel("leo", [0.2, -0.25, 0.2]), [-1.95, 0.65, 1.8], leoReach) : undefined,
    look: u < 6.0 ? add(a.head("bunty"), [0, 0, 0]) : [-1.8, 0.6, 1.8],
    lean: 0.15 * leoReach,
    face: u < 6 ? fm("worry", "sad", sg(u, 1, 4)) : fm("sad", "cry", sg(u, 6.5, 7.5)),
  });
  a.c("dad", { pos: A(0.8, -1.35), yaw: PI, hL: [0.5, 1.3, -2.3], hR: [0.8, 1.2, -2.35], look: [0.6, 1.4, -2.6], face: fm("stern", "stern", 1) });
  a.c("mom", { pos: A(0.0, -0.5), yaw: 2.4, look: add(a.head("leo"), [0, 0, 0]), face: fm("fear", "sad", 0.6) });
  // sunrise beam through the window towards the mark
  a.fxAt("beam", [0.6, 1.5, -2.45], 1, sunT * 0.6);
  void dawnK;
}
const s12Light = (t: number, a: Api) => a.lightOf("dawn", "sunrise", sg(t, 3.2, 5.0));
S({ id: "s12a", name: "Corner – hold hands", beat: "1:34–1:37.6 Bunty backs into corner, holds out marked wrist; Leo holds his hand", t0: 94, t1: 97.6, set: "roomA", light: "dawn", update: (t, a) => { s12(t, a); bedCam(a, KV(t, [0, [1.0, 1.2, 1.6]], [3.6, [0.8, 1.15, 1.6]]), [-1.8, 0.72, 1.6], 48); s12Light(t, a); } });
S({ id: "s12b", name: "Sunlight reaches the mark", beat: "1:37.6–1:39.4 First sunlight reaches the mark", t0: 97.6, t1: 99.4, set: "roomA", light: "dawn", update: (t, a) => { s12(t + 3.6, a); bedCam(a, KV(t, [0, [-0.2, 0.9, 1.6]], [1.8, [-0.4, 0.85, 1.6]]), [-1.85, 0.62, 1.62], 32); s12Light(t + 3.6, a); } });
S({ id: "s12c", name: "Bunty disappears – the quiet beat", beat: "1:39.4–1:42 Clean disappearance; packet drops; Leo reaches into empty space", t0: 99.4, t1: 102, set: "roomA", light: "dawn", update: (t, a) => { s12(t + 5.4, a); bedCam(a, KV(t, [0, [1.0, 1.2, 1.6]], [2.6, [0.7, 1.15, 1.6]]), [-1.8, 0.72, 1.6], 50); s12Light(t + 5.4, a); } });

// ---------- 1:42-1:49 THE CHILDREN BEYOND THE FENCE ----------
function beyond(a: Api, u: number, o: { wave?: boolean } = {}) {
  const fz = -12.2;
  const alive = (id: string, x: number, z: number, yaw: number, extra: Record<string, unknown> = {}) =>
    a.c(id, { pos: [x, -1.8, z], yaw, look: [0.6, 1.0, -1.0], face: fm("calm", "smirk", 0.3), ...(extra as object) } as never);
  a.c("maya", {
    pos: [0.45, -1.8, fz],
    yaw: 0.1,
    y: 0.5,
    lean: 0.15,
    fL: [0.3, -1.74, fz + 0.1],
    fR: [0.55, -1.74, fz - 0.4],
    mask: 1,
    hood: false,
    pendant: 1,
    hL: add(a.rel("bunty", [0.1, 0.1, 0.0]), [0, 0, 0]),
    hR: [0.7, -1.2, fz + 0.2],
    look: [0.6, 1.4, -1.0],
    face: fm("calm", "sad", 0.4),
  });
  const tapB = u > 1.6 && u < 2.6 ? Math.abs(Math.sin((u - 1.6) * 6.2)) : 0;
  const point = sg(u, 2.8, 3.3);
  a.c("bunty", {
    pos: [1.0, -1.8, fz + 0.1],
    yaw: 0.2,
    y: 0.5,
    fL: [0.9, -1.74, fz + 0.4],
    fR: [1.1, -1.74, fz - 0.2],
    crouch: 0.4,
    hL: u < 1.4 ? undefined : u < 2.7 ? v3l(a.rel("bunty", [0.15, 0.0, 0.2]), a.rel("bunty", [-0.15, 0.1, 0.2]), 0.5) : v3l(a.rel("bunty", [0.15, 0.0, 0.2]), [0.4, 0.9, -8], point),
    hR: u < 1.4 ? undefined : u < 2.7 ? add(a.rel("bunty", [-0.15, 0.1 + 0.08 * (1 - tapB), 0.2]), [0, 0, 0]) : v3l(a.rel("bunty", [-0.15, 0.1, 0.2]), [1.4, 1.5, -2], point),
    look: u < 1.4 ? [0.6, 1.2, -1.0] : [0.6, 1.6, -2.0],
    face: u < 1.6 ? fm("calm", "smirk", 0.7) : fm("urgent", "urgent", 1),
    mark: { armL: 0, armR: 1 },
  });
  void o;
  alive("girl", -0.5, fz - 0.4, 0.2, { look: [0.6, 1.0, -1.0] });
  alive("kidA", 1.9, fz - 0.8, -0.2);
  alive("kidB", -1.4, fz - 1.2, 0.3, { hR: a.rel("kidB", [-0.2, 0.2, 0.25]) });
  alive("kidC", 2.7, fz - 0.2, -0.3, { hL: u > 0.5 ? [2.6, -0.4 + 0.1 * Math.sin(u * 3), fz + 0.3] : undefined });
  alive("kidD", 0.1, fz - 1.6, 0.0);
}
function s13(u: number, a: Api) {
  bedroomBase(a, u, { winTop: 0, latch: 1, key: 0, curtain: 0.04 });
  beyond(a, u);
  a.c("leo", { pos: A(0.62, -1.55), yaw: PI, hR: [0.67, 1.28, -2.0], look: add(a.head("maya"), [0, 0, 0]), lean: 0.1, face: u < 4.4 ? fm("sad", "worry", 0.5) : fm("worry", "gasp", sg(u, 4.4, 5.0)) });
  a.c("dad", { pos: A(-0.2, -1.0), yaw: 2.9, look: add(a.head("leo"), [0, 0, 0]), face: fm("stern", "stern", 1) });
}
const sunCfg = (a: Api) => a.lightOf("sunrise");
S({ id: "s13a", name: "Leo at the window", beat: "1:42–1:43.6 Leo looks through the window toward the fence", t0: 102, t1: 103.6, set: "roomA", light: "sunrise", update: (t, a) => { s13(t, a); bedCam(a, KV(t, [0, [-0.5, 1.35, -1.2]], [1.6, [-0.3, 1.35, -1.25]]), [0.62, 1.33, -1.6], 28); sunCfg(a); } });
S({ id: "s13b", name: "Beyond the fence – the children alive", beat: "1:43.6–1:48 Maya kneels beside Bunty; other children alive; red coat + star clip; Bunty taps wrist twice, points behind Leo", t0: 103.6, t1: 108, set: "roomA", light: "sunrise", update: (t, a) => { s13(t + 1.6, a); a.hide("leo", "dad"); bedCam(a, KV(t, [0, [0.55, 1.5, -1.1]], [4.4, [0.55, 1.5, -1.3]]), KV(t, [0, [0.7, -0.25, -12.4]], [4.4, [0.7, -0.2, -12.3]]), KV(t, [0, [0, 48, 0]], [4.4, [0, 42, 0]])[1]); sunCfg(a); } });
S({ id: "s13c", name: "Leo's reaction", beat: "1:48–1:49 Leo sees the urgent point", t0: 108, t1: 109, set: "roomA", light: "sunrise", update: (t, a) => { s13(t + 6, a); bedCam(a, [-0.1, 1.3, -3.6], [0.62, 1.15, -1.55], 20); sunCfg(a); } });

// ---------- 1:49-1:59 FINAL TURN ----------
function s14(u: number, a: Api) {
  // u 0..10 (global 109..119)
  const curtain = K(u, [7.8, 0.04], [8.9, 0.93]);
  bedroomBase(a, u, { winTop: 0, latch: 1, key: 0, curtain, door: 1.6 });
  const turn = sg(u, 0.2, 1.1);
  const struggle = u > 6.3 ? Math.sin(u * 8) * 0.04 : 0;
  const mp: PP[] = [[0, 1.7, 2.0, 1, PI], [2.6, 1.7, 2.0, 1, PI], [3.0, 1.55, 1.9], [5.4, 0.65, 0.2, 1, PI + 0.6]];
  const mom = pathAt(mp, u, SC.mom, PI);
  const dp: PP[] = [[0, 1.0, 2.1, 1, PI], [3.0, 1.0, 2.1, 1, PI], [3.3, 0.9, 2.0], [5.3, 0.15, -0.25, 1, PI - 0.5], [10, 0.15, -0.25, 1, PI - 0.5]];
  const dad = pathAt(dp, u, SC.dad, PI);
  const grabB = sg(u, 5.2, 5.8);
  // Leo, back to us then struggling
  const lp: V3 = [0.6, 0, -1.3];
  const strike = u > 9.55 ? sg(u, 9.55, 9.7) * (1 - sg(u, 9.75, 9.95)) : 0;
  a.c("leo", {
    pos: A(lp[0] + struggle * 0.5, lerp(lp[2], -1.95, sg(u, 9.0, 9.6))),
    yaw: u < 0.2 ? PI : angL(PI, 0, turn) + (u > 5.6 ? angL(0, 0, 0) : 0),
    look: u < 0.6 ? [0.6, 1.4, -2.6] : u < 2.2 ? add(a.head("mom"), [0, 0, 0]) : u < 3.4 ? add(a.head("dad"), [0, -0.1, 0]) : u > 7.6 ? [0.55, 1.4, -2.5] : add(a.head("mom"), [0, 0, 0]),
    hL: u > 5.2 && u < 8.8 ? v3l(a.rel("leo", [0.25, -0.2, 0.2]), a.rel("leo", [0.45, 0.0, 0.1]), 0.5 + struggle * 5) : u > 8.8 ? v3l(a.rel("leo", [0.25, -0.1, 0.3]), [0.62, 1.38, -2.4 + 0.0], sg(u, 9.1, 9.5)) : undefined,
    hR: u > 9.0 ? v3l(a.rel("leo", [-0.25, -0.1, 0.3]), [0.6, 1.38, -2.42], sg(u, 9.1, 9.55) * (1 - strike * 0.0)) : undefined,
    tear: 1,
    lean: u > 9 ? 0.4 : 0,
    face: u < 3.5 ? fm("fear", "fear", 1) : fm("fear", "cry", sg(u, 5, 7), { mouth: 0.5 }),
    shown: true,
  });
  a.c("mom", {
    ...mom,
    yaw: u < 4.5 ? mom.yaw : u < 7.4 ? angL(mom.yaw, yawTo(0.65, 0.2, 0.6, -1.3), sg(u, 5.2, 5.8)) : PI,
    pos: u < 7.2 ? mom.pos : A(lerp(lerp(0.65, 0.6, sg(u, 7.4, 8.4)), 1.35, sg(u, 8.9, 9.4)), lerp(0.2, -1.75, sg(u, 7.4, 8.4))),
    look: u < 3.4 ? add(a.head("leo"), [0, 0, 0]) : add(a.head("leo"), [0, 0, 0]),
    hL: u > 7.6 && u < 9.2 ? v3l(a.rel("mom", [0.3, 0.1, 0.3]), [0.2, 1.5, -2.35], sg(u, 7.6, 8.3)) : undefined,
    hR: u > 7.6 && u < 9.2 ? v3l(a.rel("mom", [-0.3, 0.1, 0.3]), [1.0, 1.5, -2.35], sg(u, 7.6, 8.3)) : undefined,
    face: u < 2 ? fm("calm", "cold", 0.6) : fm("cold", "cold", 1),
  });
  a.c("dad", {
    ...dad,
    pos: u < 5.3 ? dad.pos : A(0.15 + struggle + 0.3 * sg(u, 9.0, 9.6), lerp(-0.25, -1.3, sg(u, 9.0, 9.6))),
    hR: u > 5.2 ? v3l(a.rel("dad", [-0.2, -0.1, 0.35]), a.hand("leo", 0), grabB) : u < 3 ? a.rel("dad", [-0.2, -0.3, 0.1]) : undefined,
    hL: u < 3.3 ? a.rel("dad", [0.22, -0.55, 0.1]) : u < 5 ? a.rel("dad", [0.22, -0.4, 0.1]) : a.rel("dad", [0.22, -0.55, 0.1]),
    look: add(a.head("leo"), [0, 0, 0]),
    face: fm("cold", "stern", 0.8),
  });
  a.prop("chain", { hand: ["dad", 0], off: [0, -0.02, 0.0], upright: true, rot: [0, 0.6, 0] });
  void strike;
  // Maya runs to the house
  const run = pathAt([[7.0, 0.55, -12.0, 1, 0], [9.6, 0.62, -3.9, 0]], u, SC.maya, 0);
  a.c("maya", { ...run, y: undefined, mask: 1, hood: false, pendant: 1, lean: 0.25, look: [0.6, 1.4, -1.0], face: fm("urgent", "urgent", 1), hL: undefined, shown: u > 6.8 });
  // the others stay alive beyond the fence
  if (u < 7.0 || true) {
    a.c("bunty", { pos: [1.0, -1.8, -12.3], yaw: 0.2, y: 0.5, crouch: 0.4, fL: [0.9, -1.74, -11.9], fR: [1.1, -1.74, -12.5], hR: [1.4, 1.5, -2.0], hL: undefined, look: [0.6, 1.6, -2.0], face: fm("urgent", "urgent", 1), mark: { armR: 1 }, shown: u > 4.8 && u < 9.5 });
    a.c("girl", { pos: [-0.5, -1.8, -12.6], yaw: 0.2, look: [0.6, 1.0, -1.0], face: fm("calm", "worry", 0.5), shown: u > 4.8 });
    a.c("kidA", { pos: [1.9, -1.8, -13.0], yaw: -0.2, look: [0.6, 1.0, -1.0], shown: u > 4.8 });
    a.c("kidB", { pos: [-1.4, -1.8, -13.4], yaw: 0.3, look: [0.6, 1.0, -1.0], shown: u > 4.8 });
  }
}
S({ id: "s14a", name: "The exit is blocked", beat: "1:49–1:52.2 Leo turns; Mom and Dad block the exit; Dad holds a heavy chain", t0: 109, t1: 112.2, set: "roomA", light: "sunrise", update: (t, a) => { s14(t, a); bedCam(a, KV(t, [0, [0.15, 1.2, -2.1]], [3.2, [0.35, 1.25, -1.95]]), KV(t, [0, [1.3, 1.1, 2.1]], [3.2, [1.3, 1.15, 2.0]]), 50); sunCfg(a); } });
S({ id: "s14b", name: "Leo's view – children outside", beat: "1:52.2–1:53.4 Leo looks from them to the living children outside", t0: 112.2, t1: 113.4, set: "roomA", light: "sunrise", update: (t, a) => { s14(t + 3.2, a); beyond(a, 3.5 + t * 0.5); a.hide("leo", "mom", "dad"); bedCam(a, [0.58, 1.45, -1.25], KV(t, [0, [0.65, -0.55, -12.4]], [1.2, [0.65, -0.5, -12.3]]), 42); sunCfg(a); } });
S({ id: "s14c", name: "Mom, cold", beat: "1:53.4–1:56 Mom approaches, expression cold; Dad holds Leo's arm as he struggles", t0: 113.4, t1: 116, set: "roomA", light: "sunrise", update: (t, a) => { s14(t + 4.4, a); bedCam(a, KV(t, [0, [-1.5, 1.4, -1.0]], [2.6, [-1.3, 1.35, -0.7]]), KV(t, [0, [0.7, 1.2, 0.6]], [2.6, [0.4, 1.15, -0.2]]), 48); sunCfg(a); } });
S({ id: "s14d", name: "Maya runs – Mom closes the curtains", beat: "1:56–1:58.2 Maya runs toward the house; Mom closes the curtains before she reaches it", t0: 116, t1: 118.2, set: "roomA", light: "sunrise", update: (t, a) => { s14(t + 6.4, a); bedCam(a, KV(t, [0, [0.9, 1.5, -0.5]], [2.2, [0.8, 1.5, -0.9]]), [0.6, 1.2, -2.5], 46); sunCfg(a); } });
S({
  id: "s14e",
  name: "Final strike – cut to black",
  beat: "1:58.2–1:59 Leo's hand strikes the window once; cut to black",
  t0: 118.2,
  t1: 119.01,
  set: "roomA",
  light: "sunrise",
  update: (t, a, g) => {
    s14(t + 9.2, a);
    a.camera([-0.8, 1.45, -1.2], [0.6, 1.35, -2.3], 28);
    sunCfg(a);
    if (g > 118.85) a.fade = 1;
  },
});

export const SHOTS = shots;
