// The North Pole town in 3D: a street running into the page, the five run buildings along it
// (near to far), Santa's Workshop closing the street on its hill, filler houses and spruces up
// the hills on both sides. Low-poly, flat-shaded, painted straight from the site palette
// (roles are literal hex colours), so the 8-bit pass snaps it cleanly.
//
// Coordinates: y up, the street runs along -z from the camera. Every building is modelled
// facing +z in its own frame and turned to face the street.

import * as THREE from 'three';
import { Facets, makeRng } from './models.js';

const C = {
  night0: '#0A1628', night1: '#132744', night2: '#24406B', ice: '#9DB7D6', snow: '#F4F8FC',
  pineDark: '#12392B', pine: '#2E6B47', red: '#D8283A', redDark: '#8E1626', gold: '#EECD5E',
  goldDark: '#B07A2A', iron: '#3A4152', smoke: '#8A94A6', green: '#3FB950', blue: '#4C8DFF',
  amber: '#F08A24', wine: '#4A1426', candle: '#F7E2A0',
};
const NO_JIT = { jit: 0 };

// ── terrain ─────────────────────────────────────────────────────────────────────────
export const STREET = { halfW: 0.8, near: -1.6, far: -15.2 };
export const TREE_SPOT = { x: 0.6, z: 0 };
export const PLAZA_R = 2.3;
// snow in moonlight: a cool base the light shades into the palette's ice, smoke and night blues
const SNOW = '#C4D2E4';

export function townHeight(x, z) {
  const ax = Math.abs(x);
  let h = 0;
  // hills rise on both sides of the valley, rolling along the street
  const side = Math.max(0, ax - 3.4);
  h += Math.min(2.3, Math.pow(side, 1.3) * 0.26) * (1 + 0.25 * Math.sin(z * 0.45 + (x > 0 ? 1.3 : 0)));
  // the workshop hill closes the street; low rolling ridges beyond stay under the eye line
  h += Math.min(1.1, Math.max(0, -z - 12.5) * 0.24);
  h += Math.min(1.6, Math.max(0, -z - 20) * 0.12) * (1 + 0.35 * Math.sin(x * 0.35));
  // gentle rolls everywhere but the street
  const off = Math.max(0, Math.min(1, (ax - STREET.halfW - 0.4) / 1.5));
  h += off * 0.12 * (Math.sin(x * 0.9 + z * 0.35) + Math.sin(z * 0.7 - x * 0.4));
  // a low mound where the tree stands
  const dt = Math.hypot(x - TREE_SPOT.x, z - TREE_SPOT.z);
  h += 0.22 * Math.exp(-dt * dt * 0.6);
  return h;
}

function buildTerrain() {
  const F = new Facets(5);
  const x0 = -22, x1 = 22, z0 = -34, z1 = 9, nx = 56, nz = 52;
  const P = (i, j) => {
    const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz;
    // jitter interior vertices a little so the facets read hand-cut, not gridded
    const r = makeRng(i * 977 + j * 131);
    const jx = i > 0 && i < nx ? (r() - 0.5) * 0.35 : 0, jz = j > 0 && j < nz ? (r() - 0.5) * 0.35 : 0;
    return new THREE.Vector3(x + jx, townHeight(x + jx, z + jz), z + jz);
  };
  const grid = [];
  for (let i = 0; i <= nx; i++) { grid[i] = []; for (let j = 0; j <= nz; j++) grid[i][j] = P(i, j); }
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const a = grid[i][j], b = grid[i + 1][j], c = grid[i + 1][j + 1], d = grid[i][j + 1];
      F.tri(a, b, c, SNOW, { out: up, jit: 0 });
      F.tri(a, c, d, SNOW, { out: up, jit: 0 });
    }
  }
  return F.build();
}

