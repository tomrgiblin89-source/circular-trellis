import * as THREE from 'three';
import { IN, DEG, polar, mergeWith, mat4, tint, rng } from './util.js';
import { SPEC } from './config.js';
import { stdMat, groundMat } from './led.js';
import { CardSet, fillCluster } from './landscape.js';
import * as T from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const EDGE = SPEC.stoneR;                     // walks start at the patio edge (inches)
const SQ2 = Math.SQRT2;

// plan (inches, CCW angles) <-> world (metres)
const toWorld = (px, py, y = 0) => V(px * IN, y * IN, -py * IN);
function local(deg, x, y) { const a = deg * DEG; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; }

// ---------------------------------------------------------------- footprints for planting/forest tests (plan, inches)
export const PAVED = { segs: [], polys: [], points: [] };
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
// distance (inches) from a plan point to the nearest paving (negative inside)
export function pavedDistance(px, py) {
  let d = Math.hypot(px, py) - SPEC.stoneR;
  for (const s of PAVED.segs) d = Math.min(d, segDist(px, py, s[0], s[1], s[2], s[3]) - s[4]);
  for (const c of PAVED.points) d = Math.min(d, Math.hypot(px - c[0], py - c[1]) - c[2]);
  return d;
}

// ---------------------------------------------------------------- walks
function straightWalk(name, withFeatures) {
  const W = SPEC.walks[name], hw = W.width / 2, x1 = EDGE + W.len;
  const arcX = y => Math.sqrt(EDGE * EDGE - y * y);
  const s = new THREE.Shape();
  s.moveTo(arcX(-hw), -hw);
  for (let i = 1; i <= 10; i++) { const y = -hw + 2 * hw * i / 10; s.lineTo(arcX(y), y); }
  const feats = { benches: [], sculptures: [] };
  const xs = withFeatures ? [EDGE + W.len / 3, EDGE + 2 * W.len / 3] : [];
  for (const x of xs) {      // bench pads on the left as you walk away from the patio
    s.lineTo(x - 39, hw); s.lineTo(x - 39, hw + 32); s.lineTo(x + 39, hw + 32); s.lineTo(x + 39, hw);
    feats.benches.push([x, hw + 4 + 11.5]);
  }
  s.lineTo(x1, hw); s.lineTo(x1, -hw);
  for (const x of [...xs].reverse()) {   // bowed niches on the right, apex 20" behind each sculpture
    const sag = 34, half = 42, Rr = (half * half + sag * sag) / (2 * sag), cy = -hw + (Rr - sag);
    const a0 = Math.atan2(-hw - cy, half), a1 = Math.atan2(-hw - cy, -half);
    s.lineTo(x + half, -hw);
    for (let i = 1; i < 24; i++) { const a = a0 + (a1 - a0) * i / 24; s.lineTo(x + Rr * Math.cos(a), cy + Rr * Math.sin(a)); }
    s.lineTo(x - half, -hw);
    feats.sculptures.push([x, -hw - sag + 20]);
  }
  s.closePath();
  const g = new THREE.ShapeGeometry(s, 1);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); uv.setXY(i, (x + y) / (64 * SQ2), (x - y) / (64 * SQ2)); }
  g.scale(IN, IN, IN); g.rotateX(-Math.PI / 2); g.rotateY(W.deg * DEG);
  // footprint record
  const [ax, ay] = local(W.deg, EDGE, 0), [bx, by] = local(W.deg, x1, 0);
  PAVED.segs.push([ax, ay, bx, by, hw]);
  for (const x of xs) { PAVED.points.push([...local(W.deg, x, hw + 18), 30]); PAVED.points.push([...local(W.deg, x, -hw - 16), 30]); }
  return { geo: g, x1, feats };
}

