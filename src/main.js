import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { IN, DEG, polar } from './util.js';
import { SPEC } from './config.js';
import { buildStructure } from './structure.js';
import { enableGroundBake } from './led.js';
import { buildFurniture, buildCounter, buildFirepitStructure } from './furniture.js';
import { buildFire } from './fire.js';
import { buildLandscape, buildSky } from './landscape.js';
import { buildGarden, buildPlanting, pavedDistance } from './garden.js';

const params = new URLSearchParams(location.search);
const STILL = params.get('still');
const LIGHT = {
  ledCd: +(params.get('led') || 11), ledGlow: 3.0, upCd: +(params.get('up') || 9), flame: +(params.get('fl') || 1.0), fireCd: +(params.get('fire') || 22), fireHalo: +(params.get('halo') || 0.16), emberGlow: 2.2,
  skyGain: +(params.get('sky') || 5.0), moon: +(params.get('moon') || 2.6), envGain: +(params.get('env') || 1.6),
  exposure: +(params.get('exp') || 0.5), bloom: [+(params.get('bs') || 0.4), +(params.get('br') || 0.35), +(params.get('bt') || 2.5)],
};
const Q = STILL
  ? { ...LIGHT, brickPx: 4096, stonePx: 1024, lawnPx: 1024, walkPx: 1024, fireShadow: 2048, moonShadow: 4096, shadowSoft: 7, treeDensity: 75, farTrees: 90, forestStep: 5.8, shrubTries: 40000, plantReach: 112, shrubDensity: 520, shrubShadows: true, animate: false }
  : { ...LIGHT, brickPx: 2048, stonePx: 512, lawnPx: 512, walkPx: 512, fireShadow: 1024, moonShadow: 2048, shadowSoft: 3, treeDensity: 30, farTrees: 50, forestStep: 6.4, shrubTries: 40000, plantReach: 100, shrubDensity: 300, shrubShadows: false, animate: true };

// plan angle of the column bay the eye-level view looks through
const HERO_AZ = +(params.get('az') || 310);
const B_DEG = SPEC.walks.B.deg;
const alongB = (x, y) => { const a = B_DEG * DEG; return new THREE.Vector3((x * Math.cos(a) - y * Math.sin(a)) * IN, 0, -(x * Math.sin(a) + y * Math.cos(a)) * IN); };
const grillMid = () => polar(SPEC.counter.rIn * IN, SPEC.counter.startDeg + SPEC.counter.spanDeg / 2);
export const VIEWS = {
  hero: { pos: () => alongB(+(params.get('hx') || 433), +(params.get('hy') || -10)).setY(+(params.get('ch') || 1.7)), target: () => new THREE.Vector3(0, +(params.get('ty') || 1.38), 0), fov: +(params.get('fov') || 36) },
  walk: { pos: () => alongB(SPEC.stoneR + SPEC.walks.B.len + 150, +(params.get('wy') || 0)).setY(+(params.get('wh') || 2.9)), target: () => new THREE.Vector3(0, 1.1, 0), fov: +(params.get('wfov') || 31) },
  overview: { pos: () => polar(+(params.get('od') || 18.5), +(params.get('oaz') || 284)).setY(+(params.get('oh') || 10)), target: () => polar(+(params.get('otd') || 2.5), +(params.get('ota') || 250)).setY(0), fov: +(params.get('ofov') || 46) },
  plan: { pos: () => polar(4.0, 280).add(polar(0.01, HERO_AZ)).setY(44), target: () => polar(4.0, 280), fov: 40 },
  fireside: { pos: () => polar(SPEC.firepit.r * IN, SPEC.firepit.deg).add(polar(1.5, 272)).setY(1.05), target: () => grillMid().setY(1.0), fov: 62 },
};

function dirFrom(azDeg, elDeg) { const az = azDeg * DEG, el = elDeg * DEG; return new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), -Math.cos(el) * Math.sin(az)); }
// the visible moon sits low in the gap between the trees; its light is taken from a little higher so the yard reads
// keep the same horizontal coverage as the 3:2 design frame on tall (phone) screens
function fitFov(fov, aspect) {
  if (aspect >= 1.4) return fov;
  const h = 2 * Math.atan(Math.tan(fov * DEG / 2) * 1.5);
  return Math.min(76, 2 * Math.atan(Math.tan(h / 2) / aspect) / DEG);
}
function moonDirection() { return dirFrom(+(params.get('maz') || 140), +(params.get('mel') || 12)); }
function moonLightDirection() { return dirFrom(+(params.get('laz') || 150), +(params.get('lel') || 28)); }

