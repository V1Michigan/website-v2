import { useEffect, useRef, useState } from 'react';
import { BRANCHES, KINDS } from '../data.js';
import PixelIcon from '../pixel/pixel-icon.jsx';
import { sfx } from '../sfx.js';
import { createGiftStage } from '../three/tree3d.js';
import Backdrop from './backdrop.jsx';
import { OrnamentThumb, Rarity, SoundToggle } from './parts.jsx';

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

const CLIMB = ['common', 'rare', 'legendary'];
const PROMPTS = ['Tap to open', 'Keep going', 'Once more'];

// wrapped (three taps) → charging (climbs to the gift's rarity) → burst → open
export default function GiftStage({ gift, sound, onOpened, onHang, onClose }) {
  const dialog = useRef(null);
  const canvas = useRef(null);
  const stage = useRef(null);
  const [taps, setTaps] = useState(0);
  const [phase, setPhase] = useState('wrapped');
  const [flat, setFlat] = useState(false);
  const kind = KINDS[gift.ornament];
  const { tint } = BRANCHES[gift.run - 1];

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    // Without WebGL 2 the gift opens as a flat picture.
    if (canvas.current.getContext('webgl2', { alpha: true, powerPreference: 'high-performance' })) {
      stage.current = createGiftStage(canvas.current, { palette: 'express', reducedMotion: reduced(), onLand: sfx.land });
    } else setFlat(true);
    return () => {
      stage.current?.dispose();
      stage.current = null;
      element.close();
    };
  }, []);

  async function tap() {
    const count = taps + 1;
    setTaps(count);
    navigator.vibrate?.(12 * count);
    if (count < 3) {
      stage.current?.nudge(count);
      sfx.thud(count);
      return;
    }

    const still = reduced();
    if (!still) {
      setPhase('charging');
      for (const [step, rarity] of CLIMB.slice(0, CLIMB.indexOf(kind.rarity) + 1).entries()) {
        stage.current?.charge(rarity, step + 1);
        sfx.charge(step);
        navigator.vibrate?.([20, 60, 20, 60, 20]);
        await wait(750);
        if (!dialog.current) return; // closed before it opened, so it stays wrapped
      }
    }
    stage.current?.burst(gift.ornament, tint);
    sfx.open();
    navigator.vibrate?.(120);
    onOpened();
    setPhase('burst');
    await wait(still ? 0 : 750);
    if (!dialog.current) return;
    sfx.reveal(kind.rarity);
    setPhase('open');
  }

  return (
    <dialog ref={dialog} className="stage" data-phase={phase} aria-labelledby="gift-title" onCancel={onClose}>
      <Backdrop scene="gift" />
      <div className="stage-dim" aria-hidden="true" />
      <canvas ref={canvas} className="stage-canvas" aria-hidden="true" />
      {flat && (
        <div className="stage-flat">
          {phase === 'open' ? <OrnamentThumb item={{ kind: gift.ornament, tint }} size={220} />
            : <img className="px" src="/shipmas/pixel/gift.png" alt="" width="160" />}
        </div>
      )}
      {phase === 'burst' && <div className="stage-flash" aria-hidden="true" />}
      {phase === 'wrapped' && (
        <button type="button" className="stage-hit" onClick={tap} aria-label={`${PROMPTS[taps]}. ${3 - taps} to go.`} />
      )}
      <div className="stage-top">
        <span className="label">{gift.project_name ? `For shipping ${gift.project_name}` : 'For shipping'}</span>
        <SoundToggle sound={sound} />
        <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><PixelIcon name="close" /></button>
      </div>
      <div className="stage-bottom" aria-live="polite">
        {phase === 'wrapped' && (
          <div className="stage-plate f-dialog">
            <h2 id="gift-title">{PROMPTS[taps]}</h2>
            <p className="muted">One ornament inside, for your tree.</p>
          </div>
        )}
        {phase === 'open' && (
          <div className="stage-plate stage-prize f-dialog fade-up">
            <Rarity rarity={kind.rarity} />
            <h2 id="gift-title">{kind.name}</h2>
            <p>{kind.note}</p>
            <button type="button" className="btn btn-go" autoFocus onClick={onHang}>Hang it on your tree</button>
          </div>
        )}
      </div>
    </dialog>
  );
}
