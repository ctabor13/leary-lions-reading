// Items for the Sound Builder (phonemic awareness and letter knowledge).
import type { LetterCase, PatternId, SoundSkill } from '../types';
import { CVC_PATTERNS, VOWELS, WORDS, pickN, shuffle, wordsFor, type Word } from './words';

export const SOUND_SKILLS: { id: SoundSkill; label: string; kid: string; icon: string; blurb: string }[] = [
  { id: 'letter-names', label: 'Letter names', kid: 'Letter Names', icon: '🔤', blurb: 'Hear a letter name, tap the letter.' },
  { id: 'letter-sounds', label: 'Letter sounds', kid: 'Letter Sounds', icon: '👂', blurb: 'Hear a word, tap the letter for its first sound.' },
  { id: 'first-sound', label: 'Beginning sounds', kid: 'First Sound', icon: '⬅️', blurb: 'Which letter makes the first sound?' },
  { id: 'middle-sound', label: 'Middle sounds', kid: 'Middle Sound', icon: '⏺️', blurb: 'Which vowel is in the middle?' },
  { id: 'last-sound', label: 'Ending sounds', kid: 'Last Sound', icon: '➡️', blurb: 'Which letter makes the last sound?' },
  { id: 'rhyme', label: 'Rhyming', kid: 'Rhyme Time', icon: '🎵', blurb: 'Find the picture that rhymes.' },
  { id: 'chains', label: 'Word chains', kid: 'Word Chains', icon: '🔗', blurb: 'Change one letter to make a new word: cat → can → man.' },
];

export const soundSkill = (id: string) => SOUND_SKILLS.find((s) => s.id === id);

/** A keyword picture for each letter's sound (first sound, except x). */
export const KEYWORDS: Record<string, { word: string; pic: string; pos?: 'last' }> = {
  a: { word: 'apple', pic: '🍎' }, b: { word: 'banana', pic: '🍌' }, c: { word: 'cat', pic: '🐱' },
  d: { word: 'dog', pic: '🐶' }, e: { word: 'egg', pic: '🥚' }, f: { word: 'fish', pic: '🐟' },
  g: { word: 'goat', pic: '🐐' }, h: { word: 'hat', pic: '🎩' }, i: { word: 'insect', pic: '🐞' },
  j: { word: 'juice', pic: '🧃' }, k: { word: 'kite', pic: '🪁' }, l: { word: 'lion', pic: '🦁' },
  m: { word: 'monkey', pic: '🐒' }, n: { word: 'nest', pic: '🪺' }, o: { word: 'octopus', pic: '🐙' },
  p: { word: 'pig', pic: '🐷' }, q: { word: 'queen', pic: '👸' }, r: { word: 'rabbit', pic: '🐰' },
  s: { word: 'sun', pic: '☀️' }, t: { word: 'tiger', pic: '🐯' }, u: { word: 'umbrella', pic: '☂️' },
  v: { word: 'violin', pic: '🎻' }, w: { word: 'watermelon', pic: '🍉' }, x: { word: 'box', pic: '📦', pos: 'last' },
  y: { word: 'yo-yo', pic: '🪀' }, z: { word: 'zebra', pic: '🦓' },
};

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');

/** One multiple-choice question in the Sound Builder. */
export interface ChoiceItem {
  kind: 'choice';
  /** What the guide says. */
  prompt: string;
  /** Short text shown on screen. */
  display: string;
  /** A picture shown with the prompt (and the word it stands for). */
  pic?: string;
  picWord?: string;
  /** Big letter shown with the prompt (letter matching). */
  showLetter?: string;
  choices: { label: string; pic?: string; say?: string }[];
  answer: number;
  /** What gets recorded as the item. */
  item: string;
  /** Said after a right answer. */
  praise?: string;
  /** Choices are pictures (rhyme), so read each one aloud. */
  readChoices?: boolean;
}