function curvedWalk() {
  const W = SPEC.walks.C, hw = W.width / 2, R = W.turnR;
  const h0 = W.deg * DEG, n0 = h0 + Math.PI / 2;
  const P0 = [EDGE * Math.cos(h0), EDGE * Math.sin(h0)];
  const Cc = [P0[0] + R * Math.cos(n0), P0[1] + R * Math.sin(n0)];
  const phi0 = h0 - Math.PI / 2;
  const N = 160, pos = [], uvs = [], idx = [];
  const center = [];
  for (let i = 0; i <= N; i++) {
    const sArc = W.len * i / N; const phi = phi0 + sArc / R; const h = h0 + sArc / R;
    const c = [Cc[0] + R * Math.cos(phi), Cc[1] + R * Math.sin(phi)]; center.push(c);
    const nx = Math.cos(h + Math.PI / 2), ny = Math.sin(h + Math.PI / 2), tx = Math.cos(h), ty = Math.sin(h);
    for (const t of [-hw, hw]) {
      let x = c[0] + nx * t, y = c[1] + ny * t;
      if (i === 0) { const off = Math.sqrt(EDGE * EDGE - t * t) - EDGE; x += tx * off; y += ty * off; }
      pos.push(x * IN, 0, -y * IN); uvs.push((sArc + t) / (64 * SQ2), (sArc - t) / (64 * SQ2));
    }
    if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  for (let i = 0; i < center.length - 1; i++) PAVED.segs.push([center[i][0], center[i][1], center[i + 1][0], center[i + 1][1], hw]);
  return { geo: g, center };
}

// ---------------------------------------------------------------- furniture & art
function board(p0, p1, wDir, w, t) {
  const a = new THREE.Vector3().subVectors(p1, p0); const len = a.length(); a.normalize();
  const wd = wDir.clone().sub(a.clone().multiplyScalar(wDir.dot(a))).normalize();
  const td = new THREE.Vector3().crossVectors(a, wd).normalize();
  const m = new THREE.Matrix4().makeBasis(wd, td, a); m.setPosition(new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5));
  return [new THREE.BoxGeometry(w, t, len), m];
}
function benchGeometry() {      // 60" teak garden bench, front faces +Z, inches
  const parts = []; const up = V(0, 1, 0), X = V(1, 0, 0), Z = V(0, 0, 1);
  for (const s of [-1, 1]) {
    parts.push(board(V(s * 28.5, 0, 9), V(s * 28.5, 25.5, 9.5), Z, 2.2, 2.2));          // front leg -> arm
    parts.push(board(V(s * 28.5, 0, -9), V(s * 28.5, 34.5, -12.2), Z, 2.4, 2.2));       // back leg -> back post
    parts.push(board(V(s * 29.2, 25.8, 12), V(s * 29.2, 25.8, -11.5), X, 3.2, 1.1));     // arm
    parts.push(board(V(s * 28.5, 15.4, -9), V(s * 28.5, 15.4, 9), up, 3.0, 1.4));         // side rail
    parts.push(board(V(s * 28.5, 4, -9), V(s * 28.5, 4, 9), up, 1.6, 1.2));               // stretcher
  }
  parts.push(board(V(-28, 15.4, 9.2), V(28, 15.4, 9.2), up, 3.0, 1.4));
  parts.push(board(V(-28, 15.4, -9.2), V(28, 15.4, -9.2), up, 3.0, 1.4));
  for (let i = 0; i < 5; i++) { const z = 8 - i * 4.0; parts.push(board(V(-27.6, 17.4, z), V(27.6, 17.4, z), Z, 3.3, 0.9)); }
  const back = V(0, 1, -0.17).normalize();
  parts.push(board(V(-28, 33.6, -12.0), V(28, 33.6, -12.0), back, 3.4, 1.4));
  parts.push(board(V(-28, 20.8, -10.0), V(28, 20.8, -10.0), back, 2.2, 1.2));
  for (let i = 0; i < 11; i++) { const x = -22.5 + i * 4.5; parts.push(board(V(x, 21.5, -10.15), V(x, 32.8, -11.9), X, 1.6, 0.8)); }
  const g = mergeWith(parts); g.scale(IN, IN, IN); return g;
}
function twistedSculpture() {   // 58" overall: 6" stone plinth + 52" twisted tapered bronze column
  const g = new THREE.BoxGeometry(1, 1, 1, 1, 60, 1); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5; const size = 9 - 4.8 * t; const a = t * Math.PI * 1.5;
    const x = p.getX(i) * size, z = p.getZ(i) * size;
    p.setXYZ(i, x * Math.cos(a) - z * Math.sin(a), 6 + t * 52, x * Math.sin(a) + z * Math.cos(a));
  }
  g.computeVertexNormals(); g.scale(IN, IN, IN);
  const plinth = new THREE.BoxGeometry(14 * IN, 6 * IN, 14 * IN); plinth.translate(0, 3 * IN, 0);
  return { bronze: g, plinth };
}
function frogGeometry() {       // generic seated frog stand-in, 44" tall, faces +Z, origin at its base
  const parts = [];
  const ell = (c, r, rx = 0, ry = 0, seg = 28) => { const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)); g.scale(r[0], r[1], r[2]); g.rotateX(rx); g.rotateY(ry); g.translate(c[0], c[1], c[2]); parts.push([g]); };
  ell([0, 12.5, -3], [15, 11.5, 17], -0.38);           // body, tipped up at the front
  ell([0, 24.5, 9], [14, 8, 12], 0.12);               // broad flat head
  ell([0, 21, 14.5], [11.5, 4.2, 6.5], 0.25);         // jaw / throat
  for (const s of [-1, 1]) {
    ell([s * 9.2, 30, 12], [4.0, 3.6, 4.0]);            // eyes, set forward and to the sides
    ell([s * 10.4, 30.6, 14.8], [2.0, 2.0, 1.4]);       // pupils
    ell([s * 13.5, 9, -6], [7.5, 8.5, 12.5], -0.2, s * 0.25);   // haunches
    ell([s * 15.5, 1.3, 7], [5.5, 1.4, 7.5], 0, s * 0.3);       // back feet
    ell([s * 9.5, 9.5, 10.5], [2.8, 9, 2.8], 0.25, 0, 14);      // front legs
    ell([s * 10.5, 1.2, 15], [4.2, 1.2, 4.8], 0, s * 0.2);      // front feet
  }
  const g = mergeWith(parts); g.computeBoundingBox();
  const k = 44 / (g.boundingBox.max.y - g.boundingBox.min.y); g.translate(0, -g.boundingBox.min.y, 0); g.scale(k * IN, k * IN, k * IN);
  return g;
}

