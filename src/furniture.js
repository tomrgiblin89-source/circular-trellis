import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { IN, DEG, polar, mergeWith, mat4, scaleUV, tint, rng } from './util.js';
import { SPEC, colAngles } from './config.js';
import { stdMat } from './led.js';
import { invert } from './structure.js';
import * as T from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A board/bar from p0 to p1 (inches). wDir picks the width direction.
function board(p0, p1, wDir, w, t) {
  const a = new THREE.Vector3().subVectors(p1, p0); const len = a.length(); a.normalize();
  const wd = wDir.clone().sub(a.clone().multiplyScalar(wDir.dot(a))).normalize();
  const td = new THREE.Vector3().crossVectors(a, wd).normalize();
  const g = new THREE.BoxGeometry(w, t, len);
  const m = new THREE.Matrix4().makeBasis(wd, td, a);
  m.setPosition(new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5));
  return [g, m];
}
function rod(p0, p1, r0, r1 = r0, seg = 10) {
  const a = new THREE.Vector3().subVectors(p1, p0); const len = a.length(); a.normalize();
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), a);
  const m = new THREE.Matrix4().compose(new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5), q, V(1, 1, 1));
  return [g, m];
}
function inches(parts) { const g = mergeWith(parts); g.scale(IN, IN, IN); return g; }

// ---------------------------------------------------------------- Adirondack
export function adirondackGeometry() {
  const parts = [];
  const up = V(0, 1, 0), X = V(1, 0, 0), Z = V(0, 0, 1);
  const slope = (13.0 - 4.3) / 30.5;
  for (const s of [-1, 1]) {
    parts.push(board(V(s * 10.5, 13.0, 15.5), V(s * 10.5, 4.3, -15.0), up, 5.5, 1.0));     // side stringer to ground
    parts.push(board(V(s * 11.6, 0, 12.8), V(s * 11.6, 21.7, 12.8), Z, 3.5, 1.0));         // front leg
    parts.push(board(V(s * 13.6, 22.3, 17.2), V(s * 13.6, 22.3, -8.6), X, 5.4, 0.9));      // broad flat arm
    parts.push(board(V(s * 12.7, 18.2, 15.0), V(s * 12.7, 21.8, 15.0), Z, 3.0, 1.0));      // arm bracket
  }
  const sd = V(0, slope, 1).normalize();
  const topY = z => 13.0 + 2.75 / Math.cos(Math.atan(slope)) + (z - 15.5) * slope;
  for (let i = 0; i < 7; i++) { const z = 14.6 - i * 2.75; const y = topY(z) + 0.45; parts.push(board(V(-11.6, y, z), V(11.6, y, z), sd, 2.45, 0.85)); }
  const recl = Math.tan(22 * DEG); const nb = 7;
  for (let i = 0; i < nb; i++) {
    const f = (i - (nb - 1) / 2) / ((nb - 1) / 2);
    const xb = f * 8.4, xt = f * 11.0; const yt = 36.5 - 0.04 * xt * xt; const yb = 9.6;
    const zb = -2.6, zt = zb - (yt - yb) * recl;
    parts.push(board(V(xb, yb, zb), V(xt, yt, zt), X, i === (nb - 1) / 2 ? 3.6 : 2.8, 0.85));
  }
  const backUp = V(0, 1, -recl).normalize();
  for (const [yy, half] of [[13.8, 10.0], [27.2, 12.0]]) {
    const z = -2.6 - (yy - 9.6) * recl - 0.9;
    parts.push(board(V(-half, yy, z), V(half, yy, z), backUp, 2.6, 0.85));
  }
  { const yy = 21.4; const z = -2.6 - (yy - 9.6) * recl - 0.95; parts.push(board(V(-15.0, yy, z), V(15.0, yy, z), up, 1.8, 1.0)); }
  return inches(parts);
}

