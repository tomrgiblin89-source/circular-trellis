import * as THREE from 'three';
import { IN, rng } from './util.js';
import * as T from './textures.js';

const NOISE = `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1.0,0.0)), u.x), mix(h21(i+vec2(0.0,1.0)), h21(i+vec2(1.0,1.0)), u.x), u.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a*vnoise(p); p = p*2.03 + 1.7; a *= 0.5; } return s; }
`;

function flameMaterial(seed, intensity) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSeed: { value: seed }, uIntensity: { value: intensity } },
    vertexShader: `varying vec2 vUv;
      void main(){
        vUv = uv;
        vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vec3 right = normalize(cross(up, vec3(0.0, 0.0, 1.0)));
        float sx = length(modelMatrix[0].xyz), sy = length(modelMatrix[1].xyz);
        vec3 p = c.xyz + right * position.x * sx + up * position.y * sy;
        gl_Position = projectionMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform float uTime; uniform float uSeed; uniform float uIntensity; varying vec2 vUv;
      ${NOISE}
      void main(){
        float t = uTime + uSeed * 13.7;
        vec2 uv = vUv;
        vec2 q = vec2(uv.x * 2.0, uv.y * 1.6 - t * 1.25);
        float w1 = fbm(q + vec2(uSeed * 3.1, 0.0));
        float x = (uv.x - 0.5) * 2.0 + (w1 - 0.5) * 1.0 * pow(uv.y, 1.15);
        float y = uv.y;
        float width = mix(0.78, 0.10, y);
        float shape = exp(-pow(x / width, 2.0) * 2.3);
        float vert = smoothstep(0.0, 0.07, y) * pow(1.0 - y, 1.2);
        float n = fbm(vec2(x * 1.7 + uSeed * 2.0, y * 3.2 - t * 2.3));
        float dens = shape * vert * 1.9 - (n * 0.8 + 0.1) * mix(0.08, 1.0, y * y);
        dens = clamp(dens, 0.0, 1.0);
        vec3 c1 = vec3(0.55, 0.05, 0.0), c2 = vec3(1.0, 0.30, 0.03), c3 = vec3(1.0, 0.52, 0.10), c4 = vec3(1.0, 0.74, 0.34);
        vec3 col = mix(c1, c2, smoothstep(0.0, 0.28, dens));
        col = mix(col, c3, smoothstep(0.28, 0.6, dens));
        col = mix(col, c4, smoothstep(0.62, 0.98, dens));
        float a = smoothstep(0.0, 0.22, dens);
        gl_FragColor = vec4(col * a * (0.35 + dens) * uIntensity, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
  });
}

export function buildFire(scene, center, q) {
  const r = rng(99);
  const grp = new THREE.Group(); grp.position.copy(center); scene.add(grp);
  const mats = [];
  const plane = new THREE.PlaneGeometry(1, 1); plane.translate(0, 0.5, 0);
  const flames = [
    // [x, z, base y, width, height]  (inches)
    [0, 0, 9.0, 16, 38], [-6.0, 1.5, 9.5, 11, 28], [6.0, -1.0, 9.5, 12, 31], [1.5, 5.0, 10, 10, 22], [-1.5, -5.0, 10, 10, 25],
    [0, 0, 9.0, 27, 14], [-4.0, 4.0, 10.5, 8, 18], [4.5, -4.0, 10.5, 8, 20], [-1.0, 0.5, 10, 8, 44],
  ];
  flames.forEach(([x, z, y, w, h], i) => {
    const m = flameMaterial(r() * 10 + i, q.flame * (i === 5 ? 0.55 : 1.0));
    const mesh = new THREE.Mesh(plane, m);
    mesh.position.set(x * IN, y * IN, z * IN); mesh.scale.set(w * IN, h * IN, 1);
    mesh.renderOrder = 10; mesh.frustumCulled = false;
    grp.add(mesh); mats.push(m);
  });
  // glow in the air around the fire
  const gtex = T.radialSprite(256, [[0, 'rgba(255,150,60,1)'], [0.25, 'rgba(255,110,40,0.45)'], [1, 'rgba(255,90,30,0)']]);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: gtex, color: new THREE.Color(1, 1, 1).multiplyScalar(q.fireHalo), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  glow.position.set(0, 22 * IN, 0); glow.scale.set(1.9, 1.9, 1); glow.renderOrder = 11; grp.add(glow);

  // sparks
  const N = 70; const pos = new Float32Array(N * 3); const seeds = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = (r() - 0.5) * 0.25; pos[i * 3 + 1] = 0.3 + r() * 1.3; pos[i * 3 + 2] = (r() - 0.5) * 0.25; seeds[i] = r(); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  const sparkMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 800 }, uAnim: { value: q.animate ? 1 : 0 } },
    vertexShader: `attribute float seed; uniform float uTime; uniform float uScale; uniform float uAnim; varying float vA;
      void main(){ vec3 p = position;
        float life = fract(seed * 7.3 + uTime * (0.25 + seed * 0.35) * uAnim);
        if (uAnim > 0.5) { p.y = 0.3 + life * 1.6; p.x += sin(seed * 40.0 + uTime * 2.0) * 0.08 * life; p.z += cos(seed * 30.0 + uTime * 1.7) * 0.08 * life; }
        else { life = (p.y - 0.3) / 1.6; }
        vA = (1.0 - life) * step(0.45, fract(seed * 13.1));
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = max(1.5, 0.012 * uScale / -mv.z); }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
      gl_FragColor = vec4(vec3(1.0, 0.55, 0.18) * 6.0 * vA * (1.0 - d), 1.0); }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false,
  });
  const sparks = new THREE.Points(sg, sparkMat); sparks.frustumCulled = false; grp.add(sparks);

  // the fire's light
  const light = new THREE.PointLight(0xff8a3c, q.fireCd * 0.85, 7, 2);
  light.position.set(center.x, 27 * IN, center.z);
  light.castShadow = true;
  light.shadow.mapSize.set(q.fireShadow, q.fireShadow);
  light.shadow.camera.near = 0.05; light.shadow.camera.far = 25;
  light.shadow.bias = -0.004; light.shadow.normalBias = 0.02; light.shadow.radius = q.shadowSoft;
  scene.add(light);
  // a second, unshadowed warm fill from higher in the flames
  const fill = new THREE.PointLight(0xff9a4a, q.fireCd * 0.3, 7, 2);
  fill.position.set(center.x, 42 * IN, center.z); scene.add(fill);

  const base = q.fireCd;
  return {
    light, mats, sparkMat,
    update(t) {
      for (const m of mats) m.uniforms.uTime.value = t;
      sparkMat.uniforms.uTime.value = t;
      if (q.animate) {
        const f = 0.86 + 0.08 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 15.7 + 1.3) + 0.04 * Math.sin(t * 23.3 + 2.1);
        light.intensity = base * 0.85 * f; fill.intensity = base * 0.3 * f;
        light.position.x = center.x + Math.sin(t * 7.3) * 0.015; light.position.z = center.z + Math.cos(t * 6.1) * 0.015;
      }
    },
    setScale(s) { sparkMat.uniforms.uScale.value = s; },
  };
}
