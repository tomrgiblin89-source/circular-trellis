import * as THREE from 'three';
import { IN, DEG, polar, mergeWith, rng } from './util.js';
import { stdMat, groundMat } from './led.js';
import * as T from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function branch(parts, p0, p1, r0, r1) {
  const a = new THREE.Vector3().subVectors(p1, p0); const len = a.length(); a.normalize();
  const g = new THREE.CylinderGeometry(r1, r0, len * 1.04, 7, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), a);
  parts.push([g, new THREE.Matrix4().compose(new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5), q, V(1, 1, 1))]);
}

export class CardSet {
  constructor() { this.m = []; this.c = []; }
  add(p, normal, size, color, rand) {
    const n = normal.clone().normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n);
    const roll = new THREE.Quaternion().setFromAxisAngle(n, rand() * Math.PI * 2);
    q.premultiply(roll);
    this.m.push(new THREE.Matrix4().compose(p, q, V(size, size, size)));
    this.c.push(color);
  }
  mesh(material) {
    const g = new THREE.PlaneGeometry(1, 1);
    const im = new THREE.InstancedMesh(g, material, this.m.length);
    this.m.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, this.c[i]); });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = true; im.receiveShadow = true;
    im.computeBoundingSphere();
    return im;
  }
}

export function fillCluster(cards, rand, c, rx, ry, rz, count, size, hue, lit, outwardBias = 0.65) {
  for (let i = 0; i < count; i++) {
    let d; do { d = V(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1); } while (d.lengthSq() > 1);
    const rr = Math.pow(rand(), 0.35);
    const dir = d.normalize();
    const p = V(c.x + dir.x * rx * rr, c.y + dir.y * ry * rr, c.z + dir.z * rz * rr);
    const nrm = dir.clone().multiplyScalar(outwardBias).add(V(rand() - 0.5, rand() - 0.5 + 0.25, rand() - 0.5));
    const col = new THREE.Color().setHSL(hue + (rand() - 0.5) * 0.05, 0.35 + rand() * 0.25, lit * (0.7 + rand() * 0.6));
    cards.add(p, nrm, size * (0.75 + rand() * 0.5), col, rand);
  }
}

function deciduous(rand, base, H, crown, trunkR, cards, wood, opt = {}) {
  const lean = V((rand() - 0.5) * 0.6, 0, (rand() - 0.5) * 0.6);
  const splitH = H * (0.3 + rand() * 0.1);
  const top = base.clone().add(V(lean.x, splitH, lean.z));
  branch(wood, base.clone().add(V(0, -0.3, 0)), top, trunkR, trunkR * 0.72);
  // root flare
  branch(wood, base.clone().add(V(0, -0.1, 0)), base.clone().add(V(0, 0.7, 0)), trunkR * 1.45, trunkR * 1.0);
  const nL = 4 + Math.floor(rand() * 3);
  const crownC = base.clone().add(V(lean.x * 1.5, H - crown * 0.75, lean.z * 1.5));
  const clusters = [];
  for (let i = 0; i < nL; i++) {
    const az = (i / nL) * Math.PI * 2 + rand() * 0.8;
    const tilt = (22 + rand() * 30) * DEG;
    const len = (H - splitH) * (0.55 + rand() * 0.25);
    const dir = V(Math.sin(tilt) * Math.cos(az), Math.cos(tilt), Math.sin(tilt) * Math.sin(az));
    const s0 = top.clone().add(V(0, -rand() * 0.6, 0));
    const e = s0.clone().add(dir.clone().multiplyScalar(len));
    branch(wood, s0, e, trunkR * 0.5, trunkR * 0.12);
    clusters.push([e, crown * (0.42 + rand() * 0.18)]);
    clusters.push([s0.clone().lerp(e, 0.62).add(V(0, crown * 0.12, 0)), crown * (0.36 + rand() * 0.12)]);
    for (let j = 0; j < 2; j++) {
      const t = 0.45 + rand() * 0.3; const sp = s0.clone().lerp(e, t);
      const d2 = dir.clone().add(V(rand() - 0.5, rand() * 0.3, rand() - 0.5)).normalize();
      const e2 = sp.clone().add(d2.multiplyScalar(len * (0.35 + rand() * 0.2)));
      branch(wood, sp, e2, trunkR * 0.18, trunkR * 0.05);
      clusters.push([e2, crown * (0.3 + rand() * 0.12)]);
    }
  }
  clusters.push([crownC, crown * 0.62]);
  const hue = opt.hue ?? 0.27; const lit = opt.lit ?? 0.2;
  const density = opt.density ?? 120;
  for (const [c0, rad] of clusters) {
    const c = c0.clone(); if (opt.minH && c.y - rad * 0.8 < opt.minH) c.y = opt.minH + rad * 0.8;
    const n = Math.round(density * Math.pow(rad, 2.1));
    fillCluster(cards, rand, c, rad * 1.1, rad * 0.8, rad * 1.1, n, opt.card ?? 0.7, hue, lit);
  }
}

