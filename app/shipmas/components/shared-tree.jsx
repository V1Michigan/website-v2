import { useState } from 'react';
import { RUNS } from '../data.js';
import Backdrop from './backdrop.jsx';
import { Brand } from './parts.jsx';
import { OrnamentPopup, Tree } from './tree-view.jsx';

// What someone sees when they open a link to a member's tree.
export default function SharedTree({ title, gifts }) {
  const [selected, setSelected] = useState(null);
  return (
    <>
      <header className="topbar">
        <div className="wrap topbar-inner">
          <Brand href="/shipmas" />
          <a className="btn btn-go btn-sm" href="/shipmas">Join Shipmas</a>
        </div>
        <div className="eave" aria-hidden="true" />
      </header>
      <main>
        <div className="hero tree-view">
          <Backdrop scene="town" />
          <Tree gifts={gifts} onSelect={setSelected} label={`${title}. Drag to rotate, or select an ornament to see what it is.`} />
          <div className="tree-actions">
            <div className="tree-sign f-dialog">
              <h1>{title}</h1>
              <p>{gifts.length} of {RUNS.length} shipped</p>
            </div>
          </div>
          {selected && (
            <OrnamentPopup gift={selected} onClose={() => setSelected(null)}>
              <span className="label">{RUNS[selected.run - 1].date}</span>
              <p>{selected.project_name ? <>Earned by shipping <b>{selected.project_name}</b>.</> : 'Earned by shipping a project.'}</p>
            </OrnamentPopup>
          )}
        </div>
      </main>
    </>
  );
}
