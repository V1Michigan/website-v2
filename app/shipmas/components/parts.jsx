import { useState } from 'react';
import { FINALE, KINDS, RARITY, RUNS } from '../data.js';
import PixelIcon from '../pixel/pixel-icon.jsx';
import { sfx } from '../sfx.js';

export function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function TopBar({ gifts, onOpenGift, sound }) {
  /* const nav = [
    ['#/', 'Today'],
    // ['#/tree', 'My tree'], ['#/standings', 'Standings'], ['#/rules', 'How it works', 'Rules']
  ]; */
  return (
    <header className="topbar">
      <div className="wrap topbar-inner">
        <a className="brand" href="#/">
          <img src="/shipmas/v1-logo-160.png" alt="V1 Michigan" width="45" height="45" />
          <span className="brand-name">Shipmas<span className="brand-year">2026</span></span>
        </a>
        {/* <nav className="nav" aria-label="Main">
          {nav.map(([href, label, short]) => (
            <a key={href} href={href} aria-current={route === href ? 'page' : undefined}>
              {short ? <><span className="nav-long">{label}</span><span className="nav-short">{short}</span></> : label}
            </a>
          ))}
        </nav> */}
        <div className="bar-right">
          {/* <div className="plate f-panel" aria-label={`${points} points, ranked ${ordinal(rank)}`}>
            <b className="num">{points}</b><span className="plate-unit">pts</span><span className="plate-rank">{ordinal(rank)}</span>
          </div> */}
          {gifts > 0 && (
            <button type="button" className="btn btn-go btn-sm" onClick={onOpenGift}>
              <img className="px" src="/shipmas/pixel/gift.png" alt="" style={{ width: 'calc(8 * var(--px))', height: 'calc(8 * var(--px))' }} />
              Open gift{gifts > 1 ? `s (${gifts})` : ''}
            </button>
          )}
          <button
            type="button"
            className="icon-btn sound-toggle"
            aria-label="Train sound"
            aria-pressed={sound.enabled}
            title={sound.enabled ? 'Turn sound off' : 'Turn sound on'}
            onClick={sound.toggle}
          >
            <PixelIcon name={sound.enabled ? 'soundOn' : 'soundOff'} />
          </button>
        </div>
      </div>
      <div className="lights" aria-hidden="true" />
    </header>
  );
}

const SIZE = { 'car-lit': [48, 24], 'car-open': [49, 22], 'car-dark': [50, 22], loco: [93, 27], station: [41, 37] };
const sprite = (name) => ({ width: `calc(${SIZE[name][0]} * var(--px))`, height: `calc(${SIZE[name][1]} * var(--px))` });

// The Shipmas Express: five cars (one per run) behind the locomotive, bound for North Star Station.
export function TrainStrip({ currentRun, selectedRun, onSelect }) {
  return (
    <div className="train-band">
      <div className="station">
        <span className="station-board"><span>North Star</span><span>{FINALE.date}</span></span>
        <img src="/shipmas/pixel/station.png" alt={`North Star Station: lights on, ${FINALE.day} ${FINALE.date}`} style={sprite('station')} />
      </div>
      <div className="track" aria-hidden="true" />
      <div className="train-row">
        <ol className="train" aria-label="Your five runs on the Shipmas Express">
          {RUNS.map((r) => {
            const available = r === currentRun;
            const car = available ? 'car-open' : 'car-dark';
            return (
              <li key={r.n} className="car" data-state={available ? 'today' : 'locked'}>
                <button
                  type="button"
                  className="car-button"
                  disabled={!available}
                  aria-label={`${r.day}, ${r.date}`}
                  aria-expanded={selectedRun === r}
                  aria-controls={selectedRun === r ? 'run-panel' : undefined}
                  onClick={() => onSelect(selectedRun === r ? null : r)}
                >
                  <span className="car-tag"><b>{r.date}</b></span>
                  <img src={`/shipmas/pixel/${car}.png`} alt="" style={sprite(car)} />
                </button>
              </li>
            );
          })}
          <li className="loco" aria-hidden="true">
            <span className="smoke">
              <img src="/shipmas/pixel/puff-2.png" alt="" className="px" style={{ width: 'calc(15 * var(--px))' }} />
              <img src="/shipmas/pixel/puff-3.png" alt="" className="px" style={{ width: 'calc(19 * var(--px))' }} />
              <img src="/shipmas/pixel/puff-1.png" alt="" className="px" style={{ width: 'calc(10 * var(--px))' }} />
            </span>
            <img src="/shipmas/pixel/loco.png" alt="" style={sprite('loco')} />
          </li>
        </ol>
      </div>
    </div>
  );
}

