// Low-poly geometry for the tree, its world, the gift and the ornaments.
// Everything is built from seeded randomness, so the tree is identical on every load.
// Geometry is non-indexed and flat-shaded; every face carries a colour *role* plus a
// little variation, and paint() turns roles into vertex colours for a given palette.

import * as THREE from 'three';

// ---------------------------------------------------------------------------
// utilities

export function makeRng(seed = 1) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (e0, e1, x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

// Jitter vertices keyed by (rounded) position so shared corners move together and no cracks open.
export function jitterByPosition(geo, amount, seed = 7, mask) {
  const p = geo.attributes.position;
  const r = makeRng(seed);
  const map = new Map();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (mask && !mask(x, y, z)) continue;
    const key = `${Math.round(x * 2e3)},${Math.round(y * 2e3)},${Math.round(z * 2e3)}`;
    let o = map.get(key);
    if (!o) { o = [(r() * 2 - 1) * amount, (r() * 2 - 1) * amount, (r() * 2 - 1) * amount]; map.set(key, o); }
    p.setXYZ(i, x + o[0], y + o[1], z + o[2]);
  }
  p.needsUpdate = true;
  return geo;
}

// ---------------------------------------------------------------------------
// Facet builder

const _ab = new THREE.Vector3(), _ac = new THREE.Vector3(), _n = new THREE.Vector3();

export class Facets {
  constructor(seed = 1) {
    this.pos = [];
    this.faces = [];
    this.rand = makeRng(seed);
  }

  // o: { out: Vector3 | (centroid)=>Vector3, t, ao, jit, tag }
  tri(a, b, c, role, o = {}) {
    if (o.out) {
      _ab.subVectors(b, a); _ac.subVectors(c, a); _n.crossVectors(_ab, _ac);
      const cen = V((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3);
      const out = typeof o.out === 'function' ? o.out(cen) : o.out;
      if (_n.dot(out) < 0) { const t = b; b = c; c = t; }
    }
    this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    this.faces.push({
      role,
      t: o.t ?? 0.5,
      ao: o.ao ?? 1,
      v: (this.rand() * 2 - 1) * (o.jit ?? 1),
      r: this.rand(),
      glow: 0,
    });
  }

  quad(a, b, c, d, role, o) { this.tri(a, b, c, role, o); this.tri(a, c, d, role, o); }

  // Append a three.js geometry. `role` may be a string or fn(centroid, normal, index) -> role | {role, ...opts}
  add(geo, role, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position;
    const a = V(), b = V(), c = V();
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      let r = role, opts = o;
      if (typeof role === 'function') {
        _ab.subVectors(b, a); _ac.subVectors(c, a); _n.crossVectors(_ab, _ac).normalize();
        const cen = V((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3);
        const res = role(cen, _n.clone(), i / 3);
        if (typeof res === 'string') r = res; else { r = res.role; opts = { ...o, ...res }; }
      }
      this.tri(a.clone(), b.clone(), c.clone(), r, opts);
    }
    return this;
  }

  transform(fn) {
    const v = V();
    for (let i = 0; i < this.pos.length; i += 3) {
      v.set(this.pos[i], this.pos[i + 1], this.pos[i + 2]); fn(v);
      this.pos[i] = v.x; this.pos[i + 1] = v.y; this.pos[i + 2] = v.z;
    }
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(this.pos.length), 3));
    g.computeVertexNormals(); // non-indexed => flat normals
    g.computeBoundingSphere();
    g.userData.faces = this.faces;
    return g;
  }
}

// ---------------------------------------------------------------------------
// painting: roles -> colours

const _c1 = new THREE.Color(), _c2 = new THREE.Color(), _c3 = new THREE.Color();

function ramp(stops, t, out) {
  const n = stops.length - 1;
  const x = clamp01(t) * n;
  const i = Math.min(n - 1, Math.floor(x));
  _c2.set(stops[i]); _c3.set(stops[i + 1]);
  return out.copy(_c2).lerp(_c3, x - i);
}

// tint: { tint: '#hex' } per-instance override (bauble colour)
export function resolveRole(face, pal, tint, out) {
  const role = face.role;
  const o = pal.ornament;
  switch (role) {
    case 'foliage': return ramp(pal.foliage, face.t, out);
    case 'foliageUnder': return out.set(pal.foliageUnder);
    case 'snow': return out.set(pal.snow).lerp(_c2.set(pal.snowShade), face.r * 0.8);
    case 'ground': return out.set(pal.ground).lerp(_c2.set(pal.groundShade), face.r * 0.55 + (face.t || 0) * 0.45);
    case 'sugar': return out.set(pal.sugar ?? pal.snow).lerp(_c2.set(pal.sugarShade ?? pal.snowShade), face.r * 0.7);
    case 'boardEdge': return out.set(pal.boardEdge ?? pal.groundShade);
    case 'gum0': return out.set(pal.gumdrops[0]);
    case 'gum1': return out.set(pal.gumdrops[1]);
    case 'gum2': return out.set(pal.gumdrops[2]);
    case 'window': return out.set(pal.window);
    case 'trunk': return out.set(pal.trunk);
    case 'ink': return out.set(pal.ink);
    case 'distant': return ramp(pal.distant, face.t, out);
    case 'tint': return out.set(tint?.tint ?? o.baubles[0]);
    case 'tissue': return out.set(pal.gift.tissue).lerp(_c2.set(pal.snowShade), face.r * 0.6);
    case 'lift.cable': return out.set(pal.lift.cable);
    case 'lift.chair': return out.set(pal.lift.chair);
    case 'lift.seat': return out.set(pal.lift.seat);
    case 'gift.paper': return out.set(tint?.paper ?? pal.gift.paper);
    case 'gift.ribbon': return out.set(tint?.ribbon ?? pal.gift.ribbon);
    case 'gift.bow': return out.set(tint?.bow ?? pal.gift.bow);
    default:
      if (role[0] === '#') return out.set(role); // literal palette colour (the town)
      if (role.startsWith('o.')) {
        const k = role.slice(2);
        if (k === 'candy0') return out.set(o.candy[0]);
        if (k === 'candy1') return out.set(o.candy[1]);
        if (k === 'snowflake') return out.set(o.snowflake).lerp(_c2.set(o.snowflakeShade), face.r);
        return out.set(o[k] ?? '#ff00ff');
      }
      return out.set('#ff00ff');
  }
}

export function paint(geo, pal, tint, opts = {}) {
  const faces = geo.userData.faces;
  const col = geo.attributes.color;
  const snowCaps = pal.snowCaps !== false;
  const override = opts.role; // e.g. 'tissue' to paint everything as wrapping paper
  for (let f = 0; f < faces.length; f++) {
    const face = faces[f];
    let fc = face;
    if (override) fc = { ...face, role: override };
    else if (!snowCaps && face.role === 'snow') fc = { ...face, role: 'foliage' };
    resolveRole(fc, pal, tint, _c1);
    const amt = (fc.role === 'foliage' ? pal.foliageVar : 0.03) * (opts.varScale ?? 1);
    if (face.v) _c1.offsetHSL(face.v * amt * 0.08, 0, face.v * amt);
    if (face.ao !== 1) {
      if (fc.role === 'ground' || fc.role === 'sugar') _c1.lerp(_c2.set(pal.groundAO), 1 - face.ao);
      else _c1.multiplyScalar(face.ao);
    }
    for (let k = 0; k < 3; k++) col.setXYZ(f * 3 + k, _c1.r, _c1.g, _c1.b);
  }
  col.needsUpdate = true;
  return geo;
}

// ---------------------------------------------------------------------------
// the tree

export const TREE_TIERS = [
  { yBot: 0.62, h: 1.06, R: 1.06, n: 9 },
  { yBot: 1.06, h: 0.98, R: 0.88, n: 8 },
  { yBot: 1.48, h: 0.90, R: 0.70, n: 8 },
  { yBot: 1.87, h: 0.82, R: 0.53, n: 7 },
  { yBot: 2.23, h: 0.80, R: 0.36, n: 6 },
];
export const TREE_TOP = 3.03;

// hooks per tier (bottom -> top), 18 total. The bottom tier carries none, so every ornament
// hangs against foliage with clear air below it.
const HOOK_COUNTS = [0, 7, 6, 3, 2];
// ornaments get a little smaller toward the top, like a real tree
export const HOOK_SCALE = [1, 1, 0.95, 0.85, 0.75];

function tierRings(T, i, rnd, scale = 1, rotIn) {
  const { yBot, h, R, n } = T;
  const yTop = yBot + h;
  const rot = rotIn ?? ((i * 2.39996) % ((Math.PI * 2) / n)) + 0.15;
  const N = 2 * n;
  // per-column character, decided once so every ring agrees (hand-made irregularity)
  const cols = [];
  for (let k = 0; k < N; k++) {
    const tip = k % 2 === 0;
    cols.push({
      tip,
      th: rot + (k * Math.PI) / n + (rnd() * 2 - 1) * (tip ? 0.07 : 0.05),
      rs: 1 + (rnd() * 2 - 1) * (tip ? 0.085 : 0.05),
      droop: tip ? (0.045 + rnd() * 0.05) * h : 0,
      snow: 0.75 + rnd() * 0.5,
      drip: tip ? 1.0 + rnd() * 0.45 : (rnd() < 0.5 ? 2.4 + rnd() * 1.4 : 0.7),
    });
  }
  const at = (c, rr, y) => V(Math.cos(c.th) * rr, y, Math.sin(c.th) * rr);
  const rad = (c, f) => f * R * (c.tip ? c.rs : lerp(1, c.rs, 0.5));
  const ring = (f, tipR, valR, jitY = 0.012) =>
    cols.map((c) => at(c, rad(c, c.tip ? tipR : valR), yTop - f * h + (rnd() * 2 - 1) * jitY * h));

  const apex = V((rnd() - 0.5) * 0.02, yTop, (rnd() - 0.5) * 0.02);
  const r1 = ring(0.34, 0.40, 0.31);
  const r2 = ring(0.64, 0.70, 0.50);
  // snow line: irregular, lower at tips where the snow sits on the bough
  const sl = cols.map((c) => {
    const f = c.tip ? 0.885 + (1 - c.snow) * 0.05 : 0.875 + (1 - c.snow) * 0.03;
    const y = yTop - f * h - (c.tip ? c.droop * 0.6 : -0.04 * h);
    return at(c, rad(c, c.tip ? 0.905 : 0.615), y);
  });
  const rim = cols.map((c) => at(c, rad(c, c.tip ? 1.0 : 0.64), c.tip ? yBot - c.droop : yBot + 0.07 * h));
  const lipT = 0.026 * scale + 0.008 * h;
  const lip = rim.map((p, k) => V(p.x * 0.975, p.y - lipT * cols[k].drip, p.z * 0.975));
  const bough = lip.map((p) => V(p.x * 0.86, p.y - 0.02 * h, p.z * 0.86));
  const inner = cols.map((c) => at(c, R * 0.16, yBot + 0.14 * h));
  return { apex, r1, r2, sl, rim, lip, bough, inner, cols, yTop };
}

function buildTierFacets(F, rings, xf = (p) => p, tOf, roleGreen = 'foliage', aoScale = 1) {
  const X = (arr) => arr.map(xf);
  const apex = xf(rings.apex), r1 = X(rings.r1), r2 = X(rings.r2), sl = X(rings.sl), rim = X(rings.rim);
  const lip = X(rings.lip), bough = X(rings.bough), inner = X(rings.inner), cols = rings.cols;
  const c0 = xf(V(0, 0, 0));
  const N = cols.length;
  const out = (c) => V(c.x - c0.x, 0.35 * Math.hypot(c.x - c0.x, c.z - c0.z), c.z - c0.z);
  const downOut = (c) => V(c.x - c0.x, -0.6, c.z - c0.z);
  const down = V(0, -1, 0);
  const A = (v) => 1 - (1 - v) * aoScale;
  for (let k = 0; k < N; k++) {
    const j = (k + 1) % N;
    const tipK = cols[k].tip;
    F.tri(apex, r1[k], r1[j], roleGreen, { out, t: tOf(r1[k]) * 0.85, ao: A(0.62) });
    const band = (P, Q, role, ao, aoTip = ao) => {
      const a = P[k], b = P[j], c = Q[j], d = Q[k];
      const o1 = { out, t: tOf(a), ao: A(tipK ? aoTip : ao) };
      // split each quad so the ridge gets mirrored facets
      if (tipK) { F.tri(a, b, d, role, o1); F.tri(b, c, d, role, o1); }
      else { F.tri(a, b, c, role, o1); F.tri(a, c, d, role, o1); }
    };
    band(r1, r2, roleGreen, 0.80, 0.84);
    band(r2, sl, roleGreen, 0.95, 1.0);
    band(sl, rim, 'snow', 1.0);
    band(rim, lip, 'snow', 0.97);
    F.tri(lip[k], lip[j], bough[j], roleGreen, { out: downOut, t: tOf(lip[k]) * 0.6, ao: A(0.62) });
    F.tri(lip[k], bough[j], bough[k], roleGreen, { out: downOut, t: tOf(lip[k]) * 0.6, ao: A(0.62) });
    F.tri(bough[k], bough[j], inner[j], roleGreen === 'foliage' ? 'foliageUnder' : roleGreen, { out: down, t: 0, ao: roleGreen === 'foliage' ? 1 : 0.55 });
    F.tri(bough[k], inner[j], inner[k], roleGreen === 'foliage' ? 'foliageUnder' : roleGreen, { out: down, t: 0, ao: roleGreen === 'foliage' ? 1 : 0.55 });
  }
}

