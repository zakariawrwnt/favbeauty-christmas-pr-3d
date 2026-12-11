import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

// ---------------------------------------------------------------- dimensions (mm)
const BW = 342, BH = 242, BD = 78, ZF = 36;            // body, interior front plane
const HDR = 36, RH = 80, RB = 352, RT = 243, RD = 82;  // header, roof
const IX0 = -168, IY1 = 239;                           // interior left, interior top
const SLOTS = {
  tumbler: [0, 0, 66, 236, 70], lip: [68, 0, 36, 101, 35], scene: [106, 0, 120, 101, 22],
  pouch: [68, 103, 158, 133, 48], pom: [228, 0, 108, 146, 33], inv: [228, 148, 108, 88, 30],
};
const PARTS = [[66, 0, 2, 236], [226, 0, 2, 236], [104, 0, 2, 101], [68, 101, 158, 2], [228, 146, 108, 2]];
const VARIANTS = {
  white: { name: 'Putih', base: '#f8f1f0', interior: '#f2e4e1', slotBack: '#ecdcd8', roof: '#f6f0f2', handle: '#f590a7', chimney: null, line: '#3f7a57', tile: false },
  red:   { name: 'Merah', base: '#8a1012', interior: '#7a0c10', slotBack: '#6a0a0e', roof: '#9a1a19', handle: '#a8191b', chimney: '#a81c1e', line: '#d8b46c', tile: false },
  pink:  { name: 'Pink',  base: '#f9bcc1', interior: '#b9415a', slotBack: '#a63a52', roof: '#dc4560', handle: '#f6a2b0', chimney: '#f7b1bb', line: '#b0344f', tile: true },
  green: { name: 'Hijau', base: '#073b39', interior: '#0b2e2b', slotBack: '#082824', roof: '#08413f', handle: '#0a4542', chimney: null, line: '#cfa96a', tile: false },
};

// ---------------------------------------------------------------- renderer / scene
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const MAXANI = renderer.capabilities.getMaxAnisotropy();

const labelR = new CSS2DRenderer({ element: document.getElementById('labels') });
labelR.setSize(innerWidth, innerHeight);

const BG = 0xf4e3e4;
const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
scene.fog = new THREE.Fog(BG, 2.2, 6);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

scene.add(new THREE.HemisphereLight(0xffffff, 0xe6c3cb, 0.9));
const key = new THREE.DirectionalLight(0xfff2ea, 1.7);
key.position.set(0.7, 1.3, 1.0); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.004;
Object.assign(key.shadow.camera, { left: -0.6, right: 0.6, top: 0.7, bottom: -0.4, near: 0.2, far: 4 });
scene.add(key);
const fill = new THREE.DirectionalLight(0xffe6ee, 0.5); fill.position.set(-1, 0.6, 0.7); scene.add(fill);
const rim = new THREE.DirectionalLight(0xffffff, 0.35); rim.position.set(-0.3, 0.8, -1.2); scene.add(rim);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ color: 0xefd6d9, roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.01, 20);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.minDistance = 0.18; controls.maxDistance = 3; controls.maxPolarAngle = Math.PI * 0.5;

// ---------------------------------------------------------------- textures
const loader = new THREE.TextureLoader();
const cache = {};
function load(path, srgb = true) {
  if (!cache[path]) cache[path] = new Promise((res, rej) => loader.load(path, t => {
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = MAXANI; res(t);
  }, undefined, rej));
  return cache[path];
}
function variant(t, fn) { const c = t.clone(); fn(c); c.needsUpdate = true; return c; }

// ---------------------------------------------------------------- materials
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0, ...o });
const M = {
  base: std({}), interior: std({ roughness: 0.8 }), slotBack: std({ roughness: 0.85 }),
  side: std({}), back: std({}), header: std({}), roofFront: std({}), roofSide: std({}), roofPlain: std({}),
  handle: std({ roughness: 0.55 }), chimney: std({}), doorOutL: std({}), doorOutR: std({}), doorInL: std({}), doorInR: std({}),
  scene: std({}), smallBack: std({}),
  small: { tumbler: std({}), lip: std({}), pouch: std({}), pom: std({}), inv: std({}) },
};