export interface ChainItem {
  kind: 'chain';
  from: string[];
  to: string[];
  item: string;
}

export type SoundItem = ChoiceItem | ChainItem;

const cased = (l: string, c: LetterCase | undefined, side: 'prompt' | 'choice') => {
  if (c === 'upper') return l.toUpperCase();
  if (c === 'match') return side === 'prompt' ? l.toUpperCase() : l.toLowerCase();
  return l.toLowerCase();
};

function letterPool(letters?: string) {
  const set = [...new Set((letters || '').toLowerCase().replace(/[^a-z]/g, '').split(''))];
  return set.length >= 2 ? set : ALPHABET;
}

function choicesWith(answer: string, pool: string[], n: number): { list: string[]; index: number } {
  const others = pickN(pool.filter((x) => x !== answer), n - 1);
  const list = shuffle([answer, ...others]);
  return { list, index: list.indexOf(answer) };
}

// Simple single-letter first/last sounds only (no digraphs, no silent letters).
const SIMPLE = (w: Word) => w.tiles.length === w.word.length;

const article = (w: string) => w;

export function makeSoundItems(
  skill: SoundSkill,
  opts: { count?: number; letterCase?: LetterCase; letters?: string; patterns?: PatternId[] },
): SoundItem[] {
  const count = opts.count || 8;
  const pool = letterPool(opts.letters);
  const items: SoundItem[] = [];

  if (skill === 'letter-names') {
    const targets = Array.from({ length: count }, (_, i) => shuffle(pool)[i % pool.length]);
    for (const l of shuffle(targets)) {
      const { list, index } = choicesWith(l, pool.length >= 4 ? pool : ALPHABET, 4);
      const match = opts.letterCase === 'match';
      items.push({
        kind: 'choice',
        prompt: match ? `Find the little letter that goes with big ${l.toUpperCase()}.` : `Find the letter ${l.toUpperCase()}.`,
        display: match ? 'Find its partner!' : 'Find the letter!',
        showLetter: match ? l.toUpperCase() : undefined,
        choices: list.map((x) => ({ label: cased(x, opts.letterCase, 'choice'), say: `${x.toUpperCase()}` })),
        answer: index,
        item: l,
        praise: `Yes! That's ${l.toUpperCase()}.`,
      });
    }
  }

  if (skill === 'letter-sounds') {
    const targets = shuffle(pool).slice(0, count);
    while (targets.length < count) targets.push(pool[Math.floor(Math.random() * pool.length)]);
    for (const l of targets) {
      const kw = KEYWORDS[l];
      const { list, index } = choicesWith(l, pool.length >= 4 ? pool : ALPHABET, 4);
      const where = kw.pos === 'last' ? 'last' : 'first';
      items.push({
        kind: 'choice',
        prompt: `${kw.word}. Which letter makes the ${where} sound in ${kw.word}?`,
        display: `The ${where} sound in…`,
        pic: kw.pic,
        picWord: kw.word,
        choices: list.map((x) => ({ label: cased(x, opts.letterCase, 'choice') })),
        answer: index,
        item: l,
        praise: `Yes! ${kw.word} ${where === 'first' ? 'starts' : 'ends'} with ${l.toUpperCase()}.`,
      });
    }
  }

  const bank = () => {
    const pats = opts.patterns?.length ? opts.patterns : CVC_PATTERNS;
    let words = wordsFor(pats).filter((w) => w.clear && SIMPLE(w));
    if (words.length < 6) words = wordsFor(CVC_PATTERNS).filter((w) => w.clear);
    return words;
  };

  if (skill === 'first-sound' || skill === 'last-sound') {
    const first = skill === 'first-sound';
    const words = pickN(bank(), count);
    for (const w of words) {
      const l = first ? w.word[0] : w.word[w.word.length - 1];
      const { list, index } = choicesWith(l, 'bcdfghjklmnprstvwxyz'.split('').concat(first ? VOWELS : []), 3);
      items.push({
        kind: 'choice',
        prompt: `${w.word}. What is the ${first ? 'first' : 'last'} sound in ${article(w.word)}?`,
        display: first ? 'First sound?' : 'Last sound?',
        pic: w.pic,
        picWord: w.word,
        choices: list.map((x) => ({ label: cased(x, opts.letterCase, 'choice') })),
        answer: index,
        item: w.word,
        praise: `Yes! ${w.word} ${first ? 'starts' : 'ends'} with ${l.toUpperCase()}.`,
      });
    }
  }

  if (skill === 'middle-sound') {
    const words = pickN(wordsFor(CVC_PATTERNS).filter((w) => w.clear), count);
    for (const w of words) {
      const v = w.word[1];
      const { list, index } = choicesWith(v, VOWELS, 3);
      items.push({
        kind: 'choice',
        prompt: `${w.word}. What sound is in the middle of ${w.word}?`,
        display: 'Middle sound?',
        pic: w.pic,
        picWord: w.word,
        choices: list.map((x) => ({ label: cased(x, opts.letterCase, 'choice'), pic: KEYWORDS[x].pic })),
        answer: index,
        item: w.word,
        praise: `Yes! ${w.word} has ${v.toUpperCase()} in the middle.`,
      });
    }
  }

  if (skill === 'rhyme') {
    const fams = rhymeFamilies();
    const famKeys = Object.keys(fams).filter((k) => fams[k].length >= 2);
    for (let i = 0; i < count; i++) {
      const key = famKeys[Math.floor(Math.random() * famKeys.length)];
      const [target, match] = pickN(fams[key], 2);
      const others = pickN(
        famKeys.filter((k) => k !== key).map((k) => pickN(fams[k], 1)[0]),
        2,
      );
      const list = shuffle([match, ...others]);
      items.push({
        kind: 'choice',
        prompt: `Which one rhymes with ${target.word}?`,
        display: `What rhymes with ${target.word}?`,
        pic: target.pic,
        picWord: target.word,
        choices: list.map((w) => ({ label: w.word, pic: w.pic, say: w.word })),
        answer: list.indexOf(match),
        item: target.word,
        praise: `Yes! ${target.word}, ${match.word}. They rhyme!`,
        readChoices: true,
      });
    }
  }

  if (skill === 'chains') {
    // With no word types picked, chains stay with short-vowel CVC words.
    const pats = opts.patterns?.length ? opts.patterns : CVC_PATTERNS;
    const sets = CHAINS.filter((c) => pats.includes(c.pattern) || (c.pattern === 'cvc-a' && pats.some((p) => CVC_PATTERNS.includes(p))));
    const chain = (sets.length ? pickN(sets, 1)[0] : CHAINS[0]).words.map((w) => w.split('.'));
    const steps = Math.min(count, chain.length - 1);
    for (let i = 0; i < steps; i++) items.push({ kind: 'chain', from: chain[i], to: chain[i + 1], item: chain[i + 1].join('') });
  }

  return items;
}

