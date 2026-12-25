// Demo data. Every member, project and upvote count below is synthetic sample
// content for the design prototype; the prize is a placeholder.

export const POINTS = { ship: 100, upvote: 10 };

// The first prompt spans Christmas and Dec 26. Each deadline opens the next car.
const FIRST_OPEN = Date.parse('2026-12-25T00:00:00-05:00');
export const RUNS = [
  { n: 1, day: 'Fri–Sat', date: 'Dec 25–26', deadline: Date.parse('2026-12-27T00:00:00-05:00'), prompt: 'Build something that makes someone feel like a kid again.' },
  { n: 2, day: 'Sun', date: 'Dec 27', deadline: Date.parse('2026-12-28T00:00:00-05:00'), prompt: 'Turn a boring chore into a game.' },
  { n: 3, day: 'Mon', date: 'Dec 28', deadline: Date.parse('2026-12-29T00:00:00-05:00'), prompt: 'Fix one thing that drives you nuts on campus.' },
  { n: 4, day: 'Tue', date: 'Dec 29', deadline: Date.parse('2026-12-30T00:00:00-05:00'), prompt: 'Make something two strangers have to use together.' },
  { n: 5, day: 'Wed', date: 'Dec 30', deadline: Date.parse('2026-12-31T00:00:00-05:00'), prompt: 'Build a time capsule that opens next Shipmas.' },
];
export const FINALE = { day: 'Wed', date: 'Dec 30' };

export function opensAt(run) {
  return RUNS[run.n - 2]?.deadline ?? FIRST_OPEN;
}

export function activeRun(now = Date.now()) {
  if (now < FIRST_OPEN) return null;
  return RUNS.find(({ deadline }) => now < deadline) ?? null;
}

export const RARITY = {
  common: { label: 'Common', shape: 'circle', icon: 'common' },
  rare: { label: 'Rare', shape: 'square', icon: 'rare' },
  legendary: { label: 'Legendary', shape: 'diamond', icon: 'legendary' },
  topper: { label: 'Topper', shape: 'star', icon: 'topper' },
};

export const KINDS = {
  // Christmas + Michigan classics
  bauble: { name: 'Tinsel bauble', rarity: 'common' },
  snowflake: { name: 'Lake-effect snowflake', rarity: 'common' },
  candycane: { name: 'Candy cane', rarity: 'common' },
  mitten: { name: 'The Mitten', rarity: 'rare' },
  pickle: { name: 'The Glass Pickle', rarity: 'legendary' },
  rocket: { name: 'Ship-It Rocket', rarity: 'legendary' },
  // V1
  pizza: { name: 'Ship-It Pizza Slice', rarity: 'common', note: 'Ship-It Sundays: free food, no homework allowed.' },
  mic: { name: 'Demo Day Mic', rarity: 'rare', note: 'For the flagship night at Blau.' },
  lanyard: { name: 'Startup Week Lanyard', rarity: 'rare', note: 'Hiring, every October.' },
  oneshot: { name: 'The One-Shot', rarity: 'rare', note: 'Dead centre, first try.' },
  sniped: { name: 'Sniped', rarity: 'rare', note: 'For #snipes.' },
  tee: { name: 'Default Alive Tee', rarity: 'rare', note: 'Existing at default is better than not existing at all.' },
  upside: { name: 'Asymmetric Upside', rarity: 'legendary', note: 'A hockey stick, in both senses.' },
  drone: { name: 'Demo Day Drone', rarity: 'legendary', note: 'For an all-hardware podium.' },
  santav1: { name: 'Santa V1', rarity: 'legendary', note: 'The mark, in its hat.' },
  // UMich
  gobauble: { name: 'Go Blue Bauble', rarity: 'common' },
  bluebook: { name: 'Blue Book', rarity: 'common', note: 'Don’t step on the M.' },
  squirrel: { name: 'Diag Squirrel', rarity: 'rare' },
  cube: { name: 'The Cube', rarity: 'rare', note: 'It spins.' },
  belltower: { name: 'Burton Bell Tower', rarity: 'rare' },
  jug: { name: 'Little Brown Jug', rarity: 'legendary' },
  helmet: { name: 'Winged Helmet', rarity: 'legendary' },
  wolverine: { name: 'The Wolverine', rarity: 'legendary' },
  // topper, earned by shipping all five runs
  northstar: { name: 'The North Star', rarity: 'topper' },
};

