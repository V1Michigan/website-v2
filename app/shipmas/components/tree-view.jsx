import { lazy, Suspense, useCallback, useMemo, useRef, useState } from 'react';
import { RUNS } from '../schedule.js';
import { usePrompt } from '../use-prompt.js';
import Backdrop from './backdrop.jsx';
import Popup from './popup.jsx';
import { Submission } from './submission.jsx';

const Scene = lazy(() => import('../three/scene.jsx'));

// Front-facing branches at the starting angle. The fallback positions are
// relative to the static 440 × 249 render of the same village.
const branches = [
  { hook: 7, kind: 'bauble', tint: '#D8283A', x: 256, y: 174 },
  { hook: 3, kind: 'mitten', x: 239, y: 154 },
  { hook: 14, kind: 'gobauble', x: 270, y: 197 },
  { hook: 12, kind: 'candycane', x: 205, y: 197 },
  { hook: 0, kind: 'bauble', tint: '#EECD5E', x: 249, y: 132 },
];

export default function TreeView({ account }) {
  const { entries, failed, loading, retry } = account.submissions;
  const [selected, setSelected] = useState(null);
  const buttons = useRef({});
  const hung = useMemo(() => Object.fromEntries(entries.map(({ run }) => {
    const branch = branches[run - 1];
    return [branch.hook, branch];
  })), [entries]);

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

  const entry = entries.find(row => row.run === selected);
  const run = RUNS[selected - 1];
  const prompt = usePrompt(run, !!entry);
  return (
    <div className="hero tree-view">
      <Backdrop scene="town" />
      <Suspense fallback={<div className="town-placeholder" />}>
        <Scene className="town-canvas" mode="town" hung={hung} lights interactive autoRotate={false}
          onHooks={entries.length ? position : undefined}
          label="Your Christmas tree. Drag to rotate, or select an ornament to view its submission." />
        <div className="ornaments">
          {entries.map(({ run }) => {
            const { hook, x, y } = branches[run - 1];
            return (
              <button key={run} type="button" className="ornament"
                ref={button => { buttons.current[hook] = button; }}
                style={{ left: x / 440 * 100 + '%', top: y / 249 * 100 + '%' }}
                aria-label={'View submission for ' + RUNS[run - 1].date}
                onClick={() => setSelected(run)} />
            );
          })}
        </div>
      </Suspense>
      {failed ? (
        <button className="tree-hint" onClick={() => retry()}>Couldn’t load your tree. Retry</button>
      ) : !account.loading && !loading && !entries.length && (
        account.user
          ? <a className="tree-hint" href="#/">Submit a project to hang your first ornament →</a>
          : <button className="tree-hint" onClick={account.onAccount}>Sign in to see your ornaments</button>
      )}
      {entry && (
        <Popup title={run.date} onClose={() => setSelected(null)}>
          <p>{prompt.data ?? (prompt.isError ? 'Prompt unavailable' : 'Loading prompt…')}</p>
          <Submission entry={entry} />
        </Popup>
      )}
    </div>
  );
}