// ---------------------------------------------------------------- model (built in mm, scaled to metres)
const root = new THREE.Group(); root.scale.setScalar(0.001); scene.add(root);
const pickables = [];
function box(w, h, d, mats, x, y, z, parent = root) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
const B = M.base, I = M.interior;
// rigid body shell
box(BW, BH, 3, [B, B, B, B, I, M.back], 0, BH / 2, -37.5);
box(3, BH, 75, [I, M.side, B, B, B, B], -169.5, BH / 2, -1.5);
box(3, BH, 75, [M.side, I, B, B, B, B], 169.5, BH / 2, -1.5);
box(336, 3, 75, [B, B, I, B, B, B], 0, 1.5, -1.5);
box(336, 3, 75, [B, B, B, I, B, B], 0, 240.5, -1.5);
// partitions (2 mm) and slot backs at product depth
for (const [x, y, w, h] of PARTS) box(w, h, 72, I, IX0 + x + w / 2, IY1 - y - h / 2, 0);
const slotC = {};
for (const [n, [x, y, w, h, d]] of Object.entries(SLOTS)) {
  const cx = IX0 + x + w / 2, cy = IY1 - y - h / 2, bot = IY1 - y - h;
  slotC[n] = { cx, cy, bot, x: IX0 + x, w, h, d };
  const front = n === 'scene' ? M.scene : M.slotBack;
  box(w, h, 2, [M.slotBack, M.slotBack, M.slotBack, M.slotBack, front, M.slotBack], cx, cy, ZF - d - 1);
}
// header with logo
const header = box(BW, HDR, BD, [B, B, B, B, M.header, B], 0, BH + HDR / 2, 0);
// roof group: trapezoid prism + handle + chimneys
const roofG = new THREE.Group(); roofG.position.y = BH + HDR; root.add(roofG);
const trap = new THREE.Shape([new THREE.Vector2(-RB / 2, 0), new THREE.Vector2(RB / 2, 0), new THREE.Vector2(RT / 2, RH), new THREE.Vector2(-RT / 2, RH)]);
const roofGeo = new THREE.ExtrudeGeometry(trap, { depth: RD, bevelEnabled: false });
roofGeo.translate(0, 0, -RD / 2);
const roof = new THREE.Mesh(roofGeo, [M.roofFront, M.roofSide]); roof.castShadow = roof.receiveShadow = true; roofG.add(roof);
const roofBack = new THREE.Mesh(new THREE.ShapeGeometry(trap), M.roofPlain);
roofBack.rotation.y = Math.PI; roofBack.position.z = -RD / 2 - 0.3; roofG.add(roofBack);
const hs = new THREE.Shape();
hs.moveTo(-52, 0); hs.lineTo(-52, 32); hs.quadraticCurveTo(-52, 40, -44, 40); hs.lineTo(44, 40); hs.quadraticCurveTo(52, 40, 52, 32);
hs.lineTo(52, 0); hs.lineTo(42, 0); hs.lineTo(42, 26); hs.quadraticCurveTo(42, 30, 38, 30); hs.lineTo(-38, 30);
hs.quadraticCurveTo(-42, 30, -42, 26); hs.lineTo(-42, 0); hs.closePath();
const hGeo = new THREE.ExtrudeGeometry(hs, { depth: 10, bevelEnabled: true, bevelThickness: 1, bevelSize: 1, bevelSegments: 3, curveSegments: 10 });
hGeo.translate(0, 0, -5);
const handle = new THREE.Mesh(hGeo, M.handle); handle.position.y = RH; handle.castShadow = true; roofG.add(handle);
const chimneys = [-86, 86].map(x => box(29, 25, 22, M.chimney, x, RH + 12.5, 0, roofG));
// main doors (gate-fold, hinged on the outer edges)
function door(side) {
  const s = side === 'L' ? -1 : 1;
  const pivot = new THREE.Group(); pivot.position.set(s * BW / 2, BH / 2, ZF + 1.5); root.add(pivot);
  const m = box(BW / 2, BH, 3, [B, B, B, B, side === 'L' ? M.doorOutL : M.doorOutR, side === 'L' ? M.doorInL : M.doorInR], -s * BW / 4, 0, 0, pivot);
  m.userData.door = 'main'; pickables.push(m);
  return pivot;
}
const doorL = door('L'), doorR = door('R');
// compartment doors 01–05 (hinged left, finger notch right)
const SMALL = ['tumbler', 'lip', 'pouch', 'pom', 'inv'];
const small = {};
for (const n of SMALL) {
  const s = slotC[n];
  const pivot = new THREE.Group(); pivot.position.set(s.x, s.cy, ZF - 1); root.add(pivot);
  const m = box(s.w - 1.2, s.h - 1.2, 2, [B, B, B, B, M.small[n], M.smallBack], s.w / 2, 0, 0, pivot);
  m.userData.door = n; pickables.push(m);
  small[n] = { pivot, open: 0, target: 0 };
}