/** Rhyme families from the word bank: words with the same ending after the first vowel, and a clear picture. */
export function rhymeFamilies(): Record<string, Word[]> {
  const fams: Record<string, Word[]> = {};
  for (const w of WORDS) {
    if (!w.clear || w.syllables) continue;
    const m = w.word.match(/[aeiou].*$/);
    if (!m) continue;
    let rime = m[0];
    // Group spellings that sound the same.
    if (rime === 'ee' || rime === 'ea') rime = 'ee';
    (fams[rime] ??= []).push(w);
  }
  // Extra rhymes that make better families.
  const extra: [string, string, string][] = [
    ['og', 'frog', '🐸'], ['ee', 'three', '3️⃣'], ['ar', 'guitar', '🎸'], ['ine', 'pine', '🌲'], ['ail', 'nail', '💅'],
    ['ed', 'sled', '🛷'], ['ake', 'lake', '🏞️'], ['ock', 'clock', '🕰️'],
  ];
  for (const [rime, word, pic] of extra) {
    if (fams[rime] && !fams[rime].some((w) => w.word === word)) {
      fams[rime].push({ word, pic, pattern: 'cvc-a', tiles: word.split(''), clear: true });
    }
  }
  return fams;
}

/** Word chains: each step changes exactly one tile. */
export const CHAINS: { pattern: PatternId; label: string; words: string[] }[] = [
  { pattern: 'cvc-a', label: 'Short vowels 1', words: ['c.a.t', 'c.a.n', 'm.a.n', 'm.a.p', 'm.o.p', 't.o.p', 't.i.p', 't.i.n', 'p.i.n', 'p.i.g', 'b.i.g'] },
  { pattern: 'cvc-a', label: 'Short vowels 2', words: ['s.u.n', 'b.u.n', 'b.u.g', 'b.i.g', 'b.a.g', 'b.a.t', 'h.a.t', 'h.o.t', 'p.o.t', 'p.e.t', 'n.e.t'] },
  { pattern: 'cvc-a', label: 'Short vowels 3', words: ['d.o.g', 'd.i.g', 'w.i.g', 'w.i.n', 'p.i.n', 'p.a.n', 'f.a.n', 'f.u.n', 'r.u.n', 'r.u.g', 'h.u.g'] },
  { pattern: 'cvc-a', label: 'Short vowels 4', words: ['h.e.n', 'p.e.n', 't.e.n', 't.a.n', 't.a.p', 'c.a.p', 'c.u.p', 'p.u.p', 'p.o.p', 'h.o.p', 'h.i.p'] },
  { pattern: 'cvc-a', label: 'Short vowels 5', words: ['b.e.d', 'r.e.d', 'r.i.d', 'l.i.d', 'l.i.t', 's.i.t', 's.a.t', 'm.a.t', 'm.a.d', 'm.u.d', 'b.u.d', 'b.u.s'] },
  { pattern: 'digraph', label: 'Digraphs', words: ['sh.i.p', 'sh.o.p', 'ch.o.p', 'ch.i.p', 'ch.i.n', 'th.i.n', 'th.i.ck', 's.i.ck', 's.o.ck', 'r.o.ck', 'l.o.ck'] },
  { pattern: 'digraph', label: 'Digraphs 2', words: ['f.i.sh', 'd.i.sh', 'd.a.sh', 'c.a.sh', 'm.a.sh', 'm.a.th', 'p.a.th', 'b.a.th', 'b.a.ck', 's.a.ck', 's.o.ck'] },
  { pattern: 'cvce', label: 'Silent e', words: ['c.a.k.e', 'b.a.k.e', 'b.i.k.e', 'l.i.k.e', 'l.i.m.e', 't.i.m.e', 't.a.m.e', 's.a.m.e', 'g.a.m.e', 'g.a.v.e', 'c.a.v.e'] },
  { pattern: 'vowel-team', label: 'Vowel teams', words: ['r.ai.n', 'r.ai.l', 't.ai.l', 'm.ai.l', 'm.ai.d', 'p.ai.d', 'p.ai.l', 's.ai.l', 's.ea.l', 's.ea.t', 'h.ea.t'] },
  { pattern: 'vowel-team', label: 'Vowel teams 2', words: ['b.oa.t', 'g.oa.t', 'c.oa.t', 'c.oa.l', 'g.oa.l', 'g.oa.d', 'r.oa.d', 'l.oa.d', 'l.oa.f'] },
  { pattern: 'r-ctrl', label: 'Bossy r', words: ['c.ar.t', 'p.ar.t', 'p.ar.k', 'b.ar.k', 'b.ar.n', 'b.or.n', 'c.or.n', 'h.or.n', 'h.or.se'] },
];
