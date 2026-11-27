import * as THREE from 'three';
import { IN, DEG, polar, mergeWith, mat4, tint, rng } from './util.js';
import { SPEC, colAngles, memberAngles } from './config.js';
import { stdMat, setLEDs, groundMat } from './led.js';
import * as T from './textures.js';
import RUBBLE from './rubble.json';

export function invert(geo) {
  const g = geo.index ? geo : geo;
  if (g.index) {
    const idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    g.index.needsUpdate = true;
  }
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  n.needsUpdate = true;
  return g;
}

function columnGeometry() {
  const P = [];
  const v = (r, y) => P.push(new THREE.Vector2(r * IN, y * IN));
  v(0.001, 2.0); v(5.2, 2.0);
  for (let i = 1; i <= 10; i++) { const a = -Math.PI / 2 + Math.PI * i / 10; v(5.2 + 0.8 * Math.cos(a), 2.8 + 0.8 * Math.sin(a)); }
  v(5.0, 3.6); v(5.0, 3.95); v(4.8, 4.1); v(4.62, 4.45);
  for (let y = 5; y <= 92; y += 2.5) { const t = Math.max(0, (y - 30) / 62); const s = t * t * (3 - 2 * t); v(4.55 - 0.6 * s, y); }
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + Math.PI * i / 8; v(3.95 + 0.38 * Math.cos(a), 92.7 + 0.38 * Math.sin(a)); }
  v(3.95, 93.1); v(3.95, 94.6);
  for (let i = 1; i <= 10; i++) { const a = (Math.PI / 2) * i / 10; v(3.95 + 1.5 * Math.sin(a), 97.5 - 2.9 * Math.cos(a)); }
  v(0.001, 97.5);
  const lathe = new THREE.LatheGeometry(P, 40);
  const plinth = new THREE.BoxGeometry(12 * IN, 2 * IN, 12 * IN); plinth.translate(0, 1 * IN, 0);
  const abacus = new THREE.BoxGeometry(11 * IN, 2.5 * IN, 11 * IN); abacus.translate(0, 98.75 * IN, 0);
  return mergeWith([[plinth], [lathe], [abacus]]);
}

function memberGeometry() {
  const { len, w, h } = SPEC.members; const R = SPEC.colR;
  const r0 = R - len / 2, r1 = R + len / 2; const yb = SPEC.beam.top, yt = yb + h;
  const s = new THREE.Shape();
  const P = (r, y) => [r * IN, y * IN];
  s.moveTo(...P(r0, yt)); s.lineTo(...P(r1, yt)); s.lineTo(...P(r1, yb + 2.5)); s.lineTo(...P(r1 - 3, yb));
  s.lineTo(...P(r0 + 3, yb)); s.lineTo(...P(r0, yb + 2.5)); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w * IN, bevelEnabled: false });
  g.translate(0, 0, -w / 2 * IN);
  return g;
}