// the street: packed snow with two ruts running into the distance, snowbanks along its edges
function buildStreet() {
  const F = new Facets(6);
  const up = new THREE.Vector3(0, 1, 0);
  // the square: a ring of packed snow around the tree where Main Street begins
  const n = 20, cx = TREE_SPOT.x, cz = TREE_SPOT.z;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    const p = (r, a) => { const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; return new THREE.Vector3(x, townHeight(x, z) + 0.012, z); };
    F.quad(p(PLAZA_R * 0.55, a0), p(PLAZA_R, a0), p(PLAZA_R, a1), p(PLAZA_R * 0.55, a1), C.ice, { out: up, jit: 0 });
  }
  const lanes = [
    [-STREET.halfW, -0.42, C.ice], [-0.42, -0.3, C.smoke], [-0.3, 0.3, C.ice],
    [0.3, 0.42, C.smoke], [0.42, STREET.halfW, C.ice],
  ];
  const steps = 40;
  for (let k = 0; k < steps; k++) {
    const za = STREET.near + ((STREET.far - STREET.near) * k) / steps;
    const zb = STREET.near + ((STREET.far - STREET.near) * (k + 1)) / steps;
    for (const [xa, xb, col] of lanes) {
      const p = (x, z) => new THREE.Vector3(x, townHeight(x, z) + 0.015, z);
      F.quad(p(xa, za), p(xb, za), p(xb, zb), p(xa, zb), col, { out: up, jit: 0 });
    }
  }
  return F.build();
}

// ── building kit ────────────────────────────────────────────────────────────────────
// Each builder fills two Facets: `B` (lit by the scene) and `G` (glowing: windows, bulbs,
// lamplight, which keep their palette colour exactly). Units: a house is ~1.3 wide.
function box(F, x, y, z, w, h, d, col) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y + h / 2, z);
  F.add(g, col, NO_JIT);
}

// gable roof over a w x d footprint at height y, ridge running front to back (gable faces +z)
function gableRoof(F, w, d, y, rise, over = 0.12, roof = C.snow, fascia = C.iron) {
  const hw = w / 2 + over, hd = d / 2 + over;
  const v = (x, yy, z) => new THREE.Vector3(x, yy, z);
  const L0 = v(-hw, y, -hd), L1 = v(-hw, y, hd), R0 = v(hw, y, -hd), R1 = v(hw, y, hd);
  const T0 = v(0, y + rise, -hd), T1 = v(0, y + rise, hd);
  F.quad(L0, L1, T1, T0, roof, { out: v(-1, 1, 0), jit: 0 });
  F.quad(R1, R0, T0, T1, roof, { out: v(1, 1, 0), jit: 0 });
  // gable ends (in the wall colour's shadow: slate fascia triangles)
  F.tri(L1, R1, T1, fascia, { out: v(0, 0, 1), jit: 0 });
  F.tri(R0, L0, T0, fascia, { out: v(0, 0, -1), jit: 0 });
  // fascia under the eaves
  box(F, -hw + 0.03, y - 0.05, 0, 0.06, 0.05, hd * 2, fascia);
  box(F, hw - 0.03, y - 0.05, 0, 0.06, 0.05, hd * 2, fascia);
}

function windowAt(B, G, x, y, z, lit, w = 0.22, h = 0.26) {
  // lit: a gold pane in a white frame with a warm low corner; dark: just the glass and a snowy sill
  if (lit) {
    box(B, x, y - 0.03, z, w + 0.08, h + 0.08, 0.04, C.snow);
    box(G, x, y, z + 0.012, w, h, 0.04, C.gold);
    box(G, x + w * 0.22, y, z + 0.02, w * 0.36, h * 0.42, 0.03, C.amber);
  } else {
    box(B, x, y, z + 0.006, w, h, 0.03, C.night1);
  }
  box(B, x, y - 0.05, z + 0.02, w + 0.1, 0.04, 0.08, C.snow);
}

function doorAt(B, G, x, z, state, body) {
  const open = state === 'today';
  box(B, x, 0, z, 0.36, 0.56, 0.05, C.snow);
  box(open ? G : B, x, 0, z + 0.012, 0.28, 0.5, 0.05, open ? C.candle : state === 'ahead' ? C.night1 : body);
  if (state === 'shipped') {   // wreath: a green ring with a red bow
    const t = new THREE.TorusGeometry(0.075, 0.03, 4, 8); t.translate(x, 0.36, z + 0.05);
    B.add(t, C.pine, NO_JIT);
    box(B, x, 0.27, z + 0.06, 0.06, 0.05, 0.03, C.red);
  }
}

function stringLights(G, w, y, z) {
  const cols = [C.red, C.green, C.blue, C.amber, C.gold];
  const n = Math.round(w / 0.16);
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + (w * i) / n;
    const g = new THREE.IcosahedronGeometry(0.035, 0);
    g.translate(x, y - 0.05 - 0.035 * Math.sin((i / n) * Math.PI * 4) ** 2, z);
    G.add(g, cols[i % cols.length], NO_JIT);
  }
}

