// Shipmas 2026: low-poly 3D tree, ornaments, gift stage.
// `import * as THREE from 'three'` works in Vite (npm three) and in a static page (import map).

import * as THREE from 'three';
import { PALETTES, DEFAULT_PALETTE } from './palettes.js';
import {
  buildTree, buildGround, buildDistant, buildBoardWorld, buildGiftParts, buildOrnament,
  paint, ORNAMENT_KINDS, RARITY_RANK, TREE_TOP, groundHeight,
} from './models.js';
import { buildScenery, buildRuns, townHeight, TREE_SPOT } from './town3d.js';

export { PALETTES, DEFAULT_PALETTE, ORNAMENT_KINDS };
// collectable kinds (toppers and retired kinds excluded; retired kinds still render if asked for)
export const KINDS = Object.keys(ORNAMENT_KINDS).filter((k) => ORNAMENT_KINDS[k].rarity !== 'topper' && !ORNAMENT_KINDS[k].retired);
const ORN_SCALE = 2.0; // ornaments on the tree, relative to their modelled size

// ---------------------------------------------------------------------------
// shared helpers

const reducedMotionQuery = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const resolvePalette = (p) => (typeof p === 'string' ? PALETTES[p] ?? DEFAULT_PALETTE : p ?? DEFAULT_PALETTE);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t, s = 1.7) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);

function makeRenderer(canvas, opts = {}) {
  const pixel = opts.render === 'pixel';
  const r = new THREE.WebGLRenderer({
    canvas, antialias: !pixel, alpha: true, premultipliedAlpha: true,
    powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserveDrawingBuffer,
  });
  r.setClearColor(0x000000, 0);
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  r.setPixelRatio(pixel ? 1 : Math.min(dpr, opts.maxPixelRatio ?? 2));
  r.toneMapping = THREE.NeutralToneMapping;
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.shadowMap.enabled = opts.shadows !== false;
  r.shadowMap.type = THREE.PCFShadowMap;
  return pixel ? pixelRenderer(r, canvas, opts) : r;
}

// ---------------------------------------------------------------------------
// 8-bit mode: the same scene drawn at one 3D pixel per UI art pixel, then snapped to the
// site palette with a 1px night outline. A proxy over the renderer overrides only setSize
// and render, so every scene works unchanged. The scene pass goes into a linear HDR target
// (three skips tone mapping and sRGB there), and the palette pass applies both before it
// snaps, so the snap happens in display colours. Renders are held to ~12fps, like the UI.

const SITE_PALETTE = [
  '#0A1628', '#132744', '#24406B', '#9DB7D6', '#F4F8FC', '#12392B', '#2E6B47', '#D8283A', '#8E1626',
  '#EECD5E', '#B07A2A', '#3A4152', '#8A94A6', '#3FB950', '#4C8DFF', '#F08A24', '#45D6A8', '#8A6BE0',
  '#4A1426', '#F7E2A0',
];
const toOklab = (hex) => {
  const c = new THREE.Color(hex); // three stores linear values
  const l = Math.cbrt(0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b);
  const m = Math.cbrt(0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b);
  const s = Math.cbrt(0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b);
  return new THREE.Vector3(0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s);
};

const SNAP_FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uRes;
  uniform vec3 uLab[${SITE_PALETTE.length}];
  uniform vec3 uRGB[${SITE_PALETTE.length}];
  uniform vec3 uOutline;
  varying vec2 vUv;
  vec3 srgbToLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
  vec3 oklab(vec3 c) {
    float l = pow(0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b, 1.0 / 3.0);
    float m = pow(0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b, 1.0 / 3.0);
    float s = pow(0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b, 1.0 / 3.0);
    return vec3(0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
                1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
                0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s);
  }
  void main() {
    vec4 t = texture2D(tDiffuse, vUv);
    if (t.a < 0.5) {
      vec2 d = 1.0 / uRes;
      float n = max(max(texture2D(tDiffuse, vUv + vec2(d.x, 0.0)).a, texture2D(tDiffuse, vUv - vec2(d.x, 0.0)).a),
                    max(texture2D(tDiffuse, vUv + vec2(0.0, d.y)).a, texture2D(tDiffuse, vUv - vec2(0.0, d.y)).a));
      if (n < 0.5) discard;
      gl_FragColor = vec4(uOutline, 1.0);
      return;
    }
    gl_FragColor = vec4(max(t.rgb, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    vec3 lab = oklab(srgbToLinear(clamp(gl_FragColor.rgb, 0.0, 1.0)));
    float best = 1e9; vec3 pick = vec3(0.0);
    for (int i = 0; i < ${SITE_PALETTE.length}; i++) {
      vec3 dd = lab - uLab[i];
      float dist = dot(dd, dd * vec3(1.0, 1.4, 1.4));
      if (dist < best) { best = dist; pick = uRGB[i]; }
    }
    gl_FragColor = vec4(pick, 1.0);
  }
`;

// In 8-bit there are no fine gradients to carry a mirror's reflections, so metals take some
// diffuse light (gold reads as gold at night instead of reflecting the dark sky).
function pixelMaterials(mats, opts) {
  if (opts.render !== 'pixel') return mats;
  for (const m of [mats.metal, mats.star]) {
    m.metalness = 0.35; m.roughness = 0.55;
    // a faint glow in the surface's own colour: blue moonlight would turn gold olive, which
    // snaps to green; this keeps gold gold and silver silver
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (shader, r) => {
      prev?.(shader, r);
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.6;');
    };
    m.customProgramCacheKey = () => `shipmas-pixel-${m.uuid}`;
    m.needsUpdate = true;
  }
  return mats;
}

function pixelRenderer(r, canvas, opts) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true,
  });
  const quadScene = new THREE.Scene();
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: target.texture }, uRes: { value: new THREE.Vector2(1, 1) },
      uLab: { value: SITE_PALETTE.map(toOklab) },
      // display (sRGB) values written after the snap. Objects never take the sky's two navies:
      // a match on night0 draws iron and night1 draws night2, so dark ornaments stay visible
      uRGB: { value: SITE_PALETTE.map((h, i) => (i === 0 ? '#3A4152' : i === 1 ? '#24406B' : h)).map((h) => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255))) },
      uOutline: { value: new THREE.Vector3(10 / 255, 22 / 255, 40 / 255) },
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: SNAP_FRAG, depthTest: false, depthWrite: false,
  });
  quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  canvas.style.imageRendering = 'pixelated';

  const artPx = () => parseFloat(getComputedStyle(canvas).getPropertyValue('--px')) || 3;
  let last = 0, timer = 0, pending = null;
  const draw = (scene, camera) => {
    last = performance.now(); pending = null;
    r.setRenderTarget(target);
    r.clear();
    r.render(scene, camera);
    r.setRenderTarget(null);
    r.render(quadScene, quadCam);
  };
  const step = opts.pixelFps === 0 ? 0 : 1000 / (opts.pixelFps ?? 12);
  return new Proxy(r, {
    get(t, k) {
      if (k === 'setSize') {
        return (w, h) => {
          const p = artPx();
          const lw = Math.max(1, Math.round(w / p)), lh = Math.max(1, Math.round(h / p));
          t.setSize(lw, lh, false);
          target.setSize(lw, lh);
          mat.uniforms.uRes.value.set(lw, lh);
        };
      }
      if (k === 'render') {
        return (scene, camera) => {
          // internal passes (PMREM environment, shadow and offscreen targets) render as-is
          if (scene === quadScene || t.getRenderTarget() !== null) return t.render(scene, camera);
          const wait = step - (performance.now() - last);
          if (wait <= 0) { clearTimeout(timer); draw(scene, camera); return; }
          // held for the 12fps step; the latest frame still lands when motion stops
          pending = [scene, camera];
          clearTimeout(timer);
          timer = setTimeout(() => pending && draw(...pending), wait);
        };
      }
      if (k === 'dispose') return () => { clearTimeout(timer); target.dispose(); mat.dispose(); t.dispose(); };
      const v = t[k];
      return typeof v === 'function' ? v.bind(t) : v;
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}

// Gradient environment + a warm soft-box in the key direction, generated from the palette
// so metal, glass and icing reflect the scene's own light.
function buildEnvScene(pal) {
  const L = pal.light;
  const s = new THREE.Scene();
  const g = new THREE.SphereGeometry(20, 32, 16);
  const top = new THREE.Color(L.env.top), hor = new THREE.Color(L.env.horizon), bot = new THREE.Color(L.env.bottom);
  const c = new THREE.Color(), cols = [];
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / 20;
    if (t >= 0) c.copy(hor).lerp(top, Math.pow(t, 0.6)); else c.copy(hor).lerp(bot, Math.pow(-t, 0.5));
    cols.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(12, 7),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(L.env.panel).multiplyScalar(2.0), side: THREE.DoubleSide }));
  panel.position.set(...L.keyDir).normalize().multiplyScalar(15);
  panel.lookAt(0, 0, 0);
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.6),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(L.rim).multiplyScalar(1.4), side: THREE.DoubleSide }));
  strip.position.set(8, 9, -9); strip.lookAt(0, 0, 0);
  s.add(panel, strip);
  return s;
}

class LightRig {
  constructor(scene, renderer, { shadows = true, shadowSize = 2.3, shadowCenter = [0, 1.3, 0] } = {}) {
    this.scene = scene;
    this.renderer = renderer;
    this.hemi = new THREE.HemisphereLight();
    this.key = new THREE.DirectionalLight();
    this.rim = new THREE.DirectionalLight();
    this.key.target.position.set(...shadowCenter);
    this.rim.target.position.set(...shadowCenter);
    scene.add(this.hemi, this.key, this.rim, this.key.target, this.rim.target);
    if (shadows) {
      const k = this.key;
      k.castShadow = true;
      k.shadow.mapSize.set(2048, 2048);
      const cam = k.shadow.camera;
      cam.left = -shadowSize; cam.right = shadowSize; cam.top = shadowSize * 1.25; cam.bottom = -shadowSize * 1.25;
      cam.near = 1; cam.far = 40;
      k.shadow.bias = -0.0008;
      k.shadow.normalBias = 0.025;
      k.shadow.radius = 4;
    }
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = null;
    this.dim = 1;
    this.base = { hemi: 1, key: 1, rim: 1 };
  }
  setPalette(pal) {
    const L = pal.light;
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground);
    this.key.color.set(L.key);
    this.key.position.set(...L.keyDir).normalize().multiplyScalar(14).add(this.key.target.position);
    this.rim.color.set(L.rim);
    this.rim.position.set(5, 5, -7).add(this.rim.target.position);
    this.base = { hemi: L.hemi, key: L.keyIntensity, rim: L.rimIntensity };
    this.renderer.toneMappingExposure = pal.exposure ?? 1;
    const envScene = buildEnvScene(pal);
    const rt = this.pmrem.fromScene(envScene, 0.045);
    envScene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.envRT?.dispose();
    this.envRT = rt;
    this.scene.environment = rt.texture;
    this.setDim(this.dim);
  }
  setDim(d) {
    this.dim = d;
    this.hemi.intensity = this.base.hemi * d;
    this.key.intensity = this.base.key * d * d;
    this.rim.intensity = this.base.rim * (0.5 + 0.5 * d);
    this.scene.environmentIntensity = 0.35 + 0.65 * d;
  }
  dispose() { this.envRT?.dispose(); this.pmrem.dispose(); }
}

// premultiplied additive: light adds on top of opaque pixels and still composites
// correctly over the page where the canvas is transparent
function premultAdditive(m) {
  m.blending = THREE.CustomBlending;
  m.blendEquation = THREE.AddEquation;
  m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor;
  m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  return m;
}

const GLOW_VERT = /* glsl */`
  attribute vec3 aColor; attribute float aPhase; attribute float aOn; attribute float aSize;
  uniform float uTime; uniform float uScale; uniform float uTwinkle;
  varying vec3 vColor; varying float vA;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float tw = 1.0 - uTwinkle * (0.5 + 0.5 * sin(uTime * (1.6 + aPhase * 1.4) + aPhase * 12.0));
    vA = aOn * tw;
    vColor = aColor;
    gl_PointSize = aSize * uScale / -mv.z * (0.8 + 0.2 * tw);
    gl_Position = projectionMatrix * mv;
  }`;
const GLOW_FRAG = /* glsl */`
  uniform float uIntensity; uniform float uShape;
  varying vec3 vColor; varying float vA;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = dot(p, p);
    if (d > 1.0 || vA <= 0.001) discard;
    float soft = exp(-d * 4.5) * (1.0 - d);
    float core = exp(-d * 55.0);
    float a = soft * 0.55 + core;
    if (uShape > 0.5) {
      vec2 q = abs(p);
      float ray = max(exp(-q.x * 22.0) * exp(-q.y * 2.6), exp(-q.y * 22.0) * exp(-q.x * 2.6));
      a = ray * (1.0 - d) + core + soft * 0.25;
    }
    a *= vA * uIntensity;
    gl_FragColor = vec4(vColor * a, clamp(a, 0.0, 1.0) * 0.85);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function makeGlowMaterial({ shape = 0, twinkle = 0.22, intensity = 1 } = {}) {
  return premultAdditive(new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uScale: { value: 600 }, uTwinkle: { value: twinkle },
      uIntensity: { value: intensity }, uShape: { value: shape },
    },
    vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG,
    transparent: true, depthWrite: false, fog: false,
  }));
}