export function buildTree(seed = 26, { ornScale = 2 } = {}) {
  const rnd = makeRng(seed);
  const tiers = [];
  const tOf = (p) => clamp01((p.y - 0.57) / (TREE_TOP - 0.57));
  for (let i = 0; i < TREE_TIERS.length; i++) {
    const T = TREE_TIERS[i];
    // each tier's bough tips sit over the valleys of the tier below, so ornaments hang in the notches
    const rot = TREE_TIERS.slice(0, i).reduce((acc, t) => acc + Math.PI / t.n, 0.15);
    const rings = tierRings(T, i, rnd, 1, rot);
    const F = new Facets(seed * 31 + i), I = new Facets(seed * 17 + i);
    const router = { tri: (a, b, c, role, o) => (role === 'snow' ? I : F).tri(a, b, c, role, o) };
    buildTierFacets(router, rings, (p) => p, tOf);
    const hooks = []; // chosen below, once every tier exists
    // garland: draped swags between ridge anchors
    const anchors = rings.cols.map((c, k) => {
      if (!c.tip) return null;
      const a = rings.r2[k].clone().lerp(rings.sl[k], 0.5);
      const d = V(a.x, 0, a.z).normalize();
      return a.add(d.multiplyScalar(0.028)).add(V(0, 0.01, 0));
    }).filter(Boolean);
    const bulbs = [], wire = [];
    const nA = anchors.length;
    for (let a = 0; a < nA; a++) {
      const A = anchors[a], B = anchors[(a + 1) % nA];
      const mid = A.clone().add(B).multiplyScalar(0.5);
      const midR = Math.hypot(mid.x, mid.z);
      const want = (Math.hypot(A.x, A.z) + Math.hypot(B.x, B.z)) * 0.5 * 0.985;
      mid.x *= want / midR; mid.z *= want / midR;
      mid.y -= 0.085 * T.R + 0.02;
      const curve = new THREE.QuadraticBezierCurve3(A, mid, B);
      for (let s = 0; s < 3; s++) bulbs.push({ pos: curve.getPoint(s / 3 + 0.02), order: i + (a + s / 3) / nA });
      for (let s = 0; s <= 6; s++) wire.push(curve.getPoint(s / 6));
    }
    const geo = F.build();
    // per-face glow: facets near a bulb pick up warm light when the string is lit
    const P = geo.attributes.position, faces = geo.userData.faces, cen = V(), tmp = V();
    for (let f = 0; f < faces.length; f++) {
      cen.set(0, 0, 0);
      for (let q = 0; q < 3; q++) cen.add(tmp.fromBufferAttribute(P, f * 3 + q));
      cen.multiplyScalar(1 / 3);
      let dmin = 9;
      for (const b of bulbs) dmin = Math.min(dmin, b.pos.distanceTo(cen));
      faces[f].glow = smooth(0.30 * (0.6 + 0.4 * T.R), 0.04, dmin);
    }
    const glow = new Float32Array(P.count);
    for (let f = 0; f < faces.length; f++) for (let q = 0; q < 3; q++) glow[f * 3 + q] = faces[f].glow;
    geo.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
    tiers.push({ T, geo, icingGeo: I.build(), hooks, bulbs, wire, pivotY: T.yBot, rings });
  }
  chooseHooks(tiers, ornScale);

  const TF = new Facets(seed + 5);
  const trunk = new THREE.CylinderGeometry(0.07, 0.11, 1.0, 6, 2);
  trunk.translate(0, 0.42, 0);
  jitterByPosition(trunk, 0.008, seed + 3);
  TF.add(trunk, (c, n) => ({ role: 'trunk', ao: n.y < -0.5 ? 0.5 : (c.y > 0.62 ? 0.55 : 1) }));
  return { tiers, trunkGeo: TF.build() };
}

// a small spruce for the background (merged into one mesh by the caller)
export function addDistantSpruce(F, seed, scale, at) {
  const rnd = makeRng(seed);
  const tiers = [
    { yBot: 0.25, h: 0.95, R: 0.62, n: 7 },
    { yBot: 0.70, h: 0.85, R: 0.46, n: 6 },
    { yBot: 1.10, h: 0.80, R: 0.30, n: 5 },
  ];
  const xf = (p) => V(at.x + p.x * scale, at.y + p.y * scale, at.z + p.z * scale);
  for (let i = 0; i < tiers.length; i++) {
    const rg = tierRings(tiers[i], i + seed, rnd, 0.6);
    buildTierFacets(F, rg, xf, (p) => clamp01((p.y - at.y) / (1.9 * scale)), 'distant', 0.6);
  }
  const trunk = new THREE.CylinderGeometry(0.06, 0.08, 0.4, 5);
  trunk.translate(0, 0.15, 0); trunk.scale(scale, scale, scale); trunk.translate(at.x, at.y, at.z);
  F.add(trunk, 'trunk');
}

// ---------------------------------------------------------------------------
// ground: a faceted snow mound (tree-only) or a small ski hill (hill)

export function groundHeight(x, z, kind) {
  const r = Math.hypot(x, z);
  let y = 0.10 * Math.exp(-(r * r) / 1.4) - 0.05 * smooth(1.0, 3.2, r);
  if (kind === 'hill') {
    const back = smooth(-1.6, -9.0, z);
    y += back * back * (3.1 + 0.55 * Math.sin(x * 0.45 + 1.3) + 0.25 * Math.sin(x * 1.1));
    y -= 0.18 * smooth(2.5, 6.5, r) * (1 - back);
  }
  return y;
}

export function buildGround(kind, seed = 9) {
  const rnd = makeRng(seed);
  const F = new Facets(seed);
  const radii = kind === 'hill'
    ? [0, 0.32, 0.7, 1.15, 1.7, 2.4, 3.3, 4.4, 5.8, 7.4, 9.4, 12]
    : [0, 0.32, 0.7, 1.15, 1.65, 2.2];
  const seg = kind === 'hill' ? 22 : 14;
  const rings = radii.map((r, ri) => {
    const pts = [];
    for (let s = 0; s < seg; s++) {
      const th = (s / seg) * Math.PI * 2 + (ri % 2) * (Math.PI / seg) + (ri ? (rnd() * 2 - 1) * 0.08 : 0);
      const rr = r * (1 + (ri ? (rnd() * 2 - 1) * 0.05 : 0));
      const x = Math.cos(th) * rr, z = Math.sin(th) * rr;
      let y = groundHeight(x, z, kind) + (ri ? (rnd() * 2 - 1) * 0.012 * Math.min(1, r) : 0);
      if (kind !== 'hill' && ri === radii.length - 1) y -= 0.07;
      pts.push(V(x, y, z));
    }
    return pts;
  });
  const up = V(0, 1, 0);
  const aoAt = (c) => {
    const r = Math.hypot(c.x, c.z);
    return 1 - 0.5 * Math.exp(-(r * r) / 0.09) - 0.16 * Math.exp(-(r * r) / 0.9);
  };
  const shadeAt = (c) => clamp01(Math.hypot(c.x, c.z) / 10);
  const cen = (a, b, c) => V((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3);
  const center = V(0, groundHeight(0, 0, kind), 0);
  for (let ri = 0; ri < rings.length - 1; ri++) {
    const A = rings[ri], B = rings[ri + 1];
    for (let s = 0; s < seg; s++) {
      const s1 = (s + 1) % seg;
      if (ri === 0) {
        const c = cen(center, B[s], B[s1]);
        F.tri(center, B[s], B[s1], 'ground', { out: up, ao: aoAt(c), t: shadeAt(c) });
        continue;
      }
      // ring ri+1 is rotated half a step relative to ring ri when ri is odd
      const o = ri % 2 ? 1 : 0;
      const a = A[s], b = A[s1], c = B[(s + o) % seg], d = B[(s1 + o) % seg];
      // pick the shorter diagonal for nicer triangles
      const c1 = cen(a, b, c);
      if (a.distanceTo(d) < b.distanceTo(c)) {
        F.tri(a, b, d, 'ground', { out: up, ao: aoAt(c1), t: shadeAt(c1) });
        const c2 = cen(a, d, c); F.tri(a, d, c, 'ground', { out: up, ao: aoAt(c2), t: shadeAt(c2) });
      } else {
        F.tri(a, b, c, 'ground', { out: up, ao: aoAt(c1), t: shadeAt(c1) });
        const c2 = cen(b, d, c); F.tri(b, d, c, 'ground', { out: up, ao: aoAt(c2), t: shadeAt(c2) });
      }
    }
  }
  return F.build();
}

export const DISTANT_SPRUCES = [
  { x: -3.4, z: -4.6, s: 0.62, seed: 3 },
  { x: -2.3, z: -6.4, s: 0.5, seed: 8 },
  { x: 2.9, z: -4.0, s: 0.7, seed: 5 },
  { x: 4.3, z: -6.0, s: 0.52, seed: 12 },
  { x: 1.4, z: -7.6, s: 0.44, seed: 21 },
];

export function buildDistant() {
  const F = new Facets(77);
  for (const d of DISTANT_SPRUCES) addDistantSpruce(F, d.seed, d.s, V(d.x, groundHeight(d.x, d.z, 'hill') - 0.04, d.z));
  return F.build();
}

// chairlift: two towers and a cable. Returns geometry + cable end points (world space).
export function buildLift() {
  const F = new Facets(91);
  const ta = V(-5.4, 0, -2.4), tb = V(1.9, 0, -9.6);
  ta.y = groundHeight(ta.x, ta.z, 'hill'); tb.y = groundHeight(tb.x, tb.z, 'hill');
  const H = 1.3;
  for (const t of [ta, tb]) {
    const pole = new THREE.CylinderGeometry(0.022, 0.034, H, 5); pole.translate(t.x, t.y + H / 2, t.z);
    F.add(pole, 'lift.chair');
    const arm = new THREE.BoxGeometry(0.4, 0.028, 0.028); arm.translate(t.x, t.y + H, t.z);
    F.add(arm, 'lift.chair');
  }
  return { geo: F.build(), cable: [ta.clone().add(V(0, H - 0.015, 0)), tb.clone().add(V(0, H - 0.015, 0))] };
}

export function buildChair() {
  const F = new Facets(93);
  const box = (w, h, d, x, y, z, role) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(x, y, z); F.add(b, role); };
  box(0.016, 0.34, 0.016, 0, -0.17, 0, 'lift.chair');
  box(0.05, 0.03, 0.03, 0, -0.005, 0, 'lift.chair');
  box(0.34, 0.032, 0.16, 0, -0.34, 0.03, 'lift.seat');
  box(0.34, 0.14, 0.028, 0, -0.27, -0.05, 'lift.seat');
  box(0.36, 0.014, 0.014, 0, -0.21, 0.13, 'lift.chair');
  return F.build();
}

// gift: separate base and lid so the lid can lift away
export function buildGiftParts(size = 0.42, seed = 95) {
  const base = new Facets(seed), lid = new Facets(seed + 1);
  const s = size, h = size * 0.78, lh = size * 0.2, rw = size * 0.17;
  const box = (F, w, hh, d, x, y, z, role, jit = 0.004) => {
    const b = new THREE.BoxGeometry(w, hh, d, 1, 1, 1);
    jitterByPosition(b, jit * s, seed + Math.round(w * 1000 + y * 100));
    b.translate(x, y, z);
    F.add(b, role);
  };
  box(base, s, h, s, 0, h / 2, 0, 'gift.paper', 0.006);
  box(base, s * 1.006, h * 0.999, rw, 0, h / 2, 0, 'gift.ribbon', 0);
  box(base, rw, h * 0.999, s * 1.006, 0, h / 2, 0, 'gift.ribbon', 0);
  const L = s * 1.07;
  box(lid, L, lh, L, 0, lh / 2, 0, 'gift.paper', 0.006);
  box(lid, L * 1.006, lh * 1.01, rw, 0, lh / 2, 0, 'gift.ribbon', 0);
  box(lid, rw, lh * 1.01, L * 1.006, 0, lh / 2, 0, 'gift.ribbon', 0);
  // faceted bow: two loops + knot + two tails
  const loopG = (ang) => {
    const g = new THREE.TorusGeometry(s * 0.12, s * 0.035, 3, 7);
    g.scale(1.1, 0.85, 0.55);
    g.rotateY(ang);
    g.rotateZ(ang > 0 ? 0.0 : 0.0);
    return g;
  };
  for (const side of [-1, 1]) {
    const g = loopG(0);
    g.translate(side * s * 0.12, lh + s * 0.09, 0);
    g.rotateY(Math.PI / 4);
    lid.add(g, 'gift.bow');
    const tail = new THREE.BoxGeometry(s * 0.07, s * 0.012, s * 0.2);
    tail.translate(0, 0, s * 0.12);
    tail.rotateY(side * 0.5 + Math.PI / 4);
    tail.translate(0, lh + 0.004, 0);
    lid.add(tail, 'gift.bow');
  }
  const knot = new THREE.IcosahedronGeometry(s * 0.055, 0); knot.translate(0, lh + s * 0.05, 0);
  lid.add(knot, 'gift.bow');
  return { base: base.build(), lid: lid.build(), height: h, lidHeight: lh, size: s };
}

