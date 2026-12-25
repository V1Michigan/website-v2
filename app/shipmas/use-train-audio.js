import { useCallback, useEffect, useRef, useState } from 'react';

const levels = { rails: 0.42, wind: 0.2, winter: 0.28, whistle: 0.42, chime: 0.55 };

function createPlayer() {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);
  const controller = new AbortController();
  const buffers = new Map();
  let volume = 1;

  async function load(name) {
    const response = await fetch(`/shipmas/audio/${name}.mp3`, { signal: controller.signal });
    if (!response.ok) throw new Error(`Could not load ${name}`);
    buffers.set(name, await context.decodeAudioData(await response.arrayBuffer()));
  }

  function play(name, loop = false) {
    if (!buffers.has(name) || context.state === 'closed') return;
    const source = context.createBufferSource();
    source.buffer = buffers.get(name);
    source.loop = loop;
    const gain = context.createGain();
    gain.gain.value = levels[name];
    source.connect(gain).connect(master);
    source.start();
  }

  return {
    async start(whistleAt) {
      // Resume directly in the click handler for browsers that require a gesture.
      await context.resume();
      await Promise.all(Object.keys(levels).map(load));
      if (controller.signal.aborted) return;
      for (const name of ['rails', 'wind', 'winter']) play(name, true);
      master.gain.linearRampToValueAtTime(volume, context.currentTime + 0.8);
      if (whistleAt !== null) {
        const delay = Math.max(0, whistleAt - performance.now());
        const whistle = setTimeout(() => play('whistle'), delay);
        controller.signal.addEventListener('abort', () => clearTimeout(whistle));
      }
    },
    chime() { play('chime'); },
    quiet(on) {
      volume = on ? 0.25 : 1;
      master.gain.setTargetAtTime(volume, context.currentTime, 0.2);
    },
    visibility() {
      if (document.hidden) context.suspend();
      else context.resume();
    },
    stop() {
      controller.abort();
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.setTargetAtTime(0, context.currentTime, 0.025);
      setTimeout(() => context.close(), 150);
    },
  };
}

export function useTrainAudio() {
  const player = useRef(null);
  const entrance = useRef(null);
  const quiet = useRef(false);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    // Match the train's entrance, or sound once on the first opt-in if it has passed.
    entrance.current = performance.now() + 1900;
    const sync = () => player.current?.visibility();
    document.addEventListener('visibilitychange', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      player.current?.stop();
      player.current = null;
    };
  }, []);

  async function toggle() {
    if (player.current) {
      player.current.stop();
      player.current = null;
      setEnabled(false);
      return;
    }

    if (!window.AudioContext) return;
    const next = createPlayer();
    player.current = next;
    setEnabled(true);
    if (quiet.current) next.quiet(true);
    try {
      await next.start(entrance.current);
      if (player.current === next) entrance.current = null;
    } catch (error) {
      if (player.current !== next) return;
      next.stop();
      player.current = null;
      setEnabled(false);
      console.warn('Shipmas audio unavailable', error);
    }
  }

  // Turns the train down while something else has the stage.
  const setQuiet = useCallback((on) => {
    quiet.current = on;
    player.current?.quiet(on);
  }, []);

  return { enabled, toggle, setQuiet, chime: () => player.current?.chime() };
}