// ---------------------------------------------------------------- products
const prodG = {};
async function buildProducts() {
  const [tT, tL, tP, tM, tI] = await Promise.all(['tex/prod_tumbler.jpg', 'tex/prod_lip.jpg', 'tex/prod_pouch.png', 'tex/prod_pom.png', 'tex/prod_inv.jpg'].map(p => load(p)));
  const wrap = (t) => variant(t, c => { c.wrapS = THREE.RepeatWrapping; c.repeat.set(2, 1); });
  // 01 tumbler Ø60 × 220 on a 10 mm riser
  let s = slotC.tumbler, g = new THREE.Group();
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 220, 48), [std({ map: wrap(tT), roughness: 0.45 }), std({ color: 0xf7a3b4 }), std({ color: 0xe88ea1 })]);
  cyl.rotation.y = -Math.PI / 2; cyl.position.y = 10 + 110; cyl.castShadow = true; g.add(cyl);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(14, 2.2, 10, 40), std({ color: 0xec8ea3 }));
  strap.scale.set(0.32, 2.6, 1); strap.position.set(-31, 150, 6); g.add(strap);
  addAt(g, new THREE.Mesh(new THREE.BoxGeometry(64, 10, 68), M.slotBack), 0, 5, 0);
  place(g, 'tumbler', s.cx, s.bot, ZF - 70 + 35);
  // 05 lip ±25 × 85 on 5 mm spacer
  s = slotC.lip; g = new THREE.Group();
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 12.5, 85, 32), [std({ map: wrap(tL), roughness: 0.35 }), std({ color: 0xf2a3b0 }), std({ color: 0xd94b62 })]);
  lip.rotation.y = -Math.PI / 2; lip.position.y = 5 + 42.5; lip.castShadow = true; g.add(lip);
  addAt(g, new THREE.Mesh(new THREE.BoxGeometry(34, 5, 33), M.slotBack), 0, 2.5, 0);
  place(g, 'lip', s.cx, s.bot, ZF - 35 + 17.5);
  // 02 pouch 150 × 125 × 42
  s = slotC.pouch; g = new THREE.Group();
  const rr = new THREE.Shape(); const pw = 146, ph = 121, r = 16;
  rr.moveTo(-pw / 2 + r, -ph / 2); rr.lineTo(pw / 2 - r, -ph / 2); rr.quadraticCurveTo(pw / 2, -ph / 2, pw / 2, -ph / 2 + r);
  rr.lineTo(pw / 2, ph / 2 - r); rr.quadraticCurveTo(pw / 2, ph / 2, pw / 2 - r, ph / 2); rr.lineTo(-pw / 2 + r, ph / 2);
  rr.quadraticCurveTo(-pw / 2, ph / 2, -pw / 2, ph / 2 - r); rr.lineTo(-pw / 2, -ph / 2 + r); rr.quadraticCurveTo(-pw / 2, -ph / 2, -pw / 2 + r, -ph / 2);
  const pGeo = new THREE.ExtrudeGeometry(rr, { depth: 34, bevelEnabled: true, bevelThickness: 4, bevelSize: 2, bevelSegments: 4 });
  pGeo.translate(0, 0, -17);
  const pTex = variant(tP, c => { c.repeat.set(1 / 150, 1 / 125); c.offset.set(0.5, 0.5); });
  const pouch = new THREE.Mesh(pGeo, [std({ map: pTex, roughness: 0.8 }), std({ color: 0xf6e7da, roughness: 0.85 })]);
  pouch.position.y = 64; pouch.castShadow = true; g.add(pouch);
  place(g, 'pouch', s.cx, s.bot, ZF - 48 + 22);
  // 04 Firming Yogurt POM 100 × 138, spout pouch
  s = slotC.pom; g = new THREE.Group();
  const pomM = std({ map: tM, transparent: true, alphaTest: 0.5, roughness: 0.5, side: THREE.DoubleSide });
  const f1 = new THREE.Mesh(new THREE.PlaneGeometry(100, 138), pomM); f1.position.set(0, 69, 13); f1.castShadow = true; g.add(f1);
  const f2 = f1.clone(); f2.rotation.y = Math.PI; f2.position.z = -13; g.add(f2);
  addAt(g, new THREE.Mesh(new THREE.BoxGeometry(92, 112, 24), std({ color: 0xf2d79c })), 2, 60, 0);
  place(g, 'pom', s.cx, s.bot, ZF - 33 + 16);
  // 03 Invisimatte 82 × 82 × 30
  s = slotC.inv; g = new THREE.Group();
  const lav = std({ color: 0xa996dd, roughness: 0.55 });
  const inv = new THREE.Mesh(new THREE.BoxGeometry(82, 82, 30), [lav, lav, std({ color: 0xbcaeea, roughness: 0.55 }), lav, std({ map: tI, roughness: 0.5 }), lav]);
  inv.position.y = 41; inv.castShadow = true; g.add(inv);
  // insert blocks 10 mm each side
  for (const sx of [-49, 49]) addAt(g, new THREE.Mesh(new THREE.BoxGeometry(10, 88, 30), M.slotBack), sx, 44, 0);
  place(g, 'inv', s.cx, s.bot, ZF - 30 + 15);
}
function addAt(g, m, x, y, z) { m.position.set(x, y, z); g.add(m); return m; }
function place(g, n, x, y, z) {
  g.position.set(x, y, z); g.userData.z0 = z; g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  root.add(g); prodG[n] = g;
}