// ---------------------------------------------------------------- dining armchair
export function diningChairGeometries() {
  const frame = [], cush = [];
  const up = V(0, 1, 0), X = V(1, 0, 0), Z = V(0, 0, 1);
  for (const s of [-1, 1]) {
    frame.push(board(V(s * 9.6, 0, 9.4), V(s * 9.6, 24.0, 9.6), Z, 1.25, 1.25));             // front leg -> arm
    frame.push(board(V(s * 9.6, 0, -9.2), V(s * 9.9, 34.0, -12.4), Z, 1.25, 1.25));          // rear leg -> back post
    frame.push(board(V(s * 9.6, 15.2, -9.4), V(s * 9.6, 15.2, 9.4), up, 1.6, 1.0));           // side seat rail
    frame.push(board(V(s * 9.9, 24.6, 11.0), V(s * 9.9, 24.6, -11.4), X, 2.0, 0.9));          // arm
  }
  frame.push(board(V(-9.6, 15.2, 9.4), V(9.6, 15.2, 9.4), up, 1.6, 1.0));
  frame.push(board(V(-9.6, 15.2, -9.4), V(9.6, 15.2, -9.4), up, 1.6, 1.0));
  frame.push(board(V(-9.95, 33.4, -12.3), V(9.95, 33.4, -12.3), up, 1.8, 1.0));
  frame.push(board(V(-9.8, 20.0, -10.3), V(9.8, 20.0, -10.3), up, 1.2, 0.8));
  const seat = new RoundedBoxGeometry(19.4, 3.6, 19.2, 3, 1.3);
  cush.push([seat, mat4(V(0, 17.6, 0.4))]);
  const back = new RoundedBoxGeometry(18.2, 12.6, 3.0, 3, 1.2);
  cush.push([back, mat4(V(0, 26.9, -10.6), 0, -9 * DEG)]);
  return { frame: inches(frame), cushion: inches(cush) };
}

export function tableGeometries(d = 60) {
  const R = d / 2;
  const top = new THREE.CylinderGeometry(R, R, 1.25, 96); top.translate(0, 28.9, 0);
  const edge = new THREE.TorusGeometry(R - 0.25, 0.62, 8, 96); edge.rotateX(Math.PI / 2); edge.translate(0, 28.9, 0);
  const frame = [];
  const apron = new THREE.CylinderGeometry(R - 3, R - 3, 3, 96, 1, true); apron.translate(0, 26.8, 0);
  frame.push([apron]);
  const apronIn = invert(new THREE.CylinderGeometry(R - 3.3, R - 3.3, 3, 96, 1, true)); apronIn.translate(0, 26.8, 0); frame.push([apronIn]);
  for (let k = 0; k < 4; k++) {
    const a = (45 + 90 * k) * DEG; const x = Math.cos(a) * (R - 6.5), z = Math.sin(a) * (R - 6.5);
    frame.push(board(V(x, 0, z), V(x * 1.02, 26.0, z * 1.02), V(0, 0, 1), 2.0, 2.0));
  }
  const g1 = mergeWith([[top], [edge]]); g1.scale(IN, IN, IN);
  return { top: g1, frame: inches(frame) };
}

