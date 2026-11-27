import * as THREE from 'three';
import { rng } from './util.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h || w;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}

function tex(c, { srgb = true, repeat = null, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

// ---- small value-noise for per-pixel work ----
function makeNoise(seed) {
  const r = rng(seed);
  const p = new Uint8Array(512);
  const perm = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const v = new Float32Array(256); for (let i = 0; i < 256; i++) v[i] = r();
  const fade = t => t * t * (3 - 2 * t);
  return function noise(x, y, wrap = 256) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const X0 = ((xi % wrap) + wrap) % wrap, Y0 = ((yi % wrap) + wrap) % wrap;
    const X1 = (X0 + 1) % wrap, Y1 = (Y0 + 1) % wrap;
    const a = v[p[(p[X0 & 255] + Y0) & 511] & 255], b = v[p[(p[X1 & 255] + Y0) & 511] & 255];
    const c = v[p[(p[X0 & 255] + Y1) & 511] & 255], d = v[p[(p[X1 & 255] + Y1) & 511] & 255];
    const u = fade(xf), w = fade(yf);
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  };
}
function fbm(noise, x, y, oct = 4, wrap = 256) {
  let s = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) { s += amp * noise(x * f, y * f, wrap * f); norm += amp; amp *= 0.5; f *= 2; }
  return s / norm;
}

