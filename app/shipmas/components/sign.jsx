import { useEffect, useState } from 'react';

function remainingTime(deadline) {
  const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');
}

export default function Sign({ run }) {
  const [clock, setClock] = useState(() => remainingTime(run.deadline));

  useEffect(() => {
    const timer = setInterval(() => {
      const next = remainingTime(run.deadline);
      setClock(next);
      if (next === '00:00:00') clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [run.deadline]);

  return (
    <section className="dialog f-dialog" aria-labelledby="prompt">
      <h1 id="prompt">{run.prompt}</h1>
      <div className="countdown" role="timer" aria-label="Time remaining">
        <span className="num">{clock}</span>
      </div>
    </section>
  );
}