// ---------------------------------------------------------------- grill counter
export function buildCounter(scene, q, env) {
  const C = SPEC.counter; const R = SPEC.colR;
  const span = C.spanDeg * DEG;       // radians
  const a0 = C.startDeg * DEG, a1 = a0 + span; const am = (a0 + a1) / 2;
  const Hb = (C.height - 1.25);
  const tile = 48;
  const ls = T.ledgestone(q.stonePx, 23, true);
  const stoneMat = stdMat({ map: ls.map, bumpMap: ls.bump, bumpScale: 3.0, roughness: 0.9 });
  const walls = [];
  const outer = new THREE.CylinderGeometry(C.rOut * IN, C.rOut * IN, Hb * IN, 72, 1, true, a0 + Math.PI / 2, span);
  scaleUV(outer, (C.rOut * span) / tile, Hb / tile); outer.translate(0, Hb / 2 * IN, 0); walls.push([outer]);
  const inner = invert(new THREE.CylinderGeometry(C.rIn * IN, C.rIn * IN, Hb * IN, 72, 1, true, a0 + Math.PI / 2, span));
  scaleUV(inner, (C.rIn * span) / tile, Hb / tile); inner.translate(0, Hb / 2 * IN, 0); walls.push([inner]);
  for (const [a, sgn] of [[a0, 1], [a1, -1]]) {
    const pl = new THREE.PlaneGeometry((C.rOut - C.rIn) * IN, Hb * IN); scaleUV(pl, (C.rOut - C.rIn) / tile, Hb / tile);
    const radial = V(Math.cos(a), 0, -Math.sin(a));
    const nrm = V(Math.sin(a), 0, Math.cos(a)).multiplyScalar(sgn);
    const xAxis = sgn > 0 ? radial : radial.clone().negate();
    const m = new THREE.Matrix4().makeBasis(xAxis, V(0, 1, 0), nrm);
    m.setPosition(polar((C.rIn + C.rOut) / 2 * IN, a / DEG).setY(Hb / 2 * IN));
    walls.push([pl, m]);
  }
  const base = new THREE.Mesh(mergeWith(walls), stoneMat); base.castShadow = base.receiveShadow = true; scene.add(base);

  // granite top with 1.5" overhang
  const oh = 1.5, ext = 1.0 / R;
  const s = new THREE.Shape();
  s.absarc(0, 0, (C.rOut + oh) * IN, a0 - ext, a1 + ext, false);
  s.absarc(0, 0, (C.rIn - oh) * IN, a1 + ext, a0 - ext, true);
  const topG = new THREE.ExtrudeGeometry(s, { depth: 1.0 * IN, bevelEnabled: true, bevelThickness: 0.12 * IN, bevelSize: 0.12 * IN, bevelSegments: 3, curveSegments: 72 });
  topG.rotateX(-Math.PI / 2); topG.translate(0, (Hb + 0.12) * IN, 0);
  const gr = T.granite(1024, 63); gr.repeat.set(1.2, 1.2);
  const granite = stdMat({ map: gr, roughness: 0.16, metalness: 0.0, envMapIntensity: 1.0 });
  const topM = new THREE.Mesh(topG, granite); topM.castShadow = topM.receiveShadow = true; scene.add(topM);

  // ---- 5-burner built-in grill, centred, facing the patio
  const origin = polar(C.rIn * IN, am / DEG);
  const Zin = V(-Math.cos(am), 0, Math.sin(am));      // toward the centre of the circle
  const Xa = V(Math.sin(am), 0, Math.cos(am));
  const frame = new THREE.Matrix4().makeBasis(Xa, V(0, 1, 0), Zin); frame.setPosition(origin);
  const S = new THREE.Matrix4().makeScale(IN, IN, IN);
  const place = (g) => { g.applyMatrix4(S); g.applyMatrix4(frame); return g; };

  const br = T.brushed(512, 5); br.repeat.set(3, 1);
  const ss = stdMat({ color: 0xa9adb3, metalness: 1.0, roughness: 0.58, roughnessMap: br, envMapIntensity: 1.0 });
  const ssDark = stdMat({ color: 0x8c9096, metalness: 1.0, roughness: 0.42, envMapIntensity: 1.0 });
  const sp = [], dk = [], glow = [];
  // control panel
  { const g = new THREE.BoxGeometry(40, 9, 5.2); g.translate(0, 31.4, -0.3); sp.push([g]); }
  // knobs (5 burners) + LED rings
  for (let i = 0; i < 5; i++) {
    const x = -14 + i * 7;
    const k = new THREE.CylinderGeometry(1.15, 1.25, 1.4, 20); k.rotateX(Math.PI / 2); k.translate(x, 31.0, 2.3 + 0.7); dk.push([k]);
    const rimG = new THREE.TorusGeometry(1.62, 0.09, 6, 28); rimG.translate(x, 31.0, 2.33); glow.push([rimG]);
  }
  // hood
  { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0, 4.5);
    for (let i = 1; i <= 16; i++) { const p = Math.PI - (Math.PI / 2) * i / 16; sh.lineTo(14 + 14 * Math.cos(p), 4.5 + 12 * Math.sin(p)); }
    sh.lineTo(21, 16.5); sh.lineTo(22, 15.5); sh.lineTo(22, 0); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 38.4, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.25, bevelSegments: 2, curveSegments: 16 });
    const m = new THREE.Matrix4().set(0, 0, 1, -19.2, 0, 1, 0, 36.0, -1, 0, 0, 1.6, 0, 0, 0, 1);
    g.applyMatrix4(m); sp.push([g]);
    // darker cast end caps from the same profile
    for (const x0 of [-20.1, 19.3]) {
      const e = new THREE.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: false, curveSegments: 16 });
      e.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, x0, 0, 1, 0, 36.0, -1, 0, 0, 1.75, 0, 0, 0, 1));
      e.scale(1, 1.0, 1); dk.push([e]);
    }
  }
  // hood handle + standoffs
  sp.push(rod(V(-16, 43.2, 3.7), V(16, 43.2, 3.7), 0.62, 0.62, 14));
  for (const x of [-14, 14]) sp.push(rod(V(x, 43.2, 1.1), V(x, 43.2, 3.7), 0.35, 0.35, 10));
  // access doors under the grill
  { const g = new THREE.BoxGeometry(31, 21.5, 2.4); g.translate(0, 14.6, -0.7); dk.push([g]); }
  for (const sx of [-1, 1]) {
    const d = new THREE.BoxGeometry(15.0, 20.2, 0.5); d.translate(sx * 7.65, 14.6, 0.72); sp.push([d]);
    sp.push(rod(V(sx * 1.8, 9.5, 1.9), V(sx * 1.8, 19.8, 1.9), 0.33, 0.33, 10));
    sp.push(rod(V(sx * 1.8, 9.8, 0.9), V(sx * 1.8, 9.8, 1.9), 0.22, 0.22, 6));
    sp.push(rod(V(sx * 1.8, 19.5, 0.9), V(sx * 1.8, 19.5, 1.9), 0.22, 0.22, 6));
  }
  const grill = new THREE.Mesh(place(mergeWith(sp)), ss); grill.castShadow = grill.receiveShadow = true; scene.add(grill);
  const grillDk = new THREE.Mesh(place(mergeWith(dk)), ssDark); grillDk.castShadow = true; grillDk.receiveShadow = true; scene.add(grillDk);
  const knobGlow = new THREE.Mesh(place(mergeWith(glow)), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.75, 1.0).multiplyScalar(6) }));
  scene.add(knobGlow);
  return { casters: [base, topM, grill, grillDk] };
}