export const BAUBLE_TINTS = ['#D42E2A', '#FFF8EE', '#2F8A4E', '#E8B84A'];

// Sample members. points = shipped runs × 100 + upvotes × 10
export const MEMBERS = [
  { handle: 'ada', runs: [1, 2, 3], upvotes: 22 },
  { handle: 'linus', runs: [1, 2, 3], upvotes: 17 },
  { handle: 'margaret', runs: [1, 2, 3], upvotes: 14 },
  { handle: 'grace', runs: [1, 2, 3], upvotes: 11 },
  { handle: 'barbara', runs: [1, 2], upvotes: 19 },
  { handle: 'alan', runs: [1, 2], upvotes: 14 },
  { handle: 'katherine', runs: [1, 2], upvotes: 12 },
  { handle: 'dennis', runs: [1, 2], upvotes: 9 },
  { handle: 'edsger', runs: [1, 2], upvotes: 6 },
  { handle: 'hedy', runs: [1, 2], upvotes: 2 },
  { handle: 'frances', runs: [1], upvotes: 9 },
];

export const TODAYS_SHIPS = [
  { id: 's-ada', handle: 'ada', project: 'Sled Math', line: 'Finds the fastest sledding line down any hill from one photo.', upvotes: 9 },
  { id: 's-linus', handle: 'linus', project: 'Thaw', line: 'A terminal tool that tells you which of your repos have gone cold.', upvotes: 6 },
  { id: 's-margaret', handle: 'margaret', project: 'Kitchen Table Radio', line: 'Plays the songs your family requested, in the order you argued about them.', upvotes: 4 },
  { id: 's-grace', handle: 'grace', project: 'Snow Day Odds', line: 'School-closing odds for your zip code, averaged across three forecasts.', upvotes: 3 },
];

export const INITIAL_ME = {
  runs: {
    1: { project: 'Wishlist Diff', upvotes: 8 },
    2: { project: 'Mitten Weather', upvotes: 5 },
  },
};

let uid = 0;
const id = () => `o${Date.now().toString(36)}${(uid++).toString(36)}`;
export const makeOrnament = (kind, origin, tint) => ({ id: id(), kind, tint: tint ?? null, rarity: KINDS[kind].rarity, origin });

export const INITIAL_HUNG = (() => {
  const r1 = { run: 1, project: 'Wishlist Diff' };
  const r2 = { run: 2, project: 'Mitten Weather' };
  return {
    // hook index → ornament
    2: makeOrnament('bauble', r1, '#D42E2A'),
    5: makeOrnament('snowflake', r1),
    9: makeOrnament('mitten', r1),
    7: makeOrnament('candycane', r2),
    12: makeOrnament('bauble', r2, '#E8B84A'),
    14: makeOrnament('rocket', r2),
  };
})();

// First gift is fixed so the prototype shows all three tiers; later gifts roll.
export const FIRST_GIFT = ['pizza', 'cube', 'santav1'];
const POOL = {
  common: ['bauble', 'snowflake', 'candycane', 'pizza', 'gobauble', 'bluebook'],
  rare: ['mitten', 'mic', 'lanyard', 'oneshot', 'sniped', 'tee', 'squirrel', 'cube', 'belltower'],
  legendary: ['pickle', 'rocket', 'upside', 'drone', 'santav1', 'jug', 'helmet', 'wolverine'],
};
export function rollGift() {
  const pick = () => {
    const r = Math.random();
    const tier = r < 0.05 ? 'legendary' : r < 0.3 ? 'rare' : 'common';
    const list = POOL[tier];
    return list[Math.floor(Math.random() * list.length)];
  };
  const order = { common: 0, rare: 1, legendary: 2 };
  return [pick(), pick(), pick()].sort((a, b) => order[KINDS[a].rarity] - order[KINDS[b].rarity]);
}
