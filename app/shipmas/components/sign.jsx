import { useEffect, useState } from 'react';
import { Submission, SubmissionForm } from './submission.jsx';
import { opensAt } from '../schedule.js';
import { usePrompt } from '../use-prompt.js';

function remainingTime(milliseconds) {
  const seconds = Math.ceil(milliseconds / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');
}

export default function Sign({ run, account }) {
  const { user, loading, google, onGift, submissions } = account;
  const entry = submissions.entries.find(row => row.run === run.n);
  const [editing, setEditing] = useState(false);
  const [now, setNow] = useState(Date.now);
  const release = opensAt(run);
  const upcoming = now < release;
  const closed = now >= run.deadline;
  const active = !upcoming && !closed;
  const prompt = usePrompt(run, active);

  async function submit(values) {
    const gift = await submissions.submit(values);
    if (gift) onGift(gift);
  }

  useEffect(() => {
    if (closed) return;
    const refresh = () => setNow(Date.now());
    const timer = setInterval(refresh, 1000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [closed]);

  return (
    <section className="dialog f-dialog" aria-labelledby="prompt">
      <h1 id="prompt" aria-live="polite">
        {upcoming ? 'Coming soon...' : closed ? 'This prompt has closed.' : prompt.data ?? (prompt.isError ? 'Prompt unavailable' : 'Loading prompt…')}
      </h1>
      {!closed && (
        <div className="countdown" role="timer" aria-label={upcoming ? 'Time until release' : 'Time remaining'}>
          <span className="num">{remainingTime((upcoming ? release : run.deadline) - now)}</span>
        </div>
      )}
      {active && prompt.isError && !prompt.data && (
        <button className="link-btn" onClick={() => prompt.refetch()}>Retry</button>
      )}
      {entry && (!editing || closed) ? (
        <>
          <Submission entry={entry} />
          {active && prompt.data && (
            <button className="link-btn" onClick={() => setEditing(true)}>Edit submission</button>
          )}
          {entry.ornament && !entry.opened_at
            ? <button className="btn btn-go" onClick={() => onGift(entry)}>Open your gift</button>
            : <a className="btn btn-go" href="#/tree">View ornament on My Tree</a>}
        </>
      ) : active && prompt.data && (
        loading || submissions.loading ? <p role="status">Loading…</p>
          : !user ? <button className="btn btn-go" disabled={google.pending} onClick={() => google.signIn(run.n)}>
              {google.pending ? 'Opening Google…' : 'Continue with Google'}
            </button>
          : submissions.failed ? <button className="link-btn" onClick={() => submissions.retry()}>Couldn’t load submissions. Retry</button>
          : <SubmissionForm run={run.n} entry={entry} submit={submit} onDone={() => setEditing(false)} />
      )}
    </section>
  );
}