// ---------------------------------------------------------------- firepit (stone)
export function buildFirepitStructure(scene, q) {
  const F = SPEC.firepit; const c = polar(F.r * IN, F.deg);
  const grp = new THREE.Group(); grp.position.copy(c); scene.add(grp);
  const ls = T.ledgestone(q.stonePx / 2, 29, false);
  const wallMat = stdMat({ map: ls.map, bumpMap: ls.bump, bumpScale: 3.0, roughness: 0.92 });
  const H = 14.5, Ro = 17.0;
  const wall = new THREE.CylinderGeometry(Ro * IN, Ro * IN, H * IN, 64, 1, true); scaleUV(wall, (2 * Math.PI * Ro) / 48, H / 48); wall.translate(0, H / 2 * IN, 0);
  const wm = new THREE.Mesh(wall, wallMat); wm.castShadow = wm.receiveShadow = true; grp.add(wm);
  // cap ring
  const s = new THREE.Shape(); s.absarc(0, 0, 18.6 * IN, 0, Math.PI * 2, false);
  const hole = new THREE.Path(); hole.absarc(0, 0, 12.6 * IN, 0, Math.PI * 2, true); s.holes.push(hole);
  const cap = new THREE.ExtrudeGeometry(s, { depth: 1.7 * IN, bevelEnabled: true, bevelThickness: 0.15 * IN, bevelSize: 0.15 * IN, bevelSegments: 2, curveSegments: 64 });
  cap.rotateX(-Math.PI / 2); cap.translate(0, (H + 0.15) * IN, 0);
  const st = T.stoneSurface(512, 17); st.wrapS = st.wrapT = THREE.RepeatWrapping; st.repeat.set(2, 2);
  const capM = new THREE.Mesh(cap, stdMat({ map: st, color: 0x8d8e90, roughness: 0.78, bumpMap: st, bumpScale: 1.0 }));
  capM.castShadow = capM.receiveShadow = true; grp.add(capM);
  // steel fire ring insert (faces inward)
  const ring = invert(new THREE.CylinderGeometry(12.6 * IN, 12.6 * IN, 9 * IN, 48, 1, true)); ring.translate(0, (H + 0.1 - 4.5) * IN, 0);
  grp.add(new THREE.Mesh(ring, stdMat({ color: 0x1c1714, roughness: 0.75, metalness: 0.4 })));
  // ember bed
  const em = T.emberLog(512, 85); em.map.repeat.set(2, 2); em.emissive.repeat.set(2, 2);
  const bed = new THREE.CircleGeometry(12.5 * IN, 40); bed.rotateX(-Math.PI / 2); bed.translate(0, 7.2 * IN, 0);
  grp.add(new THREE.Mesh(bed, stdMat({ map: em.map, emissiveMap: em.emissive, emissive: 0xffffff, emissiveIntensity: q.emberGlow * 1.4, roughness: 1 })));
  // logs
  const em2 = T.emberLog(512, 87);
  const logMat = stdMat({ map: em2.map, emissiveMap: em2.emissive, emissive: 0xffffff, emissiveIntensity: q.emberGlow, roughness: 0.95 });
  const logs = [];
  const L = (p0, p1, r) => logs.push(rod(p0, p1, r, r * 0.9, 9));
  L(V(-7.5, 9.0, 3.6), V(7.5, 9.2, 3.2), 2.3); L(V(-7.2, 9.1, -3.4), V(7.6, 9.0, -3.8), 2.2);
  L(V(3.4, 12.6, -7.4), V(3.0, 12.4, 7.2), 2.1); L(V(-3.6, 12.5, -7.0), V(-3.2, 12.7, 7.4), 2.0);
  L(V(-5.0, 10.0, -1.0), V(4.0, 16.0, 1.5), 1.6);
  const lg = mergeWith(logs); lg.scale(IN, IN, IN);
  grp.add(new THREE.Mesh(lg, logMat));
  return { center: c, casters: [wm, capM] };
}