// small gift for the chairlift
export function buildGift(size = 0.16) {
  const p = buildGiftParts(size, 97);
  return p;
}

// ---------------------------------------------------------------------------
// ornaments. Origin = attach point (top); ornaments hang along -y, front faces +z.

function loop(F, y = 0, r = 0.011) {
  const t = new THREE.TorusGeometry(r, 0.0032, 3, 8);
  t.translate(0, y - r * 0.2, 0);
  F.add(t, 'o.gold');
}

export function starGeo(outer, inner, depth, points = 5) {
  const g = new THREE.BufferGeometry();
  const P = [];
  const rim = [];
  for (let k = 0; k < points * 2; k++) {
    const a = Math.PI / 2 + (k * Math.PI) / points;
    const r = k % 2 === 0 ? outer : inner;
    rim.push([Math.cos(a) * r, Math.sin(a) * r, 0]);
  }
  for (let k = 0; k < points * 2; k++) {
    const a = rim[k], b = rim[(k + 1) % (points * 2)];
    P.push(0, 0, depth, ...a, ...b);
    P.push(0, 0, -depth, ...b, ...a);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  return g;
}

const upAlign = (geo) => {
  // rotate an icosahedron so a vertex points straight up (pentagonal crown under the cap)
  const v = V(0, 1, (1 + Math.sqrt(5)) / 2).normalize();
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v, V(0, 1, 0)));
  return geo;
};

export const ORNAMENT_KINDS = {
  bauble: { name: 'Tinsel bauble', rarity: 'common' },
  snowflake: { name: 'Lake-effect snowflake', rarity: 'common' },
  candycane: { name: 'Candy cane', rarity: 'common' },
  pizza: { name: 'Ship-It Sunday Slice', rarity: 'common' },
  gobauble: { name: 'Go Blue', rarity: 'common' },
  bluebook: { name: 'Blue Book', rarity: 'common' },
  mitten: { name: 'The Mitten', rarity: 'rare' },
  mic: { name: 'Demo Day Mic', rarity: 'rare' },
  cube: { name: 'The Cube', rarity: 'rare' },
  squirrel: { name: 'Diag Squirrel', rarity: 'rare' },
  lanyard: { name: 'Startup Week Badge', rarity: 'rare' },
  oneshot: { name: 'The One-Shot', rarity: 'rare' },
  sniped: { name: 'Sniped', rarity: 'rare' },
  tee: { name: 'Default Alive', rarity: 'rare' },
  belltower: { name: 'Burton Bell Tower', rarity: 'rare' },
  pickle: { name: 'The Glass Pickle', rarity: 'legendary' },
  rocket: { name: 'Ship-It Rocket', rarity: 'legendary' },
  santav1: { name: 'Santa V1', rarity: 'legendary' },
  upside: { name: 'Asymmetric Upside', rarity: 'legendary' },
  jug: { name: 'Little Brown Jug', rarity: 'legendary' },
  wolverine: { name: 'The Wolverine', rarity: 'legendary' },
  drone: { name: 'The Drone', rarity: 'legendary', treeScale: 1.2 },
  helmet: { name: 'Game Day Helmet', rarity: 'legendary' },
  duck: { name: 'Debug Duck', rarity: 'rare', retired: true },
  floppy: { name: 'Save State', rarity: 'rare', retired: true },
  northstar: { name: 'North Star', rarity: 'topper' },
  star: { name: 'Golden Commit', rarity: 'topper' },
};
export const RARITY_RANK = { common: 0, rare: 1, legendary: 2, topper: 3 };

// returns { parts: { body?, metal?, glass?, flame? } (BufferGeometry), height, radius, center }
export function buildOrnament(kind, seed = 1) {
  const body = new Facets(seed), metal = new Facets(seed + 1), glass = new Facets(seed + 2), flame = new Facets(seed + 3);
  const matte = new Facets(seed + 4);
  const spinners = []; // { part, facets, pivot: Vector3, speed }
  let height = 0.2, radius = 0.08, center = -0.1;
  const X = { body, metal, glass, flame, matte, spinners };
  const extra = buildExtraOrnament(kind, X, seed);
  if (extra) ({ height, radius, center } = extra);
  else switch (kind) {
    case 'bauble': {
      const r = 0.078;
      const g = upAlign(new THREE.IcosahedronGeometry(r, 1));
      g.scale(1, 0.96, 1);
      jitterByPosition(g, 0.0035, seed + 11);
      g.translate(0, -0.03 - r * 0.96, 0);
      body.add(g, 'tint');
      const band = new THREE.TorusGeometry(r * 0.99, 0.0055, 3, 15);
      band.rotateX(Math.PI / 2); band.translate(0, -0.03 - r * 0.96, 0);
      metal.add(band, 'o.tinsel');
      const cap = new THREE.CylinderGeometry(0.019, 0.023, 0.026, 6); cap.translate(0, -0.019, 0);
      metal.add(cap, 'o.gold');
      loop(metal, -0.002);
      height = 0.19; radius = r; center = -0.03 - r;
      break;
    }
    case 'snowflake': {
      const arm = (len, rad, ang, ox, oy) => {
        const c = new THREE.CylinderGeometry(rad, rad * 0.8, len, 4);
        c.scale(1, 1, 0.55);
        c.translate(0, len / 2, 0);
        c.rotateZ(ang);
        c.translate(ox, oy, 0);
        return c;
      };
      for (let a = 0; a < 6; a++) {
        const ang = (a * Math.PI) / 3;
        const parts = [arm(0.088, 0.0085, ang, 0, 0)];
        const bx = -Math.sin(ang) * 0.05, by = Math.cos(ang) * 0.05;
        parts.push(arm(0.03, 0.0062, ang + 0.95, bx, by), arm(0.03, 0.0062, ang - 0.95, bx, by));
        const tip = new THREE.OctahedronGeometry(0.012, 0); tip.scale(0.8, 1.15, 0.5);
        tip.rotateZ(ang); tip.translate(-Math.sin(ang) * 0.09, Math.cos(ang) * 0.09, 0);
        parts.push(tip);
        for (const p of parts) { p.translate(0, -0.112, 0); body.add(p, 'o.snowflake'); }
      }
      const hub = new THREE.CylinderGeometry(0.022, 0.022, 0.016, 6); hub.rotateX(Math.PI / 2); hub.rotateZ(Math.PI / 6);
      hub.translate(0, -0.112, 0);
      body.add(hub, 'o.snowflake');
      const l = new THREE.TorusGeometry(0.009, 0.0028, 3, 8); l.translate(0, -0.012, 0);
      metal.add(l, 'o.silver');
      height = 0.22; radius = 0.1; center = -0.112;
      break;
    }
    case 'candycane': {
      const path = [];
      const R0 = 0.033;
      const a0 = V(-R0, -0.235, 0), a1 = V(-R0, -0.03, 0);
      for (let i = 0; i < 9; i++) path.push(a0.clone().lerp(a1, i / 9));
      for (let i = 0; i <= 10; i++) { const a = Math.PI - (i / 10) * Math.PI; path.push(V(Math.cos(a) * R0, -0.03 + Math.sin(a) * R0, 0)); }
      path.push(V(R0, -0.048, 0), V(R0, -0.062, 0));
      const tr = 0.0115, seg = 6;
      const rings = [];
      let arc = 0;
      for (let i = 0; i < path.length; i++) {
        const p = path[i];
        const tan = (i < path.length - 1 ? path[i + 1].clone().sub(p) : p.clone().sub(path[i - 1])).normalize();
        if (i > 0) arc += p.distanceTo(path[i - 1]);
        const B = V(0, 0, 1), N = V().crossVectors(tan, B).normalize();
        const ring = [];
        for (let j = 0; j < seg; j++) {
          const ph = (j / seg) * Math.PI * 2;
          ring.push(p.clone().addScaledVector(N, Math.cos(ph) * tr).addScaledVector(B, Math.sin(ph) * tr));
        }
        rings.push({ ring, arc, p });
      }
      for (let i = 0; i < rings.length - 1; i++) {
        const mid = rings[i].p.clone().lerp(rings[i + 1].p, 0.5);
        for (let j = 0; j < seg; j++) {
          const j1 = (j + 1) % seg;
          const stripe = Math.floor(rings[i].arc / 0.021 + j / 3) % 2;
          body.quad(rings[i].ring[j], rings[i].ring[j1], rings[i + 1].ring[j1], rings[i + 1].ring[j],
            stripe ? 'o.candy0' : 'o.candy1', { out: (cc) => cc.clone().sub(mid) });
        }
      }
      for (const end of [0, rings.length - 1]) {
        const R = rings[end];
        for (let j = 0; j < seg; j++) body.tri(R.p, R.ring[j], R.ring[(j + 1) % seg], 'o.candy1', { out: V(0, -1, 0) });
      }
      // hangs from the top of its crook
      body.transform((v) => { v.y += -0.003 - R0 + 0.03 - tr; });
      height = 0.24; radius = 0.05; center = -0.12;
      break;
    }
    case 'mitten': {
      const s = new THREE.Shape();
      const pts = [
        [-0.050, -0.200], [-0.063, -0.150], [-0.066, -0.100], [-0.059, -0.054], [-0.042, -0.024],
        [-0.014, -0.010], [0.014, -0.016], [0.032, -0.038], [0.040, -0.072], [0.050, -0.088],
        [0.071, -0.093], [0.085, -0.108], [0.081, -0.129], [0.062, -0.150], [0.052, -0.178], [0.047, -0.200],
      ];
      s.moveTo(pts[0][0], pts[0][1]);
      for (const p of pts.slice(1)) s.lineTo(p[0], p[1]);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.011, bevelSize: 0.009, bevelSegments: 1, steps: 1 });
      g.translate(0, 0, -0.013);
      jitterByPosition(g, 0.0018, seed + 4);
      body.add(g, 'o.mitten');
      const cs = new THREE.Shape();
      cs.moveTo(-0.058, -0.238); cs.lineTo(0.056, -0.238); cs.lineTo(0.054, -0.196); cs.lineTo(-0.056, -0.196); cs.closePath();
      const cg = new THREE.ExtrudeGeometry(cs, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.007, bevelSegments: 1 });
      cg.translate(0, 0, -0.02);
      jitterByPosition(cg, 0.0022, seed + 5);
      body.add(cg, 'o.mittenCuff');
      // Ann Arbor: a tiny gold star low on the right of the palm
      const m = starGeo(0.0115, 0.005, 0.0045);
      m.translate(0.024, -0.170, 0.0255);
      metal.add(m, 'o.marker');
      body.transform((v) => { v.x += 0.006; });
      metal.transform((v) => { v.x += 0.006; });
      loop(metal, -0.004);
      height = 0.24; radius = 0.08; center = -0.12;
      break;
    }
    case 'duck': {
      const b = new THREE.IcosahedronGeometry(0.06, 1);
      b.scale(1.3, 0.82, 1.0);
      const p = b.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        if (x < -0.045) p.setY(i, p.getY(i) + (-x - 0.045) * 1.6);
      }
      jitterByPosition(b, 0.003, seed + 6);
      b.translate(-0.01, -0.135, 0);
      body.add(b, 'o.duck');
      const h = new THREE.IcosahedronGeometry(0.041, 1);
      jitterByPosition(h, 0.0025, seed + 7);
      h.translate(0.03, -0.068, 0);
      body.add(h, 'o.duck');
      const beak = new THREE.CylinderGeometry(0.0, 0.019, 0.04, 4);
      beak.rotateZ(-Math.PI / 2); beak.scale(1, 0.55, 1); beak.translate(0.084, -0.075, 0);
      body.add(beak, 'o.beak');
      for (const zz of [0.03, -0.03]) {
        const e = new THREE.OctahedronGeometry(0.0062, 0); e.translate(0.054, -0.058, zz);
        body.add(e, 'ink');
      }
      const wing = new THREE.IcosahedronGeometry(0.03, 0); wing.scale(1.3, 0.6, 0.5);
      for (const zz of [0.056, -0.056]) { const w = wing.clone(); w.translate(-0.016, -0.13, zz); body.add(w, 'o.duck'); }
      // three-quarter view, head under the loop
      const c = Math.cos(-0.65), sn = Math.sin(-0.65);
      body.transform((v) => { v.x -= 0.02; const x = v.x, z = v.z; v.x = c * x + sn * z; v.z = -sn * x + c * z; });
      loop(metal, -0.024);
      height = 0.2; radius = 0.085; center = -0.115;
      break;
    }
    case 'floppy': {
      const s = new THREE.Shape();
      const w = 0.075, top = -0.024, bot = -0.174, cut = 0.016;
      s.moveTo(-w, bot); s.lineTo(w, bot); s.lineTo(w, top - cut); s.lineTo(w - cut, top); s.lineTo(-w, top); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 });
      g.translate(0, 0, -0.005);
      body.add(g, 'o.floppy');
      const shutter = new THREE.BoxGeometry(0.074, 0.052, 0.02); shutter.translate(0.006, top - 0.03, 0);
      metal.add(shutter, 'o.floppyShutter');
      const slot = new THREE.BoxGeometry(0.017, 0.032, 0.021); slot.translate(0.02, top - 0.032, 0);
      body.add(slot, 'o.floppy');
      const label = new THREE.BoxGeometry(0.112, 0.07, 0.016); label.translate(0, bot + 0.05, 0);
      body.add(label, 'o.floppyLabel');
      const stripe = new THREE.BoxGeometry(0.112, 0.012, 0.0168); stripe.translate(0, bot + 0.079, 0);
      body.add(stripe, 'o.floppyStripe');
      for (const yy of [bot + 0.052, bot + 0.034]) {
        const l = new THREE.BoxGeometry(0.07, 0.0035, 0.0166); l.translate(-0.012, yy, 0);
        body.add(l, 'ink');
      }
      loop(metal, -0.004);
      const hk = new THREE.CylinderGeometry(0.003, 0.003, 0.02, 4); hk.translate(0, -0.014, 0);
      metal.add(hk, 'o.gold');
      height = 0.18; radius = 0.08; center = -0.1;
      break;
    }
    case 'pickle': {
      const rings = [], NR = 11, seg = 8;
      const rr = makeRng(seed + 9);
      for (let i = 0; i < NR; i++) {
        const u = i / (NR - 1);
        const y = -0.034 - u * 0.205;
        const x = 0.014 * Math.sin(u * Math.PI);
        const r = 0.041 * Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * u)), 0.5);
        const ring = [];
        for (let j = 0; j < seg; j++) {
          const ph = (j / seg) * Math.PI * 2 + (i % 2) * (Math.PI / seg);
          const bump = 1 + (rr() < 0.35 ? 0.16 : (rr() * 2 - 1) * 0.04);
          ring.push(V(x + Math.cos(ph) * r * bump, y + (rr() * 2 - 1) * 0.003, Math.sin(ph) * r * bump));
        }
        rings.push({ ring, c: V(x, y, 0) });
      }
      const top = V(0, -0.028, 0), bottom = V(0.0, -0.246, 0);
      for (let j = 0; j < seg; j++) glass.tri(top, rings[0].ring[j], rings[0].ring[(j + 1) % seg], 'o.pickle', { out: V(0, 1, 0) });
      for (let i = 0; i < NR - 1; i++) {
        const A = rings[i].ring, B = rings[i + 1].ring;
        const mid = rings[i].c.clone().lerp(rings[i + 1].c, 0.5);
        const o = { out: (c) => c.clone().sub(mid) };
        for (let j = 0; j < seg; j++) {
          const j1 = (j + 1) % seg;
          if (i % 2 === 0) { glass.tri(A[j], A[j1], B[j], 'o.pickle', o); glass.tri(A[j1], B[j1], B[j], 'o.pickle', o); }
          else { glass.tri(A[j], A[j1], B[j1], 'o.pickle', o); glass.tri(A[j], B[j1], B[j], 'o.pickle', o); }
        }
      }
      for (let j = 0; j < seg; j++) glass.tri(bottom, rings[NR - 1].ring[(j + 1) % seg], rings[NR - 1].ring[j], 'o.pickle', { out: V(0, -1, 0) });
      const cap = new THREE.CylinderGeometry(0.014, 0.019, 0.018, 6); cap.translate(0, -0.02, 0);
      metal.add(cap, 'o.gold');
      loop(metal, -0.004);
      height = 0.25; radius = 0.05; center = -0.13;
      break;
    }
    case 'rocket': {
      const prof = [[0.0, -0.212], [0.02, -0.209], [0.03, -0.192], [0.034, -0.158], [0.034, -0.118], [0.03, -0.083], [0.021, -0.054], [0.009, -0.034], [0.0, -0.026]];
      const lat = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p[0], p[1])), 8);
      jitterByPosition(lat, 0.0012, seed + 3);
      body.add(lat, (c) => (c.y > -0.066 ? 'o.rocketAccent' : (c.y < -0.196 ? 'o.rocketAccent' : 'o.rocketBody')));
      for (let k = 0; k < 3; k++) {
        const fs = new THREE.Shape();
        fs.moveTo(0.026, -0.148); fs.lineTo(0.064, -0.218); fs.lineTo(0.026, -0.206); fs.closePath();
        const fg = new THREE.ExtrudeGeometry(fs, { depth: 0.008, bevelEnabled: false });
        fg.translate(0, 0, -0.004);
        fg.rotateY((k * Math.PI * 2) / 3 + Math.PI / 2);
        body.add(fg, 'o.rocketAccent');
      }
      const win = new THREE.CylinderGeometry(0.0135, 0.0135, 0.01, 8); win.rotateX(Math.PI / 2); win.translate(0, -0.108, 0.031);
      glass.add(win, 'o.rocketWindow');
      const rim = new THREE.TorusGeometry(0.0145, 0.0032, 3, 8); rim.translate(0, -0.108, 0.034);
      metal.add(rim, 'o.gold');
      const noz = new THREE.CylinderGeometry(0.013, 0.019, 0.016, 8); noz.translate(0, -0.218, 0);
      metal.add(noz, 'o.silver');
      const fl = new THREE.ConeGeometry(0.015, 0.05, 6); fl.rotateX(Math.PI); fl.translate(0, -0.25, 0);
      flame.add(fl, 'o.flame');
      loop(metal, -0.01);
      height = 0.28; radius = 0.06; center = -0.13;
      break;
    }
    case 'star': {
      const g = starGeo(0.16, 0.068, 0.052);
      g.translate(0, -0.16, 0);
      metal.add(g, 'o.star');
      height = 0.32; radius = 0.16; center = -0.16;
      break;
    }
    default: throw new Error('unknown ornament kind ' + kind);
  }
  const parts = {};
  if (body.pos.length) parts.body = body.build();
  if (matte.pos.length) parts.matte = matte.build();
  if (metal.pos.length) parts.metal = metal.build();
  if (glass.pos.length) parts.glass = glass.build();
  if (flame.pos.length) parts.flame = flame.build();
  const spin = spinners.map((sp) => ({ part: sp.part, geo: sp.facets.build(), pivot: sp.pivot, speed: sp.speed, tilt: sp.tilt || 0 }));
  return { parts, spin, height, radius, center };
}