function lightPool(G, x, z, w, d) {
  // lamplight on the snow, two stepped rectangles (the 8-bit pass keeps them crisp)
  box(G, x, 0.005, z, w, 0.01, d, C.candle);
}

function drift(B, x, z, w) {
  const g = new THREE.IcosahedronGeometry(0.5, 0);
  g.scale(w, 0.32, 0.55); g.translate(x, 0.02, z);
  B.add(g, C.snow, NO_JIT);
}

function chimney(B, x, z, yTop, smoke) {
  box(B, x, yTop - 0.55, z, 0.18, 0.55, 0.18, C.iron);
  box(B, x, yTop, z, 0.24, 0.05, 0.24, C.snow);
  if (smoke) smoke.push(new THREE.Vector3(x, yTop + 0.1, z));
}

const wallFor = (state, lit) => (state === 'ahead' ? C.night2 : lit);

const BUILD = {
  // Run 1: ice-blue painted house, slate-edged snowy gable, chimney, red post box
  post(B, G, state, smoke) {
    const lit = state !== 'ahead', W = 1.35, D = 1.05, H = 0.95;
    box(B, 0, 0, 0, W, H, D, wallFor(state, C.ice));
    box(B, -W / 2 + 0.04, 0, D / 2 + 0.001, 0.08, H, 0.02, lit ? C.snow : C.smoke);
    box(B, W / 2 - 0.04, 0, D / 2 + 0.001, 0.08, H, 0.02, lit ? C.snow : C.smoke);
    gableRoof(B, W, D, H, 0.55);
    chimney(B, 0.32, -0.15, H + 0.62, state === 'shipped' ? smoke : null);
    windowAt(B, G, -0.4, 0.42, D / 2, lit);
    windowAt(B, G, 0.4, 0.42, D / 2, lit);
    doorAt(B, G, 0, D / 2, state, C.redDark);
    box(B, 0.85, 0, D / 2 - 0.05, 0.16, 0.42, 0.14, C.redDark);  // post box
    box(B, 0.85, 0.42, D / 2 - 0.05, 0.2, 0.05, 0.18, C.snow);
    if (state === 'shipped') stringLights(G, W + 0.2, H, D / 2 + 0.14);
    if (lit) { lightPool(G, 0, D / 2 + 0.35, 0.5, 0.35); lightPool(G, 0, D / 2 + 0.62, 0.3, 0.18); } else drift(B, 0, D / 2 + 0.15, 0.7);
    return { top: H + 0.75 };
  },
  // Run 2: pine-green shop with a stepped false front and a red-and-white awning
  toys(B, G, state, smoke) {
    const lit = state !== 'ahead', W = 1.3, D = 1.0, H = 1.05;
    const wall = wallFor(state, C.pine);
    box(B, 0, 0, 0, W, H, D, wall);
    box(B, 0, H, D / 2 - 0.06, W, 0.22, 0.12, wall);            // false front, three steps
    box(B, 0, H + 0.22, D / 2 - 0.06, W * 0.6, 0.18, 0.12, wall);
    box(B, 0, H + 0.4, D / 2 - 0.06, W * 0.28, 0.14, 0.12, wall);
    for (const [w, y] of [[W, H + 0.22], [W * 0.6, H + 0.4], [W * 0.28, H + 0.54]]) box(B, 0, y, D / 2 - 0.06, w + 0.06, 0.04, 0.16, C.snow);
    box(B, 0, H, -0.1, W, 0.06, D - 0.2, C.snow);                // flat snowy roof
    for (let i = 0; i < 6; i++) {                                // awning stripes
      box(B, -W / 2 + 0.11 + i * 0.216, 0.62, D / 2 + 0.12, 0.216, 0.08, 0.26, i % 2 ? (lit ? C.snow : C.smoke) : (lit ? C.red : C.night1));
    }
    windowAt(B, G, -0.18, 0.3, D / 2, lit, 0.6, 0.34);
    doorAt(B, G, 0.42, D / 2, state, C.redDark);
    chimney(B, -0.4, -0.2, H + 0.45, state === 'shipped' ? smoke : null);
    if (state === 'shipped') stringLights(G, W, H + 0.2, D / 2 + 0.05);
    if (lit) { lightPool(G, -0.15, D / 2 + 0.42, 0.75, 0.38); } else drift(B, 0.42, D / 2 + 0.15, 0.6);
    return { top: H + 0.75 };
  },
  // Run 3: cream bakery with a stepped Dutch gable and a tall brick chimney
  bakery(B, G, state, smoke) {
    const lit = state !== 'ahead', W = 1.2, D = 1.0, H = 0.95;
    const wall = wallFor(state, C.candle);
    box(B, 0, 0, 0, W, H, D, wall);
    const steps = [[W, 0.24], [W * 0.72, 0.24], [W * 0.46, 0.24], [W * 0.22, 0.2]];
    let y = H;
    for (const [w, h] of steps) {
      box(B, 0, y, D / 2 - 0.08, w, h, 0.16, wall);
      box(B, 0, y + h, D / 2 - 0.08, w + 0.05, 0.04, 0.2, C.snow);
      y += h;
    }
    gableRoof(B, W, D - 0.25, H, 0.6, 0.06, C.snow, C.redDark);
    box(B, -0.38, H + 0.3, -0.2, 0.2, 0.85, 0.2, C.redDark);     // brick chimney
    box(B, -0.38, H + 1.15, -0.2, 0.26, 0.05, 0.26, C.snow);
    if (state === 'shipped') smoke.push(new THREE.Vector3(-0.38, H + 1.28, -0.2));
    windowAt(B, G, -0.3, 0.42, D / 2, lit);
    doorAt(B, G, 0.3, D / 2, state, C.pine);
    if (state === 'shipped') stringLights(G, W, H, D / 2 + 0.1);
    if (lit) { lightPool(G, 0, D / 2 + 0.38, 0.6, 0.36); } else drift(B, 0.3, D / 2 + 0.15, 0.6);
    return { top: y + 0.1 };
  },
  // Run 4: falu-red barn with a gambrel roof, white-braced doors and a hay loft
  stable(B, G, state, smoke) {
    const lit = state !== 'ahead', W = 1.55, D = 1.2, H = 0.85;
    box(B, 0, 0, 0, W, H, D, wallFor(state, C.redDark));
    const v = (x, yy, z) => new THREE.Vector3(x, yy, z);
    const hd = D / 2 + 0.1;
    const prof = [[-W / 2 - 0.1, H], [-W / 2 + 0.12, H + 0.45], [0, H + 0.72], [W / 2 - 0.12, H + 0.45], [W / 2 + 0.1, H]];
    for (let i = 0; i < prof.length - 1; i++) {
      const [xa, ya] = prof[i], [xb, yb] = prof[i + 1];
      B.quad(v(xa, ya, -hd), v(xa, ya, hd), v(xb, yb, hd), v(xb, yb, -hd), C.snow, { out: v((xa + xb) / 2, 1, 0), jit: 0 });
      B.tri(v(xa, ya, hd), v(xb, yb, hd), v(0, H, hd), C.iron, { out: v(0, 0, 1), jit: 0 });
      B.tri(v(xb, yb, -hd), v(xa, ya, -hd), v(0, H, -hd), C.iron, { out: v(0, 0, -1), jit: 0 });
    }
    box(B, 0, H + 0.12, D / 2 + 0.11, 0.3, 0.26, 0.03, C.snow);    // hay loft
    box(lit ? G : B, 0, H + 0.15, D / 2 + 0.125, 0.22, 0.2, 0.03, lit ? C.gold : C.night1);
    const open = state === 'today';
    box(B, 0, 0, D / 2, 0.66, 0.62, 0.04, C.snow);
    box(open ? G : B, 0, 0, D / 2 + 0.012, 0.58, 0.56, 0.04, open ? C.candle : lit ? C.redDark : C.night1);
    if (!open) for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.04, 0.62, 0.02); g.rotateZ(s * 0.62); g.translate(s * 0.145, 0.28, D / 2 + 0.04);
      B.add(g, lit ? C.snow : C.smoke, NO_JIT);
    }
    windowAt(B, G, -0.58, 0.45, D / 2, lit, 0.18, 0.2);
    windowAt(B, G, 0.58, 0.45, D / 2, lit, 0.18, 0.2);
    if (state === 'shipped') {
      const t = new THREE.TorusGeometry(0.09, 0.035, 4, 8); t.translate(0, H + 0.48, D / 2 + 0.13); B.add(t, C.pine, NO_JIT);
      stringLights(G, W + 0.2, H, D / 2 + 0.15);
    }
    if (lit) { lightPool(G, 0, D / 2 + 0.42, 0.8, 0.4); } else drift(B, 0, D / 2 + 0.15, 0.9);
    return { top: H + 0.85 };
  },
  // Run 5: elf lodge, a steep A-frame whose whole front is glass
  lodge(B, G, state, smoke) {
    const lit = state !== 'ahead', W = 1.4, D = 1.3, H = 1.55;
    const v = (x, yy, z) => new THREE.Vector3(x, yy, z);
    const hd = D / 2;
    B.quad(v(-W / 2, 0, -hd), v(-W / 2, 0, hd), v(0, H, hd), v(0, H, -hd), C.snow, { out: v(-1, 1, 0), jit: 0 });
    B.quad(v(W / 2, 0, hd), v(W / 2, 0, -hd), v(0, H, -hd), v(0, H, hd), C.snow, { out: v(1, 1, 0), jit: 0 });
    B.tri(v(W / 2, 0, -hd), v(-W / 2, 0, -hd), v(0, H, -hd), C.iron, { out: v(0, 0, -1), jit: 0 });
    // the slate rim of the A, then the glass front set just inside it
    B.tri(v(-W / 2, 0, hd), v(W / 2, 0, hd), v(0, H, hd), C.iron, { out: v(0, 0, 1), jit: 0 });
    const k = 0.14;
    (lit ? G : B).tri(v(-W / 2 + k * 1.6, 0.02, hd + 0.01), v(W / 2 - k * 1.6, 0.02, hd + 0.01), v(0, H - k * 2, hd + 0.01), lit ? C.gold : C.night1, { out: v(0, 0, 1), jit: 0 });
    for (const y of [0.45, 0.85]) box(B, 0, y, hd + 0.02, W * (1 - y / H) - 0.2, 0.03, 0.02, C.iron);
    box(B, 0, 0.1, hd + 0.02, 0.03, H - 0.4, 0.02, C.iron);
    doorAt(B, G, 0, hd + 0.02, state, C.redDark);
    chimney(B, 0.32, -0.25, H - 0.15, state === 'shipped' ? smoke : null);
    if (state === 'shipped') stringLights(G, W * 0.7, 1.0, hd + 0.08);
    if (lit) { lightPool(G, 0, hd + 0.42, 0.9, 0.42); } else drift(B, 0, hd + 0.15, 0.7);
    return { top: H + 0.2 };
  },
  // Dec 30: Santa's Workshop, a long red hall, a white bell tower crowned by the North Star
  workshop(B, G, state) {
    const lit = state !== 'ahead', W = 2.8, D = 1.4, H = 1.05;
    box(B, 0, 0, 0, W, H, D, wallFor(state, C.redDark));
    gableRoof(B, W, D, H, 0.5, 0.14);
    box(B, 0, H, 0.1, 0.55, 1.05, 0.55, lit ? C.snow : C.smoke);              // tower
    gableRoof(B, 0.55, 0.55, H + 1.05, 0.42, 0.08, C.snow, C.redDark);
    box(lit ? G : B, 0, H + 0.6, 0.38, 0.24, 0.26, 0.02, lit ? C.gold : C.night1); // bell window
    for (const x of [-1.05, -0.65, 0.65, 1.05]) windowAt(B, G, x, 0.45, D / 2, lit);
    box(B, 0, 0, D / 2, 0.7, 0.66, 0.05, C.snow);
    box(lit ? G : B, 0, 0, D / 2 + 0.012, 0.6, 0.6, 0.05, lit ? C.candle : C.night1);
    if (lit) { stringLights(G, W + 0.2, H, D / 2 + 0.16); lightPool(G, 0, D / 2 + 0.5, 1.2, 0.5); } else drift(B, 0, D / 2 + 0.15, 1.0);
    return { top: H + 1.05 + 0.42, starY: H + 1.05 + 0.42 + 0.08 };
  },
};

