// mixer.ts - vertical music mixer for the first-person morning among dinosaurs.
// Plain TypeScript, Web Audio, no libraries.
//
//   const music = createMusic(ctx, out, 'audio/music/');
//   every picture:  music.update({ danger, state, metres, awake }, dt);
//   music.cue('wake' | 'seen' | 'saved' | 'caught');
//   music.volume(0..1);   music.dispose();
//
// The five loops (calm, noticed, stalk, hunt, close) are 16 bars at 96 bpm = 40.000 s.  They all start
// at one common sample time and only their gains move.  A gain change is scheduled on the next beat:
// up in 0.6 s, down in 4 to 8 s (the close layer: 4 s).  update() is a handful of arithmetic operations
// per frame and touches AudioParams only when a beat boundary is crossed.

export type MusicState = 'calm' | 'noticed' | 'stalk' | 'hunt';
export type CueName = 'wake' | 'seen' | 'saved' | 'caught';
export type MusicFormat = 'wav' | 'm4a' | 'ogg';

export interface MusicFrame {
  danger: number;            // 0..1, how bad it is
  state: MusicState;
  metres: number | null;     // distance to the T. rex, null when unknown
  awake: number;             // 0..1, fades the layers in while waking up
}

export interface Music {
  update(s: MusicFrame, dt: number): void;
  cue(name: CueName): void;
  volume(v: number): void;
  dispose(): void;
}

// K-hook: tempo and loop length come from music.json beside the files (these values until it is read)
let BEAT = 60 / 96, LOOP = 40;
const UP = 0.6;                   // s, a layer comes in within 0.6 s
const DOWN_MIN = 4;               // s
const DOWN_MAX = 8;               // s
const CLOSE_METRES = 15;
const START_DELAY = 0.08;         // s, common start is this far ahead so every layer gets the same time
const CUT = 0.25;                 // s, layers are cut after 'caught'

const LAYERS = ['calm', 'noticed', 'stalk', 'hunt', 'close'] as const;
const CUES: CueName[] = ['wake', 'seen', 'saved', 'caught'];

// Layer gains per state: calm, noticed, stalk, hunt.  The close layer is driven by metres alone.
const MIX: Record<MusicState, readonly number[]> = {
  calm: [1, 0, 0, 0],
  noticed: [0.4, 1, 0, 0],
  stalk: [0, 0.35, 1, 0],
  hunt: [0, 0, 0.3, 1],
};

interface Ramp { v0: number; v1: number; t0: number; t1: number }

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

// Value of a linear ramp at time t.  The mixer keeps its own books so it never has to read AudioParam.value.
function valueAt(r: Ramp, t: number): number {
  if (t <= r.t0) return r.v0;
  if (t >= r.t1) return r.v1;
  return r.v0 + (r.v1 - r.v0) * (t - r.t0) / (r.t1 - r.t0);
}