function buildEnv(renderer, moonDir) {
  const env = new THREE.Scene();
  buildSky(env, moonDir, { skyGain: Q.skyGain * 1.4 });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.004, 0.006, 0.003) }));
  ground.position.y = -1.2; env.add(ground);
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.8, 0.55).multiplyScalar(0.6) });
  for (const r of [(SPEC.colR - SPEC.members.len / 2 + SPEC.ledInset) * IN, (SPEC.colR + SPEC.members.len / 2 - SPEC.ledInset) * IN]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 6, 64).rotateX(Math.PI / 2), ringMat); t.position.y = 1.4; env.add(t); }
  const fire = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.45, 0.12).multiplyScalar(3) }));
  fire.position.copy(polar(SPEC.firepit.r * IN, SPEC.firepit.deg)).setY(-0.6); env.add(fire);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(env, 0, 0.1, 1000);
  pm.dispose();
  return rt.texture;
}

const VignetteShader = {
  uniforms: { tDiffuse: { value: null }, uAmt: { value: 0.55 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uAmt; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - 0.5; d.x *= 1.25; float v = smoothstep(0.85, 0.2, length(d)); c.rgb *= mix(1.0, v, uAmt); gl_FragColor = c; }`,
};

export function start() {
  const W = +(params.get('w') || 1800), H = +(params.get('h') || 1200), SS = +(params.get('ss') || 1);
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: !!STILL, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = Q.exposure;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  const holder = document.getElementById('app');
  holder.appendChild(renderer.domElement);
  if (STILL) { renderer.setPixelRatio(1); renderer.setSize(W * SS, H * SS, false); renderer.domElement.style.width = '100%'; }
  else { renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); renderer.setSize(holder.clientWidth, holder.clientHeight); }

  enableGroundBake(!STILL);
  const scene = new THREE.Scene();
  const moonDir = moonDirection();
  scene.fog = new THREE.FogExp2(new THREE.Color(0.012, 0.020, 0.042).multiplyScalar(Q.skyGain * 0.9), 0.014);
  scene.environment = buildEnv(renderer, moonDir);
  scene.environmentIntensity = Q.envGain;
  buildSky(scene, moonDir, Q);

  const struct = buildStructure(scene, Q);
  const furn = buildFurniture(scene, Q);
  const counter = buildCounter(scene, Q);
  const pit = buildFirepitStructure(scene, Q);
  const fire = buildFire(scene, pit.center, Q);
  const garden = buildGarden(scene, Q);
  // keep sightlines open for the stills and leave a clearing toward the moon
  const camSpots = ['hero', 'walk'].map(n => VIEWS[n].pos());
  const toXZ = v => [v.x, v.z];
  const sightlines = [
    [...toXZ(VIEWS.hero.pos()), 0, 0, 3.2], [...toXZ(VIEWS.walk.pos()), 0, 0, 2.6],
    [...toXZ(VIEWS.overview.pos()), ...toXZ(VIEWS.overview.target()), 8.5],
    [...toXZ(VIEWS.hero.pos()), ...toXZ(VIEWS.hero.pos().add(moonDirection().setY(0).normalize().multiplyScalar(40))), 5.5],
  ];
  const land = buildLandscape(scene, Q, { pavedDistance, sightlines, clearings: camSpots.map(p => [p.x, p.z, 2.5]) });
  const avoid = [
    ...land.trunks.map(([x, y, r]) => [x / IN, y / IN, (r + 0.55) / IN]),
    ...garden.fernSpots.map(([x, y]) => [x, y, 22]),
    ...camSpots.map(p => [p.x / IN, -p.z / IN, 60]),
  ];
  avoid.benches = garden.benches;
  const plants = buildPlanting(scene, Q, avoid);

  // moonlight
  const moon = new THREE.DirectionalLight(0x9fb4ff, Q.moon);
  moon.position.copy(moonLightDirection()).multiplyScalar(70); moon.target.position.set(0, 0, 0);
  moon.castShadow = true; moon.shadow.mapSize.set(Q.moonShadow, Q.moonShadow);
  const sc = moon.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 20; sc.far = 130;
  moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.03; moon.shadow.radius = 3;
  scene.add(moon, moon.target);

  const aspect = STILL ? W / H : holder.clientWidth / holder.clientHeight;
  const camera = new THREE.PerspectiveCamera(42, aspect, 0.05, 900);
  const view = VIEWS[STILL || 'hero'] || VIEWS.hero;
  camera.position.copy(view.pos()); camera.fov = STILL ? view.fov : fitFov(view.fov, aspect); camera.updateProjectionMatrix();
  const target = view.target(); camera.lookAt(target);

  const size = new THREE.Vector2(); renderer.getDrawingBufferSize(size);
  const rtt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: STILL ? 4 : 4 });
  const composer = new EffectComposer(renderer, rtt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), Q.bloom[0], Q.bloom[1], Q.bloom[2]);
  composer.addPass(bloom);
  composer.addPass(new ShaderPass(VignetteShader));
  composer.addPass(new OutputPass());

  const setScales = () => {
    renderer.getDrawingBufferSize(size);
    const s = size.y / (2 * Math.tan(camera.fov * DEG / 2));
    struct.ledGlow.uniforms.uScale.value = s; fire.setScale(s);
    struct.ledGlow.uniforms.uMinPx.value = Math.max(2.0, size.y / 420);
  };
  setScales();

  if (STILL) {
    fire.update(1.7); garden.update(1.7);
    if (params.get('nocanopy')) for (const m of land.casters) m.visible = false;
    composer.render();
    window.__stats = { leaves: land.leafCount, trees: land.treeCount, shrubs: plants.count, shrubCards: plants.cards, heads: plants.heads };
    window.__done = true;
    return;
  }

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(target); controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minDistance = 1.5; controls.maxDistance = 30; controls.maxPolarAngle = 88 * DEG;
  controls.update();

  let fly = null;
  function goto(name) {
    const v = VIEWS[name]; if (!v) return;
    fly = { t0: performance.now(), p0: camera.position.clone(), q0: controls.target.clone(), p1: v.pos(), q1: v.target(), f0: camera.fov, f1: fitFov(v.fov, camera.aspect) };
    document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === name));
  }
  document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => goto(b.dataset.view)));

  function resize() {
    const w = holder.clientWidth, h = holder.clientHeight;
    renderer.setSize(w, h); const before = fitFov(42, camera.aspect); camera.aspect = w / h; camera.fov *= fitFov(42, camera.aspect) / before; camera.updateProjectionMatrix();
    renderer.getDrawingBufferSize(size); composer.setSize(w, h); bloom.setSize(size.x, size.y); setScales();
  }
  window.addEventListener('resize', resize);
  const tStart = performance.now();
  // adaptive resolution: drop the pixel ratio on slower devices
  let frames = 0, tWin = performance.now(), dpr = renderer.getPixelRatio();
  function adapt() {
    frames++; const now = performance.now();
    if (now - tWin > 2000) {
      const ms = (now - tWin) / frames; frames = 0; tWin = now;
      if (ms > 45 && dpr > 0.75) { dpr = Math.max(0.75, dpr * 0.8); renderer.setPixelRatio(dpr); resize(); }
    }
  }
  renderer.setAnimationLoop(() => {
    const t = (performance.now() - tStart) / 1000; adapt();
    if (fly) {
      const k = Math.min(1, (performance.now() - fly.t0) / 1400); const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.q0, fly.q1, e);
      camera.fov = fly.f0 + (fly.f1 - fly.f0) * e; camera.updateProjectionMatrix(); setScales();
      if (k >= 1) fly = null;
    }
    controls.update();
    fire.update(t); garden.update(t);
    const high = camera.position.y > 30; for (const m of land.casters) m.visible = !high;
    composer.render();
  });
  const hide = document.getElementById('loading'); if (hide) hide.remove();
}

start();