export function buildStructure(scene, q) {
  const out = { ledPositions: [], casters: [] };
  const white = stdMat({ color: 0xf3f1ea, roughness: 0.5 });
  const steel = stdMat({ color: 0x1d1e20, roughness: 0.42, metalness: 0.35, side: THREE.DoubleSide });

  // ---- columns
  const cg = columnGeometry();
  const colParts = colAngles().map(a => [cg, mat4(polar(SPEC.colR * IN, a), a * DEG)]);
  const cols = new THREE.Mesh(mergeWith(colParts), white);
  cols.castShadow = cols.receiveShadow = true; scene.add(cols); out.casters.push(cols);

  // ---- 4x4 steel ring beam
  const { bottom, top, size } = SPEC.beam; const R = SPEC.colR;
  const ro = (R + size / 2) * IN, ri = (R - size / 2) * IN, h = (top - bottom) * IN, yc = (top + bottom) / 2 * IN;
  const outer = new THREE.CylinderGeometry(ro, ro, h, 240, 1, true); outer.translate(0, yc, 0);
  const inner = invert(new THREE.CylinderGeometry(ri, ri, h, 240, 1, true)); inner.translate(0, yc, 0);
  const topR = new THREE.RingGeometry(ri, ro, 240, 1); topR.rotateX(-Math.PI / 2); topR.translate(0, top * IN, 0);
  const botR = new THREE.RingGeometry(ri, ro, 240, 1); botR.rotateX(Math.PI / 2); botR.translate(0, bottom * IN, 0);
  const beam = new THREE.Mesh(mergeWith([[outer], [inner], [topR], [botR]]), steel);
  beam.castShadow = beam.receiveShadow = true; scene.add(beam); out.casters.push(beam); out.beam = beam;

  // ---- radial trellis members
  const mg = memberGeometry();
  const angles = memberAngles();
  const members = new THREE.Mesh(mergeWith(angles.map(a => [mg, mat4(new THREE.Vector3(), a * DEG)])), white);
  members.castShadow = members.receiveShadow = true; scene.add(members); out.casters.push(members);

  // ---- pin LEDs near both ends of each member
  const rA = R - SPEC.members.len / 2 + SPEC.ledInset, rB = R + SPEC.members.len / 2 - SPEC.ledInset;
  const yb = SPEC.beam.top;
  const housing = new THREE.CylinderGeometry(0.45 * IN, 0.5 * IN, 0.4 * IN, 12); housing.translate(0, (yb - 0.2) * IN, 0);
  const lens = new THREE.CircleGeometry(0.34 * IN, 12); lens.rotateX(Math.PI / 2); lens.translate(0, (yb - 0.41) * IN, 0);
  const hParts = [], lParts = [];
  for (const a of angles) for (const r of [rA, rB]) {
    const p = polar(r * IN, a);
    hParts.push([housing, mat4(p)]); lParts.push([lens, mat4(p)]);
    out.ledPositions.push(new THREE.Vector3(p.x, (yb - 0.5) * IN, p.z));
  }
  scene.add(new THREE.Mesh(mergeWith(hParts), stdMat({ color: 0x2b2722, roughness: 0.5, metalness: 0.5 })));
  const lensMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.82, 0.58).multiplyScalar(60) });
  scene.add(new THREE.Mesh(mergeWith(lParts), lensMat));
  // soft sparkle sprites so the pin lights read at any resolution
  const pg = new THREE.BufferGeometry().setFromPoints(out.ledPositions.map(p => p.clone().add(new THREE.Vector3(0, -0.006, 0))));
  const glowMat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 800 }, uSize: { value: 0.11 }, uMinPx: { value: 3.0 }, uColor: { value: new THREE.Color(1.0, 0.8, 0.55).multiplyScalar(q.ledGlow) } },
    vertexShader: `uniform float uScale; uniform float uSize; uniform float uMinPx; varying float vVis;
      void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vec4 mv = viewMatrix * wp; gl_Position = projectionMatrix * mv;
        vec3 toCam = cameraPosition - wp.xyz; float d = length(toCam);
        vVis = smoothstep(0.0, 0.22, (wp.y - cameraPosition.y) / d + 0.04);
        gl_PointSize = max(uMinPx, uSize * uScale / -mv.z); }`,
    fragmentShader: `uniform vec3 uColor; varying float vVis; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0;
        float a = exp(-d*d*9.0) + 0.25*exp(-d*d*2.5); if (d > 1.0) discard; gl_FragColor = vec4(uColor * a * (0.15 + 0.85*vVis), 1.0); }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false,
  });
  const glow = new THREE.Points(pg, glowMat); glow.frustumCulled = false; scene.add(glow); out.ledGlow = glowMat;
  setLEDs(out.ledPositions, 0xffd49a, q.ledCd, 48, 14);

  // ---- brick pavers (45-degree herringbone 4x8s)
  const bt = T.brickPavers(q.brickPx, SPEC.brickR * 2);
  const brickGeo = new THREE.CircleGeometry(SPEC.brickR * IN, 200); brickGeo.rotateX(-Math.PI / 2);
  const brickMat = groundMat({ map: bt.map, bumpMap: bt.bump, bumpScale: 2.0, roughness: 0.86 }, brickGeo);
  const bricks = new THREE.Mesh(brickGeo, brickMat); bricks.receiveShadow = true; scene.add(bricks);

  // joint bed under the stone ring
  const bed = new THREE.CircleGeometry((SPEC.stoneR + 0.25) * IN, 200); bed.rotateX(-Math.PI / 2); bed.translate(0, -0.45 * IN, 0);
  const bedMesh = new THREE.Mesh(bed, groundMat({ color: 0x5a5146, roughness: 0.95 }, bed)); bedMesh.receiveShadow = true; scene.add(bedMesh);

  // ---- 18" rubble-stone perimeter band: irregular fieldstones (Voronoi layout)
  const r = rng(5);
  const stoneTex = T.stoneSurface(1024, 13); stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping; stoneTex.repeat.set(1.6, 1.6);
  const parts = [];
  for (const poly of RUBBLE) {
    const s = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x * IN, y * IN)));
    const depth = 1.6 * IN;
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.35 * IN, bevelSize: 0.3 * IN, bevelSegments: 2, curveSegments: 4 });
    g.rotateX(-Math.PI / 2);
    g.translate(0, -depth - 0.35 * IN + (r() - 0.45) * 0.22 * IN, 0);
    const pick = r();
    const c = pick < 0.45 ? new THREE.Color().setHSL((28 + r() * 14) / 360, 0.16 + r() * 0.14, 0.30 + r() * 0.14)   // buff / tan
      : pick < 0.8 ? new THREE.Color().setHSL((205 + r() * 25) / 360, 0.05 + r() * 0.07, 0.30 + r() * 0.12)          // grey-blue
      : new THREE.Color().setHSL((14 + r() * 12) / 360, 0.22 + r() * 0.15, 0.24 + r() * 0.1);                         // rusty brown
    parts.push([tint(g, c)]);
  }
  const stoneGeo = mergeWith(parts);
  const stones = new THREE.Mesh(stoneGeo, groundMat({ map: stoneTex, vertexColors: true, roughness: 0.86, bumpMap: stoneTex, bumpScale: 2.0 }, stoneGeo));
  stones.receiveShadow = true; scene.add(stones);
  return out;
}