function makeGlowPoints(n, mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setAttribute('aOn', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(n), 1));
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 10;
  return pts;
}

// flat glow disc on the ground (rarity hint)
function makeGlowDisc(radius = 0.4) {
  const m = premultAdditive(new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color() }, uA: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uColor; uniform float uA; varying vec2 vUv;
      void main(){ vec2 p = vUv*2.0-1.0; float d = dot(p,p); if (d>1.0) discard;
      float a = exp(-d*3.2)*(1.0-d)*uA;
      gl_FragColor = vec4(uColor*a, a*0.9);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
  }));
  m.userData.owned = true;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 5;
  return mesh;
}

// ---------------------------------------------------------------------------
// materials (one set per scene; recoloured on palette change)

function makeMaterials() {
  const glow = { uGlow: { value: 0 }, uGlowColor: { value: new THREE.Color() } };
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, ...o });
  const foliage = std({ roughness: 1, metalness: 0, envMapIntensity: 0.3 });
  foliage.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, glow);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlowF;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlowF = glow;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlow;\nuniform vec3 uGlowColor;\nvarying float vGlowF;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uGlowColor * (vGlowF * vGlowF) * uGlow * 7.0; // bulbs light the needles around them');
  };
  foliage.customProgramCacheKey = () => 'shipmas-foliage-glow';
  return {
    glow,
    foliage,
    icing: new THREE.MeshPhysicalMaterial({ vertexColors: true, flatShading: true, roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.4 }),
    matte: std({ roughness: 0.95, envMapIntensity: 0.3 }),
    common: std({ roughness: 0.6, metalness: 0 }),
    rare: new THREE.MeshPhysicalMaterial({ vertexColors: true, flatShading: true, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    glass: new THREE.MeshPhysicalMaterial({ vertexColors: true, flatShading: true, roughness: 0.12, transparent: true, opacity: 0.84, clearcoat: 1, iridescence: 0.25 }),
    metal: std({ metalness: 1, roughness: 0.32 }),
    star: std({ metalness: 0.85, roughness: 0.3, emissive: new THREE.Color(0) }),
    flame: new THREE.MeshBasicMaterial({ vertexColors: true }),
    tissue: std({ roughness: 1, envMapIntensity: 0.4 }),
    wire: new THREE.MeshStandardMaterial({ roughness: 0.8, envMapIntensity: 0.3 }),
    thread: new THREE.LineBasicMaterial({ transparent: true, opacity: 0.85 }),
    bulb: new THREE.MeshBasicMaterial({ toneMapped: false }),
  };
}

function applyMaterialPalette(m, pal) {
  const M = pal.material;
  Object.assign(m.common, { roughness: M.common.roughness, metalness: M.common.metalness, envMapIntensity: M.common.env });
  Object.assign(m.rare, { roughness: M.rare.roughness, clearcoat: M.rare.clearcoat, clearcoatRoughness: M.rare.clearcoatRoughness, envMapIntensity: M.rare.env });
  Object.assign(m.glass, { roughness: M.glass.roughness, opacity: M.glass.opacity, clearcoat: M.glass.clearcoat, clearcoatRoughness: 0.04, envMapIntensity: M.glass.env, iridescence: M.glass.iridescence, specularIntensity: 1, ior: 1.5 });
  m.glass.emissive.set(pal.ornament.pickle).multiplyScalar(M.glass.glow ?? 0); // inner light so glass never reads as matte vegetation
  Object.assign(m.metal, { roughness: M.metal.roughness, metalness: M.metal.metalness, envMapIntensity: M.metal.env });
  Object.assign(m.star, { roughness: M.metal.roughness * 0.9, envMapIntensity: M.metal.env * 1.1 });
  Object.assign(m.icing, { roughness: pal.icing.roughness, clearcoat: pal.icing.clearcoat, envMapIntensity: pal.icing.env });
  m.icing.emissive.set(pal.snow).multiplyScalar(pal.icing.glow ?? 0); // keeps royal icing reading white under warm light
  m.flame.color.setScalar(1.6);
  m.wire.color.set(pal.wire);
  m.thread.color.set(pal.ink);
  m.glow.uGlowColor.value.set(pal.glow).multiplyScalar(0.9);
}

// ---------------------------------------------------------------------------
// ornament objects

const geoCache = new Map();
function ornamentGeometry(kind) {
  if (!geoCache.has(kind)) geoCache.set(kind, buildOrnament(kind, 3 + kind.length * 7));
  return geoCache.get(kind);
}

function materialFor(kind, part, mats) {
  const rarity = ORNAMENT_KINDS[kind].rarity;
  if (part === 'body') return rarity === 'common' ? mats.common : mats.rare;
  if (part === 'matte') return mats.common;
  if (part === 'metal') return rarity === 'topper' ? mats.star : mats.metal;
  if (part === 'glass') return mats.glass;
  return mats.flame;
}

// tint may be: index into palette baubles, '#hex' / 'hex', or {tint:'#hex'}
function normTint(kind, tint, pal) {
  if (tint == null) return kind === 'bauble' ? { tint: pal.ornament.baubles[0] } : null;
  if (typeof tint === 'number') return { tint: pal.ornament.baubles[tint % pal.ornament.baubles.length] };
  if (typeof tint === 'string') return { tint: tint.startsWith('#') ? tint : '#' + tint };
  return tint;
}

function makeOrnament(kind, tintIn, pal, mats, { shadows = true, sparkle = true } = {}) {
  if (!ORNAMENT_KINDS[kind]) throw new Error(`unknown ornament kind "${kind}"`);
  const built = ornamentGeometry(kind);
  const tint = normTint(kind, tintIn, pal);
  const group = new THREE.Group();
  const meshes = [];
  for (const [part, src] of Object.entries(built.parts)) {
    const geo = src.clone();
    geo.userData.faces = src.userData.faces;
    paint(geo, pal, tint);
    const mesh = new THREE.Mesh(geo, materialFor(kind, part, mats));
    mesh.castShadow = shadows && part !== 'flame';
    mesh.userData.part = part;
    group.add(mesh);
    meshes.push(mesh);
  }
  const spinners = [];
  for (const sp of built.spin) {
    const geo = sp.geo.clone();
    geo.userData.faces = sp.geo.userData.faces;
    paint(geo, pal, tint);
    const mesh = new THREE.Mesh(geo, materialFor(kind, sp.part, mats));
    mesh.position.copy(sp.pivot);
    if (sp.tilt) mesh.rotation.x = sp.tilt;
    mesh.castShadow = shadows;
    mesh.userData.part = sp.part;
    mesh.userData.spin = sp.speed;
    group.add(mesh);
    meshes.push(mesh);
    spinners.push(mesh);
  }
  const rarity = ORNAMENT_KINDS[kind].rarity;
  let sparkles = null;
  if (sparkle && (rarity === 'legendary' || rarity === 'topper')) {
    const n = rarity === 'topper' ? 7 : 5;
    const mat = makeGlowMaterial({ shape: 1, twinkle: 1, intensity: 1.1 });
    mat.userData.owned = true;
    sparkles = makeGlowPoints(n, mat);
    const A = sparkles.geometry.attributes;
    const c = new THREE.Color(pal.ornament.sparkle);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + i * 0.7;
      const rr = built.radius * (1.25 + (i % 3) * 0.22);
      A.position.setXYZ(i, Math.cos(a) * rr, built.center + Math.sin(a) * built.height * 0.42, 0.03 + (i % 2) * 0.03);
      A.aColor.setXYZ(i, c.r, c.g, c.b);
      A.aPhase.setX(i, i * 0.37 + 0.1);
      A.aOn.setX(i, 1);
      A.aSize.setX(i, 0.05 + (i % 3) * 0.02);
    }
    group.add(sparkles);
  }
  group.userData = { kind, rarity, tint, meshes, sparkles, built, spinners, flame: meshes.find((m) => m.userData.part === 'flame') };
  return group;
}

