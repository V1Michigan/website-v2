import { useEffect, useRef, useState } from 'react';
import { createTreeScene } from './tree3d.js';

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const onlyHooks = (list) => list.filter((h) => h.id !== 'topper');

// Mounts the low-poly scene on a canvas and keeps it in step with app state.
// `hung` maps hook index (0–17, top tier first) → ornament; new entries animate in with hang().
export default function Scene({ mode = 'hill', hung = {}, lights = false, topper = false, autoRotate = true, interactive = false, label, onHooks, className }) {
  const canvasRef = useRef(null);
  const ctrlRef = useRef(null);
  const prevHung = useRef(null);
  const [ready, setReady] = useState(0);

  useEffect(() => {
    // Keep the static village visible when WebGL 2 is unavailable.
    if (mode === 'town' && !canvasRef.current.getContext('webgl2', { alpha: true, powerPreference: 'high-performance' })) return;
    const ctrl = createTreeScene(canvasRef.current, {
      palette: 'express', scene: mode, reducedMotion: reduced(), autoRotate: autoRotate && !reduced(), interactive,
      topper, lights, topperKind: 'northstar', render: mode === 'town' ? 'pixel' : 'smooth',
      town: mode === 'town' ? { finale: true } : undefined,
    });
    ctrlRef.current = ctrl;
    setReady((n) => n + 1);
    return () => { ctrl.dispose(); ctrlRef.current = null; prevHung.current = null; };
    // the scene is rebuilt only when its kind changes; other props are pushed below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, interactive]);

  useEffect(() => {
    const ctrl = ctrlRef.current; if (!ctrl) return;
    const ids = onlyHooks(ctrl.getHooks()).map((h) => h.id);
    const toId = (i) => ids[Number(i)];
    const prev = prevHung.current;
    if (!prev) {
      ctrl.setOrnaments(Object.entries(hung).map(([i, o]) => ({ hookId: toId(i), kind: o.kind, tint: o.tint || undefined })));
    } else {
      Object.keys(prev).forEach((i) => { if (!hung[i]) ctrl.remove(toId(i)); });
      Object.entries(hung).forEach(([i, o]) => { if (!prev[i]) ctrl.hang(toId(i), o.kind, o.tint || undefined); });
    }
    prevHung.current = hung;
  }, [hung, ready]);

  useEffect(() => { ctrlRef.current?.setLights(lights); }, [lights, ready]);
  useEffect(() => { ctrlRef.current?.setTopper(topper); }, [topper, ready]);
  useEffect(() => { ctrlRef.current?.setAutoRotate(autoRotate && !reduced()); }, [autoRotate, ready]);
  useEffect(() => {
    if (!onHooks || !ctrlRef.current) return undefined;
    return ctrlRef.current.onHooksMoved((list) => onHooks(onlyHooks(list)));
  }, [onHooks, ready]);

  return <canvas ref={canvasRef} className={className} data-ready={!!ready} role="img" aria-label={ready ? label : 'Christmas tree in a snowy village'} />;
}
