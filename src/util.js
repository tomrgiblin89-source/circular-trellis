import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const IN = 0.0254;            // one inch in metres (scene units are metres)
export const FT = 12 * IN;
export const DEG = Math.PI / 180;

// Seeded RNG so the still render and the interactive view are identical
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Plan coordinates: angle measured counter-clockwise (seen from above) from +X.
// World mapping: x = r cos(a), z = -r sin(a)
export function polar(r, deg) {
  const a = deg * DEG;
  return new THREE.Vector3(r * Math.cos(a), 0, -r * Math.sin(a));
}

// rotation.y that turns local +X to point radially outward at plan angle `deg`
export function radialYaw(deg) { return deg * DEG; }

// Merge a list of [geometry, matrix] into one geometry
export function mergeWith(parts) {
  const geos = parts.map(([g, m]) => {
    const c = g.index ? g.toNonIndexed() : g.clone();
    if (m) c.applyMatrix4(m);
    // keep attribute sets consistent
    for (const name of Object.keys(c.attributes)) {
      if (!['position', 'normal', 'uv', 'color'].includes(name)) c.deleteAttribute(name);
    }
    if (!c.attributes.uv) {
      c.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2));
    }
    return c;
  });
  const hasColor = geos.some(g => g.attributes.color);
  if (hasColor) {
    for (const g of geos) {
      if (!g.attributes.color) {
        const arr = new Float32Array(g.attributes.position.count * 3).fill(1);
        g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
      }
    }
  }
  return mergeGeometries(geos, false);
}

export function mat4(pos, rotY = 0, rotX = 0, rotZ = 0, scale = 1) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, rotZ, 'YXZ'));
  const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : scale;
  m.compose(pos, q, s);
  return m;
}

// Paint a vertex colour onto every vertex of a geometry
export function tint(geo, color) {
  const c = new THREE.Color(color);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
  return geo;
}

// Scale the uv attribute of a geometry (for world-scale texture tiling)
export function scaleUV(geo, su, sv) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return geo;
}

// Box helper in inches -> metres, centred
export function boxIn(w, h, d) { return new THREE.BoxGeometry(w * IN, h * IN, d * IN); }