function grain(ctx, w, h, amount, seed) {
  const img = ctx.getImageData(0, 0, w, h); const d = img.data; const r = rng(seed);
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;

// ---------------------------------------------------------------------------
// 4x8 brick pavers, 45-degree herringbone, covering a square of `spanIn` inches
export const BROWN_BRICK = [[24, 36, 33], [20, 32, 29], [28, 28, 37], [16, 30, 26], [30, 24, 41], [22, 38, 24], [26, 20, 32], [18, 26, 35]];
export function brickPavers(px, spanIn, seed = 7, palette = BROWN_BRICK) {
  const [c, g] = canvas(px); const [cb, gb] = canvas(px);
  const ppi = px / spanIn; const u = 4 * ppi;      // 4" unit in px
  const joint = Math.max(1.2, 0.16 * ppi);
  const r = rng(seed);
  g.fillStyle = '#5b5247'; g.fillRect(0, 0, px, px);           // polymeric sand joints
  gb.fillStyle = '#000'; gb.fillRect(0, 0, px, px);
  g.save(); gb.save();
  g.translate(px / 2, px / 2); gb.translate(px / 2, px / 2);
  g.rotate(Math.PI / 4); gb.rotate(Math.PI / 4);
  const reach = Math.ceil((spanIn * 0.75) / 4) + 4;
  const drawBrick = (x, y, w, h) => {
    const X = x * u + joint / 2, Y = y * u + joint / 2, W = w * u - joint, H = h * u - joint;
    const [hh, ss, ll] = palette[Math.floor(r() * palette.length)];
    const L = ll + (r() - 0.5) * 6, S = ss * 0.85 + (r() - 0.5) * 6, Hh = hh + (r() - 0.5) * 4;
    const grd = (w > h) ? g.createLinearGradient(X, 0, X + W, 0) : g.createLinearGradient(0, Y, 0, Y + H);
    const flash = r() < 0.25 ? 5 + r() * 6 : 0;   // darker "flashed" brick end
    grd.addColorStop(0, hsl(Hh, S, L - (r() < 0.5 ? flash : 0)));
    grd.addColorStop(0.5, hsl(Hh, S, L));
    grd.addColorStop(1, hsl(Hh, S, L - (r() < 0.5 ? flash : 0)));
    g.fillStyle = grd; g.fillRect(X, Y, W, H);
    // chamfered edge for the bump map
    gb.fillStyle = '#7a7a7a'; gb.fillRect(X, Y, W, H);
    const ch = Math.max(1, 0.22 * ppi);
    gb.fillStyle = `rgb(${215 + r() * 40 | 0},${215 + r() * 40 | 0},${215 + r() * 40 | 0})`;
    gb.fillRect(X + ch, Y + ch, W - 2 * ch, H - 2 * ch);
  };
  for (let k = -2 * reach; k <= 2 * reach; k++) {
    for (let m = -reach; m <= reach; m++) {
      const x = k + 2 * m, y = k - 2 * m;
      if (Math.abs(x) > 2 * reach || Math.abs(y) > 2 * reach) continue;
      drawBrick(x, y, 2, 1);        // horizontal
      drawBrick(x, y + 1, 1, 2);    // vertical
    }
  }
  g.restore(); gb.restore();
  grain(g, px, px, 22, seed + 1);
  grain(gb, px, px, 30, seed + 2);
  const map = tex(c); const bump = tex(cb, { srgb: false });
  return { map, bump };
}

// Generic stone surface noise (bluestone ring, firepit cap)
export function stoneSurface(px = 1024, seed = 11) {
  const [c, g] = canvas(px); const n = makeNoise(seed);
  const img = g.createImageData(px, px); const d = img.data; const r = rng(seed + 3);
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const f = fbm(n, x / 64, y / 64, 5, 1024 / 64);
    const s = r() * 0.12;
    const v = 150 + (f - 0.5) * 120 + (s - 0.06) * 255;
    const i = (y * px + x) * 4;
    d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return tex(c, { srgb: true });
}

// Stacked ledgestone veneer, tiles seamlessly; returns {map,bump}. Tile = 48" x 48"
export function ledgestone(px = 1024, seed = 21, warm = true) {
  const [c, g] = canvas(px); const [cb, gb] = canvas(px); const r = rng(seed);
  const ppi = px / 48;
  g.fillStyle = '#2a2622'; g.fillRect(0, 0, px, px);
  gb.fillStyle = '#000'; gb.fillRect(0, 0, px, px);
  let y = 0;
  const rows = [];
  while (y < 48) { let h = 1.6 + r() * 2.6; if (48 - (y + h) < 1.6) h = 48 - y; rows.push([y, h]); y += h; }
  for (const [ry, rh] of rows) {
    let x = r() * 48; const x0 = x;
    while (x < x0 + 48) {
      let w = 5 + r() * 16; if (x + w > x0 + 48) w = x0 + 48 - x;
      const hue = warm ? 28 + r() * 16 : 210 + r() * 20;
      const sat = warm ? 10 + r() * 16 : 4 + r() * 8;
      const lit = 38 + r() * 30;
      const inset = 0.22 + r() * 0.2;
      for (const off of [0, -48]) {
        const X = (x + off) * ppi, Y = ry * ppi, W = w * ppi, H = rh * ppi;
        const grd = g.createLinearGradient(0, Y, 0, Y + H);
        grd.addColorStop(0, hsl(hue, sat, lit + 6)); grd.addColorStop(1, hsl(hue, sat, lit - 8));
        g.fillStyle = grd;
        g.fillRect(X + inset * ppi, Y + inset * ppi, W - 2 * inset * ppi, H - 2 * inset * ppi);
        const b = 120 + r() * 120 | 0;
        gb.fillStyle = `rgb(${b},${b},${b})`;
        gb.fillRect(X + inset * ppi, Y + inset * ppi, W - 2 * inset * ppi, H - 2 * inset * ppi);
      }
      x += w;
    }
  }
  grain(g, px, px, 34, seed + 5); grain(gb, px, px, 60, seed + 6);
  const map = tex(c, { repeat: [1, 1] }); const bump = tex(cb, { srgb: false, repeat: [1, 1] });
  return { map, bump };
}

// Lawn: top-down grass strokes, tiles seamlessly. Tile = 1 m
export function lawn(px = 1024, seed = 31) {
  const [c, g] = canvas(px); const r = rng(seed);
  g.fillStyle = '#1f3315'; g.fillRect(0, 0, px, px);
  g.lineCap = 'round';
  for (let i = 0; i < 60000; i++) {
    const x = r() * px, y = r() * px, len = 4 + r() * 12, a = r() * Math.PI * 2;
    const l = 14 + r() * 22, h = 80 + r() * 30, s = 35 + r() * 30;
    g.strokeStyle = hsl(h, s, l); g.lineWidth = 0.7 + r() * 1.3;
    for (const ox of [0, -px, px]) for (const oy of [0, -px, px]) {
      const X = x + ox, Y = y + oy;
      if (X < -20 || X > px + 20 || Y < -20 || Y > px + 20) continue;
      g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * len, Y + Math.sin(a) * len); g.stroke();
    }
  }
  grain(g, px, px, 14, seed + 1);
  return tex(c, { repeat: [1, 1] });
}