// ---------------------------------------------------------------------------
// gingerbread world: a baked board dusted with powdered sugar, a piped icing border,
// and (hill scene only) three gumdrops and a small gingerbread house at the back.
// Returns { board: matte geometry, icing: glossy icing geometry }.

export function buildBoardWorld(kind = 'hill', seed = 41) {
  const rnd = makeRng(seed);
  const M = new Facets(seed), I = new Facets(seed + 1);
  const big = kind === 'hill';
  const R = big ? 2.35 : 1.42;
  const seg = big ? 20 : 15;
  const thick = 0.17;
  const radii = big ? [0, 0.3, 0.62, 0.95, 1.3, 1.66, 2.02, R] : [0, 0.3, 0.62, 0.95, 1.2, R];
  const rings = radii.map((r, ri) => {
    if (ri === 0) return [V(0, 0.006, 0)];
    const seg = Math.max(7, Math.round((Math.PI * 2 * r) / 0.34));
    const off = rnd() * Math.PI * 2;
    const pts = [];
    for (let k = 0; k < seg; k++) {
      const th = off + (k / seg) * Math.PI * 2 + (ri < radii.length - 1 ? (rnd() * 2 - 1) * 0.12 / seg * 6 : 0);
      const rr = r * (1 + (ri < radii.length - 1 ? (rnd() * 2 - 1) * 0.035 : 0));
      const y = ri === radii.length - 1 ? -0.035 : (rnd() * 2 - 1) * 0.007;
      pts.push(V(Math.cos(th) * rr, y, Math.sin(th) * rr));
    }
    return pts;
  });
  const up = V(0, 1, 0);
  const aoAt = (c) => { const r = Math.hypot(c.x, c.z); return 1 - 0.5 * Math.exp(-(r * r) / 0.07) - 0.18 * Math.exp(-(r * r) / 0.8); };
  const dust = (c) => {
    const r = Math.hypot(c.x, c.z);
    const n = Math.sin(c.x * 2.3 + 0.4) * Math.sin(c.z * 1.9 - 0.7) + 0.55 * Math.sin(c.x * 4.1 + c.z * 3.3 + 1.1);
    if (r < 0.3) return false;
    if (r > R * 0.58) return false;
    return n > 0.6 && rnd() < 0.6;
  };
  const cen = (a, b, c) => V((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3);
  const topTri = (a, b, c) => {
    const k = cen(a, b, c);
    M.tri(a, b, c, dust(k) ? 'sugar' : 'ground', { out: up, ao: aoAt(k), t: rnd() });
  };
  for (let ri = 0; ri < rings.length - 1; ri++) zipRings(rings[ri], rings[ri + 1], topTri);
  // baked side of the board
  const rim = rings[rings.length - 1];
  const low = rim.map((p) => V(p.x * 0.985, -thick, p.z * 0.985));
  for (let s = 0; s < rim.length; s++) {
    const s1 = (s + 1) % rim.length;
    const out = (c) => V(c.x, 0, c.z);
    M.quad(rim[s], rim[s1], low[s1], low[s], 'boardEdge', { out, ao: 0.9 });
  }
  // piped icing border: a ring of beads just inside the edge
  const nb = Math.round((Math.PI * 2 * R * 0.95) / 0.085);
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * Math.PI * 2;
    const b = new THREE.IcosahedronGeometry(0.036, 0);
    b.scale(1, 0.72, 1);
    b.rotateY(i * 1.3);
    b.translate(Math.cos(a) * R * 0.93, 0.008, Math.sin(a) * R * 0.93);
    I.add(b, 'snow');
  }
  if (big) {
    // gumdrops: faceted, sugar-coated
    const gum = (x, z, role, s, rot) => {
      const prof = [[0, 0], [0.105, 0.0], [0.11, 0.035], [0.098, 0.09], [0.07, 0.13], [0.035, 0.152], [0, 0.158]];
      const g = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p[0], p[1])), 7);
      jitterByPosition(g, 0.004, Math.round(x * 100 + z * 10));
      g.rotateY(rot); g.scale(s, s, s); g.translate(x, -0.004, z);
      M.add(g, (c, n) => ({ role, ao: n.y < -0.5 ? 0.5 : 1 }));
    };
    gum(1.28, 0.95, 'gum0', 1.0, 0.2);
    gum(-1.62, 0.42, 'gum1', 0.9, 0.9);
    gum(1.72, -0.55, 'gum2', 0.82, 0.4);
    // small gingerbread house at the back
    const hx = -1.62, hz = -0.78, hr = 0.62;
    const H = new Facets(seed + 5), HI = new Facets(seed + 6);
    const w = 0.5, d = 0.4, h = 0.32, ridge = 0.24, ov = 0.05;
    const walls = new THREE.BoxGeometry(w, h, d); walls.translate(0, h / 2, 0);
    H.add(walls, (c, n) => ({ role: 'boardEdge', ao: n.y < -0.5 ? 0.5 : 1 }));
    const gable = new THREE.BufferGeometry();
    gable.setAttribute('position', new THREE.Float32BufferAttribute([
      -w / 2, h, d / 2, w / 2, h, d / 2, 0, h + ridge, d / 2,
      w / 2, h, -d / 2, -w / 2, h, -d / 2, 0, h + ridge, -d / 2,
    ], 3));
    H.add(gable, 'boardEdge', { out: (c) => V(0, 0, c.z) });
    // icing roof: two thick slabs, eave -> ridge
    for (const side of [-1, 1]) {
      const e = V(side * (w / 2 + ov), h - ov * 0.55, 0), r = V(0, h + ridge + 0.012, 0);
      const n = V(side * (ridge + ov * 0.55), w / 2 + ov, 0).normalize().multiplyScalar(0.045);
      const z0 = -d / 2 - ov, z1 = d / 2 + ov;
      const P = (p, z, lift) => V(p.x + (lift ? n.x : 0), p.y + (lift ? n.y : 0), z);
      const eo = V(side, 0.4, 0);
      HI.quad(P(e, z0, 1), P(r, z0, 1), P(r, z1, 1), P(e, z1, 1), 'snow', { out: V(side * 0.6, 1, 0) });
      HI.quad(P(e, z0, 0), P(e, z1, 0), P(e, z1, 1), P(e, z0, 1), 'snow', { out: eo });
      HI.quad(P(e, z1, 0), P(r, z1, 0), P(r, z1, 1), P(e, z1, 1), 'snow', { out: V(0, 0, 1) });
      HI.quad(P(e, z0, 0), P(r, z0, 0), P(r, z0, 1), P(e, z0, 1), 'snow', { out: V(0, 0, -1) });
      HI.quad(P(e, z0, 0), P(r, z0, 0), P(r, z1, 0), P(e, z1, 0), 'snow', { out: V(-side * 0.6, -1, 0) });
    }
    // eaves: piped beads along both roof edges
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const b = new THREE.IcosahedronGeometry(0.022, 0);
        b.translate(side * (w / 2 + ov * 0.7), h - ov * 0.75, -d / 2 - ov + (i / 6) * (d + ov * 2));
        HI.add(b, 'snow');
      }
    }
    const door = new THREE.BoxGeometry(0.1, 0.16, 0.02); door.translate(0.06, 0.08, d / 2 + 0.005);
    H.add(door, 'ink');
    const win = new THREE.BoxGeometry(0.075, 0.075, 0.02); win.translate(-0.13, 0.19, d / 2 + 0.005);
    H.add(win, 'window');
    const trim = new THREE.BoxGeometry(0.09, 0.012, 0.024); trim.translate(-0.13, 0.235, d / 2 + 0.006);
    HI.add(trim, 'snow');
    const place = (F, dst) => {
      const c = Math.cos(hr), s = Math.sin(hr);
      F.transform((v) => { const x = v.x, z = v.z; v.x = c * x + s * z + hx; v.z = -s * x + c * z + hz; });
      dst.pos.push(...F.pos); dst.faces.push(...F.faces);
    };
    place(H, M); place(HI, I);
  }
  return { board: M.build(), icing: I.build(), radius: R };
}