// ---------------------------------------------------------------- build everything outside the patio
export function buildGarden(scene, q) {
  const out = { casters: [], lights: [], mats: [], benches: [], sculptures: [], frog: null };
  const tile = T.brickTile(q.walkPx, 9);
  const walkMat = (geo) => groundMat({ map: tile.map, bumpMap: tile.bump, bumpScale: 2.0, roughness: 0.86 }, geo);
  const A = straightWalk('A', false), B = straightWalk('B', true), C = curvedWalk();
  for (const w of [A, B, C]) { const m = new THREE.Mesh(w.geo, walkMat(w.geo)); m.receiveShadow = true; scene.add(m); }
  out.walkC = C.center;
  const Bdeg = SPEC.walks.B.deg;
  const planB = (x, y) => local(Bdeg, x, y);
  const worldB = (x, y, h = 0) => { const [px, py] = planB(x, y); return toWorld(px, py, h); };
  const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

  // two teak benches on the left of B, facing the walk
  const bg = benchGeometry(); const bparts = [];
  for (const [x, y] of B.feats.benches) {
    const p = worldB(x, y); const yaw = yawTo(p, worldB(x, 0)); bparts.push([bg, mat4(p, yaw)]);
    out.benches.push(planB(x, y));
  }
  const teak = stdMat({ map: T.teak(512, 77), color: 0xb08a68, roughness: 0.62 });
  const benches = new THREE.Mesh(mergeWith(bparts), teak); benches.castShadow = benches.receiveShadow = true; scene.add(benches); out.casters.push(benches);

  // two up-lit abstract sculptures in the bowed niches on the right of B
  const sc = twistedSculpture(); const bp = [], pp = [], fix = [], lens = [];
  for (const [x, y] of B.feats.sculptures) {
    const p = worldB(x, y); bp.push([sc.bronze, mat4(p, Math.random() * 0)]); pp.push([sc.plinth, mat4(p)]);
    out.sculptures.push(planB(x, y));
    const lp = worldB(x, y + 13, 0.6);     // well light 13" in front of the sculpture, toward the walk
    const housing = new THREE.CylinderGeometry(3.2 * IN, 3.2 * IN, 0.9 * IN, 20); fix.push([housing, mat4(lp.clone().setY(0.1 * IN))]);
    const ln = new THREE.CircleGeometry(2.3 * IN, 20); ln.rotateX(-Math.PI / 2); lens.push([ln, mat4(lp.clone().setY(0.62 * IN))]);
    const spot = new THREE.SpotLight(0xffe2b8, q.upCd, 0, 23 * DEG, 0.55, 2);
    spot.position.copy(lp); spot.target.position.copy(worldB(x, y, 34)); scene.add(spot, spot.target); out.lights.push(spot);
  }
  const bronze = stdMat({ color: 0xa47a4a, metalness: 1.0, roughness: 0.3, envMapIntensity: 1.2 });
  const sculpt = new THREE.Mesh(mergeWith(bp), bronze); sculpt.castShadow = sculpt.receiveShadow = true; scene.add(sculpt); out.casters.push(sculpt);
  const plinths = new THREE.Mesh(mergeWith(pp), stdMat({ color: 0x3a3a3c, roughness: 0.55 })); plinths.castShadow = plinths.receiveShadow = true; scene.add(plinths);
  scene.add(new THREE.Mesh(mergeWith(fix), stdMat({ color: 0x24211d, roughness: 0.5, metalness: 0.5 })));
  scene.add(new THREE.Mesh(mergeWith(lens), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.88, 0.7).multiplyScalar(24) })));

  // frog on a 44" x 12" pondless-weir pedestal at the end of B
  const fx = B.x1 + 40; const fc = worldB(fx, 0); out.frog = planB(fx, 0);
  PAVED.points.push([...planB(fx, 0), 42]);
  const ped = new THREE.CylinderGeometry(22 * IN, 22.6 * IN, 12 * IN, 64); ped.translate(0, 6 * IN, 0);
  const pedM = new THREE.Mesh(ped, stdMat({ color: 0x3c3e41, roughness: 0.5 })); pedM.position.copy(fc); pedM.castShadow = pedM.receiveShadow = true; scene.add(pedM);
  const film = new THREE.CircleGeometry(21.9 * IN, 48); film.rotateX(-Math.PI / 2); film.translate(0, 12.08 * IN, 0);
  const water = new THREE.Mesh(film, stdMat({ color: 0x0c1418, roughness: 0.05, metalness: 0.1, envMapIntensity: 2.0 })); water.position.copy(fc); scene.add(water);
  const sheetMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main(){ float x = vUv.x * 220.0; float col = floor(x); float sp = 0.6 + h(vec2(col, 1.0)) * 0.8;
        float streak = smoothstep(0.35, 0.5, fract(x)) * smoothstep(0.65, 0.5, fract(x));
        float flow = fract(vUv.y * 3.0 + uTime * sp + h(vec2(col, 7.0)));
        float a = (0.10 + 0.25 * streak * smoothstep(0.0, 0.5, flow)) * (0.4 + 0.6 * vUv.y);
        gl_FragColor = vec4(vec3(0.55, 0.65, 0.72) * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  const sheet = new THREE.Mesh(new THREE.CylinderGeometry(22.75 * IN, 23.2 * IN, 11.8 * IN, 64, 1, true).translate(0, 6.1 * IN, 0), sheetMat);
  sheet.position.copy(fc); scene.add(sheet); out.mats.push(sheetMat);
  // river rock over the hidden basin
  const r = rng(808); const rock = new THREE.IcosahedronGeometry(1, 1); const rockM = new THREE.InstancedMesh(rock, stdMat({ color: 0xffffff, roughness: 0.55 }), 720);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < 720; i++) {
    const a = r() * Math.PI * 2, rr = (23.5 + Math.sqrt(r()) * 15) * IN, s = (1.2 + r() * 1.6) * IN;
    m4.compose(V(fc.x + Math.cos(a) * rr, s * 0.35, fc.z + Math.sin(a) * rr), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 0.4, r() * 6.3, r() * 0.4)), V(s * (1 + r() * 0.4), s * 0.5, s));
    rockM.setMatrixAt(i, m4); rockM.setColorAt(i, col.setHSL((20 + r() * 25) / 360, 0.08 + r() * 0.12, 0.16 + r() * 0.2));
  }
  rockM.receiveShadow = true; scene.add(rockM);
  const frog = new THREE.Mesh(frogGeometry(), stdMat({ color: 0x5f6c4c, metalness: 0.75, roughness: 0.42, envMapIntensity: 1.2 }));
  frog.position.copy(fc).setY(12.1 * IN); frog.rotation.y = yawTo(fc, worldB(EDGE, 0)); frog.castShadow = true; scene.add(frog);
  const weirLight = new THREE.SpotLight(0xffe6c4, q.upCd * 0.45, 0, 38 * DEG, 0.6, 2);
  weirLight.position.copy(worldB(fx - 36, 0, 3)); weirLight.target.position.copy(worldB(fx, 0, 30)); scene.add(weirLight, weirLight.target); out.lights.push(weirLight);

  // ferns behind and beside each sculpture
  const fernTex = T.fernFrond(128, 512, 63);
  const frond = new THREE.PlaneGeometry(0.26, 1, 1, 8); frond.translate(0, 0.5, 0);
  { const p = frond.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, y - 0.22 * y * y * y); p.setZ(i, 0.5 * y * y); } frond.computeVertexNormals(); }
  const fernSpots = [];
  for (const [sx, sy] of B.feats.sculptures) {
    let tries = 0;
    while (tries++ < 400 && fernSpots.length < 13 * (out.sculptures.length)) {
      const x = sx + (r() - 0.5) * 150, y = sy - 4 - r() * 72;
      const [px, py] = planB(x, y);
      if (pavedDistance(px, py) < 6) continue;
      if (Math.hypot(x - sx, y - sy) < 14) continue;
      if (fernSpots.some(f => Math.hypot(f[0] - px, f[1] - py) < 19)) continue;
      fernSpots.push([px, py]);
    }
  }
  out.fernSpots = fernSpots;
  const fronds = []; const fcol = [];
  for (const [px, py] of fernSpots) {
    const n = 13 + Math.floor(r() * 6), base = toWorld(px, py, 0); const L = 0.62 + r() * 0.28;
    for (let k = 0; k < n; k++) {
      const az = (k / n) * Math.PI * 2 + r() * 0.4; const tilt = 0.55 + r() * 0.45;
      const q4 = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, az, 0, 'YXZ'));
      fronds.push(new THREE.Matrix4().compose(base, q4, V(1, L * (0.8 + r() * 0.35), L)));
      fcol.push(new THREE.Color().setHSL((95 + r() * 25) / 360, 0.45 + r() * 0.2, 0.32 + r() * 0.16));
    }
  }
  const fernMat = new THREE.MeshStandardMaterial({ map: fernTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 });
  const fernM = new THREE.InstancedMesh(frond, fernMat, fronds.length);
  fronds.forEach((m, i) => { fernM.setMatrixAt(i, m); fernM.setColorAt(i, fcol[i]); }); fernM.castShadow = false; fernM.receiveShadow = true; scene.add(fernM);

  out.update = (t) => { sheetMat.uniforms.uTime.value = t; };
  return out;
}

