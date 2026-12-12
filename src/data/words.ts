import type { PatternId } from '../types';

export interface PatternInfo {
  id: PatternId;
  label: string;
  short: string;
  /** Example tile chunks shown to the teacher. */
  example: string;
  color: string;
}

export const PATTERNS: PatternInfo[] = [
  { id: 'cvc-a', label: 'Short a (CVC)', short: 'short a', example: 'cat, map', color: '#ff7a59' },
  { id: 'cvc-e', label: 'Short e (CVC)', short: 'short e', example: 'bed, hen', color: '#ffb627' },
  { id: 'cvc-i', label: 'Short i (CVC)', short: 'short i', example: 'pig, six', color: '#7bd84a' },
  { id: 'cvc-o', label: 'Short o (CVC)', short: 'short o', example: 'dog, box', color: '#2ec4b6' },
  { id: 'cvc-u', label: 'Short u (CVC)', short: 'short u', example: 'sun, bus', color: '#4cc9f0' },
  { id: 'digraph', label: 'Digraphs (sh, ch, th, ck)', short: 'digraphs', example: 'ship, duck', color: '#8f6bff' },
  { id: 'blend', label: 'Blends (fr, cl, st, -nd)', short: 'blends', example: 'frog, nest', color: '#ff4f8b' },
  { id: 'cvce', label: 'Silent e (CVCe)', short: 'silent e', example: 'cake, kite', color: '#f9844a' },
  { id: 'r-ctrl', label: 'R-controlled (ar, or, er, ir, ur)', short: 'bossy r', example: 'car, bird', color: '#e76f51' },
  { id: 'vowel-team', label: 'Vowel teams (ai, ee, ea, oa, ow, igh, oo)', short: 'vowel teams', example: 'rain, boat', color: '#43aa8b' },
  { id: 'diphthong', label: 'Diphthongs (oi, oy, ou, ow)', short: 'oi, ou', example: 'coin, cow', color: '#577590' },
  { id: 'cle', label: 'Consonant + le', short: '-le words', example: 'apple, turtle', color: '#b5179e' },
  { id: 'two-syl', label: 'Two-syllable words', short: 'two syllables', example: 'rabbit, pumpkin', color: '#3a86ff' },
];

export const patternInfo = (id: string) => PATTERNS.find((p) => p.id === id);

export interface Word {
  word: string;
  pic: string;
  pattern: PatternId;
  /** Tiles: graphemes, e.g. ['sh','i','p']. */
  tiles: string[];
  /** Syllables, e.g. ['rab','bit'], when the word has more than one. */
  syllables?: string[];
  /** False when the picture alone could mean another word (used only with the word spoken). */
  clear: boolean;
}