export function createMusic(ctx: AudioContext, out: AudioNode, base: string, prefer?: MusicFormat): Music {
  const url = base.endsWith('/') ? base : base + '/';
  const formats: MusicFormat[] = prefer
    ? [prefer, 'wav', 'm4a', 'ogg'].filter((f, i, a) => a.indexOf(f) === i) as MusicFormat[]
    : ['ogg'];

  const master = ctx.createGain();          // volume
  const fade = ctx.createGain();            // awake * volume for the layers
  master.gain.value = 1;
  fade.gain.value = 0;
  fade.connect(master);
  master.connect(out);

  const gains: GainNode[] = [];
  const ramps: Ramp[] = [];
  const sources: AudioBufferSourceNode[] = [];
  const buffers: (AudioBuffer | null)[] = [null, null, null, null, null];
  const loaded = [false, false, false, false, false];
  const target = [0, 0, 0, 0, 0];
  const cueBuffers: Partial<Record<CueName, AudioBuffer>> = {};
  const playing: AudioBufferSourceNode[] = [];

  let t0 = 0;                 // common start time of the five layers
  let started = false;
  let layersReady = false;
  let lastBeat = -1;
  let disposed = false;
  let silenced = false;       // after 'caught' until the next wake-up
  let rearm = false;
  let stopTimer = 0;
  let vol = 1;
  let awake = 0;
  let pending: CueName | null = null;

  for (let i = 0; i < 5; i++) {
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(fade);
    gains.push(g);
    ramps.push({ v0: 0, v1: 0, t0: 0, t1: 0 });
  }

  async function load(name: string, ext: MusicFormat): Promise<AudioBuffer | null> {
    try {
      const res = await fetch(url + name + '.' + ext);
      if (!res.ok) return null;
      const got = await ctx.decodeAudioData(await res.arrayBuffer());
      if (!(LAYERS as readonly string[]).includes(name)) return got;
      // K-hook: a loop is exactly 40 s (1 920 000 frames at 48 kHz); what the decoder adds is cut away, what is missing stays silent
      const n = Math.round(LOOP * got.sampleRate);
      if (got.length === n) return got;
      const cut = ctx.createBuffer(got.numberOfChannels, n, got.sampleRate);
      for (let c = 0; c < got.numberOfChannels; c++) cut.copyToChannel(got.getChannelData(c).subarray(0, Math.min(n, got.length)), c);
      (window as any).musicCut = ((window as any).musicCut ?? []).concat(name + ' ' + got.length + ' > ' + n);
      return cut;
    } catch (e) {
      return null;
    }
  }

  async function loadAny(name: string): Promise<AudioBuffer | null> {
    for (const ext of formats) {
      const b = await load(name, ext);
      if (b) return b;
    }
    return null;
  }

  function start(): void {
    if (disposed || started || !layersReady) return;
    const t = ctx.currentTime + START_DELAY;
    for (let i = 0; i < 5; i++) {
      const p = gains[i].gain;
      p.cancelScheduledValues(0);
      p.setValueAtTime(0, ctx.currentTime);
      const b = buffers[i];
      if (!b) continue;
      const src = ctx.createBufferSource();
      src.buffer = b;
      src.loop = true;
      src.connect(gains[i]);
      src.start(t);
      sources.push(src);
      const r = ramps[i];
      r.v0 = 0; r.v1 = 0; r.t0 = t; r.t1 = t;
    }
    t0 = t;
    started = true;
    silenced = false;
    rearm = false;
    lastBeat = -1;
  }

  function stopSources(): void {
    for (const s of sources) {
      try { s.stop(); } catch (e) { /* already stopped */ }
      s.disconnect();
    }
    sources.length = 0;
    started = false;
  }

  function play(name: CueName): void {
    if (disposed) return;
    const b = cueBuffers[name];
    if (!b) { pending = name; return; }
    const src = ctx.createBufferSource();
    src.buffer = b;
    src.connect(master);                      // stings ignore the awake fade
    src.onended = () => {
      src.disconnect();
      const k = playing.indexOf(src);
      if (k >= 0) playing.splice(k, 1);
    };
    src.start();
    playing.push(src);
  }

  function cue(name: CueName): void {
    if (disposed) return;
    if (name === 'caught') {
      if (started) {
        const now = ctx.currentTime;
        for (let i = 0; i < 5; i++) {
          const r = ramps[i];
          const p = gains[i].gain;
          const v = valueAt(r, now);
          p.cancelScheduledValues(now + CUT + 0.001);
          p.setValueAtTime(v, now);
          p.linearRampToValueAtTime(0, now + CUT);
          r.v0 = v; r.v1 = 0; r.t0 = now; r.t1 = now + CUT;
        }
      }
      silenced = true;
      rearm = false;
      stopTimer = window.setTimeout(stopSources, (CUT + 0.1) * 1000);
    } else if (name === 'wake') {
      if (silenced) {
        silenced = false;
        rearm = false;
        window.clearTimeout(stopTimer);
        stopSources();
      }
      start();
    }
    play(name);
  }

  function update(s: MusicFrame, dt: number): void {
    if (disposed) return;
    const now = ctx.currentTime;
    const a = clamp01(s.awake);
    awake += (a - awake) * (1 - Math.exp(-(dt > 0 ? dt : 0.016) / 0.12));
    if (Math.abs(a - awake) < 0.001) awake = a;
    fade.gain.value = awake * vol;

    if (silenced) {                           // music stays cut until the next wake-up
      if (a < 0.05) rearm = true;
      else if (rearm && a > 0.5) start();
      return;
    }
    if (!started) return;

    const k = s.state === 'calm' ? 1 : 0.6 + 0.4 * clamp01(s.danger);
    const row = MIX[s.state] || MIX.calm;
    target[0] = row[0] * k;
    target[1] = row[1] * k;
    target[2] = row[2] * k;
    target[3] = row[3] * k;
    target[4] = s.metres !== null && s.metres < CLOSE_METRES ? 1 : 0;

    const beat = Math.floor((now - t0) / BEAT);
    if (beat === lastBeat) return;            // nothing is scheduled between beats
    lastBeat = beat;
    const tb = t0 + (beat + 1) * BEAT;        // the next beat
    const down = DOWN_MAX - (DOWN_MAX - DOWN_MIN) * clamp01(s.danger);
    for (let i = 0; i < 5; i++) {
      const want = loaded[i] ? target[i] : 0;
      const r = ramps[i];
      if (want === r.v1) continue;
      const v = valueAt(r, tb);
      const dur = want > v ? UP : (i === 4 ? DOWN_MIN : down);
      const p = gains[i].gain;
      // Drop older ramps that would end after the new one.  The set event lies on the old ramp,
      // so the value up to tb is unchanged and the new ramp starts exactly from v.
      p.cancelScheduledValues(tb + dur + 0.001);
      p.setValueAtTime(v, tb);
      p.linearRampToValueAtTime(want, tb + dur);
      r.v0 = v; r.v1 = want; r.t0 = tb; r.t1 = tb + dur;
    }
  }

  function volume(v: number): void {
    vol = clamp01(v);
    master.gain.value = vol;
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    window.clearTimeout(stopTimer);
    for (const s of sources) {
      try { s.stop(); } catch (e) { /* already stopped */ }
      s.disconnect();
    }
    for (const s of playing) {
      try { s.stop(); } catch (e) { /* already stopped */ }
      s.disconnect();
    }
    for (const g of gains) g.disconnect();
    fade.disconnect();
    master.disconnect();
  }

  fetch(url + 'music.json').then(r => r.ok ? r.json() : null).then(j => { if (j) { BEAT = 60 / j.bpm; LOOP = j.seconds; } }).catch(() => {}).then(() => Promise.all(LAYERS.map((name, i) => loadAny(name).then((b) => {
    buffers[i] = b;
    loaded[i] = !!b;
  }))).then(() => {
    if (disposed) return;
    layersReady = true;
    if (!silenced) start();
  }));

  for (const c of CUES) {
    loadAny(c).then((b) => {
      if (disposed || !b) return;
      cueBuffers[c] = b;
      if (pending === c) { pending = null; play(c); }
    });
  }

  return { update, cue, volume, dispose };
}
