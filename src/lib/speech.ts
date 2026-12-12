// Leo's voice. Every line the game can say is recorded ahead of time with a natural voice (public/voice/*.ogg,
// listed in public/voice/manifest.json). Anything not recorded (a teacher's own story) falls back to the device's
// text-to-speech. Every call stops whatever was being said, so a quick tapper never hears a pile-up.

import { audioContext } from './sound';
import { voiceKey } from './voiceKey';

type Parts = string | string[];

// ---------- Recorded clips ----------

/** key -> [duration ms, word start times ms (story pages only)] */
let manifest: Record<string, [number, number[]?]> | null = null;
let manifestLoad: Promise<void> | null = null;
const base = new URL('voice/', document.baseURI).toString();

function loadManifest() {
  manifestLoad ??= fetch(base + 'manifest.json')
    .then((r) => (r.ok ? r.json() : {}))
    .then((m) => {
      manifest = m;
    })
    .catch(() => {
      manifest = {};
    });
  return manifestLoad;
}
void loadManifest();

const buffers = new Map<string, Promise<AudioBuffer | null>>();

function bufferFor(text: string): Promise<AudioBuffer | null> {
  const key = voiceKey(text);
  if (!manifest?.[key]) return Promise.resolve(null);
  let p = buffers.get(key);
  if (!p) {
    p = fetch(base + key + '.ogg')
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
      .then((data) => {
        const ctx = audioContext();
        return ctx ? ctx.decodeAudioData(data) : null;
      })
      .catch(() => {
        buffers.delete(key);
        return null;
      });
    buffers.set(key, p);
  }
  return p;
}

/** Fetch clips before they're needed, so they play the instant they're asked for. */
export function preload(...lines: Parts[]) {
  void loadManifest().then(() => {
    for (const l of lines) for (const part of Array.isArray(l) ? l : [l]) void bufferFor(part);
  });
}

export function hasClip(text: string) {
  return !!manifest?.[voiceKey(text)];
}

let voiceGain: GainNode | null = null;
let current: AudioBufferSourceNode | null = null;

function playBuffer(buf: AudioBuffer, onStart?: () => void): Promise<void> {
  const ctx = audioContext();
  if (!ctx) return Promise.resolve();
  if (!voiceGain) {
    voiceGain = ctx.createGain();
    voiceGain.gain.value = 1.15;
    voiceGain.connect(ctx.destination);
  }
  return new Promise((resolve) => {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(voiceGain!);
    current = src;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      if (current === src) current = null;
      resolve();
    };
    src.onended = finish;
    src.start();
    onStart?.();
    setTimeout(finish, buf.duration * 1000 + 400);
  });
}

// ---------- Device text-to-speech (fallback) ----------

let voice: SpeechSynthesisVoice | null = null;

const PREFERRED = [/Google US English/i, /Microsoft (Aria|Jenny|Ana).*Natural/i, /Samantha/i, /Microsoft (Aria|Jenny|Ana)/i, /en-US/i];

function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en'));
  for (const re of PREFERRED) {
    const v = voices.find((x) => re.test(x.name) || re.test(x.lang));
    if (v) {
      voice = v;
      return;
    }
  }
  voice = voices[0] ?? null;
}
if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice;
}

function tts(text: string, opts: { onBoundary?: (ci: number) => void; onStart?: () => void; rate?: number } = {}): Promise<void> {
  if (!('speechSynthesis' in window) || !text.trim()) return Promise.resolve();
  if (!voice) pickVoice();
  speechSynthesis.cancel();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? 'en-US';
    u.rate = opts.rate ?? 0.9;
    u.pitch = 1.05;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    };
    u.onend = finish;
    u.onerror = finish;
    if (opts.onBoundary) u.onboundary = (e) => e.name !== 'sentence' && opts.onBoundary!(e.charIndex);
    if (opts.onStart) u.onstart = () => opts.onStart!();
    const timer = setTimeout(finish, 1500 + text.length * 110);
    setTimeout(() => speechSynthesis.speak(u), 40);
  });
}

// ---------- Public API ----------

let seq = 0;

function stopAll() {
  seq++;
  try {
    current?.stop();
  } catch {
    /* already stopped */
  }
  current = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

/** Say a line (one part or several). Resolves when it's finished or interrupted. */
export async function say(line: Parts, onPart?: (i: number) => void, gapMs = 140): Promise<void> {
  stopAll();
  const my = seq;
  await loadManifest();
  const parts = (Array.isArray(line) ? line : [line]).filter((p) => p.trim());
  // Start fetching every part at once, then play them in order.
  const bufs = parts.map(bufferFor);
  for (let i = 0; i < parts.length; i++) {
    if (my !== seq) return;
    const buf = await bufs[i];
    if (my !== seq) return;
    onPart?.(i);
    if (buf) await playBuffer(buf);
    else await tts(parts[i]);
    if (my !== seq) return;
    if (i < parts.length - 1) await new Promise((r) => setTimeout(r, gapMs));
  }
  onPart?.(-1);
}

/** Say a line, pausing longer between parts and reporting which part is playing (to highlight choices). */
export function sayAll(parts: string[], gapMs = 300, onEach?: (i: number) => void) {
  return say(parts, onEach, gapMs);
}

/** Read a sentence aloud, reporting which word is being said (for read-along highlighting). */
export async function sayTracked(text: string, onWord: (index: number) => void): Promise<void> {
  stopAll();
  const my = seq;
  await loadManifest();
  const words = text.split(/\s+/).filter(Boolean);
  const buf = await bufferFor(text);
  if (my !== seq) return;
  const timers: ReturnType<typeof setTimeout>[] = [];
  if (buf) {
    const starts = manifest?.[voiceKey(text)]?.[1];
    await playBuffer(buf, () => {
      if (starts?.length === words.length) starts.forEach((ms, i) => timers.push(setTimeout(() => my === seq && onWord(i), ms)));
    });
    timers.forEach(clearTimeout);
    return;
  }
  // Device voice: use word events where the voice reports them, else step through at reading pace.
  const offsets: number[] = [];
  let at = 0;
  for (const w of words) {
    at = text.indexOf(w, at);
    offsets.push(at);
    at += w.length;
  }
  let boundary = false;
  let iv: ReturnType<typeof setInterval> | undefined;
  await tts(text, {
    rate: 0.82,
    onBoundary: (ci) => {
      boundary = true;
      let idx = 0;
      while (idx + 1 < offsets.length && offsets[idx + 1] <= ci) idx++;
      if (my === seq) onWord(idx);
    },
    onStart: () => {
      let i = 0;
      setTimeout(() => {
        if (boundary || my !== seq) return;
        onWord(0);
        iv = setInterval(() => {
          if (boundary || my !== seq || ++i >= words.length) return clearInterval(iv);
          onWord(i);
        }, 430);
      }, 150);
    },
  });
  if (iv) clearInterval(iv);
}

export function hush() {
  stopAll();
}

export function canSpeak() {
  return true;
}
