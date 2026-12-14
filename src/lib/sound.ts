// Every sound in the game is synthesized here with the Web Audio API: no audio files to download or license.
// Sounds are short, warm and never harsh: kids hear a lot of them.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = localStorage.getItem('llr-muted') === '1';

function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (muted) return null;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(comp);
      comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return { ctx, out: master! };
  } catch {
    return null;
  }
}

export function isMuted() {
  return muted;
}
export function setMuted(m: boolean) {
  muted = m;
  localStorage.setItem('llr-muted', m ? '1' : '0');
}

interface ToneOpts {
  freq: number;
  start?: number; // seconds from now
  dur?: number;
  type?: OscillatorType;
  gain?: number;
  attack?: number;
  slideTo?: number;
  detune?: number;
}

function tone(o: ToneOpts) {
  const a = audio();
  if (!a) return;
  const { ctx, out } = a;
  const t0 = ctx.currentTime + (o.start ?? 0);
  const dur = o.dur ?? 0.25;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, t0);
  if (o.detune) osc.detune.value = o.detune;
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t0 + dur * 0.9);
  const peak = o.gain ?? 0.3;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + (o.attack ?? 0.008));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(out);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// A bell: a sine with a quieter, slightly sharp overtone, so it rings like a glockenspiel.
function bell(freq: number, start = 0, dur = 0.6, gain = 0.22) {
  tone({ freq, start, dur, gain, type: 'sine' });
  tone({ freq: freq * 2.01, start, dur: dur * 0.6, gain: gain * 0.35, type: 'sine' });
  tone({ freq: freq * 3.98, start, dur: dur * 0.3, gain: gain * 0.12, type: 'sine' });
}

function noise(start: number, dur: number, gain: number, filterFreq: number, q = 1) {
  const a = audio();
  if (!a) return;
  const { ctx, out } = a;
  const t0 = ctx.currentTime + start;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = filterFreq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start(t0);
}

const N = (semitonesFromA4: number) => 440 * Math.pow(2, semitonesFromA4 / 12);
// Handy notes
const C5 = N(3), D5 = N(5), E5 = N(7), G5 = N(10), A5 = N(12), C6 = N(15), E6 = N(19), G6 = N(22), C7 = N(27);

export const sfx = {
  /** A soft bubble pop for any button tap. */
  tap() {
    tone({ freq: 520, slideTo: 880, dur: 0.09, gain: 0.18, type: 'sine' });
  },
  /** Picking up a tile. */
  pick() {
    tone({ freq: 660, slideTo: 990, dur: 0.08, gain: 0.16, type: 'triangle' });
  },
  /** A tile clicking into a slot. */
  snap() {
    noise(0, 0.04, 0.35, 3200, 2);
    tone({ freq: 1200, slideTo: 1500, dur: 0.06, gain: 0.12, type: 'square' });
  },
  /** A tile sliding back to the tray. */
  whoosh() {
    noise(0, 0.18, 0.12, 900, 0.7);
  },
  /** A right answer: a bright rising arpeggio with sparkles. */
  correct(streak = 0) {
    // Each answer in a row rings a little higher, like climbing a scale.
    const k = Math.pow(2, (Math.min(streak, 8) * 2) / 12);
    bell(C6 * k, 0, 0.5);
    bell(E6 * k, 0.07, 0.5);
    bell(G6 * k, 0.14, 0.7);
    for (let i = 0; i < 6; i++) tone({ freq: 2400 + Math.random() * 2600, start: 0.18 + i * 0.045, dur: 0.12, gain: 0.05 });
  },
  /** A wrong answer: a gentle, friendly "boing" that goes down. Never a buzzer. */
  wrong() {
    tone({ freq: 330, slideTo: 196, dur: 0.32, gain: 0.2, type: 'triangle' });
    tone({ freq: 247, slideTo: 165, start: 0.12, dur: 0.3, gain: 0.14, type: 'sine' });
  },
  /** One star landing; pass 0, 1, 2 so each star rings a step higher. */
  star(i: number) {
    const f = [E5, G5, C6][Math.min(i, 2)];
    bell(f * 2, 0, 0.6, 0.2);
    noise(0, 0.12, 0.08, 6000, 1);
  },
  /** End of a round: a short fanfare. */
  fanfare() {
    const seq = [C5, E5, G5, C6];
    seq.forEach((f, i) => tone({ freq: f, start: i * 0.11, dur: 0.22, gain: 0.16, type: 'triangle' }));
    [C6, E6, G6].forEach((f) => tone({ freq: f, start: 0.48, dur: 0.9, gain: 0.1, type: 'triangle' }));
    bell(C7, 0.5, 1.0, 0.12);
  },
  /** A little rising "ding" for streaks and stickers. */
  sparkle() {
    [A5, C6, E6, A5 * 2].forEach((f, i) => bell(f, i * 0.06, 0.35, 0.1));
  },
  /** Birds chirping. */
  chirp() {
    [0, 0.12, 0.3, 0.42].forEach((t, i) => tone({ freq: 2600 + (i % 2) * 500, slideTo: 3600 + (i % 2) * 400, start: t, dur: 0.08, gain: 0.08, type: 'sine' }));
  },
  /** A splash in the pond. */
  splash() {
    noise(0, 0.35, 0.35, 900, 0.6);
    noise(0.05, 0.25, 0.2, 2400, 1.2);
    tone({ freq: 600, slideTo: 180, dur: 0.25, gain: 0.12, type: 'sine' });
  },
  /** The campfire roaring up. */
  whoosh2() {
    noise(0, 0.6, 0.3, 500, 0.5);
    noise(0.1, 0.5, 0.15, 1500, 0.8);
  },
  /** A cartoon "boing" for tapping Leo. */
  boing() {
    tone({ freq: 220, slideTo: 660, dur: 0.18, gain: 0.2, type: 'sine' });
    tone({ freq: 660, slideTo: 330, start: 0.16, dur: 0.22, gain: 0.14, type: 'sine' });
  },
  /** A present popping open. */
  pop() {
    noise(0, 0.15, 0.4, 1200, 0.8);
    tone({ freq: 300, slideTo: 1200, dur: 0.25, gain: 0.25, type: 'triangle' });
    [C6, E6, G6, C7].forEach((f, i) => bell(f, 0.12 + i * 0.07, 0.5, 0.14));
  },
  /** A soft shake rattle (the present wiggling). */
  rattle() {
    for (let i = 0; i < 4; i++) noise(i * 0.06, 0.04, 0.18, 2500 + i * 300, 3);
  },
  /** A page turn in the story book. */
  page() {
    noise(0, 0.22, 0.16, 1800, 0.5);
    tone({ freq: D5, start: 0.05, dur: 0.12, gain: 0.04 });
  },
};

/** The shared audio context, even when sound effects are muted (the voice still needs it). */
export function audioContext(): AudioContext | null {
  try {
    if (!ctx) {
      const was = muted;
      muted = false;
      audio();
      muted = was;
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Browsers only allow sound after a tap; call this from the first tap. */
export function unlockAudio() {
  audio();
}
