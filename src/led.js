import * as THREE from 'three';

// Many small pin-LED downlights, evaluated analytically in the standard
// material's lighting (diffuse + specular, no shadows). This keeps 46 lights
// cheap enough for phones.
export const led = {
  count: 0,
  uniforms: {
    uLedPos: { value: [new THREE.Vector3()] },
    uLedColor: { value: new THREE.Color(0, 0, 0) },
    uLedCone: { value: new THREE.Vector2(0.55, 0.95) },
  },
};

export function setLEDs(positions, color, intensity, coneOuterDeg, coneInnerDeg) {
  led.count = positions.length;
  led.uniforms.uLedPos.value = positions;
  led.uniforms.uLedColor.value = new THREE.Color(color).multiplyScalar(intensity);
  led.uniforms.uLedCone.value.set(Math.cos(coneOuterDeg * Math.PI / 180), Math.cos(coneInnerDeg * Math.PI / 180));
}

export function patchLED(material) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prev) prev(shader, renderer);
    if (!led.count) return;
    shader.uniforms.uLedPos = led.uniforms.uLedPos;
    shader.uniforms.uLedColor = led.uniforms.uLedColor;
    shader.uniforms.uLedCone = led.uniforms.uLedCone;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
#define LED_COUNT ${led.count}
uniform vec3 uLedPos[ LED_COUNT ];
uniform vec3 uLedColor;
uniform vec2 uLedCone;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{
  vec3 ledDown = normalize( ( viewMatrix * vec4( 0.0, -1.0, 0.0, 0.0 ) ).xyz );
  for ( int i = 0; i < LED_COUNT; i ++ ) {
    vec3 lp = ( viewMatrix * vec4( uLedPos[ i ], 1.0 ) ).xyz;
    vec3 Lv = lp - geometryPosition;
    float d2 = max( dot( Lv, Lv ), 0.0025 );
    if ( d2 > 64.0 ) continue;
    vec3 L = Lv * inversesqrt( d2 );
    float spot = smoothstep( uLedCone.x, uLedCone.y, dot( -L, ledDown ) );
    if ( spot <= 0.0 ) continue;
    IncidentLight ledLight;
    ledLight.direction = L;
    ledLight.color = uLedColor * ( spot / d2 );
    ledLight.visible = true;
    RE_Direct( ledLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
}`);
  };
  const tag = material.userData.patchTag || '';
  material.customProgramCacheKey = () => 'led' + led.count + '|' + tag;
  return material;
}

// Standard material with the LED patch applied
export function stdMat(params) {
  return patchLED(new THREE.MeshStandardMaterial(params));
}

// ---- Baked LED light on the ground (used in the interactive view so phones
// don't evaluate 46 lights on every ground pixel). Covers a 12 m square.
const BAKE = { half: 7.0, res: 288, tex: null, enabled: false };
export function enableGroundBake(on) { BAKE.enabled = on; }

function buildBake() {
  const { half, res } = BAKE;
  const pos = led.uniforms.uLedPos.value, col = led.uniforms.uLedColor.value, cone = led.uniforms.uLedCone.value;
  const data = new Uint16Array(res * res * 4);
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
    const x = -half + (i + 0.5) / res * 2 * half, z = -half + (j + 0.5) / res * 2 * half;
    let E = 0;
    for (const p of pos) {
      const dx = p.x - x, dy = p.y, dz = p.z - z; const d2 = dx * dx + dy * dy + dz * dz; const d = Math.sqrt(d2);
      const c = dy / d; E += ss(cone.x, cone.y, c) * c / d2;
    }
    const k = (j * res + i) * 4;
    data[k] = THREE.DataUtils.toHalfFloat(E * col.r); data[k + 1] = THREE.DataUtils.toHalfFloat(E * col.g);
    data[k + 2] = THREE.DataUtils.toHalfFloat(E * col.b); data[k + 3] = THREE.DataUtils.toHalfFloat(1);
  }
  const t = new THREE.DataTexture(data, res, res, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.channel = 1; t.needsUpdate = true;
  BAKE.tex = t;
  return t;
}

// Ground material: analytic LEDs for stills, baked light map for the live view.
export function groundMat(params, geometry) {
  if (!BAKE.enabled) return stdMat(params);
  const p = geometry.attributes.position; const uv1 = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv1[i * 2] = (p.getX(i) + BAKE.half) / (2 * BAKE.half); uv1[i * 2 + 1] = (p.getZ(i) + BAKE.half) / (2 * BAKE.half); }
  geometry.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1, 2));
  return new THREE.MeshStandardMaterial({ ...params, lightMap: BAKE.tex || buildBake(), lightMapIntensity: 1.0 });
}
