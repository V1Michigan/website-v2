import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BRANCHES, KINDS } from '../data.js';
import { RUNS } from '../schedule.js';
import { sfx } from '../sfx.js';
import { usePrompt } from '../use-prompt.js';
import Backdrop from './backdrop.jsx';
import { OrnamentThumb, Rarity } from './parts.jsx';
import Popup from './popup.jsx';
import ShareTree from './share-tree.jsx';
import { Submission } from './submission.jsx';

const Scene = lazy(() => import('../three/scene.jsx'));

// The village with one ornament per opened gift, each a button.
export function Tree({ gifts, label, onSelect }) {
  const buttons = useRef({});
  const hung = useMemo(() => Object.fromEntries(gifts.map(({ run, ornament }) => {
    const { hook, tint } = BRANCHES[run - 1];
    return [hook, { kind: ornament, tint: ornament === 'bauble' ? tint : undefined }];
  })), [gifts]);

  // Keep the click targets attached to the moving 3D ornaments without
  // rendering the entire page on each camera update.
  const position = useCallback((hooks) => {
    for (const [index, button] of Object.entries(buttons.current)) {
      if (!button) continue;
      const hook = hooks[index];
      button.hidden = !hook.front;
      button.style.left = hook.cx + 'px';
      button.style.top = hook.cy + 'px';
    }
  }, []);

  return (
    <Suspense fallback={<div className="town-placeholder" />}>
      <Scene className="town-canvas" mode="town" hung={hung} lights interactive autoRotate={false}
        onHooks={gifts.length ? position : undefined} label={label} />
      <div className="ornaments">
        {gifts.map((gift) => {
          const { hook, x, y } = BRANCHES[gift.run - 1];
          return (
            <button key={gift.run} type="button" className="ornament"
              ref={button => { buttons.current[hook] = button; }}
              style={{ left: x / 440 * 100 + '%', top: y / 249 * 100 + '%' }}
              aria-label={`${KINDS[gift.ornament].name}, ${RUNS[gift.run - 1].date}`}
              onClick={() => onSelect(gift)} />
          );
        })}
      </div>
    </Suspense>
  );
}

export function OrnamentPopup({ gift, onClose, children }) {
  const { name, rarity, note } = KINDS[gift.ornament];
  return (
    <Popup title={name} onClose={onClose}>
      <div className="ornament-details">
        <OrnamentThumb item={{ kind: gift.ornament, tint: BRANCHES[gift.run - 1].tint }} size={96} />
        <div>
          <Rarity rarity={rarity} />
          <p>{note}</p>
        </div>
      </div>
      <div className="px-rule" aria-hidden="true" />
      {children}
    </Popup>
  );
}

// `arriving` is the run whose gift was just opened. Its ornament drops onto the tree
// once the tree is in view.
export default function TreeView({ account, arriving, onArrived, busy }) {
  const { user, google, onGift, submissions } = account;
  const { entries, loading, giftsLoading } = submissions;
  const [selected, setSelected] = useState(null);
  const [sharing, setSharing] = useState(false);
  const opened = useMemo(() => entries.filter(({ opened_at }) => opened_at), [entries]);
  const hung = useMemo(() => opened.filter(({ run }) => run !== arriving), [opened, arriving]);
  const waiting = entries.find(({ ornament, opened_at }) => ornament && !opened_at);
  const landing = hung.length < opened.length && !busy;

  useEffect(() => {
    if (!landing) return;
    const timer = setTimeout(() => { onArrived(); sfx.tink(); }, 900);
    return () => clearTimeout(timer);
  }, [landing, onArrived]);

  const run = selected && RUNS[selected.run - 1];
  const prompt = usePrompt(run, !!selected);
  const failed = submissions.failed ? submissions.retry : submissions.giftsFailed ? submissions.retryGifts : null;
  return (
    <div className="hero tree-view">
      <Backdrop scene="town" />
      <Tree gifts={hung} onSelect={setSelected}
        label="Your Christmas tree. Drag to rotate, or select an ornament to see what it is and what you built." />
      <div className="tree-actions">
        {failed ? (
          <button className="tree-hint" onClick={() => failed()}>Couldn’t load your tree. Retry</button>
        ) : account.loading || loading || giftsLoading ? null : !user ? (
          <button className="tree-hint" disabled={google.pending} onClick={() => google.signIn()}>
            {google.pending ? 'Opening Google…' : 'Continue with Google'}
          </button>
        ) : !entries.length ? (
          <a className="tree-hint" href="#/">Submit a project to earn your first ornament →</a>
        ) : (
          <>
            {waiting && <button type="button" className="btn btn-go" onClick={() => onGift(waiting)}>Open your gift</button>}
            {opened.length > 0 && <button type="button" className={`btn ${waiting ? 'btn-line' : 'btn-go'}`} onClick={() => setSharing(true)}>Share your tree</button>}
          </>
        )}
      </div>
      {selected && (
        <OrnamentPopup gift={selected} onClose={() => setSelected(null)}>
          <span className="label">{run.date}</span>
          <p>{prompt.data ?? (prompt.isError ? 'Prompt unavailable' : 'Loading prompt…')}</p>
          <Submission entry={selected} />
        </OrnamentPopup>
      )}
      {sharing && <ShareTree gifts={opened} userId={user.id} onClose={() => setSharing(false)} />}
    </div>
  );
}