// ---------------------------------------------------------------- variant textures
function backCanvas(base, line) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 512);
  g.strokeStyle = line; g.lineWidth = 4; g.strokeRect(14, 14, 228, 484); g.lineWidth = 1.5; g.strokeRect(24, 24, 208, 464);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let current = null;
async function applyVariant(k) {
  const v = VARIANTS[k];
  const names = ['front', 'header', 'roof', 'innerL', 'innerR', 'side', 'back', 'roofpatch', 'd_tumbler', 'd_lip', 'd_scene', 'd_pouch', 'd_pom', 'd_inv'];
  const T = Object.fromEntries(await Promise.all(names.map(async n => [n, await load(`tex/${k}_${n}.jpg`)])));
  current = k;
  M.base.color.set(v.base); M.interior.color.set(v.interior); M.slotBack.color.set(v.slotBack);
  M.handle.color.set(v.handle); M.roofPlain.color.set(v.roof);
  setMap(M.side, T.side); setMap(M.back, T.back); setMap(M.header, T.header);
  setMap(M.doorOutL, variant(T.front, c => { c.repeat.set(0.5, 1); c.offset.set(0, 0); }));
  setMap(M.doorOutR, variant(T.front, c => { c.repeat.set(0.5, 1); c.offset.set(0.5, 0); }));
  setMap(M.doorInL, T.innerL); setMap(M.doorInR, T.innerR);
  setMap(M.roofFront, variant(T.roof, c => { c.repeat.set(1 / RB, 1 / RH); c.offset.set(0.5, 0); }));
  if (v.tile) setMap(M.roofSide, variant(T.roofpatch, c => { c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(1 / 34, 1 / 30); }));
  else { M.roofSide.map = null; M.roofSide.color.set(v.roof); M.roofSide.needsUpdate = true; }
  setMap(M.scene, T.d_scene);
  for (const n of SMALL) setMap(M.small[n], T['d_' + n]);
  setMap(M.smallBack, backCanvas(v.base, v.line));
  chimneys.forEach(c => c.visible = !!v.chimney);
  if (v.chimney) M.chimney.color.set(v.chimney);
  document.getElementById('vname').textContent = v.name;
  document.getElementById('refImg').src = `ref/${k}.jpg`;
  if (typeof updatePhoto === 'function') updatePhoto();
}
function setMap(m, t) { m.map = t; m.color.set(0xffffff); m.needsUpdate = true; }

