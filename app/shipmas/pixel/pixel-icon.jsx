import { COLORS, ICONS } from './sprites.js';

// Renders a hand-authored pixel grid as crisp SVG. Size follows the global art pixel (--px).
export default function PixelIcon({ name, title, scale = 1, className, style }) {
  const rows = ICONS[name];
  if (!rows) return null;
  const w = rows[0].length, h = rows.length;
  const rects = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < w) {
      const ch = row[x];
      if (ch === '.') { x++; continue; }
      let run = 1;
      while (x + run < w && row[x + run] === ch) run++;
      rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={run} height={1} fill={ch === 'C' ? 'currentColor' : COLORS[ch]} />);
      x += run;
    }
  });
  const a11y = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true };
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={className}
      shapeRendering="crispEdges"
      style={{ width: `calc(${w * scale} * var(--px))`, height: `calc(${h * scale} * var(--px))`, flex: 'none', display: 'block', ...style }}
      {...a11y}
    >
      {rects}
    </svg>
  );
}