// ---------------------------------------------------------------- azaleas & hydrangeas as ground cover around the paving
export function buildPlanting(scene, q, avoid) {
  const r = rng(4242);
  const leaves = new CardSet(), broad = new CardSet(), blooms = new CardSet();
  const heads = [];
  const spots = [];
  const drift = (x, y) => Math.sin(x * 0.011 + 1.3) * Math.cos(y * 0.013 - 0.7) + 0.6 * Math.sin((x + y) * 0.007 + 2.1);
  const azaleaCols = ['#e0569a', '#c81d6b', '#f07a6a', '#f4ede8', '#f3a3c7', '#d94c8a'];
  const hydCols = ['#6d8de0', '#7f8fe6', '#9a90df', '#f0f0f6', '#6a9ad8', '#b9a3e3'];
  let tries = 0;
  while (tries++ < q.shrubTries) {
    const a = r() * Math.PI * 2, rr = 140 + Math.sqrt(r()) * 900;
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    const d = pavedDistance(px, py);
    if (d < 14 || d > q.plantReach) continue;
    if (avoid.some(([ax, ay, ar]) => Math.hypot(px - ax, py - ay) < ar)) continue;
    const nearBench = avoid.benches.some(([bx, by]) => Math.hypot(px - bx, py - by) < 110);
    const azalea = nearBench || drift(px, py) > 0.05;
    const size = azalea ? 16 + r() * 7 : 19 + r() * 7;          // radius in inches
    if (spots.some(s => Math.hypot(s[0] - px, s[1] - py) < (s[2] + size) * 0.8)) continue;
    spots.push([px, py, size, azalea]);
  }
  for (const [px, py, size, azalea] of spots) {
    const R = size * IN; const c = toWorld(px, py, 0); const h = azalea ? R * 0.85 : R * 1.0;
    const center = V(c.x, h * 0.78, c.z);
    if (azalea) {
      fillCluster(leaves, r, center, R, h * 0.8, R, Math.round(R * R * q.shrubDensity), 0.2, 0.3, 0.16, 0.85);
      const bc = new THREE.Color(azaleaCols[Math.floor(r() * azaleaCols.length)]);
      const nb = Math.round(R * R * q.shrubDensity * 0.5);
      for (let i = 0; i < nb; i++) {
        let d; do { d = V(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); } while (d.lengthSq() > 1 || d.y < -0.35);
        d.normalize(); const rr2 = 0.86 + r() * 0.16;
        const p = V(center.x + d.x * R * rr2, center.y + d.y * h * 0.8 * rr2, center.z + d.z * R * rr2);
        blooms.add(p, d.clone().add(V(0, 0.4, 0)), 0.12 + r() * 0.06, bc.clone().multiplyScalar(0.85 + r() * 0.3), r);
      }
    } else {
      fillCluster(broad, r, center, R, h * 0.8, R, Math.round(R * R * q.shrubDensity * 0.45), 0.3, 0.3, 0.17, 0.85);
      const hc = new THREE.Color(hydCols[Math.floor(r() * hydCols.length)]);
      const nh = 9 + Math.floor(r() * 7);
      for (let i = 0; i < nh; i++) {
        let d; do { d = V(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); } while (d.lengthSq() > 1 || d.y < 0.05);
        d.normalize(); const p = V(center.x + d.x * R * 0.92, center.y + d.y * h * 0.75, center.z + d.z * R * 0.92);
        const s = (0.07 + r() * 0.035);
        heads.push([p, s, hc.clone().multiplyScalar(0.8 + r() * 0.35)]);
      }
    }
  }
  const leafMat = (map, alpha = 0.5) => { const m = stdMat({ map, alphaTest: alpha, side: THREE.DoubleSide, roughness: 0.82 }); m.shadowSide = THREE.DoubleSide; return m; };
  const meshes = [];
  if (leaves.m.length) meshes.push(leaves.mesh(leafMat(T.leafCard(512, 54, 'shrub'))));
  if (broad.m.length) meshes.push(broad.mesh(leafMat(T.leafCard(512, 56, 'broad'))));
  if (blooms.m.length) meshes.push(blooms.mesh(leafMat(T.blossomCard(256, 57), 0.45)));
  for (const m of meshes) { m.castShadow = q.shrubShadows; scene.add(m); }
  if (heads.length) {
    const geo = new THREE.IcosahedronGeometry(1, 2); const pa = geo.attributes.position;
    for (let i = 0; i < pa.count; i++) { const v = V(pa.getX(i), pa.getY(i), pa.getZ(i)); const k = 1 + 0.08 * Math.sin(v.x * 9) * Math.cos(v.y * 11) * Math.sin(v.z * 7); pa.setXYZ(i, v.x * k, v.y * k * 0.9, v.z * k); }
    geo.computeVertexNormals();
    const fm = stdMat({ map: T.florets(256, 59), roughness: 0.8 });
    const im = new THREE.InstancedMesh(geo, fm, heads.length);
    const m4 = new THREE.Matrix4();
    heads.forEach(([p, s, c], i) => { m4.compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(r(), r() * 6, r())), V(s, s, s)); im.setMatrixAt(i, m4); im.setColorAt(i, c); });
    im.castShadow = false; im.receiveShadow = true; scene.add(im);
  }
  return { count: spots.length, cards: leaves.m.length + broad.m.length + blooms.m.length, heads: heads.length };
}