function evergreen(rand, base, H, R0, cards, wood) {
  branch(wood, base.clone().add(V(0, -0.2, 0)), base.clone().add(V(0, H * 0.95, 0)), 0.22, 0.04);
  const n = Math.round(H * R0 * 95);
  for (let i = 0; i < n; i++) {
    const h = 0.8 + Math.pow(rand(), 0.8) * (H - 0.8);
    const R = R0 * Math.pow(1 - (h - 0.8) / (H - 0.6), 0.95) + 0.15;
    const a = rand() * Math.PI * 2; const rr = R * (0.55 + 0.45 * Math.sqrt(rand()));
    const p = V(base.x + Math.cos(a) * rr, base.y + h, base.z + Math.sin(a) * rr);
    const nrm = V(Math.cos(a), -0.15 + rand() * 0.5, Math.sin(a));
    const col = new THREE.Color().setHSL(0.42 + rand() * 0.04, 0.3 + rand() * 0.2, 0.12 + rand() * 0.1);
    cards.add(p, nrm, 0.75 + rand() * 0.4, col, rand);
  }
}

// plan helpers (metres) -------------------------------------------------------
function segDistM(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

// opts: { pavedDistance(px,py) inches, sightlines: [[ax,ay,bx,by,clear]] metres, clearings: [[x,y,r]] metres }
export function buildLandscape(scene, q, opts) {
  const rand = rng(1234);
  const out = { casters: [], trunks: [] };
  // ---- woodland floor (pine straw) instead of lawn
  const size = 160;
  const lg = new THREE.PlaneGeometry(size, size, 160, 160); lg.rotateX(-Math.PI / 2);
  const col = new Float32Array(lg.attributes.position.count * 3);
  const pos = lg.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const n = 0.5 + 0.25 * Math.sin(x * 0.31 + Math.sin(z * 0.17) * 2) + 0.25 * Math.sin(z * 0.23 + Math.sin(x * 0.13) * 2.5);
    const v = 0.7 + 0.45 * n; col[i * 3] = v; col[i * 3 + 1] = v * 0.95; col[i * 3 + 2] = v * 0.9;
    const d = Math.hypot(x, z); if (d > 14) pos.setY(i, Math.sin(x * 0.07) * Math.cos(z * 0.05) * 0.3 * Math.min(1, (d - 14) / 20));
  }
  lg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); lg.computeVertexNormals();
  lg.translate(0, -0.6 * IN, 0);
  const lt = T.pineStraw(q.lawnPx, 37); lt.repeat.set(size / 1.4, size / 1.4);
  const ground = new THREE.Mesh(lg, groundMat({ map: lt, vertexColors: true, roughness: 0.97, color: 0xc8b8a4 }, lg));
  ground.receiveShadow = true; scene.add(ground);

  const leafOak = T.leafCard(512, 52, 'oak'); const leafMaple = T.leafCard(512, 53, 'maple'); const leafNeedle = T.leafCard(512, 55, 'needle');
  const leafMat = (map) => { const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 }); m.shadowSide = THREE.DoubleSide; return m; };
  const cardsOak = new CardSet(), cardsMaple = new CardSet(), cardsNeedle = new CardSet(), cardsFar = new CardSet();
  const wood = [];
  const ok = (x, y, trunkClear) => {
    if (opts.pavedDistance(x / IN, -y / IN) * IN < trunkClear) return false;      // x,z world -> plan (x, -z)
    for (const [ax, ay, bx, by, c] of opts.sightlines) if (segDistM(x, y, ax, ay, bx, by) < c) return false;
    for (const [cx, cy, cr] of opts.clearings) if (Math.hypot(x - cx, y - cy) < cr) return false;
    return true;
  };
  // the mature trees within ~5' of the trellis edge
  const near = [[5.5, 95, 15.5, 5.2, 0.45, 'oak'], [5.5, 175, 16.5, 5.6, 0.5, 'oak'], [5.5, 232, 14.5, 5.0, 0.42, 'maple']];
  const placed = [];
  for (const [rr, a, H, crown, tr, type] of near) {
    const p = polar(rr, a);
    deciduous(rand, V(p.x, 0, p.z), H, crown, tr, type === 'oak' ? cardsOak : cardsMaple, wood,
      { hue: type === 'oak' ? 0.25 : 0.29, lit: type === 'oak' ? 0.19 : 0.21, density: q.treeDensity, card: 0.72, minH: 4.2 });
    placed.push([p.x, p.z, 4.5]); out.trunks.push([p.x, -p.z, tr]);
  }
  // the surrounding forest
  const step = q.forestStep;
  for (let gx = -30; gx <= 30; gx += step) for (let gz = -30; gz <= 30; gz += step) {
    const x = gx + (rand() - 0.5) * step * 0.9, z = gz + (rand() - 0.5) * step * 0.9; const r = Math.hypot(x, z);
    if (r < 7.0 || r > 27) continue;
    if (!ok(x, z, 2.0)) continue;
    if (placed.some(([px, pz, pr]) => Math.hypot(px - x, pz - z) < pr)) continue;
    const ever = rand() < 0.25;
    if (ever) {
      const H = 13 + rand() * 6; evergreen(rand, V(x, 0, z), H, 2.5 + rand() * 0.8, cardsNeedle, wood);
      placed.push([x, z, 3.2]); out.trunks.push([x, -z, 0.3]);
    } else {
      const H = 13 + rand() * 5, crown = 4.2 + rand() * 1.6, tr = 0.32 + rand() * 0.14, oak = rand() < 0.55;
      deciduous(rand, V(x, 0, z), H, crown, tr, oak ? cardsOak : cardsMaple, wood,
        { hue: oak ? 0.25 : 0.29, lit: oak ? 0.18 : 0.2, density: q.treeDensity * 0.8, card: 0.78, minH: 4.5 });
      placed.push([x, z, 4.0]); out.trunks.push([x, -z, tr]);
    }
  }
  // distant tree line all around
  for (let i = 0; i < q.farTrees; i++) {
    const a = (i / q.farTrees) * 360 + rand() * 5; const rr = 28 + rand() * 14;
    const p = polar(rr, a); const gap = Math.abs(((a - 140 + 540) % 360) - 180) < 12; const H = (gap ? 5 : 10) + rand() * (gap ? 3 : 9); const rad = 3.5 + rand() * 2.5;
    fillCluster(cardsFar, rand, V(p.x, H - rad * 0.7, p.z), rad * 1.15, rad * 0.95, rad * 1.15, Math.round(rad * rad * 7), 2.8, 0.28, 0.13, 0.5);
    if (rand() < 0.7) fillCluster(cardsFar, rand, V(p.x + (rand() - 0.5) * 3, H * 0.45, p.z + (rand() - 0.5) * 3), rad * 0.9, rad * 0.7, rad * 0.9, Math.round(rad * rad * 4), 2.6, 0.28, 0.12, 0.5);
  }
  const band = new THREE.CylinderGeometry(33, 33, 5, 96, 1, true); band.translate(0, 2.0, 0);
  scene.add(new THREE.Mesh(band, new THREE.MeshStandardMaterial({ color: 0x0b120b, roughness: 1, side: THREE.DoubleSide })));

  const woodMesh = new THREE.Mesh(mergeWith(wood), stdMat({ map: T.bark(256, 44), color: 0x8a8076, roughness: 0.95 }));
  woodMesh.castShadow = true; woodMesh.receiveShadow = true; scene.add(woodMesh);
  for (const [cs, tex] of [[cardsOak, leafOak], [cardsMaple, leafMaple], [cardsNeedle, leafNeedle], [cardsFar, leafOak]]) {
    if (!cs.m.length) continue;
    const im = cs.mesh(leafMat(tex)); scene.add(im); out.casters.push(im);
  }
  out.leafCount = cardsOak.m.length + cardsMaple.m.length + cardsNeedle.m.length + cardsFar.m.length;
  out.treeCount = placed.length;
  return out;
}

