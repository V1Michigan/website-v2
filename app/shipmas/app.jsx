import { Fragment, lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/auth-provider';
import { readReturn, useGoogleSignIn } from './use-google-sign-in.js';
import { activeRun, RUNS } from './data.js';
import { useTrainAudio } from './use-train-audio.js';
import { useSubmissions } from './use-submissions.js';
import { setMuted } from './sfx.js';
import Sign from './components/sign.jsx';
import { TopBar, TrainStrip } from './components/parts.jsx';
import Backdrop from './components/backdrop.jsx';
import Popup from './components/popup.jsx';
import TreeView from './components/tree-view.jsx';

const GiftStage = lazy(() => import('./components/gift-stage.jsx'));

function useRoute() {
  const get = () => (['#/tree', '#/rules'].includes(window.location.hash) ? window.location.hash : '#/');
  const [page, setPage] = useState(() => {
    const saved = readReturn();
    return saved ? { route: saved.route, intro: false, returning: saved } : { route: get(), intro: true };
  });
  useEffect(() => {
    const on = () => {
      if (!window.location.hash && readReturn()) return;
      setPage({ route: get(), intro: false });
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return page;
}

export default function App() {
  const { user, loading, signOut } = useAuth();
  const { route, intro, returning } = useRoute();
  const google = useGoogleSignIn({ route, returning, user, loading });
  const sound = useTrainAudio();
  const [showAccount, setShowAccount] = useState(false);
  const submissions = useSubmissions(user?.id);
  const [gift, setGift] = useState(null); // the entry being unwrapped
  const [arriving, setArriving] = useState(null); // the run whose ornament has yet to land on the tree
  const { enabled: soundOn, setQuiet } = sound;
  const account = { user, loading, submissions, google, onGift: setGift };
  const close = () => { setShowAccount(false); google.dismiss(); };
  const closeGift = () => setGift(null);
  const onArrived = useCallback(() => setArriving(null), []);

  useEffect(() => setMuted(!soundOn), [soundOn]);
  useEffect(() => setQuiet(!!gift), [gift, setQuiet]);

  return (
    <>
      <TopBar route={route} sound={sound} user={user} loading={loading || google.pending} onAccount={() => setShowAccount(true)} />
      <main>
        {route === '#/' && <Today initialRun={returning?.run} intro={intro} onChime={sound.chime} account={account} />}
        {route === '#/tree' && <TreeView key={user?.id} account={account} arriving={arriving} onArrived={onArrived} busy={!!gift} />}
        {route === '#/rules' && <RulesView />}
      </main>
      {gift && (
        <Suspense fallback={<div className="stage-loading" />}>
          <GiftStage gift={gift} sound={sound} onClose={closeGift}
            onOpened={() => { setArriving(gift.run); submissions.openGift(gift.run); }}
            onHang={() => { closeGift(); window.location.hash = '#/tree'; }} />
        </Suspense>
      )}
      {(showAccount || google.error) && (
        <Popup title={user ? 'Account' : 'Sign in'} onClose={close}>
          {user ? (
            <>
              <p>{user.email}</p>
              <button className="btn btn-line" onClick={async () => { await signOut(); close(); }}>Sign out</button>
            </>
          ) : (
            <>
              {google.error && <p role="alert">{google.error}</p>}
              <button className="btn btn-go" disabled={google.pending} onClick={() => google.signIn()}>
                {google.pending ? 'Opening Google…' : 'Continue with Google'}
              </button>
            </>
          )}
        </Popup>
      )}
    </>
  );
}

function Today({ initialRun, intro, onChime, account }) {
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

  return <TrainScene initialRun={initialRun} intro={intro} account={account} onChime={onChime} currentRun={currentRun} />;
}

function TrainScene({ initialRun, intro, currentRun, onChime, account }) {
  const [selectedRun, setSelectedRun] = useState(() => RUNS.find(run => run.n === initialRun) ?? null);

  function selectRun(run) {
    if (run) onChime();
    setSelectedRun(run);
  }

  useEffect(() => {
    if (!selectedRun) return;
    function dismiss(event) {
      if (document.querySelector('.shipmas dialog[open]')) return;
      if (!event.target.closest('#run-panel .dialog, .car-button, .sound-toggle')) setSelectedRun(null);
    }
    function onKey(event) {
      if (event.key !== 'Escape' || document.querySelector('.shipmas dialog[open]')) return;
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


  return (
    <div className="hero">
      <div className="hero-scene" data-intro={intro}>
        <Backdrop moving />
        <TrainStrip currentRun={currentRun} selectedRun={selectedRun} onSelect={selectRun} />
      </div>
      {selectedRun && (
        <div id="run-panel" className="wrap hero-body">
          <Sign key={selectedRun.n} run={selectedRun} account={account} />
        </div>
      )}
    </div>
  );
}

function RulesView() {
  return (
    <>
      <div className="scene-band"><Backdrop scene="campus" /></div>
      <div className="wrap rules">
        <h1>Five prompts. Five days.</h1>
        <div className="rules-panel f-panel">
          <section>
            <h2>How to play</h2>
            <p className="prose">Choose today’s train car to see the prompt. Start fresh or add something to a project you’re already building. Any language or tool works.</p>
            <p className="prose">Share your project in <a href="https://v1michigan.com/slack?utm_source=website" target="_blank" rel="noopener noreferrer">#building</a> on V1 Slack. Then sign in with Google, submit your project name and description, and confirm you posted.</p>
            <p className="prose">You can resubmit until the prompt closes. Only your latest submission counts.</p>
          </section>
          <section>
            <h2>Gifts</h2>
            <p className="prose">Your first submission to each prompt earns a gift with one ornament inside. Half are common, 35% are rare and 15% are legendary, and you’ll never get the same one twice. Resubmitting keeps the gift you have.</p>
            <p className="prose">Ornaments hang on My Tree. Select one to see what it is and what you built for it. Share your tree as a picture, or make a public link.</p>
          </section>
          <section>
            <h2>Schedule</h2>
            <p className="prose">Prompts open at midnight Eastern. The first prompt covers both Christmas Day and December 26.</p>
            <dl className="plain">
              {RUNS.map((r) => <Fragment key={r.n}><dt>Prompt {r.n}</dt><dd>{r.day}, {r.date}</dd></Fragment>)}
            </dl>
          </section>
        </div>
      </div>
    </>
  );
}