// continuous ornament motion (The Cube's spin, drone props); returns true if anything moved
function animateOrnament(obj, time, reduced) {
  const u = obj.userData;
  if (u.sparkles) u.sparkles.material.uniforms.uTime.value = time;
  if (reduced) return false;
  if (u.flame) u.flame.scale.set(1, 0.85 + 0.25 * Math.sin(time * 23 + (obj.id % 7)) * Math.sin(time * 7.1), 1);
  for (const m of u.spinners) m.rotation.y = time * m.userData.spin;
  return u.spinners.length > 0;
}

function repaintOrnament(obj, pal) {
  const { kind, tint, meshes, sparkles } = obj.userData;
  for (const m of meshes) paint(m.geometry, pal, tint ?? normTint(kind, null, pal));
  if (sparkles) {
    const c = new THREE.Color(pal.ornament.sparkle), col = sparkles.geometry.attributes.aColor;
    for (let i = 0; i < col.count; i++) col.setXYZ(i, c.r, c.g, c.b);
    col.needsUpdate = true;
  }
}

function disposeObject(o) {
  o.traverse((c) => {
    c.geometry?.dispose();
    if (c.material?.userData?.owned) c.material.dispose();
  });
}

// bursts of sparkle (hang, topper, reveal)
class Bursts {
  constructor() { this.items = []; this.scale = 600; }
  emit(parent, at, color, { count = 14, speed = 0.6, size = 0.05, life = 0.9, up = 0.25 } = {}) {
    const mat = makeGlowMaterial({ shape: 1, twinkle: 0.4, intensity: 1.2 });
    mat.uniforms.uScale.value = this.scale;
    const pts = makeGlowPoints(count, mat);
    const g = pts.geometry, c = new THREE.Color(color);
    const vel = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const e = (Math.random() * 2 - 1) * 0.9;
      vel.push(new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e) * 0.6 + up, Math.sin(a) * Math.cos(e))
        .multiplyScalar(speed * (0.55 + Math.random() * 0.6)));
      g.attributes.position.setXYZ(i, at.x, at.y, at.z);
      g.attributes.aColor.setXYZ(i, c.r, c.g, c.b);
      g.attributes.aPhase.setX(i, Math.random() * 3);
      g.attributes.aSize.setX(i, size * (0.6 + Math.random() * 0.8));
    }
    parent.add(pts);
    this.items.push({ pts, vel, t: 0, life, parent });
  }
  update(dt) {
    for (let k = this.items.length - 1; k >= 0; k--) {
      const b = this.items[k];
      b.t += dt;
      const p = b.pts.geometry.attributes.position, on = b.pts.geometry.attributes.aOn;
      const u = b.t / b.life;
      for (let i = 0; i < b.vel.length; i++) {
        const v = b.vel[i];
        v.multiplyScalar(Math.exp(-dt * 3.2));
        v.y -= dt * 0.35;
        p.setXYZ(i, p.getX(i) + v.x * dt, p.getY(i) + v.y * dt, p.getZ(i) + v.z * dt);
        on.setX(i, Math.max(0, Math.min(1, u * 8) * (1 - u) * 1.3));
      }
      p.needsUpdate = true; on.needsUpdate = true;
      b.pts.material.uniforms.uTime.value += dt;
      if (u >= 1) this.kill(k);
    }
    return this.items.length > 0;
  }
  kill(k) { const b = this.items[k]; b.parent.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); this.items.splice(k, 1); }
  setScale(s) { this.scale = s; for (const b of this.items) b.pts.material.uniforms.uScale.value = s; }
  clear() { while (this.items.length) this.kill(this.items.length - 1); }
}

// render on demand; pause when the tab is hidden or the canvas is offscreen
function makeLoop(canvas, step) {
  let raf = 0, last = 0, visible = true, onscreen = true, disposed = false;
  const tick = (now) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    const more = step(dt, now / 1000);
    if (more && visible && onscreen && !disposed) raf = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (raf || disposed || !visible || !onscreen) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  const onVis = () => { visible = document.visibilityState !== 'hidden'; if (visible) wake(); };
  document.addEventListener('visibilitychange', onVis);
  let io = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver((es) => { onscreen = es.some((e) => e.isIntersecting); if (onscreen) wake(); });
    io.observe(canvas);
  }
  return {
    wake,
    dispose() { disposed = true; if (raf) cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onVis); io?.disconnect(); },
  };
}

function observeSize(canvas, cb) {
  if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(() => cb()); ro.observe(canvas); return () => ro.disconnect(); }
  window.addEventListener('resize', cb);
  return () => window.removeEventListener('resize', cb);
}

function pointScale(renderer, camera) {
  const h = renderer.getDrawingBufferSize(new THREE.Vector2()).y;
  return h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
}

function projectTo(v, camera, canvas) {
  const p = v.clone().project(camera);
  return { x: (p.x * 0.5 + 0.5) * canvas.clientWidth, y: (-p.y * 0.5 + 0.5) * canvas.clientHeight, depth: p.z };
}

// world dressing for a palette: gingerbread board or snow ground
function buildWorld(style, kind, mats) {
  const g = new THREE.Group();
  let baseY = 0;
  if (style === 'gingerbread') {
    const w = buildBoardWorld(kind === 'hill' ? 'hill' : 'small');
    const board = new THREE.Mesh(w.board, mats.matte);
    const icing = new THREE.Mesh(w.icing, mats.icing);
    board.receiveShadow = true; board.castShadow = true;
    icing.receiveShadow = true; icing.castShadow = true;
    g.add(board, icing);
    baseY = 0;
  } else {
    const ground = new THREE.Mesh(buildGround(kind === 'hill' ? 'hill' : 'mound'), mats.matte);
    ground.receiveShadow = true;
    g.add(ground);
    if (kind === 'hill') g.add(new THREE.Mesh(buildDistant(), mats.matte));
    baseY = groundHeight(0, 0, kind === 'hill' ? 'hill' : 'mound') - 0.02;
  }
  g.userData = { style, baseY };
  return g;
}

function paintWorld(world, pal) {
  world.traverse((o) => { if (o.isMesh && o.geometry.userData.faces) paint(o.geometry, pal); });
}

// ---------------------------------------------------------------------------
// the tree scene

/**
 * createTreeScene(canvas, options) -> controller
 * options: {
 *   palette: object | 'gingerbread' | 'trailMap' | 'maizeNight'   (default gingerbread)
 *   scene: 'hill' | 'tree-only'          'hill' = full set (board + gumdrops + house); 'tree-only' = tree on a small base
 *   autoRotate: true, interactive: true, reducedMotion: (default prefers-reduced-motion)
 *   ornaments: [{hookId, kind, tint?}], topper: false, lights: false, rotation: radians,
 *   maxPixelRatio: 2, preserveDrawingBuffer: false, onHooksMoved: (hooks) => {}
 * }
 */