// filler houses: same kit, simpler, varied colours and lit windows
function fillerHouse(B, G, rnd) {
  const walls = [C.ice, C.pine, C.candle, C.redDark, C.snow, C.night2];
  const wall = walls[Math.floor(rnd() * walls.length)];
  const W = 0.9 + rnd() * 0.6, D = 0.8 + rnd() * 0.4, H = 0.6 + rnd() * 0.45;
  box(B, 0, 0, 0, W, H, D, wall);
  gableRoof(B, W, D, H, 0.35 + rnd() * 0.3, 0.1);
  const n = W > 1.15 ? 2 : 1;
  for (let i = 0; i < n; i++) windowAt(B, G, n === 1 ? 0 : (i ? 0.25 : -0.25) * W, H * 0.45, D / 2, rnd() < 0.7, 0.18, 0.2);
  if (rnd() < 0.6) chimney(B, W * 0.25, -0.1, H + 0.5, null);
  return { top: H + 0.5 };
}

function spruce(F, x, z, s, rnd) {
  const y0 = townHeight(x, z);
  const tiers = 3;
  for (let t = 0; t < tiers; t++) {
    const r = s * (0.55 - t * 0.14), h = s * 0.55, y = y0 + s * 0.25 + t * s * 0.32;
    const g = new THREE.ConeGeometry(r, h, 6); g.rotateY(rnd() * 3); g.translate(x, y + h / 2, z);
    F.add(g, (c, n) => (n.y > 0.55 && c.y > y + h * 0.35 ? C.snow : t % 2 ? C.pineDark : C.pine), NO_JIT);
  }
  const trunk = new THREE.CylinderGeometry(s * 0.06, s * 0.08, s * 0.3, 5); trunk.translate(x, y0 + s * 0.15, z);
  F.add(trunk, C.iron, NO_JIT);
}

