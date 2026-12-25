import { useEffect, useRef } from 'react';

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// The pixel night under the northern lights. Each screen gets its own place:
//   train  (Today)       mountains, pines and a snowbank that scroll while the train runs
//   cabin  (My tree)     a log cabin on a frozen lake
//   campus (Standings)   a snowy college town with its clock tower
//   gift   (gift stage)  mountains and snow, still
export default function Backdrop({ scene = 'train', moving = false, snow = true, className = '' }) {
  return (
    <div className={`backdrop scene-${scene} ${moving ? 'is-moving' : ''} ${className}`} aria-hidden="true">
      <div className="bd-sky" />
      <Aurora />
      {scene === 'town' && <img className="bd-moon" src="/shipmas/pixel/moon.png" alt="" />}
      {(scene === 'train' || scene === 'gift') && (
        <>
          <div className="bd-layer bd-mountains" />
          <div className="bd-layer bd-pines" />
          <div className="bd-layer bd-snow" />
        </>
      )}
      {scene === 'cabin' && (
        <>
          <div className="bd-layer bd-pines" />
          <div className="bd-layer bd-snow" />
          <div className="bd-piece bd-cabin" />
        </>
      )}
      {scene === 'campus' && (
        <>
          <div className="bd-layer bd-pines" />
          <div className="bd-piece bd-campus" />
        </>
      )}
      {snow && <Snowfall moving={moving} />}
    </div>
  );
}

// Northern lights: two pixel curtains, each column rippled vertically in whole art pixels,
// drifting sideways and trading brightness. ~10fps, paused off-screen, still under reduced motion.
const AURORA = [
  { src: '/shipmas/pixel/aurora.png', w: 291, h: 85 },
  { src: '/shipmas/pixel/aurora-b.png', w: 295, h: 91 },
];
function Aurora() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current; if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const imgs = AURORA.map((a) => Object.assign(new Image(), { src: a.src }));
    const still = reduced();
    let raf = 0, last = 0, t0 = performance.now(), visible = true, px = 3;
    const size = () => {
      const r = canvas.getBoundingClientRect();
      px = parseFloat(getComputedStyle(canvas).getPropertyValue('--px')) || 3;
      canvas.width = Math.max(1, Math.ceil(r.width / px));
      canvas.height = Math.max(1, Math.ceil(r.height / px));
      ctx.imageSmoothingEnabled = false;
    };
    const draw = (t) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const s = t / 1000;
      // the two curtains trade brightness in four steps
      const mix = Math.round(((Math.sin(s * 0.22) + 1) / 2) * 4) / 4;
      [[imgs[0], AURORA[0], 0.3 + 0.45 * (1 - mix), 1], [imgs[1], AURORA[1], 0.15 + 0.5 * mix, -1]].forEach(([img, a, alpha, dir], k) => {
        if (!img.complete || !img.naturalWidth) return;
        ctx.globalAlpha = alpha;
        const drift = Math.floor(s * (k ? 3 : 4)) * dir; // whole art pixels per second
        for (let x = 0; x < canvas.width; x++) {
          const src = (((x + drift) % a.w) + a.w) % a.w;
          const dy = Math.round(3 * Math.sin(x * 0.05 + s * (k ? 0.9 : 1.2)) + 2 * Math.sin(x * 0.017 - s * 0.6 + k));
          ctx.drawImage(img, src, 0, 1, a.h, x, 4 + dy + k * 2, 1, a.h);
        }
      });
      ctx.globalAlpha = 1;
    };
    const step = (t) => {
      raf = requestAnimationFrame(step);
      if (!visible || document.hidden || t - last < 100) return;
      last = t; draw(t - t0);
    };
    size();
    const ro = new ResizeObserver(() => { size(); draw(performance.now() - t0); }); ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(canvas);
    Promise.all(imgs.map((i) => (i.decode ? i.decode().catch(() => {}) : null))).then(() => draw(0));
    if (!still) raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, []);
  return <canvas ref={ref} className="bd-aurora" />;
}

function Snowfall({ moving }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || reduced()) return undefined;
    const ctx = canvas.getContext('2d');
    let flakes = [];
    let raf = 0, last = 0, px = 3;
    const size = () => {
      const r = canvas.getBoundingClientRect();
      px = parseFloat(getComputedStyle(canvas).getPropertyValue('--px')) || 3;
      canvas.width = Math.ceil(r.width / px);
      canvas.height = Math.ceil(r.height / px);
      const n = Math.round((canvas.width * canvas.height) / 900);
      flakes = Array.from({ length: n }, () => ({
        x: Math.random() * canvas.width, y: Math.random() * canvas.height,
        v: 0.25 + Math.random() * 0.6, drift: Math.random() * Math.PI * 2, big: Math.random() < 0.15,
      }));
    };
    size();
    const ro = new ResizeObserver(size); ro.observe(canvas);
    const step = (t) => {
      raf = requestAnimationFrame(step);
      if (t - last < 83) return; // ~12fps: stepped, like the hardware
      last = t;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const f of flakes) {
        f.y += f.v;
        f.drift += 0.08;
        if (moving) {
          f.x -= f.big ? 2.5 : f.v * 1.5;
          if (f.x < -2) f.x += canvas.width + 4;
        }
        const x = Math.round(f.x + Math.sin(f.drift) * 1.2), y = Math.round(f.y);
        if (f.y > canvas.height) { f.y = -2; f.x = Math.random() * canvas.width; }
        ctx.fillStyle = f.big ? '#F4F8FC' : '#9DB7D6';
        ctx.fillRect(x, y, f.big ? 2 : 1, f.big ? 2 : 1);
      }
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [moving]);
  return <canvas ref={ref} className="bd-snowfall" />;
}
