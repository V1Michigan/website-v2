// Demo data. Every member, project and upvote count below is synthetic sample
// content for the design prototype; the prize is a placeholder.

export const POINTS = { ship: 100, upvote: 10 };

export { RUNS, FINALE, activeRun, opensAt } from './schedule.js';

export const RARITY = {
  common: { label: 'Common', shape: 'circle', icon: 'common' },
  rare: { label: 'Rare', shape: 'square', icon: 'rare' },
  legendary: { label: 'Legendary', shape: 'diamond', icon: 'legendary' },
  topper: { label: 'Topper', shape: 'star', icon: 'topper' },
};

// `note` is the description shown with an ornament. A new kind also needs adding to
// shipmas_claim_gifts() in supabase/migrations and to scripts/render-shipmas-share-art.mjs.
export const KINDS = {
  // Christmas + Michigan classics
  bauble: { name: 'Tinsel bauble', rarity: 'common', note: 'The one every tree starts with.' },
  snowflake: { name: 'Lake-effect snowflake', rarity: 'common', note: 'Straight off Lake Michigan, with more on the way.' },
  candycane: { name: 'Candy cane', rarity: 'common', note: 'Decorative. We know you thought about it.' },
  mitten: { name: 'The Mitten', rarity: 'rare', note: 'Hold it up and point to where you’re from.' },
  pickle: { name: 'The Glass Pickle', rarity: 'legendary', note: 'Hidden deep in the branches for luck. You found it.' },
  rocket: { name: 'Ship-It Rocket', rarity: 'legendary', note: 'It was never going to feel ready. You launched anyway.' },
  // V1
  pizza: { name: 'Ship-It Pizza Slice', rarity: 'common', note: 'Ship-It Sundays: free food, no homework allowed.' },
  mic: { name: 'Demo Day Mic', rarity: 'rare', note: 'For the flagship night at Blau.' },
  lanyard: { name: 'Startup Week Lanyard', rarity: 'rare', note: 'Hiring, every October.' },
  oneshot: { name: 'The One-Shot', rarity: 'rare', note: 'Dead center, first try.' },
  sniped: { name: 'Sniped', rarity: 'rare', note: 'For #snipes.' },
  tee: { name: 'Default Alive Tee', rarity: 'rare', note: 'Existing at default is better than not existing at all.' },
  upside: { name: 'Asymmetric Upside', rarity: 'legendary', note: 'A hockey stick, in both senses.' },
  drone: { name: 'Demo Day Drone', rarity: 'legendary', note: 'For an all-hardware podium.' },
  santav1: { name: 'Santa V1', rarity: 'legendary', note: 'The mark, in its hat.' },
  // UMich
  gobauble: { name: 'Go Blue Bauble', rarity: 'common', note: 'Say it to a stranger in any airport. They’ll say it back.' },
  bluebook: { name: 'Blue Book', rarity: 'common', note: 'Don’t step on the M.' },
  squirrel: { name: 'Diag Squirrel', rarity: 'rare', note: 'Fears nothing. Wants your lunch.' },
  cube: { name: 'The Cube', rarity: 'rare', note: 'It spins.' },
  belltower: { name: 'Burton Bell Tower', rarity: 'rare', note: 'Fifty-three bells, and you’re still late to class.' },
  jug: { name: 'Little Brown Jug', rarity: 'legendary', note: 'Cost 30 cents in 1903. Minnesota still wants it back.' },
  helmet: { name: 'Winged Helmet', rarity: 'legendary', note: 'Painted in 1938 so passers could spot their receivers.' },
  wolverine: { name: 'The Wolverine', rarity: 'legendary', note: 'Hardly ever seen in Michigan. Everywhere in Ann Arbor.' },
  // topper, earned by shipping all five runs
  northstar: { name: 'The North Star', rarity: 'topper', note: 'For shipping all five.' },
};

// Where each run's ornament hangs: front-facing hooks at the tree's starting angle. x and y
// place it on the static 440 × 249 village shown without WebGL. A bauble takes the branch's
// tint. `ornament` is what hangs there until the gifts migration has run.
export const BRANCHES = [
  { hook: 7, ornament: 'bauble', tint: '#D42E2A', x: 256, y: 174 },
  { hook: 3, ornament: 'mitten', tint: '#FFF8EE', x: 239, y: 154 },
  { hook: 14, ornament: 'gobauble', tint: '#2F8A4E', x: 270, y: 197 },
  { hook: 13, ornament: 'candycane', tint: '#D42E2A', x: 239, y: 200 },
  { hook: 0, ornament: 'bauble', tint: '#E8B84A', x: 249, y: 132 },
];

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