// ---------------------------------------------------------------- place all furniture
export function buildFurniture(scene, q) {
  const casters = [];
  const white = stdMat({ color: 0xf1efe9, roughness: 0.55 });
  const F = SPEC.firepit; const fc = polar(F.r * IN, F.deg);
  const adk = adirondackGeometry();
  const adkParts = [];
  for (let i = 0; i < 6; i++) {
    const a = SPEC.adk.angles[i];
    const p = fc.clone().add(polar(SPEC.adk.dc * IN, a));
    const yaw = Math.atan2(fc.x - p.x, fc.z - p.z);      // face the pit (+Z toward target)
    adkParts.push([adk, mat4(p, yaw)]);
  }
  const adkMesh = new THREE.Mesh(mergeWith(adkParts), white); adkMesh.castShadow = adkMesh.receiveShadow = true; scene.add(adkMesh); casters.push(adkMesh);

  // table + six chairs
  const Tb = SPEC.table; const tc = polar(Tb.r * IN, Tb.deg);
  const tg = tableGeometries(Tb.d);
  const teakTex = T.teak(512, 73); teakTex.repeat.set(1.5, 1.5);
  const teak = stdMat({ map: teakTex, roughness: 0.5, color: 0xffffff });
  const bronze = stdMat({ color: 0x3b3027, roughness: 0.45, metalness: 0.55, side: THREE.DoubleSide });
  const top = new THREE.Mesh(tg.top, teak); top.position.copy(tc); top.castShadow = top.receiveShadow = true; scene.add(top);
  const tf = new THREE.Mesh(tg.frame, bronze); tf.position.copy(tc); tf.castShadow = true; scene.add(tf);
  casters.push(top, tf);
  const dc = diningChairGeometries();
  const fr = [], cu = [];
  // first chair points at the firepit so it nests in the gap between Adirondacks
  const toFire = SPEC.table.psi ?? Math.atan2(-(fc.z - tc.z), fc.x - tc.x) / DEG;
  for (let i = 0; i < 6; i++) {
    const a = toFire + 60 * i;
    const p = tc.clone().add(polar((Tb.d / 2 + Tb.chairOffset) * IN, a));
    const yaw = Math.atan2(tc.x - p.x, tc.z - p.z);
    fr.push([dc.frame, mat4(p, yaw)]); cu.push([dc.cushion, mat4(p, yaw)]);
  }
  const chairsF = new THREE.Mesh(mergeWith(fr), bronze); chairsF.castShadow = true; chairsF.receiveShadow = true; scene.add(chairsF);
  const chairsC = new THREE.Mesh(mergeWith(cu), stdMat({ color: 0xe7e0d0, roughness: 0.92 })); chairsC.castShadow = chairsC.receiveShadow = true; scene.add(chairsC);
  casters.push(chairsF, chairsC);
  return { casters, tableCenter: tc, fireCenter: fc };
}