export function createTreeScene(canvas, options = {}) {
  const opts = { scene: 'hill', autoRotate: true, interactive: true, ...options };
  let pal = resolvePalette(opts.palette);
  const reduced = opts.reducedMotion ?? reducedMotionQuery();
  const isHill = opts.scene === 'hill';
  const isTown = opts.scene === 'town';

  const renderer = makeRenderer(canvas, opts);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(isTown ? 30 : isHill ? 26 : 24, 1, 0.1, isTown ? 120 : 80);
  const treeBase = isTown ? [TREE_SPOT.x, townHeight(TREE_SPOT.x, TREE_SPOT.z) - 0.02, TREE_SPOT.z] : [0, 0, 0];
  const rig = new LightRig(scene, renderer, { shadowSize: 2.3, shadowCenter: [treeBase[0], 1.35 + treeBase[1], treeBase[2]] });
  const mats = pixelMaterials(makeMaterials(), opts);
  const bursts = new Bursts();
  let world = null;

  // everything that turns lives under `turn`
  const turn = new THREE.Group();
  scene.add(turn);
  const T = buildTree(26, { ornScale: ORN_SCALE });
  const trunk = new THREE.Mesh(T.trunkGeo, mats.matte);
  trunk.castShadow = true; trunk.receiveShadow = true;
  turn.add(trunk);

  const tiers = T.tiers.map((t, i) => {
    const g = new THREE.Group();
    g.position.y = t.pivotY;
    const mesh = new THREE.Mesh(t.geo, mats.foliage);
    const icing = new THREE.Mesh(t.icingGeo, mats.icing);
    for (const m of [mesh, icing]) { m.position.y = -t.pivotY; m.castShadow = true; m.receiveShadow = true; g.add(m); }
    turn.add(g);
    return { ...t, group: g, mesh, icing, bob: { a: 0, v: 0, axis: new THREE.Vector3(1, 0, 0) }, index: i };
  });

  // hooks: stable ids h01..h18, ordered top tier -> bottom tier, then by angle
  const hooks = [];
  for (let ti = tiers.length - 1; ti >= 0; ti--) {
    const t = tiers[ti];
    const sorted = t.hooks.map((h) => ({ ...h, ang: Math.atan2(h.dir.x, h.dir.z) })).sort((a, b) => a.ang - b.ang);
    for (const h of sorted) {
      hooks.push({ id: 'h' + String(hooks.length + 1).padStart(2, '0'), index: hooks.length, tier: tiers.length - 1 - ti, tierRef: t, pos: h.pos, dir: h.dir, thread: h.thread, push: h.push, scale: h.scale, ornament: null });
    }
  }
  const hookById = new Map(hooks.map((h) => [h.id, h]));

  // string lights: wire + instanced bulbs + glow sprites (3 draw calls total)
  const bulbs = [];
  const wireGeos = [];
  for (const t of tiers) {
    for (const b of t.bulbs) bulbs.push(b);
    const curve = new THREE.CatmullRomCurve3(t.wire, true, 'centripetal');
    wireGeos.push(new THREE.TubeGeometry(curve, t.wire.length * 2, 0.0045, 3, true).toNonIndexed());
  }
  const wire = new THREE.Mesh(mergeSimple(wireGeos), mats.wire);
  turn.add(wire);
  bulbs.sort((a, b) => a.order - b.order);
  const bulbMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.017, 0), mats.bulb, bulbs.length);
  const halo = makeGlowPoints(bulbs.length + 1, makeGlowMaterial({ shape: 0, twinkle: 0.25, intensity: 1 }));
  const dummy = new THREE.Object3D();
  bulbs.forEach((b, i) => {
    dummy.position.copy(b.pos); dummy.updateMatrix();
    bulbMesh.setMatrixAt(i, dummy.matrix);
    bulbMesh.setColorAt(i, new THREE.Color(pal.bulbOff));
    halo.geometry.attributes.position.setXYZ(i, b.pos.x, b.pos.y, b.pos.z);
    halo.geometry.attributes.aPhase.setX(i, ((i * 0.618) % 1) * 3);
    halo.geometry.attributes.aSize.setX(i, 0.16);
    b.u = i / (bulbs.length - 1);
    b.colorIdx = i % 3;
  });
  turn.add(bulbMesh, halo);
  const lights = { on: false, t: 0, target: 0, dur: 2.4 };

  // topper
  const topper = new THREE.Group();
  topper.position.set(0, TREE_TOP - 0.03, 0);
  const topperKind = opts.topperKind ?? 'northstar';
  const starObj = makeOrnament(topperKind, null, pal, mats, { sparkle: true });
  const TOP_LIFT = starObj.userData.built.height - 0.02;
  starObj.position.y = TOP_LIFT;
  topper.add(starObj);
  const stemGeo = new THREE.CylinderGeometry(0.012, 0.02, 0.16, 5).translate(0, 0.07, 0);
  stemGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(stemGeo.attributes.position.count * 3).fill(0.75), 3));
  topper.add(new THREE.Mesh(stemGeo, mats.metal));
  topper.visible = false;
  turn.add(topper);
  const topperState = { on: false, t: 1, anim: false };
  const starHaloIdx = bulbs.length;
  halo.geometry.attributes.position.setXYZ(starHaloIdx, 0, TREE_TOP - 0.03 + TOP_LIFT + starObj.userData.built.center, 0.06);
  halo.geometry.attributes.aSize.setX(starHaloIdx, 1.1);
  halo.geometry.attributes.aPhase.setX(starHaloIdx, 0.5);

  // the town (scene 'town'): scenery once, run buildings rebuilt when their states change
  const town = isTown ? { runs: null, anchors: [], puffs: [], star: null, states: opts.town?.states ?? [], finale: !!opts.town?.finale } : null;
  function buildTownRuns() {
    if (town.runs) { world.remove(town.runs.group); disposeObject(town.runs.group); }
    for (const p of town.puffs) { world.remove(p.mesh); p.mesh.geometry.dispose(); }
    if (town.star) { world.remove(town.star); disposeObject(town.star); }
    town.runs = buildRuns(town.states, town.finale, mats);
    world.add(town.runs.group);
    paintWorld(town.runs.group, pal);
    town.anchors = town.runs.anchors;
    town.puffs = [];
    town.runs.smoke.forEach((at, i) => {
      for (let k = 0; k < 3; k++) {
        const g = new THREE.IcosahedronGeometry(0.075 + k * 0.025, 0);
        g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.6), 3));
        const mesh = new THREE.Mesh(g, mats.matte);
        world.add(mesh);
        town.puffs.push({ mesh, at, phase: (k / 3 + i * 0.37) % 1 });
      }
    });
    town.star = makeOrnament('northstar', null, pal, mats, { sparkle: false });
    town.star.scale.setScalar(2.4);
    town.star.position.copy(town.runs.star);
    world.add(town.star);
    placePuffs(0);
  }
  function placePuffs(t) {
    for (const p of town.puffs) {
      const u = (t * 0.32 + p.phase) % 1;
      p.mesh.position.set(p.at.x - u * 0.35, p.at.y + u * 1.0, p.at.z);
      p.mesh.scale.setScalar(0.6 + u * 0.9);
      p.mesh.visible = u < 0.85;
    }
  }

  function applyPalette() {
    const style = pal.world ?? 'snow';
    if (isTown) {
      if (!world) {
        world = new THREE.Group();
        world.add(buildScenery(mats));
        world.userData = { style: 'town', baseY: treeBase[1] };
        scene.add(world);
        buildTownRuns();
      }
      turn.position.set(...treeBase);
    } else if (!world || world.userData.style !== style) {
      if (world) { scene.remove(world); disposeObject(world); }
      world = buildWorld(style, opts.scene, mats);
      scene.add(world);
      turn.position.y = world.userData.baseY;
    }
    rig.setPalette(pal);
    applyMaterialPalette(mats, pal);
    if (isTown) renderer.toneMappingExposure = 0.95; // night, but the painted walls keep their colour
    scene.fog = isTown ? new THREE.Fog(pal.fog, 18, 46) : isHill ? new THREE.Fog(pal.fog, pal.fogNear ?? 12, pal.fogFar ?? 26) : null;
    paintWorld(world, pal);
    for (const m of [trunk, ...tiers.map((t) => t.mesh), ...tiers.map((t) => t.icing)]) paint(m.geometry, pal);
    repaintOrnament(starObj, pal);
    for (const h of hooks) if (h.ornament) repaintOrnament(h.ornament.obj, pal);
    const hc = halo.geometry.attributes.aColor, sc = new THREE.Color(pal.ornament[topperKind] ?? pal.ornament.star).lerp(new THREE.Color('#ffffff'), 0.3);
    const colors = pal.bulbOn.map((c) => new THREE.Color(c));
    bulbs.forEach((b, i) => { const c = colors[b.colorIdx % colors.length]; hc.setXYZ(i, c.r, c.g, c.b); });
    hc.setXYZ(starHaloIdx, sc.r, sc.g, sc.b);
    hc.needsUpdate = true;
    updateLights(0);
  }

  // camera framing: fits the tree (and set) to any aspect
  const target = new THREE.Vector3();
  // town camera: looks down the street from behind the square; sways and follows the pointer
  const townCam = { base: new THREE.Vector3(), target: new THREE.Vector3(), px: 0, py: 0, tx: 0, ty: 0 };
  function frameTown(w, h) {
    camera.aspect = w / h;
    // an overlooking view: the tree large in the left foreground, the street running away
    // past the run buildings to the workshop on its hill, the hills and sky beyond
    townCam.target.set(0.1, 1.7, -5.5);
    const dir = new THREE.Vector3(0, 1.7, 14.5).normalize();
    // narrow screens step back less than the full fit, so the town stays legible
    const dist = 15.2 * Math.pow(Math.max(1, 1.8 / camera.aspect), 0.3);
    townCam.base.copy(townCam.target).addScaledVector(dir, dist);
    placeTownCamera();
  }
  function placeTownCamera() {
    const t = reduced ? 0 : time;
    camera.position.copy(townCam.base);
    camera.position.x += 0.22 * Math.sin(t * 0.21) + townCam.px * 0.75;
    camera.position.y += 0.07 * Math.sin(t * 0.29 + 1) + townCam.py * 0.32;
    camera.lookAt(townCam.target);
    camera.updateProjectionMatrix();
  }
  const onPointer = (e) => {
    if (!isTown || reduced) return;
    townCam.tx = (e.clientX / window.innerWidth) * 2 - 1;
    townCam.ty = -((e.clientY / window.innerHeight) * 2 - 1);
    loop?.wake();
  };
  if (isTown) window.addEventListener('pointermove', onPointer);

  function frame() {
    const w = canvas.clientWidth || canvas.width || 1, h = canvas.clientHeight || canvas.height || 1;
    renderer.setSize(w, h, false);
    if (isTown) {
      frameTown(w, h);
      const s = pointScale(renderer, camera);
      scene.traverse((o) => { if (o.isPoints) o.material.uniforms.uScale.value = s; });
      bursts.setScale(s);
      dirtyHooks = true; render(); loop?.wake();
      return;
    }
    camera.aspect = w / h;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const needH = isHill ? 3.95 : 3.85;
    const needW = isHill ? 3.6 : 2.7;
    const dist = Math.max(needH / 2 / tanV, needW / 2 / (tanV * camera.aspect));
    const elev = THREE.MathUtils.degToRad(isHill ? 11 : 8);
    target.set(0, isHill ? 1.62 : 1.58, 0);
    camera.position.set(0, target.y + Math.sin(elev) * dist, Math.cos(elev) * dist);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    const s = pointScale(renderer, camera);
    scene.traverse((o) => { if (o.isPoints) o.material.uniforms.uScale.value = s; });
    bursts.setScale(s);
    dirtyHooks = true;
    render();
    loop?.wake();
  }

  // ornaments on hooks
  function placeOrnament(hook, kind, tint, animate) {
    removeOrnament(hook, false);
    const t = hook.tierRef;
    const pivot = new THREE.Group();
    pivot.position.copy(hook.pos).sub(new THREE.Vector3(0, t.pivotY, 0));
    const thread = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -1, 0)]), mats.thread);
    const holder = new THREE.Group();
    const obj = makeOrnament(kind, tint, pal, mats);
    holder.add(obj);
    pivot.add(thread, holder);
    t.group.add(pivot);
    const s = pointScale(renderer, camera);
    obj.traverse((o) => { if (o.isPoints) o.material.uniforms.uScale.value = s; });
    const st = {
      kind, tint: obj.userData.tint, obj, pivot, thread, holder, hook,
      L: hook.thread, len: animate ? 0.0 : hook.thread, lenV: 0, scale: animate ? 0.25 : 1,
      sx: 0, sz: 0, vx: 0, vz: 0, tw: 0, twV: 0, phase: Math.random() * 6.28,
    };
    hook.ornament = st;
    applyOrnamentPose(st);
    if (animate) {
      // the drop: the thread pays out with a bungee bounce, then a damped pendulum swing
      st.lenV = 2.2;
      const side = Math.random() < 0.5 ? -1 : 1;
      st.vx = -hook.dir.z * side * 2.2 + hook.dir.x * 0.6;
      st.vz = hook.dir.x * side * 2.2 + hook.dir.z * 0.6;
      st.twV = side * 2.4;
      // the bough dips under the new weight
      t.bob.axis.set(hook.dir.z, 0, -hook.dir.x).normalize();
      const rarity = obj.userData.rarity;
      t.bob.v += 0.11 + (rarity === 'legendary' ? 0.05 : 0);
      const at = pivot.position.clone().add(new THREE.Vector3(0, -hook.thread - 0.14, 0));
      bursts.emit(t.group, at, pal.ornament.sparkle, { count: rarity === 'legendary' ? 22 : rarity === 'rare' ? 16 : 11, speed: rarity === 'legendary' ? 0.7 : 0.5, size: 0.06 });
    }
    dirtyHooks = true;
    loop?.wake();
    return st;
  }

  function applyOrnamentPose(st) {
    st.thread.scale.set(1, Math.max(0.001, st.len), 1);
    st.holder.position.set(0, -st.len, 0);
    st.holder.scale.setScalar(st.scale * st.hook.scale * (ORNAMENT_KINDS[st.kind].treeScale ?? 1));
    st.pivot.rotation.set(-st.sz, 0, st.sx, 'XZY');
    st.holder.rotation.y = Math.atan2(st.hook.dir.x, st.hook.dir.z) + st.tw;
  }

  function removeOrnament(hook, wake = true) {
    const st = hook.ornament;
    if (!st) return;
    st.pivot.parent.remove(st.pivot);
    st.thread.geometry.dispose();
    disposeObject(st.obj);
    hook.ornament = null;
    dirtyHooks = true;
    if (wake) { render(); loop.wake(); }
  }

  // interaction: horizontal drag with inertia (vertical page scroll still works on touch)
  const spin = { angle: opts.rotation ?? 0.35, vel: 0, auto: !!opts.autoRotate && !reduced, dragging: false, lastX: 0, lastT: 0, idleT: 9, prevVel: 0 };
  const AUTO_SPEED = 0.16;
  function onDown(e) {
    if (!opts.interactive) return;
    spin.dragging = true; spin.lastX = e.clientX; spin.lastT = performance.now(); spin.vel = 0;
    canvas.setPointerCapture?.(e.pointerId);
    loop.wake();
  }
  function onMove(e) {
    if (!spin.dragging) return;
    const now = performance.now();
    const dx = e.clientX - spin.lastX;
    const dt = Math.max(1, now - spin.lastT) / 1000;
    const k = 4.2 / Math.max(240, canvas.clientWidth);
    spin.angle += dx * k;
    spin.vel = clamp(0.7 * spin.vel + 0.3 * (dx * k) / dt, -5, 5);
    spin.lastX = e.clientX; spin.lastT = now;
    spin.idleT = 0;
    dirtyHooks = true;
    loop.wake();
  }
  function onUp(e) {
    if (!spin.dragging) return;
    spin.dragging = false;
    if (performance.now() - spin.lastT > 90) spin.vel = 0;
    canvas.releasePointerCapture?.(e.pointerId);
    loop.wake();
  }
  canvas.style.touchAction = 'pan-y';
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  let time = 0, dirtyHooks = true, twinkleSkip = 0, loop = null;
  let lastHookUpdate = 0;
  const hookListeners = new Set();
  if (opts.onHooksMoved) hookListeners.add(opts.onHooksMoved);
  const _bc = new THREE.Color(), _off = new THREE.Color();

  function updateLights(dt) {
    const L = lights;
    if (L.t !== L.target) {
      const rate = dt / (L.target > L.t ? L.dur : 0.6);
      L.t = L.target > L.t ? Math.min(L.target, L.t + rate) : Math.max(L.target, L.t - rate);
    }
    const on = L.t;
    const bulbColors = pal.bulbOn.map((c) => new THREE.Color(c));
    _off.set(pal.bulbOff);
    const aOn = halo.geometry.attributes.aOn;
    bulbs.forEach((b, i) => {
      // bulbs come on in sequence, bottom to top
      const k = clamp((on * 1.15 - b.u) / 0.15, 0, 1);
      const flick = reduced ? 1 : 0.88 + 0.12 * Math.sin(time * (1.7 + (i % 5) * 0.31) + i * 1.7);
      _bc.copy(_off).lerp(bulbColors[b.colorIdx % bulbColors.length], k).multiplyScalar(1 + k * 1.6 * flick);
      bulbMesh.setColorAt(i, _bc);
      aOn.setX(i, k * 0.9);
    });
    bulbMesh.instanceColor.needsUpdate = true;
    const starOn = clamp((on - 0.75) / 0.25, 0, 1) * (topperState.on ? 1 : 0);
    aOn.setX(starHaloIdx, starOn * 0.75);
    aOn.needsUpdate = true;
    halo.visible = on > 0.001;
    mats.glow.uGlow.value = easeInOut(clamp(on * 1.1, 0, 1)) * (pal.glowStrength ?? 0.3);
    mats.star.emissive.set(pal.ornament[topperKind] ?? pal.ornament.star).multiplyScalar(0.12 + 0.5 * starOn);
    rig.setDim(1 - (1 - pal.litDim) * easeInOut(on));
  }

  function step(dt) {
    time += dt;
    let active = false;

    // turntable
    if (spin.dragging) active = true;
    else {
      spin.idleT += dt;
      const autoTarget = spin.auto && spin.idleT > 2.2 ? AUTO_SPEED : 0;
      if (Math.abs(spin.vel - autoTarget) > 0.002) {
        const k = Math.abs(spin.vel) > Math.abs(autoTarget) ? 2.2 : 0.8;
        spin.vel += (autoTarget - spin.vel) * (1 - Math.exp(-dt * k));
        active = true;
      } else spin.vel = autoTarget;
      if (spin.vel !== 0) { spin.angle += spin.vel * dt; active = true; dirtyHooks = true; }
    }
    const accel = (spin.vel - spin.prevVel) / Math.max(dt, 1e-3);
    spin.prevVel = spin.vel;
    turn.rotation.y = spin.angle;

    // ornaments: thread bounce, pendulum, twirl, and an inertial kick when the tree is flicked
    const K = 62, C = 1.25, KL = 260, CL = 9;
    let ambient = false;
    for (const h of hooks) {
      const st = h.ornament;
      if (!st) continue;
      if (reduced) { st.len = st.L; st.scale = 1; st.sx = st.sz = st.vx = st.vz = st.tw = st.twV = 0; applyOrnamentPose(st); animateOrnament(st.obj, time, true); continue; }
      const kick = -accel * 0.0012;
      st.vx += -h.dir.z * kick; st.vz += h.dir.x * kick;
      const n = 3;
      for (let s = 0; s < n; s++) {
        const d = dt / n;
        st.vx += (-K * st.sx - C * st.vx) * d; st.sx += st.vx * d;
        st.vz += (-K * st.sz - C * st.vz) * d; st.sz += st.vz * d;
        st.lenV += (-KL * (st.len - st.L) - CL * st.lenV) * d; st.len += st.lenV * d;
        st.twV += (-14 * st.tw - 0.9 * st.twV) * d; st.tw += st.twV * d;
      }
      st.scale += (1 - st.scale) * (1 - Math.exp(-dt * 16));
      applyOrnamentPose(st);
      const energy = Math.abs(st.sx) + Math.abs(st.sz) + (Math.abs(st.vx) + Math.abs(st.vz)) * 0.1 + Math.abs(st.len - st.L) + Math.abs(st.lenV) * 0.05 + Math.abs(st.twV) * 0.05 + (1 - st.scale);
      if (energy > 0.0015) { active = true; dirtyHooks = true; }
      if (animateOrnament(st.obj, time, reduced)) ambient = true;
    }

    // tier bob
    for (const t of tiers) {
      const b = t.bob;
      if (reduced) { b.a = 0; b.v = 0; }
      if (Math.abs(b.a) + Math.abs(b.v) > 1e-4) {
        b.v += (-90 * b.a - 7 * b.v) * dt; b.a += b.v * dt;
        t.group.quaternion.setFromAxisAngle(b.axis, b.a);
        active = true;
      } else if (b.a !== 0) { b.a = 0; b.v = 0; t.group.quaternion.identity(); }
    }

    // topper
    if (topperState.anim) {
      topperState.t = Math.min(1, topperState.t + dt / 1.1);
      const u = topperState.t;
      const s = topperState.on ? easeOutBack(clamp(u * 1.15, 0, 1), 2.2) : 1 - easeOutCubic(u);
      topper.scale.setScalar(Math.max(0.0001, s));
      starObj.rotation.y = topperState.on ? (1 - easeOutCubic(u)) * Math.PI * 2 : 0;
      if (u >= 1) { topperState.anim = false; if (!topperState.on) topper.visible = false; }
      active = true;
    }
    animateOrnament(starObj, time, reduced);

    // lights
    const lightsMoving = lights.t !== lights.target;
    if (lightsMoving || lights.t > 0) updateLights(dt);
    halo.material.uniforms.uTime.value = time;
    if (lightsMoving) active = true;
    const twinkling = (lights.t > 0 && !reduced) || ambient;

    if (bursts.update(dt)) active = true;
    if (isTown) {
      // the camera eases toward the pointer and sways; smoke rises from shipped chimneys
      townCam.px += (townCam.tx - townCam.px) * (1 - Math.exp(-dt * 2.5));
      townCam.py += (townCam.ty - townCam.py) * (1 - Math.exp(-dt * 2.5));
      placeTownCamera();
      if (town.puffs.length) placePuffs(time);
      if (!reduced) active = true;
    }
    if (!active && twinkling) {
      // only the twinkle is running: 30fps is plenty
      twinkleSkip = (twinkleSkip + 1) % 2;
      if (twinkleSkip) return true;
    }
    render();
    return active || twinkling;
  }

  // screen positions (CSS px over the canvas) of each building's tag anchor
  const _tp = new THREE.Vector3();
  let lastTags = 0;
  function getTownTags() {
    if (!isTown) return [];
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    return town.anchors.map((a) => {
      _tp.copy(a.pos).project(camera);
      return { key: a.key, run: a.run, x: (_tp.x + 1) / 2 * w, y: (1 - _tp.y) / 2 * h, visible: _tp.z < 1, w, h };
    });
  }

  function render() {
    renderer.render(scene, camera);
    if (isTown && opts.onTags) {
      const now = performance.now();
      if (now - lastTags > 80) { lastTags = now; opts.onTags(getTownTags()); }
    }
    if (dirtyHooks || (isTown && hookListeners.size && time - lastHookUpdate > 0.08)) {
      lastHookUpdate = time;
      dirtyHooks = false;
      if (hookListeners.size) { const hs = getHooks(); for (const cb of hookListeners) cb(hs); }
    }
  }

  // screen-space hooks (CSS px relative to the canvas)
  const _w = new THREE.Vector3(), _cam = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
  function getHooks() {
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld();
    _cam.copy(camera.position).setY(0).normalize();
    const pxPerUnit = canvas.clientHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.position.distanceTo(target));
    const out = hooks.map((h) => {
      const t = h.tierRef, st = h.ornament;
      _w.copy(h.pos); t.mesh.localToWorld(_w);
      const p = projectTo(_w, camera, canvas);
      const built = st ? st.obj.userData.built : null;
      _w.copy(h.pos); _w.y += -(st ? st.L : h.thread) + (built ? built.center : -0.11) * h.scale;
      t.mesh.localToWorld(_w);
      const c = projectTo(_w, camera, canvas);
      const dir = _w.copy(h.dir).applyAxisAngle(_up, turn.rotation.y);
      const facing = dir.x * _cam.x + dir.z * _cam.z;
      return {
        id: h.id, index: h.index, tier: h.tier,
        x: p.x, y: p.y,                 // the hook itself
        cx: c.x, cy: c.y,               // where a hung ornament's centre rests (good hit-target centre)
        r: (built ? Math.max(built.radius, built.height * 0.45) : 0.09) * h.scale * pxPerUnit, // hit radius in px
        depth: p.depth, facing, front: facing > -0.15,
        occupied: !!st, kind: st?.kind ?? null, tint: st?.tint?.tint ?? null,
      };
    });
    const top = new THREE.Vector3(0, TREE_TOP - 0.03 + TOP_LIFT + starObj.userData.built.center, 0);
    turn.localToWorld(top);
    const tp = projectTo(top, camera, canvas);
    out.push({ id: 'topper', index: hooks.length, tier: -1, x: tp.x, y: tp.y, cx: tp.x, cy: tp.y, r: 0.17 * pxPerUnit, depth: tp.depth, facing: 1, front: true, occupied: topperState.on, kind: topperState.on ? topperKind : null, tint: null });
    return out;
  }

  function setTopper(on, { animate = true } = {}) {
    on = !!on;
    if (on === topperState.on && !topperState.anim) return;
    topperState.on = on;
    topper.visible = true;
    if (!animate || reduced) {
      topperState.anim = false; topper.scale.setScalar(on ? 1 : 0.0001); topper.visible = on; starObj.rotation.y = 0;
      updateLights(0); dirtyHooks = true; render(); return;
    }
    topperState.t = 0; topperState.anim = true;
    if (on) bursts.emit(turn, new THREE.Vector3(0, TREE_TOP + 0.13, 0), pal.ornament.sparkle, { count: 26, speed: 0.9, size: 0.08, life: 1.2 });
    dirtyHooks = true;
    loop.wake();
  }

  function setLights(on, { animate = true } = {}) {
    lights.on = !!on;
    lights.target = on ? 1 : 0;
    if (!animate || reduced) { lights.t = lights.target; updateLights(0); render(); }
    loop.wake();
  }

  function setOrnaments(list = []) {
    const want = new Map(list.map((o) => [o.hookId, o]));
    for (const h of hooks) {
      const o = want.get(h.id);
      if (!o) { removeOrnament(h, false); continue; }
      const cur = h.ornament;
      const tint = normTint(o.kind, o.tint, pal);
      if (cur && cur.kind === o.kind && (cur.tint?.tint ?? null) === (tint?.tint ?? null)) continue;
      placeOrnament(h, o.kind, o.tint, false);
    }
    dirtyHooks = true;
    render();
    loop.wake();
  }

  loop = makeLoop(canvas, step);
  const stopResize = observeSize(canvas, frame);
  applyPalette();
  frame();
  if (opts.ornaments) setOrnaments(opts.ornaments);
  if (opts.topper) setTopper(true, { animate: false });
  if (opts.lights) setLights(true, { animate: false });
  turn.rotation.y = spin.angle;
  render();
  loop.wake();

  return {
    hookIds: hooks.map((h) => h.id),
    get hookDebug() { return hooks.map((h) => ({ id: h.id, tier: h.tier, push: +h.push.toFixed(3), thread: h.thread })); },
    kinds: KINDS,
    setPalette(p) { pal = resolvePalette(p); applyPalette(); render(); loop.wake(); },
    getPalette: () => pal,
    setOrnaments,
    hang(hookId, kind, tint) {
      const h = hookById.get(hookId);
      if (!h) throw new Error(`unknown hook "${hookId}"`);
      placeOrnament(h, kind, tint, !reduced);
      render();
      return new Promise((res) => setTimeout(res, reduced ? 0 : 650));
    },
    remove(hookId) { const h = hookById.get(hookId); if (h) removeOrnament(h); },
    getHooks,
    onHooksMoved(cb) { hookListeners.add(cb); cb(getHooks()); return () => hookListeners.delete(cb); },
    setTopper,
    setLights,
    setAutoRotate(on) { spin.auto = !!on && !reduced; spin.idleT = 9; loop.wake(); },
    // town: run states ('shipped' | 'today' | 'missed' | 'ahead', one per run) and the Dec 30 finale
    setTown(states, finale = false) {
      if (!isTown) return;
      const same = finale === town.finale && states.length === town.states.length && states.every((x, i) => x === town.states[i]);
      if (same) return;
      town.states = states.slice(); town.finale = !!finale;
      buildTownRuns(); render(); loop.wake();
    },
    getTownTags,
    setRotation(rad) { spin.angle = rad; spin.vel = 0; turn.rotation.y = rad; dirtyHooks = true; render(); },
    getRotation: () => spin.angle,
    resize: frame,
    render,
    toDataURL(type = 'image/png') { render(); return canvas.toDataURL(type); },
    get info() { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, programs: renderer.info.programs?.length }; },
    renderer, scene, camera,
    dispose() {
      loop.dispose(); stopResize();
      if (isTown) window.removeEventListener('pointermove', onPointer);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      bursts.clear();
      scene.traverse((o) => { o.geometry?.dispose(); if (o.material?.userData?.owned) o.material.dispose(); });
      Object.values(mats).forEach((m) => m.dispose?.());
      halo.material.dispose();
      rig.dispose();
      renderer.dispose();
      hookListeners.clear();
    },
  };
}

