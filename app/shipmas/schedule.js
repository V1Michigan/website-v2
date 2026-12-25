// The first prompt spans Christmas and Dec 26. Each deadline opens the next car.
const FIRST_OPEN = Date.parse('2026-12-25T00:00:00-05:00');
export const RUNS = [
  { n: 1, day: 'Fri–Sat', date: 'Dec 25–26', deadline: Date.parse('2026-12-27T00:00:00-05:00') },
  { n: 2, day: 'Sun', date: 'Dec 27', deadline: Date.parse('2026-12-28T00:00:00-05:00') },
  { n: 3, day: 'Mon', date: 'Dec 28', deadline: Date.parse('2026-12-29T00:00:00-05:00') },
  { n: 4, day: 'Tue', date: 'Dec 29', deadline: Date.parse('2026-12-30T00:00:00-05:00') },
  { n: 5, day: 'Wed', date: 'Dec 30', deadline: Date.parse('2026-12-31T00:00:00-05:00') },
];
export const FINALE = { day: 'Wed', date: 'Dec 30' };

export function opensAt(run) {
  return RUNS[run.n - 2]?.deadline ?? FIRST_OPEN;
}

export function activeRun(now = Date.now()) {
  if (now < FIRST_OPEN) return null;
  return RUNS.find(({ deadline }) => now < deadline) ?? null;
}