export function bark(px = 256, seed = 41) {
  const [c, g] = canvas(px, px * 2); const r = rng(seed);
  g.fillStyle = '#3a332c'; g.fillRect(0, 0, px, px * 2);
  for (let i = 0; i < 900; i++) {
    const x = r() * px, y = r() * px * 2, h = 20 + r() * 120;
    g.fillStyle = r() < 0.5 ? `rgba(20,16,12,${0.3 + r() * 0.5})` : `rgba(110,100,88,${0.15 + r() * 0.3})`;
    g.fillRect(x, y, 1 + r() * 4, h); g.fillRect(x - px, y, 1 + r() * 4, h);
  }
  grain(g, px, px * 2, 30, seed);
  return tex(c, { repeat: [2, 2] });
}

// Leaf cluster card with alpha. kind: 'oak' | 'maple' | 'shrub' | 'needle'
export function leafCard(px = 512, seed = 51, kind = 'oak') {
  const [c, g] = canvas(px); const r = rng(seed);
  g.clearRect(0, 0, px, px);
  const cx = px / 2, cy = px / 2;
  if (kind === 'needle') {
    g.lineCap = 'round';
    for (let b = 0; b < 7; b++) {
      const a0 = -Math.PI / 2 + (r() - 0.5) * 2.4; const len = px * (0.3 + r() * 0.18);
      const x0 = cx + (r() - 0.5) * px * 0.2, y0 = cy + px * 0.25;
      const x1 = x0 + Math.cos(a0) * len, y1 = y0 + Math.sin(a0) * len;
      g.strokeStyle = '#2b2a1c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      for (let i = 0; i < 140; i++) {
        const t = r(); const px0 = x0 + (x1 - x0) * t, py0 = y0 + (y1 - y0) * t;
        const side = r() < 0.5 ? -1 : 1; const na = a0 + side * (0.7 + r() * 0.5); const nl = px * (0.03 + r() * 0.05) * (1.2 - t * 0.6);
        g.strokeStyle = hsl(150 + r() * 25, 30 + r() * 20, 14 + r() * 16); g.lineWidth = 1.2 + r() * 1.4;
        g.beginPath(); g.moveTo(px0, py0); g.lineTo(px0 + Math.cos(na) * nl, py0 + Math.sin(na) * nl); g.stroke();
      }
    }
  } else {
    const count = kind === 'shrub' ? 70 : kind === 'broad' ? 16 : 38;
    const sz = kind === 'shrub' ? 0.07 : kind === 'broad' ? 0.2 : 0.13;
    // twigs
    g.strokeStyle = '#2e2419'; g.lineWidth = 2.2;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(cx, cy + px * 0.3); g.lineTo(cx + (r() - 0.5) * px * 0.7, cy + (r() - 0.5) * px * 0.7); g.stroke(); }
    for (let i = 0; i < count; i++) {
      const ang = r() * Math.PI * 2, rad = Math.sqrt(r()) * px * 0.38;
      const x = cx + Math.cos(ang) * rad, y = cy + Math.sin(ang) * rad;
      const L = px * sz * (0.7 + r() * 0.6); const W = L * (kind === 'maple' ? 0.9 : 0.52);
      g.save(); g.translate(x, y); g.rotate(r() * Math.PI * 2);
      const hue = 85 + r() * 40, sat = 30 + r() * 30, lit = 18 + r() * 22;
      const grd = g.createLinearGradient(-W, 0, W, 0);
      grd.addColorStop(0, hsl(hue, sat, lit - 6)); grd.addColorStop(0.5, hsl(hue, sat, lit + 4)); grd.addColorStop(1, hsl(hue, sat, lit - 8));
      g.fillStyle = grd;
      g.beginPath();
      if (kind === 'maple') {
        for (let k = 0; k <= 10; k++) { const t = k / 10 * Math.PI * 2; const rr = L * (0.55 + 0.45 * Math.abs(Math.cos(t * 2.5))); g.lineTo(Math.cos(t) * rr * 0.9, Math.sin(t) * rr); }
      } else {
        g.moveTo(0, -L); g.quadraticCurveTo(W, -L * 0.2, 0, L); g.quadraticCurveTo(-W, -L * 0.2, 0, -L);
      }
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -L * 0.9); g.lineTo(0, L * 0.9); g.stroke();
      g.restore();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