function mergeSimple(geos) {
  let n = 0;
  for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
    g.dispose();
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return m;
}

// ---------------------------------------------------------------------------
// ornament stage: one or several hero ornaments slowly turning, catching light on facets

/**
 * createOrnamentStage(canvas, kinds, options) -> { setKinds, setPalette, reveal(i), getScreenPositions, dispose }
 * kinds: 'duck' | ['bauble', 'duck'] | [{kind, tint}]
 * options: { palette, spin: true, reducedMotion, maxPixelRatio, spacing }
 */
export function createOrnamentStage(canvas, kinds, options = {}) {
  let pal = resolvePalette(options.palette);
  const reduced = options.reducedMotion ?? reducedMotionQuery();
  const renderer = makeRenderer(canvas, { ...options, shadows: false });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(20, 1, 0.05, 50);
  const rig = new LightRig(scene, renderer, { shadows: false, shadowCenter: [0, 0, 0] });
  const mats = makeMaterials();
  const bursts = new Bursts();
  let items = [];
  let time = 0;
  const spacing = options.spacing ?? 0.36;

  function setKinds(list) {
    for (const it of items) { scene.remove(it.root); disposeObject(it.obj); }
    const arr = (Array.isArray(list) ? list : [list]).map((k) => (typeof k === 'string' ? { kind: k } : k));
    const n = arr.length;
    items = arr.map((a, i) => {
      const obj = makeOrnament(a.kind, a.tint, pal, mats, { shadows: false });
      const b = obj.userData.built;
      const s = 0.27 / Math.max(b.height, b.radius * 2.2);
      obj.position.y = -b.center * s;
      obj.scale.setScalar(s);
      const root = new THREE.Group();
      root.position.x = (i - (n - 1) / 2) * spacing;
      root.add(obj);
      scene.add(root);
      return { kind: a.kind, obj, root, base: -0.55 + i * 0.9, pop: 1, popV: 0 };
    });
    frame();
  }

  function frame() {
    const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const n = Math.max(1, items.length);
    const needW = (n - 1) * spacing + 0.36, needH = 0.36;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const d = Math.max(needH / 2 / tanV, needW / 2 / (tanV * camera.aspect));
    camera.position.set(0, d * 0.12, d);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    const s = pointScale(renderer, camera);
    scene.traverse((o) => { if (o.isPoints) o.material.uniforms.uScale.value = s; });
    bursts.setScale(s);
    renderer.render(scene, camera);
    loop?.wake();
  }

  function step(dt) {
    time += dt;
    let active = false;
    for (const it of items) {
      if (!reduced && options.spin !== false) { it.root.rotation.y = it.base + time * 0.55; active = true; }
      else it.root.rotation.y = -0.42;
      it.popV += (-160 * (it.pop - 1) - 11 * it.popV) * dt; it.pop += it.popV * dt;
      if (Math.abs(it.pop - 1) + Math.abs(it.popV) > 1e-3) active = true;
      it.root.scale.setScalar(it.pop);
      it.root.position.y = reduced ? 0 : Math.sin(time * 1.1 + it.base) * 0.006;
      if (animateOrnament(it.obj, time, reduced)) active = true;
    }
    if (bursts.update(dt)) active = true;
    renderer.render(scene, camera);
    return active;
  }

  let loop = null;
  rig.setPalette(pal); applyMaterialPalette(mats, pal);
  loop = makeLoop(canvas, step);
  const stopResize = observeSize(canvas, frame);
  setKinds(kinds);
  loop.wake();

  return {
    setKinds,
    setPalette(p) { pal = resolvePalette(p); rig.setPalette(pal); applyMaterialPalette(mats, pal); for (const it of items) repaintOrnament(it.obj, pal); renderer.render(scene, camera); loop.wake(); },
    reveal(i = 0) {
      const it = items[i];
      if (!it || reduced) return;
      it.pop = 0.6; it.popV = 6;
      bursts.emit(it.root, new THREE.Vector3(0, 0, 0.05), pal.ornament.sparkle, { count: 16, speed: 0.35, size: 0.03 });
      loop.wake();
    },
    getScreenPositions() { scene.updateMatrixWorld(true); return items.map((it) => ({ kind: it.kind, ...projectTo(it.root.getWorldPosition(new THREE.Vector3()), camera, canvas) })); },
    render: () => renderer.render(scene, camera),
    toDataURL() { renderer.render(scene, camera); return canvas.toDataURL('image/png'); },
    dispose() { loop.dispose(); stopResize(); bursts.clear(); scene.traverse((o) => { o.geometry?.dispose(); if (o.material?.userData?.owned) o.material.dispose(); }); Object.values(mats).forEach((m) => m.dispose?.()); rig.dispose(); renderer.dispose(); },
  };
}

