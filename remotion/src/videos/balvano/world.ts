// Balvano Train Disaster (1944): Naples/Battipaglia station, mountain Armi
// tunnel, tunnel interior (smoke only, NO bodies), garage analogy, memorial,
// guard post, modern electric callback. update(id,f,camera) poses all (pure).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD, stoneHD, cobbleHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 165, el: 20 }, 2: { az: 162 }, 3: { az: 162 }, 4: { az: 162 }, 5: { az: 162 },
  6: { az: 162 }, 7: { az: 165, el: 18 }, 8: { az: 162 }, 9: { az: 162 }, 10: { az: 165, el: 20 },
  11: { az: 162 }, 12: { az: 165, el: 20 }, 13: { az: 165, el: 20 }, 14: { az: 162 }, 15: { az: 165, el: 18 },
};
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 14) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private town = new THREE.Group(); private station = new THREE.Group();
  private mountain = new THREE.Group(); private tunnelIn = new THREE.Group();
  private garage = new THREE.Group(); private memorial = new THREE.Group();
  private train = new THREE.Group(); private wagons: THREE.Group[] = [];
  private wheels: THREE.Mesh[] = []; private smoke: THREE.Mesh[] = [];
  private electric = new THREE.Group(); private garageDoor = new THREE.Group();
  private signalRed: THREE.Mesh | null = null; private signalGreen: THREE.Mesh | null = null;
  private flames: THREE.Mesh[] = []; private lamps: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7e8894", specular: "#d8dde2", shininess: 45 }), 0.15);
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9");
    const red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a"), gold = M("medalGold", "#e8b93a");
    const earth = M("earth", "#8a7355"), earthD = M("earthDark", "#6e5a42");
    const green = M("hillGreen", "#5d7a3a"), green2 = M("hillGreen2", "#6e8c46"), rock = M("rock", "#8a7f72");

    const track = (G: THREE.Group, z: number, x0 = -22, x1 = 22) => {
      G.add(bx(M("ballast", "#9a8f7a"), x0, -0.08, z - 1.15, x1, 0.1, z + 1.15));
      for (let x = x0 + 0.4; x < x1; x += 0.85) G.add(bx(earthD, x - 0.28, 0.1, z - 0.95, x + 0.28, 0.24, z + 0.95));
      for (const dz of [-0.72, 0.72]) G.add(bx(steel, x0, 0.24, z + dz - 0.07, x1, 0.38, z + dz + 0.07));
    };
    const houses = (G: THREE.Group, z: number, n = 8) => {
      const cols = ["#e8d9b8", "#d9b48f", "#c9d4dc", "#e3c2a8", "#d8cfae", "#cbb7a0"];
      for (let i = 0; i < n; i++) {
        const x = -22 + i * 6.2, h = 6 + ((i * 41) % 4);
        const hg = new THREE.Group(); hg.position.set(x, 0, z);
        hg.add(bx(M("house" + (i % 6), cols[i % 6]), -2.8, 0, -2.3, 2.8, h, 2.3));
        const rf = mesh(new THREE.ConeGeometry(4.1, 2.4, 4), lam("roof" + (i % 2), () => ({ map: roofHD(i % 2 ? "#8f97a8" : "#a34a3a", i % 2 === 1) })), 0, h + 1.2, 0);
        rf.rotation.y = Math.PI / 4; rf.scale.set(1.12, 1, 0.85); hg.add(rf);
        for (const wx of [-1.45, 1.45]) {
          hg.add(bx(glassSolid, wx - 0.55, h * 0.42, 2.3, wx + 0.55, h * 0.42 + 1.5, 2.42));
          hg.add(bx(M("shutter" + (i % 3), ["#3e7d4a", "#2c6aa8", "#a34a3a"][i % 3]), wx - 0.95, h * 0.42, 2.32, wx - 0.6, h * 0.42 + 1.5, 2.44));
        }
        hg.add(bx(earthD, -0.55, 0, 2.3, 0.55, 2.3, 2.44));
        G.add(hg);
      }
    };
    const lampPost = (G: THREE.Group, x: number, z: number) => {
      G.add(cyl(steelD, 0.07, 0.1, 4.4, x, 2.2, z));
      const bulb = sph(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), 0.3, x, 4.55, z);
      bulb.castShadow = false; G.add(bulb); this.lamps.push(bulb);
      G.add(mesh(new THREE.ConeGeometry(0.55, 0.45, 12), steelD, x, 4.95, z));
    };
    const sacks = (G: THREE.Group, x: number, z: number, n = 6) => {
      for (let i = 0; i < n; i++)
        G.add(sph(M("sack" + (i % 3), ["#c2ab7e", "#b3a078", "#a97c50"][i % 3]), 0.48, x + (i % 3) * 0.85, 0.38 + Math.floor(i / 3) * 0.62, z + ((i * 37) % 3) * 0.3, 1, 0.78, 0.9));
    };
    const crates = (G: THREE.Group, x: number, z: number, n = 4) => {
      for (let i = 0; i < n; i++)
        G.add(bx(M("crate" + (i % 3), ["#a97c50", "#8a6a44", "#7d8c46"][i % 3]), x + i * 1.25, 0, z, x + 1.1 + i * 1.25, 1.0, z + 1.1));
    };

    // ---------- town / market (shot 2) ----------
    {
      const G = this.town, b = new Batch();
      b.add(quadUp(-60, 60, -50, 30, 40, 26, -0.06), lam("townGrass", () => ({ map: grassHD() })));
      b.add(quadUp(-18, 18, -9, 9, 14, 7, 0.0), lam("townCobble", () => ({ map: cobbleHD() })));
      for (let i = 0; i < 10; i++) { const x = -26 + i * 5.6; if (Math.abs(x) > 14) prop(b, kit, i % 3 ? "tree_oak" : "tree_fat", x, 0, 6.5, 6.5 + (i % 4)); }
      b.build(G, false);
      houses(G, -12.5);
      // market stalls with striped awnings, mostly empty crates (shortages)
      for (const sx of [-6.5, 0, 6.5]) {
        const st = new THREE.Group(); st.position.set(sx, 0, -4.6);
        st.add(bx(planks, -2.4, 0, -1.1, 2.4, 1.15, 1.1));
        for (const px of [-2.3, 2.3]) st.add(cyl(wood, 0.09, 0.09, 3.4, px, 1.7, 0.9));
        for (let i = 0; i < 6; i++) { const aw = bx(i % 2 ? white : red, -2.6 + i * 0.88, 3.3, -1.15, -1.72 + i * 0.88, 3.48, 1.15); aw.rotation.x = 0.32; st.add(aw); }
        G.add(st);
      }
      crates(G, -8.6, -2.6, 3); crates(G, 5.2, -2.4, 2); sacks(G, -3.4, -2.8, 4); sacks(G, 8.2, -3.0, 3);
      lampPost(G, -9.5, 2.5); lampPost(G, 9.5, 2.5);
      R.add(G);
    }
    // ---------- station (shots 3-6) ----------
    {
      const G = this.station, b = new Batch();
      b.add(quadUp(-65, 65, -55, 30, 42, 28, -0.06), lam("stationGrass", () => ({ map: grassHD() })));
      b.build(G, false);
      houses(G, -16, 9);
      // station building with canopy (blank, no signs)
      const sb = new THREE.Group(); sb.position.set(0, 0, -9.5);
      sb.add(bx(M("stationWall", "#e3c2a8"), -8.5, 0, -2.2, 8.5, 5.6, 2.2));
      const srf = mesh(new THREE.ConeGeometry(6.4, 2.6, 4), lam("stationRoof", () => ({ map: roofHD("#a34a3a") })), 0, 6.9, 0);
      srf.rotation.y = Math.PI / 4; srf.scale.set(1.55, 1, 0.62); sb.add(srf);
      for (let i = 0; i < 5; i++) sb.add(bx(glassSolid, -6.4 + i * 3.2 - 0.7, 2.0, 2.2, -6.4 + i * 3.2 + 0.7, 4.2, 2.34));
      sb.add(bx(earthD, -0.8, 0, 2.2, 0.8, 3.0, 2.36));
      G.add(sb);
      // platform + canopy posts
      G.add(bx(stone, -18, 0, -6.8, 18, 0.55, 1.2));
      G.add(bx(M("platformEdge", "#f2e3c2"), -18, 0.55, 0.75, 18, 0.68, 1.2));
      for (let x = -14; x <= 14; x += 4.7) G.add(cyl(steelD, 0.1, 0.12, 4.6, x, 2.85, -5.6));
      const canopy = bx(M("canopy", "#5a6474"), -16, 5.05, -7.2, 16, 5.3, -3.6); canopy.rotation.x = 0.06; G.add(canopy);
      track(G, -1.6);
      crates(G, -11.5, -4.4, 4); sacks(G, 8.6, -4.6, 7); sacks(G, -7.8, -4.8, 5);
      // poor-quality coal pile + shovels (shot 6)
      for (let i = 0; i < 22; i++)
        G.add(sph(i % 4 ? black : M("coalGrey", "#4a4f55"), 0.4 + ((i * 37) % 10) / 24, -6.4 + ((i * 53) % 30) / 10, 0.55 + ((i * 29) % 5) / 6, 2.2 + ((i * 41) % 16) / 10, 1, 0.75, 1));
      lampPost(G, -10.5, 0.2); lampPost(G, 10.5, 0.2);
      R.add(G);
    }
    // ---------- mountain + Armi tunnel portal (1,7,10,12,14,15) ----------
    {
      const G = this.mountain, b = new Batch();
      b.add(quadUp(-70, 70, -60, 32, 46, 30, -0.06), lam("mountGrass", () => ({ map: grassHD() })));
      for (let i = 0; i < 18; i++) {
        const x = -34 + i * 4.0, z = -17 - ((i * 29) % 9);
        if (x > 0 && x < 15) continue;
        prop(b, kit, i % 3 ? "tree_cone" : "tree_oak", x, 0, z, 7 + (i % 4) * 1.4);
      }
      for (const x of [-15, -11.5, 16.5, 20]) prop(b, kit, "tree_oak", x, 0, 4.5, 7.5);
      b.build(G, false);
      // big green mountain behind portal (right side), hills left
      const mt = sph(green, 17, 16, -4.5, -23, 1.15, 0.85, 0.8); mt.castShadow = false; G.add(mt);
      const mt2 = sph(green2, 13, -19, -3, -19, 1.3, 0.7, 0.8); mt2.castShadow = false; G.add(mt2);
      const mt3 = sph(M("hillFar", "#7d8c5a"), 20, -2, -5, -34, 1.5, 0.62, 0.8); mt3.castShadow = false; G.add(mt3);
      for (let i = 0; i < 9; i++) G.add(sph(rock, 0.8 + ((i * 37) % 10) / 8, 6.5 + ((i * 53) % 90) / 10, 4.5 + ((i * 41) % 55) / 10, -10.5 - (i % 3), 1, 0.8, 1));
      track(G, -1.6);
      // tunnel portal: stone face in YZ plane at x=5.2, arch opening over track
      const portal = new THREE.Group(); portal.position.set(5.2, 0, -1.6);
      const stoneMat = lam("portalStone", () => ({ map: stoneHD() }));
      portal.add(bx(stoneMat, -0.7, 0, -5.6, 0.7, 9.2, -2.55));
      portal.add(bx(stoneMat, -0.7, 0, 2.55, 0.7, 9.2, 5.6));
      portal.add(bx(stoneMat, -0.7, 6.4, -2.55, 0.7, 9.2, 2.55));
      const arch = mesh(new THREE.TorusGeometry(2.55, 0.55, 10, 24, Math.PI), stone, 0, 6.4, 0);
      arch.rotation.y = Math.PI / 2; portal.add(arch);
      const dark = mesh(new THREE.CircleGeometry(2.55, 24), new THREE.MeshBasicMaterial({ color: "#14121a" }), 0.75, 3.6, 0);
      dark.rotation.y = -Math.PI / 2; dark.scale.set(1, 1.45, 1); dark.castShadow = false; portal.add(dark);
      portal.add(bx(stone, -0.85, 9.2, -5.9, 0.85, 9.75, 5.9));
      G.add(portal);
      // guard hut + signal (shot 14)
      const hut = new THREE.Group(); hut.position.set(-6.8, 0, -6.2);
      hut.add(bx(cream, -1.9, 0, -1.6, 1.9, 3.1, 1.6));
      const hrf = mesh(new THREE.ConeGeometry(3.0, 1.6, 4), lam("hutRoof", () => ({ map: roofHD("#a34a3a") })), 0, 3.9, 0);
      hrf.rotation.y = Math.PI / 4; hrf.scale.set(1, 1, 0.85); hut.add(hrf);
      hut.add(bx(glassSolid, -0.65, 1.5, 1.6, 0.65, 2.6, 1.72));
      hut.add(bx(earthD, 1.05, 0, 1.6, 1.75, 2.3, 1.72));
      G.add(hut);
      const sig = new THREE.Group(); sig.position.set(3.2, 0, -4.9); sig.scale.setScalar(0.85);
      sig.add(cyl(steelD, 0.09, 0.11, 4.6, 0, 2.3, 0));
      sig.add(bx(black, -0.42, 3.55, -0.22, 0.42, 5.0, 0.22));
      this.signalRed = sph(new THREE.MeshBasicMaterial({ color: "#ff4030" }), 0.24, 0, 4.62, 0.26);
      this.signalGreen = sph(new THREE.MeshBasicMaterial({ color: "#2e7d4a" }), 0.24, 0, 3.92, 0.26);
      this.signalRed.castShadow = this.signalGreen.castShadow = false;
      sig.add(this.signalRed, this.signalGreen);
      G.add(sig);
      lampPost(G, -9.5, -4.6); lampPost(G, 9.8, -4.6);
      sacks(G, -10.6, -4.6, 5); crates(G, 10.8, -4.8, 3);
      R.add(G);
    }
    // ---------- tunnel interior (8,9): dark arch rings, smoke, no people in wagons ----------
    {
      const G = this.tunnelIn;
      G.add(bx(M("tunnelFloor", "#4a4238"), -28, -0.3, -9, 28, 0, 20));
      const wallMat = M("tunnelWall", "#3e3830");
      G.add(bx(wallMat, -24, 0, -9.5, 24, 13, -8.2));
      for (let i = 0; i < 5; i++) {
        const ring = mesh(new THREE.TorusGeometry(7.6 - i * 0.35, 0.85, 10, 28, Math.PI), M("tunnelRing" + i, ["#5a4f42", "#4e453a", "#443c32", "#3a332b", "#322c25"][i]), -16.5 + i * 6.5, 0.2, -3.4);
        ring.rotation.y = Math.PI / 2; G.add(ring);
      }
      track(G, -1.6);
      for (let i = 0; i < 7; i++) { // dim wall lamps receding
        const bulb = sph(new THREE.MeshBasicMaterial({ color: "#ffd9a0" }), 0.22, -15 + i * 5, 5.6, -7.9);
        bulb.castShadow = false; G.add(bulb); this.lamps.push(bulb);
      }
      // wet sheen strips on rails / puddles
      for (let i = 0; i < 6; i++) {
        const pud = sph(glassSolid, 1, -12 + i * 4.6, 0.06, 1.8 + (i % 2) * 1.4, 1.7, 0.07, 0.8);
        pud.castShadow = false; G.add(pud);
      }
      R.add(G);
    }
    // ---------- garage analogy (11) ----------
    {
      const G = this.garage;
      G.add(bx(M("garageFloor", "#b98d5f"), -16, -0.3, -8, 16, 0, 10));
      G.add(bx(M("garageWall", "#f2dfc0"), -16, 0, -8.2, 16, 10.5, -7.5));
      G.add(bx(white, -16, 0, -7.55, 16, 0.5, -7.4));
      // big garage door (animated open) left-centre
      const door = this.garageDoor; door.position.set(-3.4, 0, -7.35);
      for (let i = 0; i < 5; i++) door.add(bx(M("garageDoor" + (i % 2), i % 2 ? "#8fa8b8" : "#7d99ab"), -3.6, i * 1.28, -0.14, 3.6, i * 1.28 + 1.16, 0.14));
      for (let i = 0; i < 4; i++) door.add(bx(glassSolid, -2.9 + i * 1.75, 5.15, 0.14, -1.75 + i * 1.75, 6.05, 0.24));
      G.add(door);
      G.add(bx(steelD, -7.3, 6.45, -7.5, 0.5, 6.85, -7.15));
      // window + shelves + boxes right
      G.add(bx(glassSolid, 4.6, 4.2, -7.5, 8.6, 7.8, -7.36));
      G.add(bx(white, 6.45, 4.2, -7.44, 6.75, 7.8, -7.34));
      for (let sIdx = 0; sIdx < 3; sIdx++) G.add(bx(wood, 9.6, 1.6 + sIdx * 1.7, -7.3, 13.6, 1.82 + sIdx * 1.7, -6.2));
      crates(G, 10.0, -5.6, 3);
      // friendly car, side profile, idling (gentle bounce in update via smoke origin)
      const car = new THREE.Group(); car.position.set(-3.2, 0, -3.4); car.name = "car";
      const carMat = M("carRed", "#c24a52");
      car.add(bx(carMat, -3.3, 0.75, -1.25, 3.3, 1.85, 1.25));
      car.add(sph(carMat, 1.55, -0.2, 1.95, 0, 1.55, 0.72, 0.82));
      car.add(bx(glassSolid, -1.75, 2.05, 1.02, 1.25, 2.85, 1.16));
      car.add(bx(carMat, -0.18, 2.0, 1.05, 0.12, 2.9, 1.18));
      for (const wx of [-2.15, 2.15]) {
        const wheel = cyl(black, 0.72, 0.72, 0.42, wx, 0.72, 1.18, 20); wheel.rotation.x = Math.PI / 2; car.add(wheel);
        const hub = cyl(steel, 0.3, 0.3, 0.46, wx, 0.72, 1.18, 14); hub.rotation.x = Math.PI / 2; car.add(hub);
      }
      car.add(sph(yellow, 0.24, 3.32, 1.45, 0.75)); // headlight
      car.add(cyl(steelD, 0.13, 0.13, 0.7, -3.55, 0.62, 0.7, 10)).children;
      const exhaust = cyl(steelD, 0.13, 0.13, 0.7, -3.55, 0.62, 0.7, 10); exhaust.rotation.z = Math.PI / 2; car.add(exhaust);
      G.add(car);
      // CO alarm on wall (blinking handled by lamp pulse list reuse: small red dot)
      const alarm = cyl(white, 0.55, 0.62, 0.3, 2.6, 6.3, -7.3, 20); alarm.rotation.x = Math.PI / 2; G.add(alarm);
      const adot = sph(new THREE.MeshBasicMaterial({ color: "#ff4030" }), 0.16, 2.6, 6.3, -7.1); adot.castShadow = false; G.add(adot); this.lamps.push(adot);
      R.add(G);
    }
    // ---------- memorial (13) ----------
    {
      const G = this.memorial, b = new Batch();
      b.add(quadUp(-65, 65, -55, 30, 42, 28, -0.06), lam("memGrass", () => ({ map: grassHD() })));
      for (let i = 0; i < 14; i++) { const x = -30 + i * 4.6; if (Math.abs(x) < 9) continue; prop(b, kit, i % 3 ? "tree_cone" : "tree_oak", x, 0, -15 - (i % 3) * 3, 7.5 + (i % 4)); }
      for (const x of [-7.5, 7.5]) prop(b, kit, "flower_redA", x, 0, 3.6, 1.8);
      b.build(G, false);
      const mt = sph(green, 16, 10, -4, -22, 1.25, 0.8, 0.8); mt.castShadow = false; G.add(mt);
      const mt2 = sph(green2, 13, -17, -3.5, -20, 1.3, 0.68, 0.8); mt2.castShadow = false; G.add(mt2);
      // stone memorial slab + plinth + wreath (no text)
      const mem = new THREE.Group(); mem.position.set(0, 0, -3.6);
      mem.add(bx(stone, -3.4, 0, -1.1, 3.4, 0.7, 1.1));
      mem.add(bx(lam("memStone", () => ({ map: stoneHD() })), -2.5, 0.7, -0.65, 2.5, 5.4, 0.65));
      mem.add(bx(stone, -2.85, 5.4, -0.85, 2.85, 5.95, 0.85));
      const wreath = mesh(new THREE.TorusGeometry(1.05, 0.3, 10, 26), M("wreath", "#3e7d4a"), 0, 3.7, 0.85);
      mem.add(wreath);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        mem.add(sph(M("wreathFlower" + (i % 3), ["#c0353a", "#f7f2e4", "#e8b93a"][i % 3]), 0.2, Math.cos(a) * 1.05, 3.7 + Math.sin(a) * 1.05, 1.08));
      }
      mem.add(bx(red, -0.16, 1.7, 0.8, 0.16, 2.75, 0.92));
      G.add(mem);
      // candles + flower pots in front
      for (let i = 0; i < 9; i++) {
        const cx = -3.2 + i * 0.8, cz = -1.7 + (i % 2) * 0.45;
        G.add(cyl(white, 0.14, 0.16, 0.55 + (i % 3) * 0.16, cx, 0.3 + (i % 3) * 0.08, cz, 10));
        const fl = sph(new THREE.MeshBasicMaterial({ color: "#ffcf7a" }), 0.13, cx, 0.72 + (i % 3) * 0.16, cz, 0.75, 1.35, 0.75);
        fl.castShadow = false; G.add(fl); this.flames.push(fl);
      }
      for (const px of [-4.6, 4.6]) {
        G.add(cyl(M("pot", "#a34a3a"), 0.55, 0.42, 0.85, px, 0.43, -1.9, 14));
        for (let i = 0; i < 6; i++) G.add(sph(M("memFlower" + (i % 3), ["#c0353a", "#e8b93a", "#c25a7a"][i % 3]), 0.24, px + Math.cos(i * 1.05) * 0.42, 1.15 + (i % 2) * 0.22, -1.9 + Math.sin(i * 1.05) * 0.42));
      }
      track(G, -7.5, -24, 24);
      R.add(G);
    }
    // ---------- steam train: 2 locos + tender + wagons ----------
    {
      const loco = (bodyCol: string) => {
        const L = new THREE.Group();
        const body = M("loco" + bodyCol, bodyCol);
        const boiler = cyl(body, 0.95, 0.95, 4.6, 0.7, 2.05, 0, 20); boiler.rotation.z = Math.PI / 2; L.add(boiler);
        L.add(sph(body, 0.95, 3.0, 2.05, 0, 0.55, 1, 1));
        L.add(cyl(black, 0.34, 0.46, 1.25, 2.55, 3.45, 0, 14)); // chimney
        L.add(cyl(black, 0.52, 0.38, 0.35, 2.55, 4.18, 0, 14));
        L.add(sph(gold, 0.5, 1.35, 3.05, 0, 1, 0.8, 1)); // steam dome
        L.add(sph(body, 0.42, 0.35, 3.0, 0, 1, 0.8, 1));
        L.add(bx(body, -3.1, 1.15, -1.25, -1.35, 4.15, 1.25)); // cab
        L.add(bx(black, -3.35, 4.15, -1.45, -1.1, 4.5, 1.45));
        L.add(bx(glassSolid, -2.75, 2.9, 1.25, -1.8, 3.85, 1.36));
        L.add(bx(M("locoTrim", "#9c3a3e"), -3.4, 0.72, -1.3, 3.45, 1.12, 1.3)); // frame
        const lamp = sph(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), 0.3, 3.55, 2.5, 0); lamp.castShadow = false; L.add(lamp); this.lamps.push(lamp);
        for (const [wx, wr] of [[2.45, 0.62], [0.7, 0.88], [-1.15, 0.88], [-2.7, 0.62]] as const) {
          for (const wz of [-0.95, 0.95]) {
            const wheel = cyl(M("wheelRed", "#7a3438"), wr, wr, 0.24, wx, wr, wz, 18);
            wheel.rotation.x = Math.PI / 2; L.add(wheel); this.wheels.push(wheel);
            const hub = cyl(steel, wr * 0.32, wr * 0.32, 0.3, wx, wr, wz, 12); hub.rotation.x = Math.PI / 2; L.add(hub);
          }
        }
        L.add(bx(steel, -1.3, 0.82, 1.12, 0.85, 1.0, 1.24)); // coupling rod
        return L;
      };
      const wagon = (i: number) => {
        const W = new THREE.Group();
        const cols = ["#8a6a44", "#7d5a3a", "#6e7f52", "#8c4a3a", "#5d6a72", "#97795a"];
        W.add(bx(M("wagon" + (i % 6), cols[i % 6]), -2.9, 1.05, -1.3, 2.9, 3.55, 1.3));
        for (let px = -2.5; px <= 2.5; px += 1.0) W.add(bx(earthD, px - 0.09, 1.05, 1.3, px + 0.09, 3.55, 1.4));
        const rf = mesh(new THREE.ConeGeometry(3.6, 1.05, 4), M("wagonRoof" + (i % 2), i % 2 ? "#5a6474" : "#6e5a42"), 0, 4.05, 0);
        rf.rotation.y = Math.PI / 4; rf.scale.set(1.08, 1, 0.52); W.add(rf);
        W.add(bx(black, -0.85, 1.35, 1.3, 0.85, 3.2, 1.42)); // open doorway (dark, empty-looking)
        W.add(bx(M("wagonTrim", "#3d444c"), -3.05, 0.68, -1.32, 3.05, 1.05, 1.32));
        for (const wx of [-2.0, 2.0]) for (const wz of [-0.95, 0.95]) {
          const wheel = cyl(black, 0.58, 0.58, 0.24, wx, 0.58, wz, 16);
          wheel.rotation.x = Math.PI / 2; W.add(wheel); this.wheels.push(wheel);
        }
        if (i % 2 === 0) { // food sacks / crates visible on some wagons
          for (let sIdx = 0; sIdx < 4; sIdx++)
            W.add(sph(M("wagonSack" + (sIdx % 2), sIdx % 2 ? "#c2ab7e" : "#b3a078"), 0.5, -2.0 + sIdx * 1.25, 3.85, 0.55, 1, 0.72, 0.9));
        }
        return W;
      };
      const l1 = loco("#2e3a34"); l1.position.set(0, 0.38, 0); this.train.add(l1);
      const l2 = loco("#3a3f4a"); l2.position.set(-7.4, 0.38, 0); this.train.add(l2);
      const tender = new THREE.Group(); tender.position.set(-13.2, 0.38, 0);
      tender.add(bx(M("tender", "#2e3a34"), -2.6, 1.0, -1.3, 2.6, 3.2, 1.3));
      for (let i = 0; i < 12; i++) tender.add(sph(black, 0.42, -2.0 + ((i * 53) % 40) / 10, 3.3, -0.7 + ((i * 41) % 14) / 10, 1, 0.7, 1));
      for (const wx of [-1.8, 1.8]) for (const wz of [-0.95, 0.95]) {
        const wheel = cyl(black, 0.58, 0.58, 0.24, wx, 0.58, wz, 16); wheel.rotation.x = Math.PI / 2; tender.add(wheel); this.wheels.push(wheel);
      }
      this.train.add(tender);
      for (let i = 0; i < 7; i++) {
        const w = wagon(i); w.position.set(-19.6 - i * 6.6, 0.38, 0);
        this.wagons.push(w); this.train.add(w);
      }
      this.train.position.set(0, 0.1, -1.6); this.train.scale.setScalar(0.75);
      this.train.traverse((o) => { o.frustumCulled = false; });
      R.add(this.train);
    }
    // ---------- modern electric train (15) ----------
    {
      const E = this.electric;
      const bodyE = M("electricBody", "#dfe6ec"), stripe = M("electricStripe", "#2c6aa8");
      for (let cIdx = 0; cIdx < 3; cIdx++) {
        const carE = new THREE.Group(); carE.position.set(-cIdx * 8.6, 0.38, 0);
        carE.add(bx(bodyE, -4.0, 0.95, -1.3, 4.0, 3.7, 1.3));
        carE.add(bx(stripe, -4.0, 1.35, 1.3, 4.0, 1.95, 1.4));
        for (let wx = -3.1; wx <= 3.1; wx += 1.55) carE.add(bx(glassSolid, wx - 0.55, 2.55, 1.3, wx + 0.55, 3.35, 1.4));
        carE.add(bx(M("electricRoof", "#8a97a3"), -3.8, 3.7, -1.15, 3.8, 4.05, 1.15));
        if (cIdx === 0) {
          carE.add(sph(bodyE, 1.3, 4.0, 2.3, 0, 0.75, 1.05, 1.0));
          carE.add(bx(glassSolid, 4.55, 2.7, -0.85, 4.85, 3.45, 0.85));
          const hl = sph(new THREE.MeshBasicMaterial({ color: "#fff3c9" }), 0.26, 4.85, 1.9, 0.65); hl.castShadow = false; carE.add(hl);
          // pantograph
          const p1 = cyl(steelD, 0.06, 0.06, 2.4, -0.8, 4.9, 0, 8); p1.rotation.z = 0.7; carE.add(p1);
          const p2 = cyl(steelD, 0.06, 0.06, 2.4, 0.35, 4.9, 0, 8); p2.rotation.z = -0.7; carE.add(p2);
          carE.add(bx(steelD, -1.5, 5.75, -0.9, 1.1, 5.9, 0.9));
        }
        for (const wx of [-2.9, 2.9]) for (const wz of [-0.95, 0.95]) {
          const wheel = cyl(black, 0.55, 0.55, 0.24, wx, 0.55, wz, 16); wheel.rotation.x = Math.PI / 2; carE.add(wheel);
        }
        E.add(carE);
      }
      // catenary poles + wire
      for (const px of [-14, -2, 10]) {
        E.add(cyl(steelD, 0.1, 0.13, 6.6, px, 3.3, 2.6));
        E.add(bx(steelD, px - 0.08, 6.25, -0.4, px + 0.08, 6.42, 2.6));
      }
      E.add(bx(steelD, -22, 6.32, -0.06, 22, 6.42, 0.06));
      E.position.set(0, 0.1, -1.6); E.scale.setScalar(0.78);
      E.traverse((o) => { o.frustumCulled = false; });
      R.add(E);
    }
    // smoke / steam wisps pool
    for (let i = 0; i < 28; i++) {
      const sm = mesh(new THREE.SphereGeometry(0.65 + ((i * 37) % 10) / 12, 12, 10),
        new THREE.MeshBasicMaterial({ color: "#e8e2d4", transparent: true, opacity: 0.4 }));
      sm.castShadow = false; sm.visible = false; sm.layers.set(NOINK);
      this.smoke.push(sm); R.add(sm);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    this.town.visible = id === 2;
    this.station.visible = id >= 3 && id <= 6;
    this.mountain.visible = [1, 7, 10, 12, 14, 15].includes(id);
    this.tunnelIn.visible = id === 8 || id === 9;
    this.garage.visible = id === 11;
    this.memorial.visible = id === 13;
    this.electric.visible = id === 15;
    this.train.visible = id !== 2 && id !== 11 && id !== 13 && id !== 15;

    // ---- train position / motion per shot (x = lead loco centre) ----
    let tx = 0, speed = 0;
    if (id === 1) { tx = 1.6 - smooth(tau / 3.8) * 0.7; speed = 0.15; } // stopped at tunnel mouth, smoke
    else if (id === 3) { tx = 3.2; }
    else if (id === 4) { tx = 7.8; } // wagons centre: boarding with sacks
    else if (id === 5) { tx = 2.6 + smooth((tau - 17.51) / 3.6) * 1.1; speed = 0.4; }
    else if (id === 6) { tx = 6.2; speed = 0.1; } // tender + coal visible
    else if (id === 7) { tx = -4.5 + smooth((tau - 25.78) / 4.7) * 6.4; speed = 1; } // crawl toward tunnel
    else if (id === 8) { const u = smooth((tau - 30.55) / 3.4); tx = -1.5 + u * 2.6; speed = 1 - u; } // slip, stop
    else if (id === 9) { tx = 1.1 + Math.sin(tau * 7) * 0.045 * smooth((tau - 34.56) / 1.5); speed = 0.12; } // restart strain
    else if (id === 10) { tx = 4.6; } // lead in tunnel, rear wagons in fresh air (left)
    else if (id === 12) { tx = 4.6 - smooth((tau - 48.6) / 2.1) * 2.2; speed = 0.35; } // hauled back toward station
    else if (id === 14) { tx = -1.8 + smooth((tau - 56.34) / 3.9) * 2.4; speed = 0.55; } // lighter train, guard clears it
    this.train.position.x = tx;
    this.train.position.y = 0.1 + (speed > 0.05 ? Math.abs(Math.sin(t * 9)) * 0.03 * speed : 0);
    this.wheels.forEach((w) => { w.rotation.y = 0; w.rotation.z = -t * speed * 2.2; });
    // wagons: fewer visible when lighter (14) — hide last two
    this.wagons.forEach((w, i) => { w.visible = !(id === 14 && i >= 5); });
    if (id === 15) {
      const u = smooth((tau - 60.36) / 4.1);
      this.electric.position.x = -7 + u * 13.5; // passes through toward tunnel
    }
    // signal: red until guard clears (14), green after
    if (this.signalRed && this.signalGreen) {
      const greenOn = id === 14 && tau > 58.6 || id === 15;
      (this.signalRed.material as THREE.MeshBasicMaterial).color.set(greenOn ? "#6e2a28" : "#ff4030");
      (this.signalGreen.material as THREE.MeshBasicMaterial).color.set(greenOn ? "#3ee07a" : "#2e7d4a");
    }
    // garage door opens to fresh air
    if (id === 11) this.garageDoor.position.y = smooth((tau - 45.6) / 1.2) * 5.6;
    // candle flames flicker
    this.flames.forEach((fl, i) => { const k = 1 + Math.sin(t * 11 + i * 2.3) * 0.16; fl.scale.set(0.75 * k, 1.35 * (2 - k), 0.75 * k); });
    // lamp pulse (night / alarm)
    this.lamps.forEach((bulb, i) => { bulb.scale.setScalar(1 + Math.sin(t * 5 + i) * 0.08); });

    // ---- smoke: loco chimneys / tunnel / garage exhaust ----
    const smokeOrigin = (): [number, number, number, string, number] | null => {
      if (id === 11) return [-7.0, 0.65, -2.7, "#cfc8ba", 0.5];
      if (id === 8 || id === 9) return [tx + 1.91, 3.75, -1.6, id === 9 ? "#8a8278" : "#a89e90", id === 9 ? 0.62 : 0.5];
      if (this.train.visible) return [tx + 1.91, 3.8, -1.6, id === 6 ? "#7a7268" : "#e8e2d4", id === 1 || id === 10 ? 0.55 : 0.42];
      return null;
    };
    const so = smokeOrigin();
    this.smoke.forEach((sm, i) => {
      if (!so) { sm.visible = false; return; }
      const cyc = (t * (id === 11 ? 0.3 : 0.16) + i / this.smoke.length) % 1;
      const second = i >= this.smoke.length / 2 && this.train.visible && id !== 11;
      const ox = so[0] - (second ? 5.55 : 0);
      sm.visible = true;
      if (id === 11) {
        sm.position.set(ox - cyc * 3.2, so[1] + cyc * 1.7, so[2] + Math.sin(i * 2.1 + t * 2) * 0.3 * cyc);
      } else if (id === 8 || id === 9) {
        // smoke spreads and hangs in the tunnel air (no wind)
        sm.position.set(ox - cyc * 9 + Math.sin(i * 1.7) * 1.4, so[1] - cyc * 1.6 + Math.sin(i * 2.4 + t * 0.5) * 0.3, so[2] + Math.sin(i * 2.9) * 1.8);
      } else {
        sm.position.set(ox - cyc * 3.4 + Math.sin(i * 2.1 + t * 1.4) * 0.45 * cyc, so[1] + cyc * 2.6, so[2] + Math.sin(i * 1.3) * 0.5 * cyc);
      }
      const sc2 = (0.3 + cyc * 0.95) * (id === 8 || id === 9 ? 1.35 : 1);
      sm.scale.set(sc2, sc2 * 0.78, sc2);
      const mat = sm.material as THREE.MeshBasicMaterial;
      mat.color.set(so[3]);
      mat.opacity = so[4] * 0.5 * Math.sin(Math.min(1, cyc * 1.15) * Math.PI);
    });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