export function granite(px = 1024, seed = 61) {
  const [c, g] = canvas(px); const r = rng(seed); const n = makeNoise(seed);
  const img = g.createImageData(px, px); const d = img.data;
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const f = fbm(n, x / 90, y / 90, 3, 1024 / 90);
    let v = 26 + (f - 0.5) * 14; const q = r();
    if (q > 0.985) v = 120 + r() * 90; else if (q > 0.95) v = 60 + r() * 30; else if (q < 0.06) v = 10;
    const i = (y * px + x) * 4; d[i] = v; d[i + 1] = v; d[i + 2] = v * 1.04; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return tex(c, { repeat: [1, 1] });
}

export function teak(px = 512, seed = 71) {
  const [c, g] = canvas(px); const r = rng(seed); const n = makeNoise(seed);
  const img = g.createImageData(px, px); const d = img.data;
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const w = fbm(n, x / 200, y / 12, 3, 512 / 12);
    const grainLine = 0.5 + 0.5 * Math.sin((y / px) * 90 + w * 9);
    const v = 0.8 + 0.2 * grainLine;
    const i = (y * px + x) * 4; d[i] = 140 * v; d[i + 1] = 92 * v; d[i + 2] = 56 * v; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  grain(g, px, px, 10, seed);
  return tex(c, { repeat: [1, 1] });
}

// charred log: map (dark) + emissive cracks
export function emberLog(px = 512, seed = 81) {
  const [c, g] = canvas(px); const [ce, ge] = canvas(px); const r = rng(seed); const n = makeNoise(seed);
  const img = g.createImageData(px, px); const imgE = ge.createImageData(px, px);
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const f = fbm(n, x / 40, y / 40, 4, 512 / 40);
    const crack = Math.abs(f - 0.5);
    const i = (y * px + x) * 4;
    const glow = Math.max(0, 1 - crack / 0.05);
    const char = 14 + f * 30;
    img.data[i] = char + 10; img.data[i + 1] = char; img.data[i + 2] = char * 0.8; img.data[i + 3] = 255;
    const e = Math.pow(glow, 1.5) * (0.5 + 0.5 * fbm(n, x / 13 + 50, y / 13, 2, 512 / 13));
    imgE.data[i] = 255 * e; imgE.data[i + 1] = 110 * e; imgE.data[i + 2] = 25 * e; imgE.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); ge.putImageData(imgE, 0, 0);
  return { map: tex(c, { repeat: [1, 1] }), emissive: tex(ce, { repeat: [1, 1] }) };
}

export function mulch(px = 512, seed = 91) {
  const [c, g] = canvas(px); const r = rng(seed);
  g.fillStyle = '#24170f'; g.fillRect(0, 0, px, px);
  for (let i = 0; i < 9000; i++) {
    const x = r() * px, y = r() * px; g.fillStyle = hsl(20 + r() * 14, 30 + r() * 25, 8 + r() * 16);
    g.save(); g.translate(x, y); g.rotate(r() * 6.3); g.fillRect(-4, -1.2, 4 + r() * 9, 1.5 + r() * 2.5); g.restore();
  }
  return tex(c, { repeat: [1, 1] });
}