// Notation: '.' between tiles, '|' between syllables, '?' at the end when the picture is not clear on its own.
const RAW: Record<PatternId, string> = {
  'cvc-a': 'c.a.t 🐱, b.a.t 🦇, h.a.t 🎩, r.a.t 🐀, m.a.p 🗺️, c.a.p 🧢, v.a.n 🚐, c.a.n 🥫, p.a.n 🍳, b.a.g 👜, s.a.d 😢, r.a.m 🐏, d.a.d 👨‍👧?, f.a.n 🌬️?',
  'cvc-e': 'b.e.d 🛏️, h.e.n 🐔, p.e.n 🖊️, n.e.t 🥅, w.e.b 🕸️, j.e.t ✈️, t.e.n 🔟, l.e.g 🦵, r.e.d 🟥, w.e.t 💦?, p.e.t 🐕?, y.e.s ✅?',
  'cvc-i': 'p.i.g 🐷, p.i.n 📌, l.i.p 👄, s.i.x 6️⃣, k.i.d 🧒, d.i.g ⛏️?, w.i.n 🏆?, f.i.x 🔧?, b.i.n 🗑️, h.i.t ⚾?, z.i.p 🤐?, s.i.t 🪑?',
  'cvc-o': 'd.o.g 🐶, o.x 🐂, l.o.g 🪵, p.o.t 🍲, b.o.x 📦, f.o.x 🦊, h.o.t 🔥?, m.o.m 👩‍👦?, r.o.d 🎣?, j.o.g 🏃?, t.o.p 🔝?, h.o.p 🐇?, d.o.t ⚫?',
  'cvc-u': 's.u.n ☀️, b.u.s 🚌, c.u.p ☕, b.u.g 🐛, h.u.g 🤗, n.u.t 🥜, t.u.b 🛁, r.u.n 🏃‍♀️?, g.u.m 🍬?, b.u.n 🍔?, c.u.b 🐻?, m.u.d 🟫?',
  digraph:
    'sh.i.p 🚢, f.i.sh 🐟, sh.e.ll 🐚, d.u.ck 🦆, s.o.ck 🧦, r.o.ck 🪨, l.o.ck 🔒, ch.i.ck 🐤, d.i.sh 🍽️, c.a.sh 💵, ch.e.ss ♟️, b.a.th 🛁?, sh.o.p 🛍️?, m.a.th ➕?, th.i.n 📏?, ch.i.n 🧔?, wh.i.p 🌪️?, b.e.n.ch 🪑?',
  blend:
    'f.r.o.g 🐸, c.r.a.b 🦀, d.r.u.m 🥁, f.l.a.g 🚩, s.l.e.d 🛷, c.l.o.ck 🕰️, p.l.u.g 🔌, n.e.s.t 🪺, t.e.n.t ⛺, h.a.n.d ✋, g.i.f.t 🎁, m.i.l.k 🥛, s.w.i.m 🏊, t.r.u.ck 🚚, s.t.o.p 🛑, p.l.a.n.t 🪴, s.k.u.n.k 🦨, s.n.a.ck 🍿?, d.r.e.ss 👗, c.l.a.p 👏',
  cvce:
    'c.a.k.e 🎂, s.n.a.k.e 🐍, k.i.t.e 🪁, b.i.k.e 🚲, f.i.v.e 5️⃣, n.i.n.e 9️⃣, r.o.s.e 🌹, n.o.s.e 👃, b.o.n.e 🦴, r.o.p.e 🪢, c.u.b.e 🧊, g.r.a.p.e 🍇, s.m.i.l.e 😊, w.a.v.e 👋, g.a.m.e 🎮?, l.a.k.e 🏞️?, h.o.m.e 🏠?, c.o.n.e 🍦?, p.l.a.n.e 🛩️?, s.k.a.t.e ⛸️?, wh.a.l.e 🐳',
  'r-ctrl':
    'c.ar 🚗, s.t.ar ⭐, j.ar 🫙, sh.ar.k 🦈, ar.m 💪, y.ar.n 🧶, c.or.n 🌽, f.or.k 🍴, h.or.n 📯, s.t.or.m ⛈️, b.ir.d 🐦, g.ir.l 👧, sh.ir.t 👕, p.ur.se 👛, ch.ur.ch ⛪, h.or.se 🐴, f.ar.m 🚜?, f.er.n 🌿?, n.ur.se 🧑‍⚕️?, b.ar.n 🏚️?',
  'vowel-team':
    'r.ai.n 🌧️, s.n.ai.l 🐌, t.r.ai.n 🚆, m.ai.l 📬, p.ai.n.t 🎨, f.ee.t 🦶, t.r.ee 🌳, b.ee 🐝, sh.ee.p 🐑, s.ee.d 🌱, l.ea.f 🍃, b.ea.ch 🏖️, s.ea.l 🦭, p.ea.ch 🍑, b.oa.t ⛵, g.oa.t 🐐, c.oa.t 🧥, s.oa.p 🧼, r.oa.d 🛣️, s.n.ow ❄️, b.ow.l 🥣, l.igh.t 💡, n.igh.t 🌃?, m.oo.n 🌕, b.oo.t 👢, s.p.oo.n 🥄, b.r.oo.m 🧹, b.oo.k 📖, t.oo.th 🦷, h.oo.k 🪝?, p.l.ay 🛝?, h.ay 🌾?',
  diphthong:
    'c.oi.n 🪙, b.oy 👦, t.oy 🧸, oi.l 🛢️, c.l.ou.d ☁️, m.ou.se 🐭, h.ou.se 🏠, ow.l 🦉, c.ow 🐮, c.r.ow.n 👑, c.l.ow.n 🤡, m.ou.th 👄?, s.ou.th 🧭?, s.oy 🫘?',
  cle: 'a.p|p.le 🍎, c.a.n|d.le 🕯️, t.ur|t.le 🐢, b.o.t|t.le 🍼, p.u.z|z.le 🧩, b.ee|t.le 🪲, ea|g.le 🦅, n.ee|d.le 🪡, b.u.b|b.le 🫧, p.ur|p.le 🟣, p.i.ck|le 🥒?, j.u.n|g.le 🌴?',
  'two-syl':
    'r.a.b|b.i.t 🐰, b.a.s|k.e.t 🧺, p.u.m.p|k.i.n 🎃, m.a.g|n.e.t 🧲, s.u.n|s.e.t 🌅, i.n|s.e.c.t 🐞, c.a.c|t.u.s 🌵, l.e.m|o.n 🍋, h.e.l|m.e.t ⛑️, t.u|l.i.p 🌷, r.o|b.o.t 🤖, p.a.n|d.a 🐼, d.r.a.g|o.n 🐉, c.a.m|e.l 🐫, z.e|b.r.a 🦓, k.i.t|t.e.n 🐈?, m.u.f|f.i.n 🧁?, p.i.c|n.i.c 🧺?',
};

