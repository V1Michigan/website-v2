// Chiptune sound effects: square, triangle and noise voices, like a cartridge sound chip.
// Synthesized with Web Audio (no files). Every call is a no-op when muted or unavailable.

let ctx = null;
let master = null;
let noiseBuf = null;
let muted = true; // follows the site's sound button

export function setMuted(on) { muted = on; }

function ac() {
  if (muted) return null;
  try {
    if (!ctx) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      ctx = new A();
      master = ctx.createGain();
      master.gain.value = 0.32;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000; // tame the harshest edges
      master.connect(lp); lp.connect(ctx.destination);
      // one second of 1-bit noise, reused by every noise voice
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      let v = 1; for (let i = 0; i < d.length; i++) { if (i % 6 === 0) v = Math.random() < 0.5 ? -1 : 1; d[i] = v; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch { return null; }
}

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI note number to Hz

// A square or triangle note with a stepped (8-bit) volume envelope.
function voice(freq, { at = 0, dur = 0.12, type = 'square', vol = 0.2, slideTo = null, vibrato = 0 } = {}) {
  const a = ac(); if (!a) return;
  const t = a.currentTime + at;
  const o = a.createOscillator(); const g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.linearRampToValueAtTime(slideTo, t + dur);
  if (vibrato) {
    const lfo = a.createOscillator(); const lg = a.createGain();
    lfo.frequency.value = 6; lg.gain.value = vibrato; lfo.connect(lg); lg.connect(o.frequency);
    lfo.start(t); lfo.stop(t + dur + 0.05);
  }
  const steps = 4;
  g.gain.setValueAtTime(vol, t);
  for (let i = 1; i <= steps; i++) g.gain.setValueAtTime(vol * (1 - i / steps) + 0.0001, t + (dur * i) / steps);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise({ at = 0, dur = 0.08, vol = 0.18, rate = 1 } = {}) {
  const a = ac(); if (!a) return;
  const t = a.currentTime + at;
  const s = a.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = rate;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol * 0.5, t + dur * 0.5); g.gain.setValueAtTime(0.0001, t + dur);
  s.connect(g); g.connect(master);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

const arp = (notes, step, opts = {}) => notes.forEach((n, i) => voice(NOTE(n), { at: i * step, dur: step * 1.1, ...opts }));

export const sfx = {
  tap() { voice(NOTE(84), { dur: 0.03, vol: 0.08 }); },
  tick(i = 0) { voice(NOTE(88 + (Math.min(i, 24) % 12)), { dur: 0.025, vol: 0.06 }); },
  ship() {
    // the whistle: two pipes, a slight droop, then two chuffs
    voice(NOTE(74), { dur: 0.75, type: 'square', vol: 0.12, slideTo: NOTE(73), vibrato: 4 });
    voice(NOTE(78), { dur: 0.75, type: 'triangle', vol: 0.18, slideTo: NOTE(77), vibrato: 4 });
    noise({ at: 0.82, dur: 0.07, vol: 0.12, rate: 0.6 });
    noise({ at: 1.02, dur: 0.07, vol: 0.12, rate: 0.6 });
  },
  punch() {
    noise({ dur: 0.05, vol: 0.22, rate: 1.4 });
    voice(NOTE(40), { dur: 0.09, type: 'triangle', vol: 0.4, slideTo: NOTE(30) });
  },
  whoosh(at = 0) { noise({ at, dur: 0.4, vol: 0.06, rate: 0.35 }); },
  thud(level = 1) {
    voice(NOTE(45 + level * 3), { dur: 0.14, type: 'triangle', vol: 0.45, slideTo: NOTE(33) });
    noise({ dur: 0.04, vol: 0.05 + level * 0.03, rate: 2 }); // sleigh-bell rattle grows with each tap
  },
  land() {
    noise({ dur: 0.09, vol: 0.2, rate: 0.7 });
    voice(NOTE(43), { dur: 0.22, type: 'triangle', vol: 0.5, slideTo: NOTE(28) });
  },
  // each step of the build-up starts higher and rattles harder than the last
  charge(step = 0) {
    const root = 55 + step * 5;
    arp([0, 4, 7, 12, 16, 19, 24, 28].map((n) => root + n), 0.08, { vol: 0.09 + step * 0.02 });
    for (let i = 0; i < 8; i++) noise({ at: i * 0.08, dur: 0.04, vol: 0.03 + step * 0.02 + i * 0.005, rate: 1.6 + step * 0.4 });
  },
  open() {
    noise({ dur: 0.18, vol: 0.12, rate: 1.6 });
    arp([67, 71, 74, 79], 0.05, { vol: 0.12 });
  },
  reveal(rarity) {
    if (rarity === 'legendary') {
      arp([72, 76, 79, 84, 88, 91, 96], 0.06, { vol: 0.13 });
      voice(NOTE(96), { at: 0.45, dur: 0.6, type: 'triangle', vol: 0.18, vibrato: 8 });
    } else if (rarity === 'rare') {
      arp([72, 76, 79, 84], 0.07, { vol: 0.13 });
    } else {
      arp([79, 84], 0.08, { vol: 0.12 });
    }
  },
  tink() { voice(NOTE(96), { dur: 0.06, vol: 0.1 }); voice(NOTE(103), { at: 0.05, dur: 0.1, type: 'triangle', vol: 0.12 }); },
  upvote() { voice(NOTE(83), { dur: 0.07, vol: 0.12 }); voice(NOTE(88), { at: 0.07, dur: 0.22, vol: 0.12 }); },
  lights() { arp([60, 64, 67, 72, 76, 79, 84], 0.08, { type: 'triangle', vol: 0.18 }); },
};