export function brushed(px = 512, seed = 101) {
  const [c, g] = canvas(px, 64); const r = rng(seed);
  g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, px, 64);
  for (let i = 0; i < 1400; i++) {
    const v = r() < 0.5 ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${0.03 + r() * 0.06})`;
    g.fillRect(r() * px, r() * 64, 30 + r() * 200, 1);
  }
  return tex(c, { srgb: false, repeat: [1, 1] });
}

export function woven(px = 256) {
  const [c, g] = canvas(px);
  g.fillStyle = '#3b3329'; g.fillRect(0, 0, px, px);
  const s = px / 16;
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
    const over = (i + j) % 2 === 0;
    g.fillStyle = over ? '#b8ab94' : '#9d9079';
    if (over) g.fillRect(i * s + 1, j * s + s * 0.15, s - 2, s * 0.7); else g.fillRect(i * s + s * 0.15, j * s + 1, s * 0.7, s - 2);
  }
  return tex(c, { repeat: [1, 1] });
}

// soft radial sprite (glows)
export function radialSprite(px = 256, stops = [[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]) {
  const [c, g] = canvas(px);
  const grd = g.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2);
  for (const [o, col] of stops) grd.addColorStop(o, col);
  g.fillStyle = grd; g.fillRect(0, 0, px, px);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Tileable 90-degree herringbone (64" x 64" tile) for the sidewalks; rotate in UV for 45 degrees
export function brickTile(px = 1024, seed = 9, palette = BROWN_BRICK) {
  const [c, g] = canvas(px); const [cb, gb] = canvas(px); const r = rng(seed);
  const T = 64, ppi = px / T, u = 4 * ppi, joint = Math.max(1.2, 0.16 * ppi);
  g.fillStyle = '#4e463c'; g.fillRect(0, 0, px, px); gb.fillStyle = '#000'; gb.fillRect(0, 0, px, px);
  const drawBrick = (x, y, w, h) => {
    const [hh, ss, ll] = palette[Math.floor(r() * palette.length)];
    const L = ll + (r() - 0.5) * 6, S = ss + (r() - 0.5) * 6, Hh = hh + (r() - 0.5) * 4;
    const b = 215 + r() * 40 | 0;
    for (const ox of [-px, 0, px]) for (const oy of [-px, 0, px]) {
      const X = x * u + joint / 2 + ox, Y = y * u + joint / 2 + oy, W = w * u - joint, H = h * u - joint;
      if (X > px || Y > px || X + W < 0 || Y + H < 0) continue;
      g.fillStyle = `hsl(${Hh},${S}%,${L}%)`; g.fillRect(X, Y, W, H);
      gb.fillStyle = '#7a7a7a'; gb.fillRect(X, Y, W, H);
      const ch = Math.max(1, 0.22 * ppi); gb.fillStyle = `rgb(${b},${b},${b})`; gb.fillRect(X + ch, Y + ch, W - 2 * ch, H - 2 * ch);
    }
  };
  const n = T / 4;   // 16 units across the tile
  for (let k = -n; k <= 2 * n; k++) for (let m = -n; m <= n; m++) {
    const x = k + 2 * m, y = k - 2 * m;
    if (x < -2 || x > n + 1 || y < -2 || y > n + 1) continue;
    // keep one copy of each lattice brick inside the tile (wrap handles the rest)
    const wx = ((x % n) + n) % n, wy = ((y % n) + n) % n;
    if (wx !== x || wy !== y) continue;
    drawBrick(x, y, 2, 1); drawBrick(x, y + 1, 1, 2);
  }
  grain(g, px, px, 20, seed + 1); grain(gb, px, px, 26, seed + 2);
  const map = tex(c, { repeat: [1, 1] }); const bump = tex(cb, { srgb: false, repeat: [1, 1] });
  return { map, bump };
}

// pine straw / leaf litter forest floor, tiles seamlessly (tile ~1.2 m)
export function pineStraw(px = 1024, seed = 37) {
  const [c, g] = canvas(px); const r = rng(seed);
  g.fillStyle = '#2a1a10'; g.fillRect(0, 0, px, px);
  g.lineCap = 'round';
  for (let i = 0; i < 26000; i++) {
    const x = r() * px, y = r() * px, len = 18 + r() * 60, a = r() * Math.PI * 2;
    g.strokeStyle = `hsl(${18 + r() * 16},${35 + r() * 30}%,${12 + r() * 22}%)`; g.lineWidth = 0.8 + r() * 1.2;
    for (const ox of [0, -px, px]) for (const oy of [0, -px, px]) {
      const X = x + ox, Y = y + oy; if (X < -80 || X > px + 80 || Y < -80 || Y > px + 80) continue;
      g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * len, Y + Math.sin(a) * len); g.stroke();
    }
  }
  for (let i = 0; i < 700; i++) {   // fallen leaves
    const x = r() * px, y = r() * px; g.save(); g.translate(x, y); g.rotate(r() * 6.3);
    g.fillStyle = `hsl(${20 + r() * 20},${30 + r() * 30}%,${10 + r() * 14}%)`; g.beginPath(); g.ellipse(0, 0, 6 + r() * 10, 3 + r() * 5, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
  grain(g, px, px, 16, seed + 1);
  return tex(c, { repeat: [1, 1] });
}

// white blossom cluster (tinted per instance): azalea flowers
export function blossomCard(px = 256, seed = 57) {
  const [c, g] = canvas(px); const r = rng(seed); g.clearRect(0, 0, px, px);
  for (let i = 0; i < 9; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * px * 0.3; const cx = px / 2 + Math.cos(a) * d, cy = px / 2 + Math.sin(a) * d;
    const R = px * (0.09 + r() * 0.04); const rot = r() * 6.3;
    for (let k = 0; k < 5; k++) {
      const t = rot + k * Math.PI * 2 / 5; g.save(); g.translate(cx + Math.cos(t) * R * 0.55, cy + Math.sin(t) * R * 0.55); g.rotate(t);
      const lit = 82 + r() * 14; g.fillStyle = `hsl(0,0%,${lit}%)`; g.beginPath(); g.ellipse(0, 0, R * 0.62, R * 0.44, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
    g.fillStyle = 'hsl(0,0%,55%)'; g.beginPath(); g.arc(cx, cy, R * 0.18, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}

// hydrangea head surface: many small 4-petal florets, white (tinted per instance)
export function florets(px = 256, seed = 59) {
  const [c, g] = canvas(px); const r = rng(seed);
  g.fillStyle = 'hsl(0,0%,55%)'; g.fillRect(0, 0, px, px);
  for (let i = 0; i < 260; i++) {
    const x = r() * px, y = r() * px, R = 5 + r() * 6, rot = r() * 6.3;
    for (let k = 0; k < 4; k++) {
      const t = rot + k * Math.PI / 2;
      for (const ox of [0, -px, px]) for (const oy of [0, -px, px]) {
        g.save(); g.translate(x + ox + Math.cos(t) * R * 0.5, y + oy + Math.sin(t) * R * 0.5); g.rotate(t);
        g.fillStyle = `hsl(0,0%,${80 + r() * 18}%)`; g.beginPath(); g.ellipse(0, 0, R * 0.55, R * 0.4, 0, 0, Math.PI * 2); g.fill(); g.restore();
      }
    }
  }
  return tex(c, { repeat: [2, 1] });
}

// a single fern frond (long card, alpha), tinted per instance
export function fernFrond(w = 128, h = 512, seed = 61) {
  const [c, g] = canvas(w, h); const r = rng(seed); g.clearRect(0, 0, w, h);
  const cx = w / 2;
  g.strokeStyle = '#4a5a2a'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(cx, h); g.quadraticCurveTo(cx + 4, h * 0.5, cx, 6); g.stroke();
  for (let y = h - 30; y > 10; y -= 9) {
    const t = 1 - y / h;                       // 0 at base, 1 at tip
    const L = (w * 0.46) * Math.sin(Math.min(1, (1 - t) * 1.25) * Math.PI * 0.62) * (t < 0.08 ? t / 0.08 : 1);
    for (const sd of [-1, 1]) {
      g.save(); g.translate(cx, y); g.rotate(sd * (1.25 - t * 0.35));
      g.fillStyle = `hsl(${92 + r() * 18},${40 + r() * 20}%,${30 + r() * 14}%)`;
      g.beginPath(); g.ellipse(0, -L / 2, 3.6, L / 2, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