function parse(pattern: PatternId, raw: string): Word[] {
  return raw.split(',').map((part) => {
    let [spell, pic] = part.trim().split(/\s+/);
    let clear = true;
    if (pic.endsWith('?')) {
      clear = false;
      pic = pic.slice(0, -1);
    }
    const sylls = spell.split('|');
    const tiles = sylls.flatMap((s) => s.split('.'));
    const word = tiles.join('');
    return {
      word, pic, pattern, tiles, clear,
      syllables: sylls.length > 1 ? sylls.map((s) => s.replace(/\./g, '')) : undefined,
    };
  });
}

export const WORDS: Word[] = (Object.keys(RAW) as PatternId[]).flatMap((p) => parse(p, RAW[p]));

export const wordsFor = (patterns: PatternId[]) => WORDS.filter((w) => patterns.includes(w.pattern));

export const findWord = (word: string) => WORDS.find((w) => w.word === word);

/** Picture for a word anywhere in the bank (or the letter-keyword list). */
export const picFor = (word: string) => findWord(word)?.pic;

export const CVC_PATTERNS: PatternId[] = ['cvc-a', 'cvc-e', 'cvc-i', 'cvc-o', 'cvc-u'];

/** Tiles for building a word: chunks (sh, ai, syllables for -le and two-syllable words) or single letters. */
export function tilesFor(w: Word, chunks: boolean): string[] {
  if (!chunks) return w.word.split('');
  if (w.syllables && (w.pattern === 'two-syl' || w.pattern === 'cle')) return w.syllables;
  return w.tiles;
}

export const VOWELS = ['a', 'e', 'i', 'o', 'u'];
export const CONSONANTS = 'bcdfghjklmnpqrstvwxyz'.split('');

/** Plausible wrong tiles to mix into the tray, shaped like the right ones. */
export function distractorTiles(answer: string[], count: number): string[] {
  const out = new Set<string>();
  const pools: Record<string, string[]> = {
    vowel: VOWELS,
    consonant: 'bcdfghjklmnprstvwz'.split(''),
    digraph: ['sh', 'ch', 'th', 'ck', 'wh'],
    team: ['ai', 'ay', 'ee', 'ea', 'oa', 'ow', 'oo', 'igh', 'oi', 'oy', 'ou'],
    r: ['ar', 'or', 'er', 'ir', 'ur'],
    le: ['le'],
    double: ['ll', 'ss', 'ff', 'zz'],
  };
  const kind = (t: string) =>
    VOWELS.includes(t) ? 'vowel'
      : t.length === 1 ? 'consonant'
        : pools.digraph.includes(t) ? 'digraph'
          : pools.team.includes(t) ? 'team'
            : pools.r.includes(t) ? 'r'
              : pools.double.includes(t) ? 'double' : 'syll';
  const shuffled = [...answer].sort(() => Math.random() - 0.5);
  let guard = 0;
  while (out.size < count && guard++ < 200) {
    const base = shuffled[guard % shuffled.length];
    const k = kind(base);
    let pick: string;
    if (k === 'syll') {
      // For syllable tiles, borrow a syllable from another word.
      const other = WORDS.filter((w) => w.syllables && !answer.includes(w.syllables[0]));
      const w = other[Math.floor(Math.random() * other.length)];
      pick = w.syllables![Math.floor(Math.random() * w.syllables!.length)];
    } else {
      const pool = pools[k];
      pick = pool[Math.floor(Math.random() * pool.length)];
    }
    if (!answer.includes(pick)) out.add(pick);
  }
  return [...out];
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pickN<T>(arr: T[], n: number): T[] {
  return shuffle(arr).slice(0, n);
}