// ---- night sky with moon + stars
export function buildSky(scene, moonDir, q) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMoon: { value: moonDir.clone().normalize() }, uExp: { value: q.skyGain } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 uMoon; uniform float uExp; varying vec3 vDir;
      float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        vec3 zen = vec3(0.0016, 0.0034, 0.010), hor = vec3(0.012, 0.020, 0.042);
        vec3 col = mix(hor, zen, pow(max(h, 0.0), 0.5));
        col += vec3(0.010, 0.010, 0.012) * exp(-max(h, 0.0) * 9.0);   // faint horizon glow
        float md = dot(d, uMoon);
        float ang = acos(clamp(md, -1.0, 1.0));
        col += vec3(0.020, 0.030, 0.055) * exp(-ang * 3.2);           // moon-lit sky
        col += vec3(0.035, 0.042, 0.06) * exp(-ang * 26.0);
        float disk = smoothstep(0.0105, 0.0092, ang);
        col += vec3(1.0, 0.97, 0.9) * disk * 6.0;
        // stars
        vec3 p = d * 260.0; vec3 cell = floor(p); vec3 f = fract(p) - 0.5;
        float s = h31(cell); vec3 o = vec3(h31(cell + 1.7), h31(cell + 4.1), h31(cell + 9.3)) - 0.5;
        float star = step(0.9965, s) * smoothstep(0.16, 0.0, length(f - o * 0.6));
        float bright = 0.25 + 3.0 * pow(h31(cell + 2.3), 6.0);
        col += vec3(0.85, 0.9, 1.0) * star * bright * 0.25 * smoothstep(0.02, 0.25, h) * smoothstep(0.12, 0.6, ang);
        gl_FragColor = vec4(col * uExp, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), mat);
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  return sky;
}