function lampPost(B, G, x, z) {
  const y0 = townHeight(x, z);
  for (let i = 0; i < 6; i++) box(B, x, y0 + i * 0.16, z, 0.07, 0.16, 0.07, i % 2 ? C.snow : C.red);
  box(B, x, y0 + 0.96, z, 0.16, 0.04, 0.16, C.iron);
  box(G, x, y0 + 1.0, z, 0.12, 0.14, 0.12, C.gold);
  box(B, x, y0 + 1.14, z, 0.18, 0.05, 0.18, C.snow);
}

// ── the town ────────────────────────────────────────────────────────────────────────
// Run buildings alternate sides, near to far; the workshop closes the street.
export const LAYOUT = [
  { key: 'post', x: -2.25, z: -3.0, side: -1 },
  { key: 'toys', x: -2.2, z: -5.7, side: -1 },
  { key: 'bakery', x: -2.25, z: -8.4, side: -1 },
  { key: 'stable', x: -2.35, z: -11.1, side: -1 },
  { key: 'lodge', x: -2.25, z: -13.8, side: -1 },
];
const RUN_SCALE = 1.18; // the run buildings stand a little taller than the houses around them
export const WORKSHOP = { key: 'workshop', x: -0.5, z: -16.9 };

function place(group, x, z, rotY) {
  group.position.set(x, townHeight(x, z), z);
  group.rotation.y = rotY;
}

