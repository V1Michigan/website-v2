import { Fragment, useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/auth-provider';
import EmailOtpForm from '@/components/auth/email-otp-form';
import { activeRun, RUNS } from './data.js';
import { useTrainAudio } from './use-train-audio.js';
import { useSubmissions } from './use-submissions.js';
import Sign from './components/sign.jsx';
import { TopBar, TrainStrip } from './components/parts.jsx';
import Backdrop from './components/backdrop.jsx';
import Popup from './components/popup.jsx';
import TreeView from './components/tree-view.jsx';

function useRoute() {
  const get = () => (['#/tree', '#/rules'].includes(window.location.hash) ? window.location.hash : '#/');
  const [page, setPage] = useState(() => ({ route: get(), intro: true }));
  useEffect(() => {
    const on = () => { setPage({ route: get(), intro: false }); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return page;
}

export default function App() {
  const { user, loading, signOut } = useAuth();
  const { route, intro } = useRoute();
  const sound = useTrainAudio();
  const [showAccount, setShowAccount] = useState(false);
  const submissions = useSubmissions(user?.id);
  const account = { user, loading, submissions, onAccount: () => setShowAccount(true) };
  const close = () => setShowAccount(false);

  return (
    <>
      <TopBar route={route} sound={sound} user={user} loading={loading} onAccount={account.onAccount} />
      <main>
        {route === '#/' && <Today intro={intro} onChime={sound.chime} account={account} />}
        {route === '#/tree' && <TreeView key={user?.id} account={account} />}
        {route === '#/rules' && <RulesView />}
      </main>
      {showAccount && (
        <Popup title={user ? 'Account' : 'Sign in'} onClose={close}>
          {user ? (
            <>
              <p>{user.email}</p>
              <button className="btn btn-line" onClick={async () => { await signOut(); close(); }}>Sign out</button>
            </>
          ) : <EmailOtpForm onVerified={close} />}
        </Popup>
      )}
    </>
  );
}

function Today({ intro, onChime, account }) {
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

  return <TrainScene intro={intro} account={account} onChime={onChime} currentRun={currentRun} />;
}

function TrainScene({ intro, currentRun, onChime, account }) {
  const [selectedRun, setSelectedRun] = useState(null);

  function selectRun(run) {
    if (run) onChime();
    setSelectedRun(run);
  }

  useEffect(() => {
    if (!selectedRun) return;
    function dismiss(event) {
      if (document.querySelector('.ship-popup[open]')) return;
      if (!event.target.closest('#run-panel .dialog, .car-button, .sound-toggle')) setSelectedRun(null);
    }
    function onKey(event) {
      if (event.key !== 'Escape' || document.querySelector('.ship-popup[open]')) return;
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
            <p className="prose">Share your project in <a href="https://v1michigan.com/slack?utm_source=website" target="_blank" rel="noopener noreferrer">#building</a> on V1 Slack. Then sign in with an email code, submit your project name and description, and confirm you posted.</p>
            <p className="prose">You can resubmit until the prompt closes. Only your latest submission counts. Select an ornament on My Tree to revisit what you built.</p>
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