// ---------------------------------------------------------------------------
// renderOrnament: still PNG (data URL) from one shared offscreen renderer (one WebGL context total)

let shared = null;
export function renderOrnament(kind, { size = 512, tint, palette, angle = -0.42, wrapped = false } = {}) {
  const pal = resolvePalette(palette);
  if (!shared) {
    const canvas = document.createElement('canvas');
    const renderer = makeRenderer(canvas, { preserveDrawingBuffer: true, shadows: false });
    renderer.setPixelRatio(1);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(20, 1, 0.05, 50);
    const rig = new LightRig(scene, renderer, { shadows: false, shadowCenter: [0, 0, 0] });
    shared = { canvas, renderer, scene, camera, rig, mats: makeMaterials(), pal: null };
  }
  const S = shared;
  if (S.pal !== pal) { S.rig.setPalette(pal); applyMaterialPalette(S.mats, pal); S.pal = pal; }
  S.renderer.setSize(size, size, false);
  const obj = makeOrnament(kind, tint, pal, S.mats, { shadows: false, sparkle: false });
  const b = obj.userData.built;
  if (wrapped) for (const m of obj.userData.meshes) { paint(m.geometry, pal, null, { role: 'tissue' }); m.material = S.mats.tissue; }
  const root = new THREE.Group();
  obj.position.y = -b.center;
  root.add(obj);
  root.rotation.y = ORNAMENT_KINDS[kind].rarity === 'topper' ? 0 : angle;
  S.scene.add(root);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const tanV = Math.tan(THREE.MathUtils.degToRad(S.camera.fov) / 2);
  const d = (Math.max(sz.y, sz.x) * 1.2) / 2 / tanV + sz.z / 2;
  S.camera.aspect = 1;
  S.camera.position.set(c.x, c.y + d * 0.08, c.z + d);
  S.camera.lookAt(c);
  S.camera.updateProjectionMatrix();
  S.renderer.render(S.scene, S.camera);
  const url = S.canvas.toDataURL('image/png');
  S.scene.remove(root);
  disposeObject(root);
  return url;
}