// one building as two meshes (lit + glowing) in a group; returns {group, top, smoke[]}
export function buildBuilding(key, state, mats) {
  const B = new Facets(11), G = new Facets(12), smoke = [];
  const info = BUILD[key](B, G, state, smoke);
  const group = new THREE.Group();
  const body = new THREE.Mesh(B.build(), mats.matte); body.castShadow = false; body.receiveShadow = true;
  const glow = new THREE.Mesh(G.build(), mats.flame);
  group.add(body, glow);
  return { group, top: info.top, starY: info.starY, smoke };
}

// static scenery: terrain, street, filler houses, spruces, lamps
export function buildScenery(mats) {
  const group = new THREE.Group();
  const terrain = new THREE.Mesh(buildTerrain(), mats.matte); terrain.receiveShadow = true;
  const street = new THREE.Mesh(buildStreet(), mats.matte); street.receiveShadow = true;
  group.add(terrain, street);
  const rnd = makeRng(2026);
  const B = new Facets(21), G = new Facets(22), S = new Facets(23);
  // fillers in the gaps along the street (opposite each run building)
  const slots = [[2.25, -3.0], [2.2, -5.7], [2.25, -8.4], [2.3, -11.1], [2.3, -13.8], [-2.6, -16.2], [2.4, -16.0]];
  const houses = [];
  for (const [x, z] of slots) houses.push([x, z, x > 0 ? -Math.PI / 2 + 0.5 : Math.PI / 2 - 0.5, 1]);
  // the town climbing the hills on both sides
  for (let k = 0; k < 46; k++) {
    const side = k % 2 ? 1 : -1;
    const x = side * (4.2 + rnd() * 9);
    const z = 3 - rnd() * 22;
    if (Math.hypot(x - TREE_SPOT.x, z - TREE_SPOT.z) < 4.2 || (z > -1 && Math.abs(x) < 5.5)) continue;
    houses.push([x, z, side > 0 ? -Math.PI / 2 + (rnd() - 0.5) * 0.9 : Math.PI / 2 + (rnd() - 0.5) * 0.9, 0.85 + rnd() * 0.3]);
  }
  for (const [x, z, rot, s] of houses) {
    const hb = new Facets(31), hg = new Facets(32);
    fillerHouse(hb, hg, rnd);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, townHeight(x, z), z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(s, s, s));
    const gb = hb.build(), gg = hg.build();
    gb.applyMatrix4(m); gg.applyMatrix4(m);
    appendFacets(B, gb); appendFacets(G, gg);
  }
  // spruces scattered through the hills, denser behind the town
  for (let k = 0; k < 150; k++) {
    const side = rnd() < 0.5 ? -1 : 1;
    const x = side * (3.6 + rnd() * 16), z = 6 - rnd() * 34;
    if (Math.hypot(x - TREE_SPOT.x, z - TREE_SPOT.z) < 4.0 || (z > 1.5 && Math.abs(x) < 7)) continue;
    spruce(S, x, z, 0.7 + rnd() * 0.9, rnd);
  }
  for (const [x, z] of [[-3.6, -15.4], [3.6, -15.2], [-2.4, -18.6], [1.8, -18.6], [-4.6, -1.4], [4.4, -0.8]]) spruce(S, x, z, 1.0 + rnd() * 0.5, rnd);
  // candy-cane lamps along the street
  for (let z = -2.2; z > STREET.far + 1; z -= 4.4) lampPost(B, G, STREET.halfW + 0.35, z);
  lampPost(B, G, TREE_SPOT.x - PLAZA_R - 0.3, TREE_SPOT.z - 1.0); lampPost(B, G, TREE_SPOT.x + PLAZA_R + 0.3, TREE_SPOT.z - 1.0);
  group.add(new THREE.Mesh(B.build(), mats.matte), new THREE.Mesh(G.build(), mats.flame), new THREE.Mesh(S.build(), mats.matte));
  return group;
}