// stitch two concentric rings (any point counts) into triangles, no slivers
export function zipRings(A, B, tri) {
  const ang = (p) => Math.atan2(p.z, p.x);
  const a0 = A.length > 1 ? ang(A[0]) : 0;
  const rel = (p) => { let x = ang(p) - a0; while (x < 0) x += Math.PI * 2; while (x >= Math.PI * 2) x -= Math.PI * 2; return x; };
  const As = A.map((p) => ({ p, a: A.length > 1 ? rel(p) : 0 })).sort((x, y) => x.a - y.a);
  const Bs = B.map((p) => ({ p, a: rel(p) })).sort((x, y) => x.a - y.a);
  const n = As.length, m = Bs.length;
  const angA = (k) => (k < n ? As[k].a : Math.PI * 2 + As[0].a);
  const angB = (k) => (k < m ? Bs[k].a : Math.PI * 2 + Bs[0].a);
  let i = 0, j = 0;
  while (i < n || j < m) {
    const advA = i < n && (j >= m || angA(i + 1) <= angB(j + 1)) && n > 1;
    if (advA) { tri(As[i].p, As[(i + 1) % n].p, Bs[j % m].p); i++; }
    else { tri(As[i % n].p, Bs[j % m].p, Bs[(j + 1) % m].p); j++; if (n === 1 && j >= m) i = n; }
  }
}

// Pick hook tips so hung ornaments clear the foliage: for each bough tip, raycast the real tier
// surfaces across the ornament's vertical extent, and measure how far out the ornament must sit.
// Tips needing the least push win; then push the chosen hooks just enough to sit in front.
function chooseHooks(tiers, S) {
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const meshesOf = tiers.map((t) => [new THREE.Mesh(t.geo, mat), new THREE.Mesh(t.icingGeo, mat)]);
  const rc = new THREE.Raycaster();
  const dir = V(), org = V();
  const surfR = (meshes, y, th) => {
    org.set(Math.cos(th) * 3, y, Math.sin(th) * 3);
    dir.set(-Math.cos(th), 0, -Math.sin(th));
    rc.set(org, dir); rc.far = 3;
    const hit = rc.intersectObjects(meshes, false)[0];
    return hit ? 3 - hit.distance : 0;
  };
  const angDist = (a, b) => { const d = Math.abs(a - b) % (Math.PI * 2); return d > Math.PI ? Math.PI * 2 - d : d; };
  // ornament envelope: an ellipsoid hanging under the hook (typical bauble / duck / mitten)
  const placed = [];
  for (let i = 1; i < tiers.length; i++) {
    const t = tiers[i], rg = t.rings, want = HOOK_COUNTS[i];
    const Si = S * HOOK_SCALE[i];
    const envR = 0.08 * Si, envC = 0.125 * Si, envH = 0.1 * Si, tol = 0.18 * envR;
    const below = meshesOf.slice(0, i).flat();
    const cands = [];
    rg.cols.forEach((c, k) => {
      if (!c.tip) return;
      const p = rg.lip[k];
      const th = Math.atan2(p.z, p.x), r0 = Math.hypot(p.x, p.z) * 0.97, y0 = p.y;
      let best = null;
      // the loop may tuck up under the bough (lift), so the ornament sits high, where the tier below is narrow
      for (const lift of [0, 0.03, 0.06, 0.09]) {
        let need = 0;
        for (const v of [-0.85, -0.5, 0, 0.5, 0.85]) {
          for (const u of [-0.75, -0.4, 0, 0.4, 0.75]) {
            const w = 1 - u * u - v * v;
            if (w <= 0) continue;
            const y = y0 + lift - 0.012 - envC + v * envH;
            need = Math.max(need, surfR(below, y, th + (u * envR) / r0) + envR * Math.sqrt(w) - tol);
          }
        }
        const push = Math.max(0, need - r0);
        if (!best || push < best.push - 0.01) best = { push, lift };
      }
      const crowd = placed.some((h) => h.tier === i - 1 && angDist(h.th, th) < 0.3) ? 0.05 : 0;
      cands.push({ th, r0, y0, ...best, score: best.push + best.lift * 0.3 + crowd });
    });
    cands.sort((a, b) => a.score - b.score);
    for (const c of cands.slice(0, want)) {
      const r = c.r0 + c.push + 0.006;
      t.hooks.push({ pos: V(Math.cos(c.th) * r, c.y0 + c.lift, Math.sin(c.th) * r), dir: V(Math.cos(c.th), 0, Math.sin(c.th)), thread: 0.012, push: c.push, lift: c.lift, scale: Si });
      placed.push({ tier: i, th: c.th });
    }
  }
  mat.dispose();
  for (const t of tiers) delete t.rings;
}

// ---------------------------------------------------------------------------
// V1 Michigan / UMich ornaments

const ico = (r, detail = 1, jit = 0, seed = 1) => {
  const g = new THREE.IcosahedronGeometry(r, detail);
  if (jit) jitterByPosition(g, jit, seed);
  return g;
};
const at = (g, x, y, z) => { g.translate(x, y, z); return g; };

function rrPoints(x0, y0, x1, y1, r, seg = 2, round = [1, 1, 1, 1]) {
  // corners: bl, br, tr, tl ; round flags per corner
  const pts = [];
  const cs = [[x0 + r, y0 + r, Math.PI, 1.5 * Math.PI, round[0], x0, y0], [x1 - r, y0 + r, 1.5 * Math.PI, 2 * Math.PI, round[1], x1, y0],
    [x1 - r, y1 - r, 0, 0.5 * Math.PI, round[2], x1, y1], [x0 + r, y1 - r, 0.5 * Math.PI, Math.PI, round[3], x0, y1]];
  for (const [cx, cy, a0, a1, rd, sx, sy] of cs) {
    if (!rd) { pts.push(new THREE.Vector2(sx, sy)); continue; }
    for (let k = 0; k <= seg; k++) { const a = a0 + ((a1 - a0) * k) / seg; pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r)); }
  }
  return pts;
}

// a closed ribbon swept along a path with a rectangular / n-gon cross-section
function sweep(F, path, rad, role, { sides = 4, sx = 1, sz = 1, roleAt } = {}) {
  const rings = [];
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    const tan = (i < path.length - 1 ? path[i + 1].clone().sub(p) : p.clone().sub(path[i - 1])).normalize();
    const B = V(0, 0, 1), N = V().crossVectors(tan, B).normalize();
    const ring = [];
    for (let j = 0; j < sides; j++) {
      const ph = (j / sides) * Math.PI * 2 + Math.PI / sides;
      ring.push(p.clone().addScaledVector(N, Math.cos(ph) * rad * sx).addScaledVector(B, Math.sin(ph) * rad * sz));
    }
    rings.push(ring);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    const mid = path[i].clone().lerp(path[i + 1], 0.5);
    const r = roleAt ? roleAt(i / (rings.length - 1)) : role;
    for (let j = 0; j < sides; j++) {
      const j1 = (j + 1) % sides;
      F.quad(rings[i][j], rings[i][j1], rings[i + 1][j1], rings[i + 1][j], r, { out: (c) => c.clone().sub(mid) });
    }
  }
  for (const [e, d] of [[0, -1], [rings.length - 1, 1]]) {
    const c = path[e], ring = rings[e];
    const dirv = (e === 0 ? path[0].clone().sub(path[1]) : path[e].clone().sub(path[e - 1])).normalize();
    const r = roleAt ? roleAt(e === 0 ? 0 : 1) : role;
    for (let j = 0; j < sides; j++) F.tri(c, ring[j], ring[(j + 1) % sides], r, { out: dirv });
  }
}

function bend(geo, fn) {
  const p = geo.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  return geo;
}

function loopAt(F, x, y, r = 0.011, role = 'o.gold') {
  const t = new THREE.TorusGeometry(r, 0.0032, 3, 8);
  t.translate(x, y - r * 0.2, 0);
  F.add(t, role);
}

