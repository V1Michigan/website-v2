// Renders the art behind Shipmas share pictures and link previews from the real 3D scene:
//   public/shipmas/share/tree.png       the bare tree in the village, under the night sky
//   public/shipmas/share/ornaments.png  every ornament on every branch, one row per run
//   app/shipmas/share-art.json          where each row sits on the tree
// Run it again after changing KINDS, BRANCHES or the tree. Needs `esbuild` and `playwright`,
// which the site itself doesn't use: pnpm add -D esbuild playwright, then undo the change.
/* global createTreeScene, ORNAMENT_KINDS, BRANCHES, KINDS */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const root = new URL('..', import.meta.url).pathname;
const pixel = (name) => `data:image/png;base64,${readFileSync(`${root}public/shipmas/pixel/${name}.png`, 'base64')}`;

const { outputFiles } = await build({
  stdin: {
    resolveDir: root,
    contents: `
      import { createTreeScene, ORNAMENT_KINDS } from './app/shipmas/three/tree3d.js';
      import { BRANCHES, KINDS } from './app/shipmas/data.js';
      Object.assign(window, { createTreeScene, ORNAMENT_KINDS, BRANCHES, KINDS });`,
  },
  bundle: true, format: 'iife', write: false,
});

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.addScriptTag({ content: outputFiles[0].text });
const art = await page.evaluate(async (sprites) => {
  const W = 400, H = 384, CELL = [76, 82];
  const kinds = Object.keys(KINDS).filter((k) => KINDS[k].rarity !== 'topper');
  // larger than on the site, so they still read in a small preview
  for (const kind of kinds) ORNAMENT_KINDS[kind].treeScale = 1.3 * (ORNAMENT_KINDS[kind].treeScale ?? 1);

  const gl = document.createElement('canvas');
  gl.style.cssText = `position:absolute;width:${W}px;height:${H}px;--px:1`;
  document.body.append(gl);
  const tree = createTreeScene(gl, {
    palette: 'express', scene: 'town', town: { finale: true }, render: 'pixel', pixelFps: 0,
    reducedMotion: true, interactive: false, lights: true, preserveDrawingBuffer: true, rotation: 0.48,
  });
  await new Promise((done) => setTimeout(done, 300)); // let the first resize settle
  tree.camera.fov = 40;
  tree.camera.updateProjectionMatrix();

  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
  const shoot = () => {
    // the scene's own loop may have moved the camera since the last shot
    tree.camera.position.set(0.6, 2.6, 8.6);
    tree.camera.lookAt(0.6, 1.95, 0);
    tree.render();
    const c = canvas(W, H);
    c.drawImage(gl, 0, 0);
    return c;
  };
  const bare = shoot();

  // Each ornament is drawn alone, which gives it the renderer's dark outline all the way
  // round: white ones would vanish against the snow without it.
  const ORNAMENT = 1;
  const parts = new Set();
  tree.scene.traverse((o) => { parts.add(o); if (o.isLight) o.layers.enable(ORNAMENT); });
  tree.camera.layers.set(ORNAMENT);
  const atlas = canvas(CELL[0] * kinds.length, CELL[1] * BRANCHES.length);
  const at = [], clipped = [];
  BRANCHES.forEach(({ hook, tint }, row) => {
    const { cx, cy } = tree.getHooks()[hook];
    const [x0, y0] = [Math.round(cx - CELL[0] / 2), Math.round(cy - CELL[1] / 2)];
    at.push([x0, y0]);
    kinds.forEach((kind, col) => {
      tree.setOrnaments([{ hookId: tree.hookIds[hook], kind, tint: kind === 'bauble' ? tint : undefined }]);
      tree.scene.traverse((o) => { if (o.isMesh && !parts.has(o)) o.layers.enable(ORNAMENT); });
      const shot = shoot();
      const { data } = shot.getImageData(0, 0, W, H);
      const inside = (i) => i % W >= x0 && i % W < x0 + CELL[0] && Math.floor(i / W) >= y0 && Math.floor(i / W) < y0 + CELL[1];
      if (data.some((v, i) => i % 4 === 3 && v && !inside((i - 3) / 4))) clipped.push(`${kind} on run ${row + 1}`);
      atlas.drawImage(shot.canvas, x0, y0, ...CELL, col * CELL[0], row * CELL[1], ...CELL);
    });
  });

  // the site's night sky behind the bare tree
  const load = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
  const [sky, stars, aurora, auroraB, moon, wordmark] = await Promise.all(sprites.map(load));
  const scene = canvas(W, H);
  scene.imageSmoothingEnabled = false;
  scene.drawImage(sky, 0, 0, W, H);
  for (let x = 0; x < W; x += 240) scene.drawImage(stars, x, 0);
  [[aurora, 0.7, 18, 40], [auroraB, 0.4, 34, 150]].forEach(([img, alpha, y, shift]) => {
    scene.globalAlpha = alpha;
    for (let x = 0; x < W; x++) {
      const dy = Math.round(3 * Math.sin(x * 0.05) + 2 * Math.sin(x * 0.017));
      scene.drawImage(img, (x + shift) % img.width, 0, 1, img.height, x, y + dy, 1, img.height);
    }
  });
  scene.globalAlpha = 1;
  scene.drawImage(moon, 278, 84);
  scene.drawImage(bare.canvas, 0, 0);

  // Link previews are drawn on the server, which blurs anything it has to enlarge. These
  // are already the size of the finished 1200x630 picture, with one strip of ornaments per run.
  const preview = { px: 3, top: 104 };
  const enlarge = (source, y, h) => {
    const c = canvas(source.width * preview.px, h * preview.px);
    c.imageSmoothingEnabled = false;
    c.drawImage(source, 0, y, source.width, h, 0, 0, c.canvas.width, c.canvas.height);
    return c;
  };
  const card = enlarge(scene.canvas, preview.top, 210);
  [['#9DB7D6', 0], ['#0A1628', 6]].forEach(([color, inset]) => {
    card.fillStyle = color;
    card.fillRect(36 + inset, 36 + inset, 288 - inset * 2, 116 - inset * 2);
  });
  card.drawImage(wordmark, 60, 60, wordmark.width * 4, wordmark.height * 4);

  const files = { tree: scene, ornaments: atlas, 'preview-tree': card };
  BRANCHES.forEach((_, row) => { files[`preview-run-${row + 1}`] = enlarge(atlas.canvas, row * CELL[1], CELL[1]); });
  return {
    files: Object.entries(files).map(([name, { canvas: c }]) => [name, c.toDataURL().split(',')[1]]),
    layout: { width: W, height: H, cell: CELL, kinds, at, preview },
    clipped,
  };
}, ['sky', 'stars', 'aurora', 'aurora-b', 'moon', 'wordmark'].map(pixel));
await browser.close();

mkdirSync(`${root}public/shipmas/share`, { recursive: true });
for (const [name, data] of art.files) writeFileSync(`${root}public/shipmas/share/${name}.png`, Buffer.from(data, 'base64'));
writeFileSync(`${root}app/shipmas/share-art.json`, `${JSON.stringify(art.layout)}\n`);
if (art.clipped.length) console.warn('Cut off at the edge of a cell:', art.clipped);
