import { useEffect, useRef, useState } from 'react';
import { KINDS } from '../data.js';
import PixelIcon from '../pixel/pixel-icon.jsx';
import Backdrop from './backdrop.jsx';
import { sfx } from '../sfx.js';
import { createGiftStage } from '../three/tree3d.js';
import { Origin, Rarity } from './parts.jsx';

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export default function GiftStage({ gift, onOpened, onClose }) {
  const canvas = useRef(null);
  const stage = useRef(null);
  const closeBtn = useRef(null);
  const [taps, setTaps] = useState(0);
  const [phase, setPhase] = useState('wrapped'); // wrapped → open → done
  const [shown, setShown] = useState([]);
  const [pos, setPos] = useState([]);
  const kinds = useRef(gift.kinds).current;
  const origin = useRef({ run: gift.run, project: gift.project }).current;

  useEffect(() => {
    stage.current = createGiftStage(canvas.current, { palette: 'express', reducedMotion: reduced() });
    closeBtn.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); stage.current?.dispose(); };
  }, [onClose]);

  const tap = () => {
    if (phase !== 'wrapped') return;
    const n = taps + 1;
    setTaps(n);
    if (n < 3) { stage.current?.nudge(n); sfx.thud(n); return; }
    stage.current?.nudge(3); sfx.thud(3);
    setTimeout(() => {
      stage.current?.open(); sfx.open();
      onOpened();
      setTimeout(() => { stage.current?.showOrnaments(kinds); setPhase('open'); }, reduced() ? 0 : 650);
    }, reduced() ? 0 : 260);
  };

  // keep labels pinned under each ornament while the stage is open
  useEffect(() => {
    if (phase === 'wrapped') return undefined;
    const read = () => {
      const list = stage.current?.getOrnamentScreenPositions?.() || [];
      setPos((old) => (JSON.stringify(old) === JSON.stringify(list.map((p) => [Math.round(p.bottomX), Math.round(p.bottomY)])) ? old : list.map((p) => [Math.round(p.bottomX), Math.round(p.bottomY)])));
    };
    read();
    const t = setInterval(read, 120);
    window.addEventListener('resize', read);
    return () => { clearInterval(t); window.removeEventListener('resize', read); };
  }, [phase]);
  const pinned = pos.length === kinds.length && typeof window !== 'undefined' && window.innerWidth > 700;

  const reveal = (i) => {
    if (shown.includes(i)) return;
    stage.current?.reveal(i);
    sfx.reveal(KINDS[kinds[i]].rarity);
    const next = [...shown, i];
    setShown(next);
    if (next.length === kinds.length) setTimeout(() => setPhase('done'), reduced() ? 0 : 700);
  };

  const revealAll = () => {
    const rest = kinds.map((_, i) => i).filter((i) => !shown.includes(i));
    rest.forEach((i, k) => setTimeout(() => {
      stage.current?.reveal(i); sfx.reveal(KINDS[kinds[i]].rarity);
      setShown((s) => (s.includes(i) ? s : [...s, i]));
    }, reduced() ? 0 : k * 650));
    setTimeout(() => setPhase('done'), reduced() ? 0 : rest.length * 650 + 500);
  };

  const left = 3 - taps;
  const labelsEl = phase === 'wrapped' ? null : (
    <div className={pinned ? 'reveal-pins' : 'reveal-row'}>
              {kinds.map((k, i) => {
                const open = shown.includes(i);
                return (
                  <div key={i} className="reveal-card" data-hidden={open ? undefined : 'true'} style={pinned ? { left: pos[i][0] } : undefined}>
                    {open ? (
                      <div className="fade-up card-in">
                        <h3>{KINDS[k].name}</h3>
                        <Rarity rarity={KINDS[k].rarity} />
                        <Origin origin={origin} />
                      </div>
                    ) : (
                      <button type="button" className="btn btn-line btn-sm" onClick={() => reveal(i)}>Unwrap</button>
                    )}
                  </div>
                );
              })}
            </div>
  );
  return (
    <div className="stage" role="dialog" aria-modal="true" aria-labelledby="gift-title">
      <Backdrop scene="gift" />
      <canvas ref={canvas} className="stage-canvas" aria-hidden="true" />
      <div className="stage-top">
        <span className="label" style={{ color: 'var(--ice)' }}>Gift from Run {gift.run}, {gift.project}</span>
        <button ref={closeBtn} type="button" className="icon-btn" aria-label="Close" onClick={onClose}><PixelIcon name="close" /></button>
      </div>
      {phase === 'wrapped' && (
        <button type="button" className="stage-hit" onClick={tap} aria-label={`Tap the gift${left < 3 ? `, ${left} more` : ''}`} />
      )}
      <div />
      {pinned && labelsEl}
      <div className="stage-bottom">
        {phase === 'wrapped' && (
          <div className="stage-plate f-dialog">
            <h2 id="gift-title" className="stage-title">{taps === 0 ? 'Tap to open' : left === 1 ? 'Once more' : 'Keep going'}</h2>
            <p className="muted">Three ornaments inside, for your tree.</p>
          </div>
        )}
        {phase !== 'wrapped' && (
          <>
            <h2 id="gift-title" className="visually-hidden">Your ornaments</h2>
            {!pinned && labelsEl}
            {phase === 'open' && shown.length < kinds.length && (
              <button type="button" className="btn btn-line btn-sm" onClick={revealAll}>Unwrap all</button>
            )}
            {phase === 'done' && (
              <div className="fade-up dialog-actions" style={{ justifyContent: 'center' }}>
                <a className="btn btn-go" href="#/tree" onClick={onClose}>Hang them on your tree</a>
                <button type="button" className="btn btn-line" onClick={onClose}>Later</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
