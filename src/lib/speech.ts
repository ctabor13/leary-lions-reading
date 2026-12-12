// The computer reader: the browser's own text-to-speech (on Chromebooks, Google's voices).
// Every call cancels whatever was being said, so a quick tapper never hears a pile-up.

let voice: SpeechSynthesisVoice | null = null;
let ready = false;

const PREFERRED = [
  /Google US English/i,
  /Samantha/i,
  /Microsoft (Aria|Jenny|Ana)/i,
  /Google UK English Female/i,
  /en-US/i,
];

function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en'));
  if (!voices.length) return;
  for (const re of PREFERRED) {
    const v = voices.find((x) => re.test(x.name) || re.test(x.lang));
    if (v) {
      voice = v;
      break;
    }
  }
  voice ??= voices[0];
  ready = true;
}

if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice;
}

export function canSpeak() {
  return 'speechSynthesis' in window;
}

let token = 0;
let seq = 0;

/** Say something. Resolves when it's finished (or stopped). Stops any sequence that's playing. */
export function say(text: string, opts: { rate?: number; pitch?: number } = {}): Promise<void> {
  seq++;
  return speakOne(text, opts);
}

interface SpeakOpts {
  rate?: number;
  pitch?: number;
  /** Called with the character index of each word as it's spoken (not every voice reports this). */
  onBoundary?: (charIndex: number) => void;
  onStart?: () => void;
}

/** Say something, reporting when it starts and where it is (for highlighting words). */
export function sayTracked(text: string, opts: SpeakOpts): Promise<void> {
  seq++;
  return speakOne(text, opts);
}

function speakOne(text: string, opts: SpeakOpts = {}): Promise<void> {
  if (!canSpeak() || !text.trim()) return Promise.resolve();
  if (!ready) pickVoice();
  const my = ++token;
  speechSynthesis.cancel();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? 'en-US';
    u.rate = opts.rate ?? 0.88;
    u.pitch = opts.pitch ?? 1.08;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    };
    u.onend = finish;
    if (opts.onBoundary) u.onboundary = (e) => e.name !== 'sentence' && opts.onBoundary!(e.charIndex);
    if (opts.onStart) u.onstart = () => opts.onStart!();
    u.onerror = finish;
    // Chrome sometimes never fires onend: give up after a generous estimate.
    const timer = setTimeout(finish, 1500 + text.length * 110);
    // Chrome drops an utterance spoken in the same tick as cancel(), so wait a beat.
    setTimeout(() => {
      if (my === token) speechSynthesis.speak(u);
      else finish();
    }, 40);
  });
}

/** Say several things in order with a short pause between them. Stops if anything else speaks. */
export async function sayAll(parts: string[], gapMs = 250, onEach?: (i: number) => void) {
  const my = ++seq;
  for (let i = 0; i < parts.length; i++) {
    if (my !== seq) return;
    onEach?.(i);
    await speakOne(parts[i]);
    if (my !== seq) return;
    await new Promise((r) => setTimeout(r, gapMs));
  }
  onEach?.(-1);
}

export function hush() {
  token++;
  seq++;
  if (canSpeak()) speechSynthesis.cancel();
}

/** Letter names as they should be said (so "a" isn't read as the word "a"). */
export const LETTER_NAME: Record<string, string> = {
  a: 'ay', b: 'bee', c: 'see', d: 'dee', e: 'ee', f: 'eff', g: 'jee', h: 'aitch', i: 'eye', j: 'jay', k: 'kay',
  l: 'ell', m: 'em', n: 'en', o: 'oh', p: 'pee', q: 'cue', r: 'ar', s: 'ess', t: 'tee', u: 'you', v: 'vee',
  w: 'double you', x: 'ex', y: 'why', z: 'zee',
};

export function letterName(l: string) {
  return LETTER_NAME[l.toLowerCase()] ?? l;
}
