import * as THREE from "three";
import { mat, rbox, starGeo } from "./rig";

const M = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], cast = true) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = cast;
  o.receiveShadow = true;
  return o;
};

function packetTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 192;
  const x = c.getContext("2d")!;
  x.fillStyle = "#e0402e";
  x.fillRect(0, 0, 128, 192);
  x.fillStyle = "#f6c840";
  x.fillRect(0, 70, 128, 60);
  x.fillStyle = "#8a4b22";
  x.beginPath();
  x.arc(64, 100, 26, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = "#3b2010";
  for (const [a, b] of [
    [54, 92],
    [72, 96],
    [62, 110],
    [76, 108],
    [52, 104],
  ]) {
    x.beginPath();
    x.arc(a, b, 3.2, 0, 7);
    x.fill();
  }
  x.fillStyle = "#fff2c2";
  x.fillRect(0, 0, 128, 10);
  x.fillRect(0, 182, 128, 10);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeBiscuit(r = 0.04) {
  const g = new THREE.Group();
  g.add(M(new THREE.CylinderGeometry(r, r, r * 0.35, 14), mat("#b97a3c", 0.8)));
  for (let i = 0; i < 4; i++) {
    const d = M(new THREE.SphereGeometry(r * 0.12, 6, 5), mat("#3b2010"), false);
    d.position.set(Math.cos(i * 1.6) * r * 0.5, r * 0.18, Math.sin(i * 1.6) * r * 0.5);
    g.add(d);
  }
  return g;
}

export function makeProps(): Record<string, THREE.Object3D> {
  const P: Record<string, THREE.Object3D> = {};
  // biscuit packet: ~14cm wide, held with long axis along +Y
  {
    const g = new THREE.Group();
    const front = new THREE.MeshStandardMaterial({ map: packetTexture(), roughness: 0.5 });
    const side = mat("#e0402e", 0.5);
    const body = M(new THREE.BoxGeometry(0.15, 0.22, 0.045), [side, side, side, side, front, front]);
    g.add(body);
    for (const sy of [-1, 1]) {
      const crimp = M(new THREE.BoxGeometry(0.15, 0.02, 0.06), mat("#c6301f", 0.5));
      crimp.position.y = sy * 0.11;
      g.add(crimp);
    }
    P.packet = g;
  }
  P.biscuit1 = makeBiscuit(0.045);
  P.biscuit2 = makeBiscuit(0.045);
  // child's shoe (red sneaker)
  {
    const g = new THREE.Group();
    const s = M(rbox(0.11, 0.1, 0.24, 0.03), mat("#c4202a", 0.7));
    s.position.set(0, 0.05, 0.02);
    g.add(s);
    const sole = M(rbox(0.115, 0.03, 0.25, 0.01), mat("#f2efe6", 0.8), false);
    sole.position.y = 0.0;
    g.add(sole);
    const top = M(rbox(0.1, 0.09, 0.1, 0.03), mat("#c4202a", 0.7));
    top.position.set(0, 0.11, -0.06);
    g.add(top);
    const star = M(starGeo(0.025, 0.01), mat("#ffd21f", 0.4), false);
    star.position.set(0.058, 0.07, 0.03);
    star.rotation.y = Math.PI / 2;
    g.add(star);
    P.shoe = g;
  }
  // keys
  const mkKey = (col: string, tag?: string) => {
    const g = new THREE.Group();
    const m = mat(col, 0.35, { metalness: 0.7 });
    const shaft = M(rbox(0.018, 0.1, 0.012, 0.004), m, false);
    shaft.position.y = -0.05;
    g.add(shaft);
    const bow = M(new THREE.TorusGeometry(0.03, 0.009, 6, 14), m, false);
    bow.position.y = 0.025;
    g.add(bow);
    const tooth = M(rbox(0.03, 0.015, 0.012, 0.003), m, false);
    tooth.position.set(0.016, -0.09, 0);
    g.add(tooth);
    if (tag) {
      const t = M(rbox(0.05, 0.05, 0.01, 0.005), mat(tag, 0.6), false);
      t.position.set(0, 0.07, 0);
      g.add(t);
    }
    return g;
  };
  P.backKey = mkKey("#c9a24a", "#c32a2a");
  P.bedKey = mkKey("#c9a24a");
  // heavy chain
  {
    const g = new THREE.Group();
    const m = mat("#55595f", 0.35, { metalness: 0.85 });
    for (let i = 0; i < 16; i++) {
      const l = M(new THREE.TorusGeometry(0.035, 0.012, 6, 12), m, true);
      l.scale.set(0.75, 1.3, 1);
      l.position.y = -i * 0.062;
      l.rotation.y = i % 2 ? Math.PI / 2 : 0;
      g.add(l);
    }
    P.chain = g;
  }
  // water bottles
  for (const n of ["bottle1", "bottle2"]) {
    const g = new THREE.Group();
    const b = M(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 12), new THREE.MeshStandardMaterial({ color: "#7ec8ee", roughness: 0.15, transparent: true, opacity: 0.8 }));
    g.add(b);
    const c = M(new THREE.CylinderGeometry(0.025, 0.03, 0.04, 10), mat("#2a6ac0"), false);
    c.position.y = 0.13;
    g.add(c);
    const w = M(new THREE.CylinderGeometry(0.043, 0.043, 0.14, 12), new THREE.MeshStandardMaterial({ color: "#4aa8e0", roughness: 0.1, transparent: true, opacity: 0.7 }), false);
    w.position.y = -0.02;
    g.add(w);
    P[n] = g;
  }
  // star bandage
  {
    const g = new THREE.Group();
    const strip = M(rbox(0.14, 0.012, 0.05, 0.004), mat("#f0c040", 0.6), false);
    g.add(strip);
    const star = M(starGeo(0.045, 0.01), mat("#ffd21f", 0.4, { emissive: "#c98a00", emissiveIntensity: 0.4 }), false);
    star.rotation.x = -Math.PI / 2;
    star.position.y = 0.012;
    g.add(star);
    P.bandage = g;
  }
  // torn navy sleeve scrap
  {
    const g = new THREE.Group();
    const s = M(rbox(0.2, 0.012, 0.17, 0.004), mat("#1d2f66", 1), false);
    g.add(s);
    for (let i = 0; i < 6; i++) {
      const t = M(new THREE.BoxGeometry(0.018, 0.012, 0.05), mat("#1d2f66", 1), false);
      t.position.set(-0.09 + i * 0.036, 0, 0.1 + (i % 2) * 0.01);
      g.add(t);
    }
    const band = M(rbox(0.21, 0.014, 0.03, 0.004), mat("#2c448d", 1), false);
    band.position.z = -0.08;
    g.add(band);
    P.sleeve = g;
  }
  // red smear on Mom's palm
  {
    const m = M(new THREE.SphereGeometry(0.05, 10, 6), new THREE.MeshBasicMaterial({ color: "#c0151f" }), false);
    m.scale.set(1.1, 0.25, 1.3);
    P.smear = m;
  }
  // scar on Maya's palm
  {
    const m = M(rbox(0.012, 0.004, 0.07, 0.002), new THREE.MeshBasicMaterial({ color: "#f4d9d0" }), false);
    P.scar = m;
  }
  // sunbeam + glow ring + dust (effects)
  {
    const g = new THREE.Group();
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 256;
    const x = c.getContext("2d")!;
    const gr = x.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "rgba(255,230,170,.75)");
    gr.addColorStop(1, "rgba(255,230,170,.05)");
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 256);
    const t = new THREE.CanvasTexture(c);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0.5 }));
    beam.position.z = 0.5;
    beam.rotation.x = 0;
    const inner = new THREE.Group();
    inner.add(beam);
    const beam2 = beam.clone();
    beam2.rotation.y = Math.PI / 2;
    beam2.position.set(0, 0, 0.5);
    inner.add(beam2);
    g.add(inner);
    P.beam = g;
  }
  {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 6, 36), new THREE.MeshBasicMaterial({ color: "#ffe9b0", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    for (let i = 0; i < 16; i++) {
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), new THREE.MeshBasicMaterial({ color: "#fff1c8", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      const a = (i / 16) * Math.PI * 2;
      sp.position.set(Math.cos(a) * 0.3 * (0.5 + (i % 3) * 0.25), (i % 5) * 0.03, Math.sin(a) * 0.3 * (0.5 + (i % 3) * 0.25));
      g.add(sp);
    }
    P.glow = g;
  }
  // star hair clip spare? (not needed)
  return P;
}