// merge an already-built Facets geometry into another Facets (keeps face roles)
function appendFacets(F, geo) {
  const p = geo.attributes.position.array;
  F.pos.push(...p);
  F.faces.push(...geo.userData.faces);
}

// the run buildings (and workshop) for the given states; returns group, tag anchors, smoke points
export function buildRuns(states, finale, mats) {
  const group = new THREE.Group();
  const anchors = [];
  const smoke = [];
  LAYOUT.forEach((L, i) => {
    const st = finale ? 'shipped' : states[i] === 'missed' ? 'ahead' : states[i];
    const b = buildBuilding(L.key, st, mats);
    // facades face the street but turn toward the viewer, so their lights read from the square
    place(b.group, L.x, L.z, L.side > 0 ? -Math.PI / 2 + 0.62 : Math.PI / 2 - 0.62);
    b.group.scale.setScalar(RUN_SCALE);
    group.add(b.group);
    b.group.updateMatrixWorld(true);
    anchors.push({ key: L.key, run: i + 1, pos: new THREE.Vector3(0, b.top, 0).applyMatrix4(b.group.matrixWorld) });
    for (const s of b.smoke) smoke.push(s.clone().applyMatrix4(b.group.matrixWorld));
  });
  const w = buildBuilding('workshop', finale ? 'shipped' : 'ahead', mats);
  place(w.group, WORKSHOP.x, WORKSHOP.z, 0);
  group.add(w.group);
  w.group.updateMatrixWorld(true);
  const star = new THREE.Vector3(0, w.starY, 0.1).applyMatrix4(w.group.matrixWorld);
  anchors.push({ key: 'workshop', run: 0, pos: new THREE.Vector3(0, w.top + 0.55, 0.1).applyMatrix4(w.group.matrixWorld) });
  return { group, anchors, smoke, star };
}
