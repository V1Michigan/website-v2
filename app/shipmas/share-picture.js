import art from './share-art.json';
import { RUNS } from './schedule.js';

const PX = 5; // picture pixels per art pixel
const WIDTH = 216;

// `top` is where the crop of the art starts; `logo` and `sign` are measured from there.
// Instagram covers the top and bottom 250px of a Story, so nothing to read goes there.
export const FORMATS = {
  story: { label: 'Story', height: 384, top: 0, logo: 54, sign: 290 },
  post: { label: 'Post', height: 270, top: 68, logo: 6, sign: 222 },
};

async function load(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

// Draws the tree and its ornaments as a PNG file, ready to share.
export async function drawTree({ gifts, name, format }) {
  const { height, top, logo, sign } = FORMATS[format];
  const [tree, ornaments, wordmark] = await Promise.all([
    load('/shipmas/share/tree.png'), load('/shipmas/share/ornaments.png'), load('/shipmas/pixel/wordmark.png'),
    document.fonts.load(`${11 * PX}px "Departure Mono"`),
  ]);
  const canvas = Object.assign(document.createElement('canvas'), { width: WIDTH * PX, height: height * PX });
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.scale(PX, PX);

  const left = (art.width - WIDTH) / 2;
  const [w, h] = art.cell;
  ctx.drawImage(tree, -left, -top);
  for (const { run, ornament } of gifts) {
    const [x, y] = art.at[run - 1];
    ctx.drawImage(ornaments, art.kinds.indexOf(ornament) * w, (run - 1) * h, w, h, x - left, y - top, w, h);
  }
  ctx.drawImage(wordmark, (WIDTH - wordmark.width * 2) / 2, logo, wordmark.width * 2, wordmark.height * 2);

  // the sign on the snow
  // Departure Mono is drawn on an 11px grid, so this size lines up with the art
  ctx.font = '11px "Departure Mono"';
  ctx.textAlign = 'center';
  const measure = (text) => Math.ceil(ctx.measureText(text).width);
  const room = WIDTH - 26;
  const title = name ? `${name}’s Shipmas tree` : 'My Shipmas tree';
  const lines = [
    [measure(title) > room ? `${name}’s tree` : title, '#F4F8FC'],
    [`${gifts.length} of ${RUNS.length} shipped`, '#EECD5E'],
    ['v1michigan.com/shipmas', '#9DB7D6'],
  ];
  const width = Math.min(room, Math.max(...lines.map(([text]) => measure(text)))) + 18;
  const x = Math.round((WIDTH - width) / 2);
  [['#0A1628', 0], ['#9DB7D6', 1], ['#132744', 2]].forEach(([color, inset]) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + inset, sign + inset, width - inset * 2, 42 - inset * 2);
  });
  lines.forEach(([text, color], i) => {
    ctx.fillStyle = color;
    ctx.fillText(text, WIDTH / 2, sign + 13 + i * 12, room);
  });

  const blob = await new Promise((done) => { canvas.toBlob(done, 'image/png'); });
  return new File([blob], 'shipmas-tree.png', { type: 'image/png' });
}
