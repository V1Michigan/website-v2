import { Fragment, Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { activeRun, FINALE, KINDS, RUNS } from './data.js';
import { TODAYS_SHIPS, useShipmas } from './store.js';
import { useTrainAudio } from './use-train-audio.js';
import { sfx } from './sfx.js';
const Scene = lazy(() => import('./three/scene.jsx'));
import Sign from './components/sign.jsx';
const GiftStage = lazy(() => import('./components/gift-stage.jsx'));
import { OrnamentThumb, Origin, Rarity, Ships, TopBar, TrainStrip } from './components/parts.jsx';
import Backdrop from './components/backdrop.jsx';
import PixelIcon from './pixel/pixel-icon.jsx';

function useRoute() {
  const get = () => (['#/tree', '#/standings', '#/rules'].includes(window.location.hash) ? window.location.hash : '#/');
  const [route, setRoute] = useState(get);
  useEffect(() => {
    const on = () => { setRoute(get()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export default function App() {
  const [state, dispatch] = useShipmas();
  const route = useRoute();
  const sound = useTrainAudio();
  const [opening, setOpening] = useState(null); // the gift being opened, held so it survives being consumed
  const openGift = useCallback(() => { if (state.gifts[0]) setOpening(state.gifts[0]); }, [state.gifts]);
  const closeGift = useCallback(() => setOpening(null), []);

  return (
    <>
      <TopBar sound={sound} gifts={state.gifts.length} onOpenGift={openGift} />
      <main>
        {route === '#/' && <Today onChime={sound.chime} />}
        {route === '#/tree' && <TreeView state={state} dispatch={dispatch} />}
        {route === '#/standings' && <StandingsView state={state} dispatch={dispatch} />}
        {route === '#/rules' && <RulesView />}
      </main>
      {/* <Footer onReset={() => dispatch({ type: 'reset' })} /> */}
      {opening && (
        <Suspense fallback={<div className="stage" aria-busy="true" />}>
          <GiftStage gift={opening} onOpened={() => dispatch({ type: 'openGift' })} onClose={closeGift} />
        </Suspense>
      )}
    </>
  );
}

function Today({ onChime }) {
  const [currentRun, setCurrentRun] = useState(() => activeRun());

  useEffect(() => {
    function refresh() {
      setCurrentRun(activeRun());
    }
    const timer = setInterval(refresh, 1000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  return <TrainScene onChime={onChime} key={currentRun?.n ?? 'closed'} currentRun={currentRun} />;
}

function TrainScene({ currentRun, onChime }) {
  const [selectedRun, setSelectedRun] = useState(null);

  function selectRun(run) {
    if (run) onChime();
    setSelectedRun(run);
  }

  useEffect(() => {
    if (!selectedRun) return;
    function dismiss(event) {
      if (!event.target.closest('#run-panel .dialog, .car-button, .sound-toggle')) setSelectedRun(null);
    }
    function onKey(event) {
      if (event.key !== 'Escape') return;
      document.querySelector('.shipmas .car-button[aria-expanded="true"]')?.focus();
      setSelectedRun(null);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', onKey);
    };
  }, [selectedRun]);

  /*
  const hungCount = Object.keys(state.hung).length;
  const meIdx = rows.findIndex((r) => r.me);
  const above = rows[meIdx - 1];
  const gap = above ? above.points - rows[meIdx].points : 0;
  */
  return (
    <>
      <div className="hero">
        <div className="hero-scene">
          <Backdrop moving />
          {/* <div className="scene-layer">
            <Suspense fallback={null}>
              <Scene mode="tree-only" hung={state.hung} label={`Your tree, ${hungCount} of 18 hooks dressed`} />
            </Suspense>
          </div> */}
          <TrainStrip currentRun={currentRun} selectedRun={selectedRun} onSelect={selectRun} />
        </div>
        {selectedRun && (
          <div id="run-panel" className="wrap hero-body">
            <Sign key={selectedRun.n} run={selectedRun} />
          </div>
        )}
      </div>

      {/* <div className="wrap">
        <section className="section split" aria-label="Standings and today’s ships">
          <div>
            <div className="section-head">
              <h2>Who you’re chasing</h2>
              <a href="#/standings">All standings</a>
            </div>
            <Board rows={rows} compact />
            {above && (
              <p style={{ marginTop: 'var(--space-4)' }}>
                <b className="num">{gap}</b> points behind @{above.handle}. {Math.ceil(gap / POINTS.upvote) <= 1 ? 'One upvote' : `${Math.ceil(gap / POINTS.upvote)} upvotes`} would close it.
              </p>
            )}
          </div>
          <div>
            <div className="section-head">
              <h2>Today’s ships</h2>
              <span className="muted">Upvote what you’d use</span>
            </div>
            <Ships ships={TODAYS_SHIPS} state={state} dispatch={dispatch} />
          </div>
        </section>

        <div className="px-rule" aria-hidden="true" />
        <section className="section">
          <div className="section-head">
            <h2>Your pack</h2>
            {state.pack.length > 0 && <a href="#/tree">Hang them on your tree</a>}
          </div>
          <PackList pack={state.pack} empty={state.gifts.length ? 'Your gift is still wrapped.' : 'Nothing waiting. Ship today’s run to earn a gift.'} />
        </section>
      </div> */}
    </>
  );
}

function TreeView({ state, dispatch }) {
  const [selected, setSelected] = useState(state.pack[0]?.id ?? null);
  const [hooks, setHooks] = useState([]);
  const [lights, setLights] = useState(false);
  const onHooks = useCallback((h) => setHooks(h), []);
  const hungCount = Object.keys(state.hung).length;
  const item = state.pack.find((p) => p.id === selected);

  const hang = (i) => {
    if (!item) return;
    dispatch({ type: 'hang', id: item.id, hook: i });
    setTimeout(() => sfx.tink(), 380);
    const next = state.pack.find((p) => p.id !== item.id);
    setSelected(next ? next.id : null);
  };

  return (
    <div className="tree-page">
      <Backdrop scene="cabin" />
      <div className="tree-stage">
        <Suspense fallback={null}>
          <Scene mode="tree-only" hung={state.hung} lights={lights} autoRotate={!item} interactive onHooks={onHooks}
            label={`Your tree, ${hungCount} of 18 hooks dressed. Drag to turn it.`} />
        </Suspense>
        {hooks.map((h, i) => {
          if (!h.front) return null;
          const on = state.hung[i];
          if (item && !on) {
            return <button key={h.id} type="button" className="hook" style={{ left: h.x, top: h.y }} aria-label={`Hang ${KINDS[item.kind].name} on hook ${i + 1}`} onClick={() => hang(i)}><PixelIcon name="hook" /></button>;
          }
          if (!item && on) {
            const d = Math.max(44, Math.round(h.r * 2));
            return <button key={h.id} type="button" className="hook hook-taken" style={{ left: h.cx, top: h.cy, width: d, height: d, margin: `${-d / 2}px 0 0 ${-d / 2}px` }} aria-label={`Take down ${KINDS[on.kind].name}`} onClick={() => { dispatch({ type: 'unhang', hook: i }); }}><PixelIcon name="hook" scale={2} /></button>;
          }
          return null;
        })}
      </div>
      <aside className="tree-side f-dialog">
        <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
          <h1>Your tree</h1>
          <p className="muted"><span className="num">{hungCount}</span> of 18 hooks dressed. The North Star topper is yours when all five runs ship.</p>
        </div>
        <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
          <h2 style={{ fontSize: 'var(--step-1)' }}>Your pack</h2>
          {state.pack.length ? (
            <>
              <div className="picks" role="group" aria-label="Choose an ornament to hang">
                {state.pack.map((p) => (
                  <button key={p.id} type="button" className="pick" aria-pressed={selected === p.id} onClick={() => { sfx.tap(); setSelected(selected === p.id ? null : p.id); }}>
                    <OrnamentThumb item={p} size={56} />
                    <span style={{ display: 'grid', gap: 2 }}>
                      <b>{KINDS[p.kind].name}</b>
                      <span style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 12px' }}><Rarity rarity={p.rarity} /><Origin origin={p.origin} /></span>
                    </span>
                  </button>
                ))}
              </div>
              <p className="muted">{item ? 'Now pick a hook on the tree.' : 'Choose an ornament, then a hook.'}</p>
            </>
          ) : (
            <p className="muted">Your pack is empty. Each run you ship brings a gift with three ornaments. Tap an ornament on the tree to take it down.</p>
          )}
        </div>
        <div className="px-rule" aria-hidden="true" />
        <div className="toggle-row">
          <div>
            <b>Preview the lights</b>
            <p className="muted" style={{ fontSize: 'var(--step--1)' }}>Every tree lights up for real on Dec 30.</p>
          </div>
          <button type="button" role="switch" className="switch" aria-checked={lights} aria-label="Preview the lights" onClick={() => { if (!lights) sfx.lights(); setLights(!lights); }} />
        </div>
      </aside>
    </div>
  );
}

function StandingsView({ state, dispatch }) {
  return (
    <>
    <div className="scene-band"><Backdrop scene="campus" /></div>
    <div className="wrap">
      <section className="section">
        <div className="section-head">
          <h1 className="page-title">Today’s ships</h1>
        </div>
        <Ships ships={TODAYS_SHIPS} state={state} dispatch={dispatch} />
      </section>
    </div>
    </>
  );
}

function RulesView() {
  return (
    <>
    <div className="scene-band"><Backdrop scene="campus" /></div>
    <div className="wrap rules">
      <div className="rules-top">
        <h1>Five runs, one tree, lights on December 30.</h1>
        <div className="rules-aside">
          <section>
            <h2>What counts as a ship</h2>
            <p className="prose">Something new and live that answers the day’s prompt: a link anyone can open, one sentence on what it does, and a post in V1’s #building channel. Any language, any tool. Extending yesterday’s project counts if today’s change fits today’s prompt.</p>
          </section>
        </div>
      </div>
      <div className="rules-panel f-panel">
        <section>
          <h2>Gifts and ornaments</h2>
          <dl>
            <dt><PixelIcon name="common" title="Common" /></dt><dd>Common. Ship-It Pizza Slice, Go Blue Bauble, Blue Book, candy canes.</dd>
            <dt><PixelIcon name="rare" title="Rare" /></dt><dd>Rare. The Cube, Diag Squirrel, Demo Day Mic, The Mitten, and more.</dd>
            <dt><PixelIcon name="legendary" title="Legendary" /></dt><dd>Legendary. Santa V1, The Wolverine, Little Brown Jug, Asymmetric Upside, The Glass Pickle.</dd>
            <dt><PixelIcon name="topper" title="Topper" /></dt><dd>The North Star topper, for shipping all five runs. Named for Project North Star.</dd>
          </dl>
          <p className="prose" style={{ marginTop: 'var(--space-4)' }}>Every ship earns one gift of three ornaments. Ornaments dress your tree; they never change the standings.</p>
        </section>
        <section>
          <h2>Schedule</h2>
          <dl className="plain">
            {RUNS.map((r) => <Fragment key={r.n}><dt>Run {r.n}</dt><dd>{r.day}, {r.date} · Opens at midnight ET on {r.date.split('–')[0]}</dd></Fragment>)}
            <dt>Lights on</dt><dd>{FINALE.day} {FINALE.date}: final standings and [PRIZE]</dd>
          </dl>
        </section>
      </div>
    </div>
    </>
  );
}