export function OrnamentThumb({ item, size = 64 }) {
  const [failed, setFailed] = useState(false);
  const file = item.kind === 'bauble' && item.tint ? `bauble-${item.tint.replace('#', '')}` : item.kind;
  if (failed) {
    return <span className="thumb" style={{ display: 'grid', placeItems: 'center', width: size, height: size }}><PixelIcon name={RARITY[KINDS[item.kind].rarity].icon} /></span>;
  }
  return <img src={`/shipmas/ornaments/ornament-${file}.webp`} alt="" width={size} height={size} loading="lazy" onError={() => setFailed(true)} />;
}

export function Rarity({ rarity }) {
  const r = RARITY[rarity];
  return <span className="rarity"><PixelIcon name={r.icon} />{r.label}</span>;
}

export function Origin({ origin }) {
  return <span className="origin">Run {origin.run}, {origin.project}</span>;
}

export function Board({ rows, compact }) {
  let list = rows;
  if (compact) {
    const me = rows.findIndex((r) => r.me);
    const near = rows.slice(Math.max(0, me - 2), me + 3);
    const top = rows.slice(0, 3).filter((r) => !near.includes(r));
    const skipped = top.length > 0 && top[top.length - 1].rank + 1 < near[0].rank;
    list = skipped ? [...top, { gap: true }, ...near] : [...top, ...near];
  }
  return (
    <div className="panel f-panel">
      <table className="board">
        <thead>
          <tr><th scope="col">Rank</th><th scope="col">Member</th><th scope="col" className="hide-sm">Runs</th><th scope="col" className="r hide-sm">Upvotes</th><th scope="col" className="r">Points</th></tr>
        </thead>
        <tbody>
          {list.map((r, i) => r.gap ? (
            <tr key={`gap${i}`} className="gap"><td colSpan="5" aria-label="Ranks skipped">· · ·</td></tr>
          ) : (
            <tr key={r.handle} data-me={r.me ? 'true' : undefined}>
              <td className="num">{r.rank}</td>
              <td>{r.me ? 'You' : `@${r.handle}`}</td>
              <td className="hide-sm"><span className="runs" aria-label={`${r.runs.length} of 5 runs shipped`}>{RUNS.map((x) => <PixelIcon key={x.n} name={r.runs.includes(x.n) ? 'starGold' : 'starDim'} />)}</span></td>
              <td className="r num hide-sm">{r.upvotes}</td>
              <td className="r num">{r.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Ships({ ships, state, dispatch }) {
  return (
    <div className="panel f-panel">
      <div className="ships">
        {ships.map((s) => {
          const on = !!state.upvoted[s.id];
          const n = s.upvotes + (on ? 1 : 0);
          return (
            <article key={s.id} className="ship-row">
              <div>
                <h3>{s.project}<span className="by">by @{s.handle}</span></h3>
                <p>{s.line}</p>
              </div>
              <button type="button" className="upvote" aria-pressed={on} aria-label={`${on ? 'Remove your upvote from' : 'Upvote'} ${s.project}, ${n} upvotes`}
                onClick={() => { if (!on) sfx.upvote(); dispatch({ type: 'upvote', id: s.id }); }}>
                <PixelIcon name="up" /> <span className="num">{n}</span>
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function PackList({ pack, empty }) {
  if (!pack.length) return <p className="muted">{empty}</p>;
  return (
    <div className="pack">
      {pack.map((p) => (
        <div key={p.id} className="pack-item f-panel">
          <OrnamentThumb item={p} size={72} />
          <div style={{ display: 'grid', gap: 4 }}>
            <h3>{KINDS[p.kind].name}</h3>
            <div className="meta"><Rarity rarity={p.rarity} /><Origin origin={p.origin} /></div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Footer({ onReset }) {
  return (
    <footer className="footer-band">
      <div className="lights" aria-hidden="true" />
      <div className="wrap footer">
        <span>V1 Michigan, Shipmas 2026. Prompts Dec 25–30, lights on Dec 30. Members, projects and votes shown are samples.</span>
        <button type="button" className="link-btn" onClick={onReset}>Reset demo</button>
      </div>
    </footer>
  );
}
