import { useEffect, useReducer } from 'react';
import { activeRun, FIRST_GIFT, INITIAL_HUNG, INITIAL_ME, MEMBERS, POINTS, TODAYS_SHIPS, makeOrnament, rollGift, BAUBLE_TINTS } from './data.js';

const KEY = 'shipmas:demo:v4';

const initial = () => ({
  today: activeRun,
  me: INITIAL_ME,
  gifts: [], // [{ run, project, kinds: [] }]
  giftsOpened: 0,
  pack: [],
  hung: INITIAL_HUNG,
  upvoted: {},
  lastShip: null, // { run, before, after, rankBefore, rankAfter }
});

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...initial(), ...JSON.parse(raw) } : initial();
  } catch { return initial(); }
}

function reducer(state, a) {
  switch (a.type) {
    case 'ship': {
      const today = activeRun()?.n;
      if (!today) return state;
      const before = myPoints(state);
      const rankBefore = myRank(state);
      const me = { ...state.me, runs: { ...state.me.runs, [today]: { project: a.project, upvotes: 0 } } };
      const kinds = state.giftsOpened === 0 && state.gifts.length === 0 ? FIRST_GIFT : rollGift();
      const next = { ...state, me, gifts: [...state.gifts, { run: today, project: a.project, kinds }] };
      return { ...next, lastShip: { run: today, before, after: myPoints(next), rankBefore, rankAfter: myRank(next) } };
    }
    case 'openGift': {
      const [gift, ...rest] = state.gifts;
      if (!gift) return state;
      const origin = { run: gift.run, project: gift.project };
      const items = gift.kinds.map((k, i) => makeOrnament(k, origin, k === 'bauble' ? BAUBLE_TINTS[(state.giftsOpened + i) % BAUBLE_TINTS.length] : null));
      return { ...state, gifts: rest, giftsOpened: state.giftsOpened + 1, pack: [...state.pack, ...items] };
    }
    case 'hang': {
      const item = state.pack.find((p) => p.id === a.id);
      if (!item || state.hung[a.hook]) return state;
      return { ...state, pack: state.pack.filter((p) => p.id !== a.id), hung: { ...state.hung, [a.hook]: item } };
    }
    case 'unhang': {
      const item = state.hung[a.hook];
      if (!item) return state;
      const hung = { ...state.hung }; delete hung[a.hook];
      return { ...state, hung, pack: [item, ...state.pack] };
    }
    case 'upvote': {
      const upvoted = { ...state.upvoted };
      if (upvoted[a.id]) delete upvoted[a.id]; else upvoted[a.id] = true;
      return { ...state, upvoted };
    }
    case 'reset':
      return initial();
    default:
      return state;
  }
}

export function myPoints(state) {
  return Object.values(state.me.runs).reduce((s, r) => s + POINTS.ship + r.upvotes * POINTS.upvote, 0);
}

export function standings(state) {
  const rows = MEMBERS.map((m) => ({ handle: m.handle, runs: m.runs, upvotes: m.upvotes, points: m.runs.length * POINTS.ship + m.upvotes * POINTS.upvote }));
  const myRuns = Object.keys(state.me.runs).map(Number);
  const myUp = Object.values(state.me.runs).reduce((s, r) => s + r.upvotes, 0);
  rows.push({ handle: 'you', me: true, runs: myRuns, upvotes: myUp, points: myPoints(state) });
  // ties go to the member who reached the score first; the demo keeps "you" below ties
  rows.sort((a, b) => b.points - a.points || (a.me ? 1 : b.me ? -1 : 0));
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}

export function myRank(state) {
  return standings(state).find((r) => r.me).rank;
}

export function shipVotes(ship, state) {
  return ship.upvotes + (state.upvoted[ship.id] ? 1 : 0);
}

export function useShipmas() {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
  }, [state]);
  return [state, dispatch];
}

export { TODAYS_SHIPS };
