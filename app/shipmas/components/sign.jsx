import { useEffect, useState } from 'react';
import { opensAt } from '../data.js';

function remainingTime(milliseconds) {
  const seconds = Math.ceil(milliseconds / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');
}

export default function Sign({ run }) {
  const [now, setNow] = useState(Date.now);
  const release = opensAt(run);
  const upcoming = now < release;
  const closed = now >= run.deadline;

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
        {upcoming ? 'Coming soon...' : closed ? 'This prompt has closed.' : run.prompt}
      </h1>
      {!closed && (
        <div className="countdown" role="timer" aria-label={upcoming ? 'Time until release' : 'Time remaining'}>
          <span className="num">{remainingTime((upcoming ? release : run.deadline) - now)}</span>
        </div>
      )}
    </section>
  );
}