// ---------------------------------------------------------------- labels: part names (bedah) and dimensions
function tag(html, cls = 'tag') { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return new CSS2DObject(d); }
const partTags = [];
function partTag(html, parent, x, y, z) { const o = tag(html); o.position.set(x, y, z); parent.add(o); partTags.push(o); return o; }
partTag('Atap trapesium + handle<small>352 / 243 × 80 · handle 104 × 40</small>', roofG, 0, RH + 70, 0);
partTag('Header logo<small>342 × 36 × 78</small>', header, 0, 0, 55);
partTag('Pintu utama kiri<small>171 × 242 × 3, sisi dalam “Selamat Natal”</small>', doorL.children[0], 0, 60, 10);
partTag('Pintu utama kanan<small>171 × 242 × 3</small>', doorR.children[0], 0, 60, 10);
partTag('Badan rigid box<small>342 × 242 × 78 · dinding 3 mm · sekat 2 mm</small>', root, 0, -18, 30);
partTag('Jendela ilustrasi<small>slot 120 × 101 × 22, tanpa pintu</small>', root, slotC.scene.cx, slotC.scene.cy + 30, ZF + 10);
const PROD_TAG = {
  tumbler: '01 Tumbler 500 mL<small>slot 66 × 236 × 70</small>', pouch: '02 Pouch Natal<small>slot 158 × 133 × 48</small>',
  inv: '03 Invisimatte<small>slot 108 × 88 × 30</small>', pom: '04 Firming Yogurt POM<small>slot 108 × 146 × 33</small>', lip: '05 Lip<small>slot 36 × 101 × 35</small>',
};
const PROD_Y = { tumbler: 236, pouch: 135, inv: 95, pom: 150, lip: 100 };
const dimG = new THREE.Group(); root.add(dimG);
const dimMat = new THREE.LineBasicMaterial({ color: 0xa3274a });
function dimLine(a, b, tick, text, lab) {
  const pts = [a, b, a.clone().add(tick), a.clone().sub(tick), b.clone().add(tick), b.clone().sub(tick)];
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  g.setIndex([0, 1, 2, 3, 4, 5]);
  dimG.add(new THREE.LineSegments(g, dimMat));
  const o = tag(text, 'dim'); o.position.copy(lab || a.clone().add(b).multiplyScalar(0.5)); dimG.add(o);
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const TOP = BH + HDR + RH + 40;
dimLine(V3(-RB / 2, 0.5, 70), V3(RB / 2, 0.5, 70), V3(0, 0, 8), 'Lebar 352 (badan 342)');
dimLine(V3(205, 0, 0), V3(205, TOP, 0), V3(8, 0, 0), 'Tinggi total 398');
dimLine(V3(205, 0.5, -RD / 2), V3(205, 0.5, RD / 2), V3(8, 0, 0), 'Dalam 82', V3(240, 0, 0));
const segs = [[0, BH, 'Badan 242'], [BH, BH + HDR, 'Header 36'], [BH + HDR, BH + HDR + RH, 'Atap 80'], [BH + HDR + RH, TOP, 'Handle 40']];
for (const [a, b, t] of segs) dimLine(V3(-205, a, 0), V3(-205, b, 0), V3(8, 0, 0), t);
dimG.visible = false;

// ---------------------------------------------------------------- states, views, details
const STATES = { closed: [0, 0, 0], doors: [1, 0, 0], open: [1, 1, 0], explode: [1, 1, 1] };
const st = { door: 0, doorT: 0, explode: 0, explodeT: 0 };
function setState(s) {
  const [d, sm, ex] = STATES[s];
  st.doorT = d; st.explodeT = ex; for (const n of SMALL) small[n].target = sm;
  document.querySelectorAll('#states button').forEach(b => b.classList.toggle('on', b.dataset.s === s));
  curState = s; updateTags(); if (typeof updatePhoto === 'function') updatePhoto();
}
let showDims = false;
function updateTags() {
  const ex = st.explodeT > 0.5;
  partTags.forEach(o => { o.visible = ex; });
  Object.values(prodTags).forEach(o => { o.visible = ex; });
  dimG.visible = showDims && !ex;
}
const prodTags = {};

const VIEWS = {
  hero: { p: [0.62, 0.44, 0.92], t: [0, 0.19, 0] },
  front: { p: [0, 0.21, 1.25], t: [0, 0.2, 0] },
  side: { p: [1.2, 0.26, 0.02], t: [0, 0.2, 0] },
  back: { p: [-0.35, 0.32, -1.1], t: [0, 0.2, 0] },
  top: { p: [0.02, 1.3, 0.38], t: [0, 0.2, 0] },
  roof: { p: [0.36, 0.62, 0.6], t: [0, 0.33, 0] },
  interior: { p: [-0.12, 0.17, 0.72], t: [0, 0.125, 0], state: 'open' },
  products: { p: [-0.2, 0.13, 0.55], t: [0.02, 0.11, 0.02], state: 'open' },
  doors: { p: [0, 0.18, 1.05], t: [0, 0.13, 0.05], state: 'doors' },
};
const DETAIL = {
  hero: ['3/4 depan', 'Box rumah tertutup: atap trapesium dengan handle, header logo favbeauty, dan facade bergambar di 2 daun pintu.', ['Total 352 × 398 × 82 mm', 'Pita emas di sambungan pintu jadi penutup', 'Klik pintu untuk membuka/menutup']],
  front: ['Tampak depan', 'Proporsi depan mengikuti konsep: badan 342 × 242, header 36, atap 80, handle 40.', ['Lebar atap 352 di bawah, 243 di atas', 'Sambungan pintu tepat di tengah (171 + 171)', 'Logo favbeauty di header, tidak ikut terbuka']],
  side: ['Samping', 'Kedalaman total 82 mm: badan 75, pintu 3, atap menjorok 2 mm depan-belakang.', ['Ruang dalam 72 mm cukup untuk tumbler Ø60', 'Sisi samping polos warna dasar + ornamen kecil', 'Kemiringan atap kiri-kanan, bukan depan-belakang']],
  back: ['Belakang', 'Panel belakang polos dengan logo favbeauty. Bisa dipakai untuk label isi / barcode.', ['Panel 342 × 242 mm', 'Atap belakang polos warna atap']],
  top: ['Atas', 'Atap datar di puncak 243 × 82 mm dengan handle di tengah.', ['Handle 104 × 40, tebal 12 mm', 'Cerobong 29 × 25 × 22 hanya di varian Merah & Pink', 'Handle perlu diperkuat di dalam atap']],
  roof: ['Atap & handle', 'Atap jadi satu bagian kaku dengan handle. Muka depan atap memakai artwork konsep tiap warna.', ['Tinggi atap 80 mm', 'Sisi miring: genteng (Pink) atau warna polos', 'Cerobong kiri-kanan ±86 mm dari tengah']],
  interior: ['Sekat & kompartemen', 'Pintu kecil 01–05 dibuka: tiap slot punya kedalaman sendiri sesuai produk, dengan ganjal di belakang.', ['Kolom 66 / 158 / 108 mm, sekat 2 mm', 'Kedalaman 70 · 48 · 35 · 33 · 30 · 22 mm', 'Jendela ilustrasi tengah atas tanpa pintu']],
  products: ['Produk di slot', 'Lima produk duduk pas di slotnya, dengan ganjal tumbler 10 mm dan insert Invisimatte 10 mm kiri-kanan.', ['Tumbler Ø60 × 220 di slot 66 × 236', 'Pouch 150 × 125 di slot 158 × 133', 'POM 100 × 138 di slot 108 × 146']],
  doors: ['Sisi dalam pintu', 'Dua daun pintu dibuka: sisi dalamnya bergambar karangan bunga dan “Selamat Natal” sesuai warna.', ['Daun 171 × 242 × 3 mm', 'Engsel di tepi luar, buka ±115°', 'Magnet tersembunyi + pita sebagai penutup']],
};
let tween = null;
function go(name) {
  const v = VIEWS[name];
  tween = { fp: camera.position.clone(), ft: controls.target.clone(), tp: V3(...v.p), tt: V3(...v.t), t0: performance.now(), dur: 1100 };
  if (v.state) setState(v.state);
  const d = DETAIL[name], el = document.getElementById('detail');
  el.querySelector('h3').textContent = d[0]; el.querySelector('p').textContent = d[1];
  el.querySelector('ul').innerHTML = d[2].map(x => '<li>' + x + '</li>').join('');
  document.querySelectorAll('#views button').forEach(b => b.classList.toggle('on', b.dataset.v === name));
}

// ---------------------------------------------------------------- UI
document.querySelectorAll('#variants button').forEach(b => b.onclick = async () => {
  document.querySelectorAll('#variants button').forEach(x => x.classList.toggle('on', x === b));
  await applyVariant(b.dataset.k);
});
document.querySelectorAll('#states button').forEach(b => b.onclick = () => setState(b.dataset.s));
document.querySelectorAll('#views button').forEach(b => b.onclick = () => { controls.autoRotate = false; tSpin.classList.remove('on'); go(b.dataset.v); });
const tDims = document.getElementById('tDims'), tProd = document.getElementById('tProd'), tSpin = document.getElementById('tSpin');
tDims.onclick = () => { showDims = !showDims; tDims.classList.toggle('on', showDims); updateTags(); };
let prodVisible = true;
tProd.onclick = () => { prodVisible = !prodVisible; tProd.classList.toggle('on', prodVisible); Object.values(prodG).forEach(g => g.visible = prodVisible); updateTags(); };
tSpin.onclick = () => { controls.autoRotate = !controls.autoRotate; controls.autoRotateSpeed = 1.2; tSpin.classList.toggle('on', controls.autoRotate); };
let mode = '3d', curState = 'closed';
const PHOTO = { closed: 'tertutup', doors: 'terbuka', open: 'terbuka', explode: 'bedah' };
function setMode(m) {
  mode = m;
  document.body.classList.toggle('refmode', m === 'ref'); document.body.classList.toggle('fotomode', m === 'foto');
  for (const [id, mm] of [['m3d', '3d'], ['mfoto', 'foto'], ['mref', 'ref']]) document.getElementById(id).classList.toggle('on', m === mm);
  updatePhoto();
}
function updatePhoto() { if (current) document.getElementById('photoImg').src = `renders/${current}_${PHOTO[curState]}.jpg`; }
document.getElementById('m3d').onclick = () => setMode('3d');
document.getElementById('mfoto').onclick = () => setMode('foto');
document.getElementById('mref').onclick = () => setMode('ref');

// click a door to toggle it
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
let downAt = null;
canvas.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', e => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;
  ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hit = ray.intersectObjects(pickables, false)[0];
  if (!hit) return;
  const d = hit.object.userData.door;
  if (d === 'main') st.doorT = st.doorT > 0.5 ? 0 : 1;
  else if (st.door > 0.6) small[d].target = small[d].target > 0.5 ? 0 : 1;
  if (st.doorT < 0.5) for (const n of SMALL) small[n].target = 0;
  document.querySelectorAll('#states button').forEach(b => b.classList.remove('on'));
});