// ---------------------------------------------------------------------------
// gift stage: wrapped box -> nudges -> open -> ornaments rise wrapped -> reveal

/**
 * createGiftStage(canvas, options) -> controller
 * options: { palette, paper?: '#hex', ribbon?: '#hex', reducedMotion, maxPixelRatio }
 */
export function createGiftStage(canvas, options = {}) {
  let pal = resolvePalette(options.palette);
  const reduced = options.reducedMotion ?? reducedMotionQuery();
  const renderer = makeRenderer(canvas, options);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.05, 50);
  const rig = new LightRig(scene, renderer, { shadowSize: 1.3, shadowCenter: [0, 0.3, 0] });
  const mats = pixelMaterials(makeMaterials(), options);
  const bursts = new Bursts();
  let time = 0, loop = null;

  // a small sugar-dusted board (or snow patch) to stand on
  let world = null;
  function ensureWorld() {
    const style = pal.world ?? 'snow';
    if (world && world.userData.style === style) return;
    if (world) { scene.remove(world); disposeObject(world); }
    world = buildWorld(style, 'tree-only', mats);
    world.scale.set(0.82, 1, 0.62);
    world.position.y = -world.userData.baseY;
    scene.add(world);
  }
  ensureWorld();

  const tint = (options.paper || options.ribbon) ? { paper: options.paper, ribbon: options.ribbon, bow: options.ribbon } : null;
  const parts = buildGiftParts(0.42);
  const box = new THREE.Group();
  const baseMesh = new THREE.Mesh(parts.base, mats.matte);
  const lid = new THREE.Group();
  const lidMesh = new THREE.Mesh(parts.lid, mats.matte);
  for (const m of [baseMesh, lidMesh]) { m.castShadow = true; m.receiveShadow = true; }
  lid.add(lidMesh);
  const LID_Y = parts.height - parts.lidHeight * 0.35;
  lid.position.y = LID_Y;
  box.add(baseMesh, lid);
  box.position.set(0, 0, -0.12);
  scene.add(box);

  const st = { y: 0, vy: 0, q: 0, qv: 0, yaw: 0, yawV: 0, tilt: 0, tiltV: 0, pending: null, airborne: false };
  const lidSt = { open: false, t: 0, gone: false, jig: 0, jigV: 0 };
  let orn = [];

  function paintAll() {
    ensureWorld();
    paintWorld(world, pal);
    paint(parts.base, pal, tint); paint(parts.lid, pal, tint);
    for (const o of orn) {
      if (o.revealed) repaintOrnament(o.obj, pal);
      else for (const m of o.obj.userData.meshes) paint(m.geometry, pal, null, { role: 'tissue' });
      { const gc = pal.rarityGlow?.[o.rarity]; if (gc) o.glow.material.uniforms.uColor.value.set(gc); o.glow.visible = !!gc; }
    }
  }

  function frame() {
    const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    // the row of three spans ~58% of the width; ornaments sit ~41% down the canvas,
    // leaving the bottom third for labels and buttons
    const needH = 1.75, needW = 2.6;
    const d = Math.max(needH / 2 / tanV, needW / 2 / (tanV * camera.aspect));
    const el = THREE.MathUtils.degToRad(13);
    let ty = 0.3;
    const row = new THREE.Vector3(0, 0.56, 0.42);
    for (let k = 0; k < 4; k++) {
      camera.position.set(0, ty + Math.sin(el) * d, Math.cos(el) * d);
      camera.lookAt(0, ty, 0);
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      const ndc = row.clone().project(camera).y;
      ty += (ndc - (1 - 2 * 0.41)) * tanV * d * 0.9;
    }
    const s = pointScale(renderer, camera);
    scene.traverse((o) => { if (o.isPoints) o.material.uniforms.uScale.value = s; });
    bursts.setScale(s);
    render();
    loop?.wake();
  }

  function nudge(level = 1) {
    level = clamp(Math.round(level), 1, 3);
    if (reduced || lidSt.open) return Promise.resolve();
    // anticipation: squash first, take off once the spring has loaded
    st.qv -= 1.4 + 0.5 * level;
    st.pending = { at: time + 0.11, vy: 0.75 + 0.42 * level, level };
    lidSt.jigV += 2 + level;
    loop.wake();
    return new Promise((res) => setTimeout(res, 520 + level * 90));
  }

  function open() {
    if (lidSt.open) return Promise.resolve();
    lidSt.open = true;
    if (reduced) { lidSt.gone = true; lid.visible = false; render(); return Promise.resolve(); }
    lidSt.t = 0;
    st.qv -= 1.6;
    bursts.emit(box, new THREE.Vector3(0, parts.height + 0.02, 0), pal.ornament.sparkle, { count: 20, speed: 0.75, size: 0.05, up: 0.8 });
    loop.wake();
    return new Promise((res) => setTimeout(res, 900));
  }

  const slotsFor = (n) => (n === 1 ? [0] : n === 2 ? [-0.3, 0.3] : [-0.52, 0, 0.52]);

  function clearOrnaments() {
    for (const o of orn) { scene.remove(o.root); scene.remove(o.glow); disposeObject(o.obj); disposeObject(o.glow); }
    orn = [];
  }

  // kinds: ['duck', 'bauble', {kind:'bauble', tint:'#D42E2A'}]; sorted worst -> best (left -> right)
  function showOrnaments(kinds = []) {
    clearOrnaments();
    const list = kinds.slice(0, 3).map((k, i) => (typeof k === 'string' ? { kind: k, i } : { ...k, i }))
      .sort((a, b) => (RARITY_RANK[ORNAMENT_KINDS[a.kind].rarity] - RARITY_RANK[ORNAMENT_KINDS[b.kind].rarity]) || a.i - b.i);
    const xs = slotsFor(list.length);
    const sc = pointScale(renderer, camera);
    orn = list.map((k, i) => {
      const obj = makeOrnament(k.kind, k.tint, pal, mats, { shadows: true, sparkle: true });
      const fullMats = obj.userData.meshes.map((m) => m.material);
      for (const m of obj.userData.meshes) { paint(m.geometry, pal, null, { role: 'tissue' }); m.material = mats.tissue; }
      if (obj.userData.sparkles) { obj.userData.sparkles.visible = false; obj.userData.sparkles.material.uniforms.uScale.value = sc; }
      if (obj.userData.flame) obj.userData.flame.visible = false;
      const b = obj.userData.built;
      const s = 0.36 / Math.max(b.height, b.radius * 2.4);
      obj.scale.setScalar(s);
      obj.position.y = -b.center * s;
      const root = new THREE.Group();
      root.add(obj);
      scene.add(root);
      const rarity = ORNAMENT_KINDS[k.kind].rarity;
      const glow = makeGlowDisc(0.24);
      const glowColor = pal.rarityGlow?.[rarity];
      if (glowColor) glow.material.uniforms.uColor.value.set(glowColor); else glow.visible = false;
      glow.position.set(xs[i], 0.02, 0.42);
      scene.add(glow);
      obj.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(obj);
      const o = {
        kind: k.kind, rarity, obj, root, glow, fullMats, revealed: false, s, minY: bb.min.y, maxY: bb.max.y,
        from: new THREE.Vector3(0, parts.height * 0.7, -0.12), to: new THREE.Vector3(xs[i], 0.56, 0.42),
        t: reduced ? 1 : -i * 0.16, pop: 1, popV: 0, spinBase: -0.5 + i * 0.4, flash: 0, catchT: 0,
      };
      placeRising(o);
      return o;
    });
    render();
    loop.wake();
    return orn.map((o) => o.kind);
  }

  function placeRising(o) {
    const u = clamp(o.t, 0, 1);
    const e = easeOutCubic(u);
    const up = Math.sin(Math.min(1, u * 1.4) * Math.PI * 0.5);
    // rise out of the box, then arc forward into the row
    o.root.position.set(
      o.from.x + (o.to.x - o.from.x) * e,
      o.from.y + (o.to.y - o.from.y) * e + Math.sin(u * Math.PI) * 0.3,
      o.from.z + (o.to.z - o.from.z) * e,
    );
    o.root.visible = o.t > 0 || reduced;
    o.root.scale.setScalar(Math.max(0.001, (0.35 + 0.65 * up) * o.pop));
    o.glow.material.uniforms.uA.value = (o.revealed ? 0.34 : 0.24) * easeInOut(clamp((o.t - 0.6) / 0.4, 0, 1)) + o.flash * 0.3;
  }

  function reveal(i) {
    const o = orn[i];
    if (!o || o.revealed) return Promise.resolve();
    o.revealed = true;
    const swap = () => {
      o.obj.userData.meshes.forEach((m, k) => { m.material = o.fullMats[k]; });
      repaintOrnament(o.obj, pal);
      if (o.obj.userData.sparkles) o.obj.userData.sparkles.visible = true;
      if (o.obj.userData.flame) o.obj.userData.flame.visible = true;
    };
    if (reduced) { swap(); placeRising(o); render(); return Promise.resolve(); }
    o.popV = 5.5; o.flash = 1;
    setTimeout(() => { swap(); loop.wake(); }, 90);
    const legendary = o.rarity === 'legendary';
    bursts.emit(o.root, new THREE.Vector3(0, 0, 0.1), legendary ? pal.ornament.sparkle : '#ffffff',
      { count: legendary ? 26 : 12, speed: legendary ? 0.9 : 0.5, size: legendary ? 0.08 : 0.05 });
    if (legendary) o.catchT = 1;
    loop.wake();
    return new Promise((res) => setTimeout(res, 600));
  }

  function step(dt) {
    time += dt;
    let active = false;
    if (st.pending && time >= st.pending.at) {
      st.vy = st.pending.vy; st.airborne = true;
      st.qv += 2.2 + st.pending.level * 0.5;
      st.yawV += (Math.random() < 0.5 ? -1 : 1) * (1.3 + st.pending.level * 0.9);
      st.tiltV += (Math.random() < 0.5 ? -1 : 1) * (0.9 + st.pending.level * 0.6);
      st.pending = null;
    }
    // box: spring squash (q), ballistic hop (y), yaw and tilt springs
    for (let s = 0, n = 4; s < n; s++) {
      const d = dt / n;
      if (st.airborne) {
        st.vy -= 5.4 * d; st.y += st.vy * d;
        if (st.y <= 0) { st.y = 0; st.airborne = false; st.qv -= Math.abs(st.vy) * 2.0; st.vy = 0; }
      }
      st.qv += (-260 * st.q - 13 * st.qv) * d; st.q += st.qv * d;
      st.yawV += (-40 * st.yaw - 5 * st.yawV) * d; st.yaw += st.yawV * d;
      st.tiltV += (-120 * st.tilt - 9 * st.tiltV) * d; st.tilt += st.tiltV * d;
      lidSt.jigV += (-300 * lidSt.jig - 10 * lidSt.jigV) * d; lidSt.jig += lidSt.jigV * d;
    }
    const q = clamp(st.q, -0.35, 0.35);
    // once ornaments are out, the box steps back so the row reads cleanly
    const backT = orn.length ? 1 : 0;
    st.back = reduced ? backT : (st.back ?? 0) + (backT - (st.back ?? 0)) * (1 - Math.exp(-dt * 3));
    if (Math.abs(backT - st.back) > 1e-3) active = true;
    // the emptied box shrinks away so nothing sits behind the reveal row
    const bs = Math.max(0.001, 1 - st.back);
    box.visible = bs > 0.01;
    box.position.set(0, st.y - 0.1 * st.back, -0.12 - 0.3 * st.back);
    box.scale.set((1 - q * 0.55) * bs, (1 + q) * bs, (1 - q * 0.55) * bs);
    box.rotation.set(0, -0.38 + st.yaw * 0.12, st.tilt * 0.06);
    if (st.pending || st.airborne || Math.abs(st.q) + Math.abs(st.qv) + Math.abs(st.yaw) + Math.abs(st.yawV) + Math.abs(st.tilt) + Math.abs(st.tiltV) > 1e-3) active = true;
    // lid: jiggles on nudges; on open it lifts, drifts up and away, and fades
    if (lidSt.open && !lidSt.gone) {
      lidSt.t += dt;
      const u = lidSt.t;
      lid.position.set(u * 0.3, LID_Y + u * 0.8 + u * u * 0.25, -u * 0.25);
      lid.rotation.set(-u * 0.45, u * 0.8, u * 0.5);
      lid.scale.setScalar(Math.max(0.001, clamp(1 - (u - 0.7) / 0.6, 0, 1)));
      if (u > 1.3) { lidSt.gone = true; lid.visible = false; }
      active = true;
    } else if (!lidSt.open) {
      lid.position.y = LID_Y + Math.max(0, lidSt.jig) * 0.03;
      lid.rotation.z = lidSt.jig * 0.05;
      if (Math.abs(lidSt.jig) + Math.abs(lidSt.jigV) > 1e-3) active = true;
    }
    let catchLight = 0;
    for (const o of orn) {
      if (o.t < 1) { o.t = Math.min(1, o.t + dt / 1.1); active = true; }
      o.popV += (-170 * (o.pop - 1) - 10 * o.popV) * dt; o.pop += o.popV * dt;
      o.flash = Math.max(0, o.flash - dt * 2.2);
      if (Math.abs(o.pop - 1) + Math.abs(o.popV) + o.flash > 1e-3) active = true;
      placeRising(o);
      // sway around face-on (never edge-on: flat ornaments like the pizza keep their face)
      if (!reduced) { o.root.rotation.y = -0.15 + 0.55 * Math.sin(time * 0.6 + o.spinBase * 3); active = true; }
      else o.root.rotation.y = -0.35;
      if (animateOrnament(o.obj, time, reduced)) active = true;
      if (o.catchT > 0) { o.catchT = Math.max(0, o.catchT - dt * 0.8); catchLight = Math.max(catchLight, Math.sin(o.catchT * Math.PI)); active = true; }
    }
    // legendary catch-light: the key swells briefly across the facets
    rig.key.intensity = pal.light.keyIntensity * (1 + 0.8 * catchLight);
    if (bursts.update(dt)) active = true;
    render();
    return active;
  }

  function render() { renderer.render(scene, camera); }

  rig.setPalette(pal); applyMaterialPalette(mats, pal);
  paintAll();
  loop = makeLoop(canvas, step);
  const stopResize = observeSize(canvas, frame);
  frame();

  return {
    nudge, open, showOrnaments, reveal,
    revealAll() { return Promise.all(orn.map((_, i) => reveal(i))); },
    // CSS px relative to the canvas, at each ornament's settled pose:
    // (x, y) = centre, (bottomX, bottomY) = bottom-centre (hang labels from here), top = top edge y
    getOrnamentScreenPositions() {
      camera.updateMatrixWorld();
      return orn.map((o) => {
        const c = projectTo(o.to, camera, canvas);
        const b = projectTo(o.to.clone().add(new THREE.Vector3(0, o.minY, 0)), camera, canvas);
        const t = projectTo(o.to.clone().add(new THREE.Vector3(0, o.maxY, 0)), camera, canvas);
        return { kind: o.kind, name: ORNAMENT_KINDS[o.kind].name, rarity: o.rarity, revealed: o.revealed, x: c.x, y: c.y, bottomX: b.x, bottomY: b.y, bottom: b.y, top: t.y };
      });
    },
    setPalette(p) { pal = resolvePalette(p); rig.setPalette(pal); applyMaterialPalette(mats, pal); paintAll(); render(); },
    reset() {
      Object.assign(lidSt, { open: false, t: 0, gone: false, jig: 0, jigV: 0 });
      lid.visible = true; lid.scale.setScalar(1); lid.position.set(0, LID_Y, 0); lid.rotation.set(0, 0, 0);
      clearOrnaments();
      render();
      loop.wake();
    },
    render,
    toDataURL() { render(); return canvas.toDataURL('image/png'); },
    dispose() { loop.dispose(); stopResize(); bursts.clear(); clearOrnaments(); scene.traverse((o) => o.geometry?.dispose()); Object.values(mats).forEach((m) => m.dispose?.()); rig.dispose(); renderer.dispose(); },
  };
}