function buildExtraOrnament(kind, X, seed) {
  const { body, metal, glass, flame, matte, spinners } = X;
  switch (kind) {
    case 'northstar': {
      // eight-point compass star: four long points, four short, bevelled into facets
      const rim = [];
      for (let k = 0; k < 16; k++) {
        const a = Math.PI / 2 + (k * Math.PI) / 8;
        const r = k % 4 === 0 ? 0.17 : k % 2 === 0 ? 0.088 : 0.04;
        rim.push(V(Math.cos(a) * r, Math.sin(a) * r, 0));
      }
      const f = V(0, 0, 0.05), b = V(0, 0, -0.05);
      for (let k = 0; k < 16; k++) {
        const a = rim[k], c = rim[(k + 1) % 16];
        metal.tri(f, a, c, 'o.northstar', { out: V(0, 0, 1) });
        metal.tri(b, c, a, 'o.northstar', { out: V(0, 0, -1) });
      }
      metal.transform((v) => { v.y -= 0.17; });
      return { height: 0.34, radius: 0.17, center: -0.17 };
    }
    case 'santav1': {
      // V1's mark: two upright portrait card outlines (w:h about 0.62), thin gold frames (~8% of width),
      // the back card offset up-right; the front card's left half filled. A slumped Santa hat on the back card's corner.
      const H = 0.13, W = H * 0.62, R = 0.013, Fr = W * 0.08;
      const bx = 0.03, by = 0.034; // back card offset (up and right)
      const card = (cx, cy, half) => {
        const sh = new THREE.Shape(rrPoints(cx - W / 2, cy - H / 2, cx + W / 2, cy + H / 2, R, 2));
        const hole = half
          ? new THREE.Path(rrPoints(cx, cy - H / 2 + Fr, cx + W / 2 - Fr, cy + H / 2 - Fr, R - Fr * 0.7, 2, [0, 1, 1, 0]))
          : new THREE.Path(rrPoints(cx - W / 2 + Fr, cy - H / 2 + Fr, cx + W / 2 - Fr, cy + H / 2 - Fr, R - Fr * 0.7, 2));
        sh.holes.push(hole);
        return new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0012, bevelSegments: 1, curveSegments: 2 });
      };
      const back = card(bx, by, false); back.translate(0, 0, -0.026);
      const front = card(0, 0, true); front.translate(0, 0, 0.004);
      metal.add(back, 'o.v1gold');
      metal.add(front, 'o.v1gold');
      const hat = new Facets(seed + 40);
      const cone = new THREE.CylinderGeometry(0.003, 0.031, 0.08, 7, 5);
      cone.translate(0, 0.04, 0);
      bend(cone, (v) => { const t = clamp01(v.y / 0.08); v.x += 0.06 * t * t; v.y = 0.08 * t - 0.055 * t * t * t; });
      jitterByPosition(cone, 0.0015, seed + 41);
      hat.add(cone, 'o.hat');
      const brim = new THREE.TorusGeometry(0.03, 0.0115, 4, 9); brim.rotateX(Math.PI / 2); brim.scale(1, 0.9, 1);
      jitterByPosition(brim, 0.0012, seed + 42);
      hat.add(brim, 'o.hatTrim');
      const pom = ico(0.0135, 0, 0.001, seed + 43); pom.translate(0.06, 0.025, 0);
      hat.add(pom, 'o.hatTrim');
      const cs = Math.cos(-0.42), sn = Math.sin(-0.42);
      const hx = bx + W / 2 - 0.012, hy = by + H / 2 - 0.006;
      hat.transform((v) => { const x = v.x, y = v.y; v.x = cs * x - sn * y + hx; v.y = sn * x + cs * y + hy; v.z -= 0.018; });
      matte.pos.push(...hat.pos); matte.faces.push(...hat.faces);
      const lx = bx - 0.016, ly = by + H / 2 + 0.003;
      loopAt(metal, lx, ly + 0.004);
      for (const F of [metal, matte]) F.transform((v) => { v.x -= lx; v.y -= ly + 0.004; });
      return { height: 0.2, radius: 0.075, center: -0.1 };
    }
    case 'pizza': {
      // faceted slice: point down, crust on top
      const rows = 5, top = -0.03, tip = -0.205, half = 0.075;
      const rr = makeRng(seed + 50);
      const grid = [];
      for (let i = 0; i <= rows; i++) {
        const u = i / rows, y = top + (tip - top) * u, w = half * (1 - u);
        const n = rows - i;
        const row = [];
        for (let j = 0; j <= n; j++) {
          const x = n ? -w + (2 * w * j) / n : 0;
          row.push(V(x, y + (i && i < rows ? (rr() - 0.5) * 0.006 : 0), 0.009 + (i && j && j < n ? (rr() - 0.4) * 0.006 : 0)));
        }
        grid.push(row);
      }
      for (let i = 0; i < rows; i++) {
        const A = grid[i], B = grid[i + 1];
        for (let j = 0; j < B.length; j++) {
          body.tri(A[j], A[j + 1], B[j], 'o.cheese', { out: V(0, 0, 1) });
          if (j < B.length - 1) body.tri(A[j + 1], B[j + 1], B[j], 'o.cheese', { out: V(0, 0, 1) });
        }
      }
      // back + sides
      const edge = [...grid.map((r) => r[0]), ...grid.slice().reverse().map((r) => r[r.length - 1])];
      const backZ = -0.007;
      const uniq = [];
      for (const p of edge) if (!uniq.length || uniq[uniq.length - 1].distanceTo(p) > 1e-6) uniq.push(p);
      const ctr = V(0, (top + tip) / 2 + 0.02, backZ);
      for (let k = 0; k < uniq.length; k++) {
        const a = uniq[k], b = uniq[(k + 1) % uniq.length];
        const a2 = V(a.x, a.y, backZ), b2 = V(b.x, b.y, backZ);
        body.quad(a, b, b2, a2, 'o.cheeseSide', { out: (c) => V(c.x - ctr.x, c.y - ctr.y, 0) });
        body.tri(ctr, b2, a2, 'o.cheeseSide', { out: V(0, 0, -1) });
      }
      // crust: a faceted roll along the top edge
      const crustPath = [];
      for (let k = 0; k <= 6; k++) { const x = -half - 0.008 + ((2 * half + 0.016) * k) / 6; crustPath.push(V(x, top + 0.004 + Math.sin((k / 6) * Math.PI) * 0.004, 0.001)); }
      sweep(body, crustPath, 0.0155, 'o.crust', { sides: 6 });
      for (const [x, y, r] of [[-0.024, -0.075, 0.0165], [0.026, -0.088, 0.015], [-0.002, -0.14, 0.0135]]) {
        const pep = new THREE.CylinderGeometry(r, r, 0.006, 7); pep.rotateX(Math.PI / 2); pep.translate(x, y, 0.0125);
        body.add(pep, 'o.pepperoni');
      }
      loopAt(metal, 0, -0.008);
      return { height: 0.2, radius: 0.08, center: -0.1 };
    }
    case 'mic': {
      // Demo Day handheld mic: faceted gold grille ball up top, matte charcoal handle
      const handle = new THREE.CylinderGeometry(0.0175, 0.0115, 0.13, 8);
      handle.translate(0, -0.133, 0);
      matte.add(handle, 'o.micBody');
      const collar = new THREE.CylinderGeometry(0.021, 0.0185, 0.018, 8); collar.translate(0, -0.062, 0);
      matte.add(collar, 'o.micBody');
      const grille = ico(0.031, 1, 0.0012, seed + 60); grille.translate(0, -0.03, 0);
      metal.add(grille, 'o.gold');
      const ring = new THREE.TorusGeometry(0.0215, 0.003, 3, 10); ring.rotateX(Math.PI / 2); ring.translate(0, -0.053, 0);
      metal.add(ring, 'o.silver');
      const sw = new THREE.BoxGeometry(0.008, 0.016, 0.004); sw.translate(0, -0.1, 0.016);
      body.add(sw, 'o.micSwitch');
      const end = new THREE.CylinderGeometry(0.0118, 0.009, 0.008, 8); end.translate(0, -0.202, 0);
      metal.add(end, 'o.gold');
      loopAt(metal, 0, 0.003);
      return { height: 0.21, radius: 0.04, center: -0.1 };
    }
    case 'upside': {
      // hockey stick posed like the growth curve: flat blade, then a straight shaft rising at 60 deg (120 deg bend)
      const ang = Math.PI / 3, L = 0.2;
      const d = V(Math.cos(ang), Math.sin(ang), 0);
      const sh = new THREE.BoxGeometry(L, 0.012, 0.009);
      sh.translate(L / 2, 0, 0); sh.rotateZ(ang); sh.translate(0.004, 0.016, 0);
      body.add(sh, (c) => (c.clone().sub(V(0.004, 0.016, 0)).dot(d) > L - 0.045 ? 'o.umblue' : 'o.stick'));
      // blue tape wraps + knob at the top
      for (let k = 0; k < 4; k++) {
        const w = new THREE.BoxGeometry(0.0032, 0.0138, 0.0104); w.rotateZ(ang);
        const p = V(0.004, 0.016, 0).addScaledVector(d, L - 0.008 - k * 0.011); w.translate(p.x, p.y, p.z);
        body.add(w, 'o.umblue');
      }
      const knob = new THREE.BoxGeometry(0.008, 0.016, 0.012); knob.rotateZ(ang);
      const kp = V(0.004, 0.016, 0).addScaledVector(d, L + 0.002); knob.translate(kp.x, kp.y, kp.z);
      body.add(knob, 'o.umblue');
      // heel: joins shaft and blade
      const heel = new THREE.BoxGeometry(0.022, 0.03, 0.0085); heel.translate(-0.002, 0.015, 0);
      body.add(heel, 'o.stick');
      // blade: short, flat, wider than the shaft, toe slightly curled; wrapped in maize tape
      const blade = new THREE.BoxGeometry(0.078, 0.03, 0.0062, 4, 1, 1);
      blade.translate(-0.05, 0.015, 0);
      bend(blade, (v) => { const t = clamp01((-v.x - 0.06) / 0.03); v.y += t * t * 0.008; });
      body.add(blade, 'o.maize');
      for (let k = 0; k < 6; k++) {
        const w = new THREE.BoxGeometry(0.0028, 0.0312, 0.0072); w.rotateZ(0.35);
        w.translate(-0.016 - k * 0.0115, 0.015, 0);
        body.add(w, 'o.maizeDark');
      }
      // hang from the knob: move it to the origin
      const top = kp.clone().addScaledVector(d, 0.008);
      body.transform((v) => { v.sub(top); });
      loopAt(metal, 0, 0.006);
      return { height: 0.21, radius: 0.08, center: -0.11 };
    }
    case 'cube': {
      // The Cube: matte black, balanced on a corner atop a short post; spins about its vertical axis
      const e = 0.078;
      const g = new THREE.BoxGeometry(e, e, e);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(1, 1, 1).normalize(), V(0, 1, 0)));
      const d = (e * Math.sqrt(3)) / 2;
      const cy = -0.018 - d;
      const cubeF = new Facets(seed + 70);
      cubeF.add(g, (c, n) => ({ role: 'o.cube', ao: n.y < -0.3 ? 0.8 : 1 }));
      cubeF.transform((v) => { v.y += cy; });
      spinners.push({ part: 'matte', facets: cubeF, pivot: V(0, 0, 0), speed: 0.55 });
      const post = new THREE.CylinderGeometry(0.0045, 0.006, 0.05, 6); post.translate(0, cy - d - 0.02, 0);
      metal.add(post, 'o.silver');
      const base = new THREE.CylinderGeometry(0.024, 0.028, 0.01, 8); base.translate(0, cy - d - 0.047, 0);
      matte.add(base, 'o.cube');
      const cap = new THREE.CylinderGeometry(0.004, 0.006, 0.012, 6); cap.translate(0, -0.012, 0);
      metal.add(cap, 'o.silver');
      loopAt(metal, 0, 0.002, 0.009, 'o.silver');
      return { height: 0.23, radius: 0.07, center: cy };
    }
    case 'squirrel': {
      // Diag Squirrel, in profile: grey coat, light belly, a big S-curved tail, acorn in paws, maize scarf
      const F = new Facets(seed + 80);
      const b = ico(0.04, 1, 0.002, seed + 81); b.scale(0.95, 1.25, 0.88); b.translate(0, -0.14, 0);
      F.add(b, (c) => ({ role: c.x > 0.018 && c.y < -0.105 ? 'o.squirrelLight' : 'o.squirrel' }));
      const head = ico(0.028, 1, 0.0015, seed + 82); head.scale(1.12, 0.95, 0.95); head.translate(0.014, -0.074, 0);
      F.add(head, (c) => ({ role: c.x > 0.03 && c.y < -0.075 ? 'o.squirrelLight' : 'o.squirrel' }));
      const snout = ico(0.012, 0, 0.0008, seed + 83); snout.scale(1.3, 0.85, 0.9); snout.translate(0.042, -0.08, 0);
      F.add(snout, 'o.squirrelLight');
      const nose = new THREE.OctahedronGeometry(0.0042, 0); nose.translate(0.057, -0.078, 0); F.add(nose, 'ink');
      for (const sz of [-1, 1]) {
        const ear = new THREE.ConeGeometry(0.0085, 0.024, 4); ear.rotateZ(-0.2); ear.translate(0.004, -0.044, sz * 0.012); F.add(ear, 'o.squirrel');
        const eye = new THREE.OctahedronGeometry(0.0046, 0); eye.translate(0.033, -0.067, sz * 0.017); F.add(eye, 'ink');
        const foot = ico(0.011, 0, 0.0008, seed + 86 + sz); foot.scale(1.6, 0.55, 0.9); foot.translate(0.022, -0.19, sz * 0.02); F.add(foot, 'o.squirrel');
        const paw = ico(0.0085, 0, 0.0006, seed + 84 + sz); paw.translate(0.042, -0.118, sz * 0.016); F.add(paw, 'o.squirrel');
      }
      // big bushy tail: an S-curve rising behind the back, tip flicking out
      const tailPath = [[-0.03, -0.19, 0.03], [-0.062, -0.176, 0.036], [-0.08, -0.145, 0.04], [-0.082, -0.11, 0.042], [-0.07, -0.078, 0.041], [-0.052, -0.052, 0.037], [-0.05, -0.026, 0.032], [-0.064, -0.006, 0.026], [-0.084, 0.004, 0.018]];
      tailPath.forEach(([x, y, r], k) => { const t = ico(r, 0, r * 0.07, seed + 90 + k); t.scale(1, 1, 0.75); t.translate(x, y, 0); F.add(t, k % 2 ? 'o.squirrelTail' : 'o.squirrel'); });
      // acorn, clearly held at the chest
      const nut = ico(0.0165, 0, 0.0008, seed + 97); nut.scale(0.95, 1.15, 0.95); nut.translate(0.05, -0.128, 0);
      F.add(nut, 'o.acorn');
      const capA = new THREE.CylinderGeometry(0.006, 0.0175, 0.012, 7); capA.translate(0.05, -0.108, 0); F.add(capA, 'o.acornCap');
      const stem = new THREE.CylinderGeometry(0.0018, 0.0018, 0.008, 4); stem.translate(0.05, -0.099, 0); F.add(stem, 'o.acornCap');
      // maize scarf, with a tail hanging down the chest
      const scarf = new THREE.TorusGeometry(0.023, 0.0072, 4, 10); scarf.rotateX(Math.PI / 2); scarf.translate(0.008, -0.094, 0);
      F.add(scarf, 'o.maize');
      const end = new THREE.BoxGeometry(0.009, 0.03, 0.012); end.rotateZ(-0.35); end.translate(0.03, -0.108, 0.012); F.add(end, 'o.maize');
      // three-quarter profile: facing right and a little toward the viewer
      const c = Math.cos(-0.55), sn = Math.sin(-0.55);
      F.transform((v) => { const x = v.x, z = v.z; v.x = c * x + sn * z; v.z = -sn * x + c * z; });
      body.pos.push(...F.pos); body.faces.push(...F.faces);
      loopAt(metal, 0.012, -0.042);
      body.transform((v) => { v.x -= 0.012; }); metal.transform((v) => { v.x -= 0.012; });
      return { height: 0.2, radius: 0.075, center: -0.11 };
    }
    case 'jug': {
      // Little Brown Jug: glazed earthenware with a maize-and-blue band
      const prof = [[0, -0.218], [0.034, -0.216], [0.048, -0.2], [0.056, -0.165], [0.055, -0.13], [0.046, -0.095], [0.03, -0.07], [0.018, -0.054], [0.016, -0.04], [0.0195, -0.032], [0, -0.032]];
      const lat = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p[0], p[1])), 10);
      jitterByPosition(lat, 0.0012, seed + 100);
      body.add(lat, (c) => ({ role: c.y < -0.148 && c.y > -0.178 ? (c.y < -0.163 ? 'o.umblue' : 'o.maize') : 'o.jug', ao: c.y < -0.205 ? 0.75 : 1 }));
      const handle = new THREE.TorusGeometry(0.026, 0.0068, 4, 8, Math.PI * 1.15);
      handle.rotateZ(-Math.PI * 0.55);
      handle.translate(0.036, -0.078, 0);
      body.add(handle, 'o.jug');
      const cork = new THREE.CylinderGeometry(0.012, 0.011, 0.014, 6); cork.translate(0, -0.026, 0);
      body.add(cork, 'o.acornCap');
      loopAt(metal, 0, -0.012);
      return { height: 0.21, radius: 0.06, center: -0.13 };
    }
    case 'wolverine': {
      const F = new Facets(seed + 110);
      const b = ico(0.054, 1, 0.003, seed + 111); b.scale(1.08, 0.9, 1.0); b.translate(0, -0.15, 0);
      F.add(b, (c) => ({ role: Math.abs(c.x) > 0.038 && c.y > -0.175 && c.y < -0.13 ? 'o.wolverineTan' : 'o.wolverine' }));
      const head = ico(0.04, 1, 0.0025, seed + 112); head.scale(1.08, 0.92, 1); head.translate(0, -0.074, 0.012);
      F.add(head, (c) => ({ role: c.y > -0.06 && Math.abs(c.x) < 0.03 && c.z > 0.02 ? 'o.wolverineTan' : 'o.wolverine' }));
      const muzzle = ico(0.017, 0, 0.001, seed + 113); muzzle.scale(1.15, 0.8, 1); muzzle.translate(0, -0.087, 0.046);
      F.add(muzzle, 'o.wolverineTan');
      const nose = new THREE.OctahedronGeometry(0.0062, 0); nose.scale(1.2, 0.8, 1); nose.translate(0, -0.081, 0.062);
      F.add(nose, 'ink');
      for (const sx of [-1, 1]) {
        const ear = ico(0.011, 0, 0.0008, seed + 114 + sx); ear.scale(1, 0.85, 0.6); ear.translate(sx * 0.031, -0.043, 0.004);
        F.add(ear, 'o.wolverine');
        const eye = new THREE.OctahedronGeometry(0.0055, 0); eye.translate(sx * 0.017, -0.066, 0.045);
        F.add(eye, 'ink');
        const leg = ico(0.017, 0, 0.001, seed + 116 + sx); leg.scale(0.9, 1.25, 1); leg.translate(sx * 0.03, -0.19, 0.03);
        F.add(leg, 'o.wolverine');
        const claw = new THREE.BoxGeometry(0.02, 0.005, 0.008); claw.translate(sx * 0.03, -0.205, 0.046);
        F.add(claw, 'o.wolverineTan');
      }
      const tail = ico(0.02, 0, 0.0015, seed + 118); tail.scale(0.9, 0.8, 1.4); tail.translate(0, -0.17, -0.058);
      F.add(tail, 'o.wolverine');
      // maize-and-blue striped scarf
      const scarf = new THREE.TorusGeometry(0.036, 0.0095, 4, 12); scarf.rotateX(Math.PI / 2); scarf.translate(0, -0.106, 0.004);
      F.add(scarf, (c) => (Math.floor((Math.atan2(c.z, c.x) + Math.PI) / (Math.PI / 4)) % 2 ? 'o.maize' : 'o.umblue'));
      for (let k = 0; k < 3; k++) {
        const t = new THREE.BoxGeometry(0.016, 0.014, 0.006); t.rotateZ(0.18); t.translate(0.024 + k * 0.0025, -0.122 - k * 0.014, 0.036);
        F.add(t, k % 2 ? 'o.maize' : 'o.umblue');
      }
      const c = Math.cos(-0.38), sn = Math.sin(-0.38);
      F.transform((v) => { const x = v.x, z = v.z; v.x = c * x + sn * z; v.z = -sn * x + c * z; });
      body.pos.push(...F.pos); body.faces.push(...F.faces);
      loopAt(metal, 0, -0.031);
      return { height: 0.21, radius: 0.075, center: -0.12 };
    }
    case 'gobauble': {
      const r = 0.078;
      const g = upAlign(new THREE.IcosahedronGeometry(r, 1));
      g.scale(1, 0.96, 1);
      jitterByPosition(g, 0.0035, seed + 11);
      g.translate(0, -0.03 - r * 0.96, 0);
      body.add(g, 'o.umblue');
      const band = new THREE.TorusGeometry(r * 0.99, 0.009, 3, 15);
      band.rotateX(Math.PI / 2); band.translate(0, -0.03 - r * 0.96, 0);
      body.add(band, 'o.maize');
      const cap = new THREE.CylinderGeometry(0.019, 0.023, 0.026, 6); cap.translate(0, -0.019, 0);
      metal.add(cap, 'o.gold');
      loopAt(metal, 0, -0.002);
      return { height: 0.19, radius: r, center: -0.03 - r };
    }
    case 'bluebook': {
      // blue exam booklet, slightly open
      const w = 0.085, h = 0.115, t = 0.0045, open = 0.32;
      const hinge = V(-w / 2, 0, 0);
      const coverF = new Facets(seed + 120);
      const front = new THREE.BoxGeometry(w, h, t); front.translate(0, 0, 0.012);
      coverF.add(front, 'o.book');
      const label = new THREE.BoxGeometry(w * 0.62, h * 0.2, t * 1.2); label.translate(w * 0.04, h * 0.2, 0.012);
      coverF.add(label, 'o.paper');
      for (const y of [h * 0.2 + 0.006, h * 0.2 - 0.006]) { const l = new THREE.BoxGeometry(w * 0.45, 0.002, t * 1.3); l.translate(w * 0.02, y, 0.012); coverF.add(l, 'ink'); }
      const rot = (F, a) => F.transform((v) => { const x = v.x - hinge.x, z = v.z; v.x = Math.cos(a) * x - Math.sin(a) * z + hinge.x; v.z = Math.sin(a) * x + Math.cos(a) * z; });
      rot(coverF, -open);
      const backF = new Facets(seed + 121);
      const back = new THREE.BoxGeometry(w, h, t); back.translate(0, 0, -0.012);
      backF.add(back, 'o.book');
      rot(backF, open * 0.35);
      const pagesF = new Facets(seed + 122);
      for (let k = 0; k < 3; k++) {
        const pg = new THREE.BoxGeometry(w * 0.96, h * 0.95, 0.004); pg.translate(0, 0, -0.006 + k * 0.006);
        const pf = new Facets(seed + 123 + k); pf.add(pg, 'o.paper'); rot(pf, -open * (0.15 + k * 0.28));
        pagesF.pos.push(...pf.pos); pagesF.faces.push(...pf.faces);
      }
      const spine = new THREE.CylinderGeometry(0.014, 0.014, h, 6, 1, false, Math.PI, Math.PI); spine.translate(-w / 2, 0, 0);
      for (const F of [coverF, backF, pagesF]) { body.pos.push(...F.pos); body.faces.push(...F.faces); }
      body.add(spine, 'o.book');
      body.transform((v) => { v.y -= h / 2 + 0.02; v.x += 0.006; });
      loopAt(metal, 0, -0.006);
      const tie = new THREE.CylinderGeometry(0.002, 0.002, 0.016, 4); tie.translate(0, -0.014, 0); metal.add(tie, 'o.gold');
      return { height: 0.15, radius: 0.06, center: -0.08 };
    }
    case 'drone': {
      // quadcopter: white body, four rotor guards, spinning props; tilted to show its top
      const tilt = 0.32;
      const D = new Facets(seed + 130);
      const hub = new THREE.CylinderGeometry(0.032, 0.036, 0.022, 8); D.add(hub, 'o.drone');
      const dome = ico(0.024, 1, 0.001, seed + 131); dome.scale(1, 0.55, 1.15); dome.translate(0, 0.012, 0.004); D.add(dome, 'o.drone');
      const cam = ico(0.011, 0, 0, seed + 132); cam.translate(0, -0.017, 0.022); D.add(cam, 'o.droneDark');
      const lens = new THREE.CylinderGeometry(0.005, 0.005, 0.004, 6); lens.rotateX(Math.PI / 2); lens.translate(0, -0.017, 0.032); D.add(lens, 'o.lens');
      const rotors = [];
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + (k * Math.PI) / 2;
        const ax = Math.cos(a) * 0.072, az = Math.sin(a) * 0.072;
        const arm = new THREE.BoxGeometry(0.07, 0.008, 0.012); arm.translate(0.035, 0, 0); arm.rotateY(-a); D.add(arm, 'o.droneDark');
        const guard = new THREE.TorusGeometry(0.03, 0.0035, 3, 12); guard.rotateX(Math.PI / 2); guard.translate(ax, 0.004, az); D.add(guard, 'o.drone');
        const motor = new THREE.CylinderGeometry(0.0065, 0.0075, 0.012, 6); motor.translate(ax, 0.006, az); D.add(motor, 'o.droneDark');
        const led = new THREE.OctahedronGeometry(0.0035, 0); led.translate(Math.cos(a) * 0.05, -0.006, Math.sin(a) * 0.05); D.add(led, k < 2 ? 'o.gold' : 'o.target');
        rotors.push(V(ax, 0.0125, az));
      }
      const tiltV = (v) => { const y = v.y, z = v.z; v.y = Math.cos(tilt) * y - Math.sin(tilt) * z; v.z = Math.sin(tilt) * y + Math.cos(tilt) * z; };
      const drop = -0.06;
      D.transform((v) => { tiltV(v); v.y += drop; });
      body.pos.push(...D.pos); body.faces.push(...D.faces);
      for (const rp of rotors) {
        const P = new Facets(seed + 140 + rotors.indexOf(rp));
        const blade = new THREE.BoxGeometry(0.052, 0.0016, 0.007); blade.rotateX(0.18); P.add(blade, 'o.prop');
        const pv = rp.clone(); tiltV(pv); pv.y += drop;
        spinners.push({ part: 'matte', facets: P, pivot: pv, speed: 9 + rotors.indexOf(rp), tilt });
      }
      const hang = new THREE.CylinderGeometry(0.0022, 0.0022, 0.04, 4); hang.translate(0, -0.022, 0); metal.add(hang, 'o.silver');
      loopAt(metal, 0, 0.002, 0.009, 'o.silver');
      return { height: 0.12, radius: 0.1, center: -0.06 };
    }
    case 'helmet': {
      // blue football helmet, maize wing stripes, grey face mask (no letters)
      const shell = new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.64);
      shell.scale(0.95, 0.92, 1.12);
      jitterByPosition(shell, 0.0012, seed + 150);
      const H = new Facets(seed + 151);
      H.add(shell, (c) => {
        const ax = Math.abs(c.x);
        const stripe = c.y > 0.02 && (ax < 0.007 || Math.abs(ax - 0.022) < 0.006);
        const wing = c.z > 0.045 && c.y > -0.005 && c.y < 0.045 + (0.03 - ax) * 0.8 && ax < 0.045;
        return { role: stripe || wing ? 'o.maize' : 'o.helmet' };
      });
      // inner shell (dark) so the open bottom reads
      const inner = new THREE.SphereGeometry(0.064, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.6); inner.scale(0.95, 0.92, 1.12);
      H.add(inner, (c, n) => ({ role: 'ink', ao: 0.7 }));
      for (const sx of [-1, 1]) {
        const ear = new THREE.CylinderGeometry(0.009, 0.009, 0.004, 7); ear.rotateZ(Math.PI / 2); ear.translate(sx * 0.066, -0.012, 0.0); H.add(ear, 'o.mask');
      }
      // face mask: two arcs + a centre bar
      const arc = (y, r, a0, a1) => { const pts = []; for (let k = 0; k <= 8; k++) { const a = a0 + ((a1 - a0) * k) / 8; pts.push(V(Math.sin(a) * r, y, 0.028 + Math.cos(a) * r * 0.85)); } return pts; };
      sweep(H, arc(-0.022, 0.062, -1.05, 1.05), 0.0032, 'o.mask', { sides: 4 });
      sweep(H, arc(-0.042, 0.055, -0.95, 0.95), 0.0032, 'o.mask', { sides: 4 });
      sweep(H, [V(0, -0.012, 0.09), V(0, -0.05, 0.08)], 0.0032, 'o.mask', { sides: 4 });
      for (const sx of [-1, 1]) sweep(H, [V(sx * 0.056, -0.005, 0.056), V(sx * 0.05, -0.048, 0.05)], 0.003, 'o.mask', { sides: 4 });
      const c = Math.cos(-0.55), sn = Math.sin(-0.55);
      H.transform((v) => { const x = v.x, z = v.z; v.x = c * x + sn * z; v.z = -sn * x + c * z; v.y -= 0.088; });
      body.pos.push(...H.pos); body.faces.push(...H.faces);
      loopAt(metal, 0, -0.006);
      return { height: 0.16, radius: 0.08, center: -0.09 };
    }
    case 'lanyard': {
      // Startup Week badge: white card, blue header, on a maize lanyard loop
      const cw = 0.078, ch = 0.105, top = -0.085;
      const card = new THREE.BoxGeometry(cw, ch, 0.005); card.translate(0, top - ch / 2, 0);
      body.add(card, 'o.card');
      const band = new THREE.BoxGeometry(cw * 1.002, ch * 0.26, 0.0056); band.translate(0, top - ch * 0.13, 0);
      body.add(band, 'o.cardBand');
      const photo = new THREE.BoxGeometry(0.03, 0.034, 0.0056); photo.translate(0, top - ch * 0.5, 0);
      body.add(photo, 'o.mask');
      for (const [y, w] of [[top - ch * 0.74, 0.05], [top - ch * 0.83, 0.034]]) { const l = new THREE.BoxGeometry(w, 0.0035, 0.0058); l.translate(0, y, 0); body.add(l, 'ink'); }
      const clip = new THREE.BoxGeometry(0.014, 0.016, 0.008); clip.translate(0, top + 0.004, 0); metal.add(clip, 'o.silver');
      // lanyard: two maize straps rising to the hook, crossed flat
      for (const sx of [-1, 1]) {
        const path = [V(sx * 0.004, top + 0.012, 0), V(sx * 0.022, top + 0.045, -0.004), V(sx * 0.02, -0.022, -0.006), V(sx * 0.006, -0.004, -0.004)];
        sweep(matte, path, 0.0055, 'o.lanyard', { sides: 4, sx: 0.35, sz: 1 });
      }
      loopAt(metal, 0, 0.004, 0.008);
      return { height: 0.2, radius: 0.05, center: -0.13 };
    }
    case 'oneshot': {
      // a dart dead-centre in a small red-and-white bullseye
      const radii = [0, 0.014, 0.029, 0.044, 0.058], seg = 14, th = 0.012, cy = -0.075;
      const ring = (r, z) => { const p = []; for (let k = 0; k < seg; k++) { const a = (k / seg) * Math.PI * 2; p.push(V(Math.cos(a) * r, cy + Math.sin(a) * r, z)); } return p; };
      for (let i = 1; i < radii.length; i++) {
        const A = ring(radii[i - 1], th / 2), B = ring(radii[i], th / 2);
        const role = i % 2 ? 'o.target' : 'o.targetWhite';
        for (let k = 0; k < seg; k++) {
          const k1 = (k + 1) % seg;
          if (i === 1) body.tri(V(0, cy, th / 2), B[k], B[k1], role, { out: V(0, 0, 1) });
          else body.quad(A[k], A[k1], B[k1], B[k], role, { out: V(0, 0, 1) });
        }
      }
      const R = radii[radii.length - 1];
      const F1 = ring(R, th / 2), B1 = ring(R * 0.97, -th / 2);
      for (let k = 0; k < seg; k++) {
        const k1 = (k + 1) % seg;
        body.quad(F1[k], F1[k1], B1[k1], B1[k], 'o.target', { out: (c) => V(c.x, c.y - cy, 0) });
        body.tri(V(0, cy, -th / 2), B1[k1], B1[k], 'o.targetWhite', { out: V(0, 0, -1) });
      }
      // dart: shaft angled slightly up-right out of the centre, maize flights
      const dir = V(0.25, 0.18, 1).normalize();
      const p0 = V(0, cy, th / 2 - 0.004), p1 = p0.clone().addScaledVector(dir, 0.05), p2 = p0.clone().addScaledVector(dir, 0.085);
      sweep(metal, [p0, p1], 0.0035, 'o.silver', { sides: 5 });
      sweep(body, [p1, p2], 0.0042, 'o.dart', { sides: 5 });
      const fl = new THREE.BoxGeometry(0.022, 0.0016, 0.024); const fl2 = new THREE.BoxGeometry(0.0016, 0.022, 0.024);
      for (const g of [fl, fl2]) {
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir));
        const pf = p0.clone().addScaledVector(dir, 0.088); g.translate(pf.x, pf.y, pf.z);
        body.add(g, 'o.flight');
      }
      const tab = new THREE.CylinderGeometry(0.0025, 0.0025, 0.016, 4); tab.translate(0, cy + R + 0.004, 0); metal.add(tab, 'o.gold');
      loopAt(metal, 0, cy + R + 0.016);
      metal.transform((v) => { v.y -= cy + R + 0.016; }); body.transform((v) => { v.y -= cy + R + 0.016; });
      return { height: 0.14, radius: 0.06, center: -0.075 };
    }
    case 'sniped': {
      // tiny film camera: black body, silver top plate, silver lens, top dial
      const w = 0.12, h = 0.072, d = 0.044, cy = -0.075;
      const bodyG = new THREE.BoxGeometry(w, h * 0.72, d); bodyG.translate(0, cy - h * 0.14, 0);
      jitterByPosition(bodyG, 0.0008, seed + 160);
      body.add(bodyG, 'o.camera');
      const plate = new THREE.BoxGeometry(w, h * 0.28, d * 0.96); plate.translate(0, cy + h * 0.36, 0);
      metal.add(plate, 'o.silver');
      const prism = new THREE.CylinderGeometry(0.0, 0.026, 0.022, 4); prism.rotateY(Math.PI / 4); prism.scale(1, 1, 0.8); prism.translate(-0.008, cy + h / 2 + 0.008, 0);
      body.add(prism, 'o.camera');
      const lens = new THREE.CylinderGeometry(0.024, 0.026, 0.03, 10); lens.rotateX(Math.PI / 2); lens.translate(-0.008, cy - h * 0.12, d / 2 + 0.014);
      metal.add(lens, 'o.lens');
      const ringL = new THREE.TorusGeometry(0.02, 0.003, 3, 10); ringL.translate(-0.008, cy - h * 0.12, d / 2 + 0.03); body.add(ringL, 'o.camera');
      const glassL = new THREE.CylinderGeometry(0.017, 0.017, 0.004, 10); glassL.rotateX(Math.PI / 2); glassL.translate(-0.008, cy - h * 0.12, d / 2 + 0.029);
      glass.add(glassL, 'o.umblue');
      const dial = new THREE.CylinderGeometry(0.011, 0.011, 0.009, 8); dial.translate(0.038, cy + h / 2 + 0.004, 0); metal.add(dial, 'o.silver');
      const btn = new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 6); btn.translate(0.017, cy + h / 2 + 0.002, 0.008); metal.add(btn, 'o.gold');
      const vf = new THREE.BoxGeometry(0.016, 0.01, 0.004); vf.translate(-0.04, cy + h * 0.36, d / 2 + 0.001); glass.add(vf, 'o.umblue');
      for (const sx of [-1, 1]) { const lug = new THREE.BoxGeometry(0.004, 0.008, 0.008); lug.translate(sx * (w / 2 + 0.002), cy + h * 0.3, 0); metal.add(lug, 'o.silver'); }
      loopAt(metal, 0, -0.022);
      const post = new THREE.CylinderGeometry(0.0025, 0.0025, 0.016, 4); post.translate(0, -0.032, 0); metal.add(post, 'o.gold');
      return { height: 0.12, radius: 0.065, center: -0.075 };
    }
    case 'tee': {
      // Default Alive: a mini white tee on a wooden hanger, small red pulse line on the chest
      const s = new THREE.Shape();
      const pts = [[-0.03, -0.035], [-0.062, -0.05], [-0.08, -0.082], [-0.06, -0.095], [-0.044, -0.082], [-0.044, -0.175], [0.044, -0.175], [0.044, -0.082], [0.06, -0.095], [0.08, -0.082], [0.062, -0.05], [0.03, -0.035], [0.016, -0.046], [0, -0.05], [-0.016, -0.046]];
      s.moveTo(pts[0][0], pts[0][1]);
      for (const p of pts.slice(1)) s.lineTo(p[0], p[1]);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1 });
      g.translate(0, 0, -0.005);
      jitterByPosition(g, 0.0012, seed + 170);
      matte.add(g, 'o.tee');
      // pulse line, built as a thin strip of vertex-coloured facets
      const pulse = [[-0.026, -0.098], [-0.012, -0.098], [-0.006, -0.088], [0.0, -0.112], [0.006, -0.092], [0.011, -0.098], [0.026, -0.098]].map(([x, y]) => V(x, y, 0.0105));
      sweep(matte, pulse, 0.0022, 'o.pulse', { sides: 4, sx: 1, sz: 0.4 });
      // hanger
      const hp = [V(-0.066, -0.047, 0.0), V(-0.02, -0.022, 0.0), V(0, -0.016, 0), V(0.02, -0.022, 0), V(0.066, -0.047, 0)];
      sweep(body, hp, 0.0045, 'o.hanger', { sides: 4, sx: 1, sz: 1.4 });
      const bar = [V(-0.064, -0.05, 0), V(0.064, -0.05, 0)];
      sweep(body, bar, 0.0028, 'o.hanger', { sides: 4 });
      const hook = []; for (let k = 0; k <= 7; k++) { const a = Math.PI * 1.15 * (k / 7) - 0.2; hook.push(V(-Math.cos(a) * 0.008 + 0.008 * 0, -0.004 + Math.sin(a) * 0.009, 0)); }
      sweep(metal, [V(0, -0.016, 0), V(0, -0.006, 0)], 0.0018, 'o.silver', { sides: 4 });
      loopAt(metal, 0, 0.002, 0.009, 'o.silver');
      return { height: 0.18, radius: 0.08, center: -0.1 };
    }
    case 'belltower': {
      // Burton Memorial Tower: tall stone shaft, clock face, belfry, green-copper roof
      const w = 0.048, hT = 0.17, base = -0.245;
      const shaft = new THREE.BoxGeometry(w, hT, w); shaft.translate(0, base + hT / 2, 0);
      body.add(shaft, 'o.stone');
      // pilasters: thin darker ribs on each face
      for (const [x, z, rx, rz] of [[1, 0, 0.004, 0.012], [-1, 0, 0.004, 0.012], [0, 1, 0.012, 0.004], [0, -1, 0.012, 0.004]]) {
        for (const o of [-0.016, 0.016]) {
          const r = new THREE.BoxGeometry(x ? rx : 0.006, hT * 0.9, z ? rz : 0.006);
          r.translate(x * (w / 2 + 0.001) + (z ? o : 0), base + hT * 0.47, z * (w / 2 + 0.001) + (x ? o : 0));
          body.add(r, 'o.stoneDark');
        }
      }
      const belfry = new THREE.BoxGeometry(w * 1.12, 0.04, w * 1.12); belfry.translate(0, base + hT + 0.02, 0); body.add(belfry, 'o.stone');
      for (const [x, z] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        for (const o of [-0.011, 0.011]) {
          const op = new THREE.BoxGeometry(x ? 0.004 : 0.012, 0.026, z ? 0.004 : 0.012);
          op.translate(x * (w * 0.56 + 0.001) + (z ? o : 0), base + hT + 0.02, z * (w * 0.56 + 0.001) + (x ? o : 0));
          body.add(op, 'ink');
        }
      }
      const cornice = new THREE.BoxGeometry(w * 1.24, 0.008, w * 1.24); cornice.translate(0, base + hT + 0.044, 0); body.add(cornice, 'o.stoneDark');
      const roof = new THREE.CylinderGeometry(0.004, w * 0.62 * Math.SQRT2, 0.05, 4); roof.rotateY(Math.PI / 4); roof.translate(0, base + hT + 0.073, 0);
      body.add(roof, 'o.copper');
      const lantern = new THREE.CylinderGeometry(0.006, 0.009, 0.014, 6); lantern.translate(0, base + hT + 0.1, 0); body.add(lantern, 'o.copper');
      // clock faces (front and sides)
      for (const [x, z, ry] of [[0, 1, 0], [1, 0, Math.PI / 2]]) {
        const face = new THREE.CylinderGeometry(0.015, 0.015, 0.004, 10); face.rotateX(Math.PI / 2); face.rotateY(ry);
        face.translate(x * (w / 2 + 0.003), base + hT - 0.02, z * (w / 2 + 0.003)); body.add(face, 'o.clock');
        const h1 = new THREE.BoxGeometry(0.0022, 0.011, 0.002); h1.translate(0, 0.004, 0); h1.rotateY(ry); h1.translate(x * (w / 2 + 0.0055), base + hT - 0.02, z * (w / 2 + 0.0055)); body.add(h1, 'ink');
        const h2 = new THREE.BoxGeometry(0.008, 0.0022, 0.002); h2.translate(0.003, 0, 0); h2.rotateY(ry); h2.translate(x * (w / 2 + 0.0055), base + hT - 0.02, z * (w / 2 + 0.0055)); body.add(h2, 'ink');
      }
      const plinth = new THREE.BoxGeometry(w * 1.18, 0.012, w * 1.18); plinth.translate(0, base + 0.006, 0); body.add(plinth, 'o.stoneDark');
      body.transform((v) => { v.y += 0.0; });
      loopAt(metal, 0, base + hT + 0.118);
      const top = base + hT + 0.122;
      for (const F of [body, metal]) F.transform((v) => { v.y -= top; });
      const c = Math.cos(-0.6), sn = Math.sin(-0.6);
      body.transform((v) => { const x = v.x, z = v.z; v.x = c * x + sn * z; v.z = -sn * x + c * z; });
      return { height: 0.3, radius: 0.05, center: -0.16 };
    }
  }
  return null;
}