// HD render
document.getElementById('hd').onclick = () => {
  const W = 3000, H = 2250, prev = new THREE.Vector2(); renderer.getSize(prev); const pr = renderer.getPixelRatio();
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  camera.clearViewOffset(); camera.aspect = W / H; camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  canvas.toBlob(b => {
    document.getElementById('shot').src = URL.createObjectURL(b);
    document.getElementById('modal').style.display = 'grid';
    renderer.setPixelRatio(pr); renderer.setSize(prev.x, prev.y, false); resize();
  }, 'image/png');
};
document.getElementById('close').onclick = () => { document.getElementById('modal').style.display = 'none'; };

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h); labelR.setSize(w, h);
  camera.aspect = w / h;
  if (w > 700) camera.setViewOffset(w, h, -180, 0, w, h); else camera.setViewOffset(w, h, 0, h * 0.22, w, h);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------------------------------------------------------------- loop
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clock = new THREE.Clock();
const DEG = Math.PI / 180;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), k = 1 - Math.exp(-dt * 5);
  st.door += (st.doorT - st.door) * k; st.explode += (st.explodeT - st.explode) * k;
  const e = st.explode;
  doorL.rotation.y = -115 * DEG * st.door; doorR.rotation.y = 115 * DEG * st.door;
  doorL.position.set(-BW / 2 - 35 * e, BH / 2, ZF + 1.5 + 95 * e); doorR.position.set(BW / 2 + 35 * e, BH / 2, ZF + 1.5 + 95 * e);
  for (const n of SMALL) {
    const s = small[n]; s.open += (s.target - s.open) * k;
    s.pivot.rotation.y = -105 * DEG * s.open; s.pivot.position.z = ZF - 1 + 45 * e;
  }
  roofG.position.y = BH + HDR + 120 * e; header.position.y = BH + HDR / 2 + 60 * e;
  for (const g of Object.values(prodG)) g.position.z = g.userData.z0 + 150 * e;
  if (tween) {
    const q = Math.min(1, (performance.now() - tween.t0) / tween.dur), x = ease(q);
    camera.position.lerpVectors(tween.fp, tween.tp, x); controls.target.lerpVectors(tween.ft, tween.tt, x);
    if (q >= 1) tween = null;
  }
  controls.update();
  renderer.render(scene, camera);
  labelR.render(scene, camera);
}

// ---------------------------------------------------------------- start
(async () => {
  try {
    await Promise.all([applyVariant('pink'), buildProducts()]);
    for (const [n, html] of Object.entries(PROD_TAG)) {
      const o = tag(html); o.position.set(0, PROD_Y[n] + 14, 0); prodG[n].add(o); prodTags[n] = o;
    }
    resize(); camera.position.set(...VIEWS.hero.p); controls.target.set(...VIEWS.hero.t); go('hero'); setState('closed');
    renderer.setAnimationLoop(frame);
    const l = document.getElementById('load'); l.style.opacity = 0; setTimeout(() => l.remove(), 600);
  } catch (err) {
    console.error(err);
    document.getElementById('load').textContent = 'Gagal memuat model 3D. Muat ulang halaman.';
  }
})();
