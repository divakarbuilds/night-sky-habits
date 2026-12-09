// Soft lo-fi music. Off by default, never starts without a tap, fades in and out.
// "Moonrise" is an original loop made for this app (see tools/compose_lofi.py).
// The file carries 1 s of padding at each end; we loop between LOOP_START and LOOP_START + LOOP_LEN,
// so it repeats without a gap on every browser.

const SRC = 'audio/moonrise.mp3';
const LOOP_START = 1.0;
const LOOP_LEN = 120.0;
const VOLUME = 0.55;
const FADE_IN = 2.5, FADE_OUT = 1.2;

export function createMusic() {
  let ctx = null, gain = null, buffer = null, loading = null, source = null;
  let startedAt = 0, offset = 0, wanted = false, stopTimer = 0;
  const listeners = new Set();
  const notify = state => listeners.forEach(fn => fn(state));

  function ensureContext() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
  }

  function load() {
    loading ||= fetch(SRC)
      .then(r => { if (!r.ok) throw new Error('music file missing'); return r.arrayBuffer(); })
      .then(b => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej)))
      .then(b => (buffer = b))
      .catch(e => { loading = null; throw e; });
    return loading;
  }

  /** Must be called from a tap or click: browsers only allow sound after one. */
  async function play() {
    wanted = true;
    clearTimeout(stopTimer);
    ensureContext();
    ctx.resume();   // synchronous call inside the gesture is what unlocks audio
    if (!buffer) {
      notify('loading');
      try { await load(); } catch { wanted = false; notify('error'); return; }
      if (!wanted) return;
    }
    if (!source) {
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = LOOP_START;
      source.loopEnd = LOOP_START + LOOP_LEN;
      source.connect(gain);
      source.start(0, LOOP_START + offset);
      startedAt = ctx.currentTime - offset;
    }
    const g = gain.gain, now = ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(VOLUME, now + FADE_IN);
    notify('playing');
  }

  function stop({ keepWanted = false } = {}) {
    if (!keepWanted) wanted = false;
    if (!ctx || !source) { notify('stopped'); return; }
    const g = gain.gain, now = ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + FADE_OUT);
    clearTimeout(stopTimer);
    stopTimer = setTimeout(() => {
      if (!source) return;
      offset = (ctx.currentTime - startedAt) % LOOP_LEN;   // pick up where we left off next time
      source.stop(); source.disconnect(); source = null;
      ctx.suspend();
    }, FADE_OUT * 1000 + 100);
    notify('stopped');
  }

  // Hush when the app is hidden; come back softly when it returns (if music is still on).
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (source) stop({ keepWanted: true }); }
    else if (wanted && ctx) play();
  });

  return { play, stop, get wanted() { return wanted; }, onState(fn) { listeners.add(fn); } };
}
