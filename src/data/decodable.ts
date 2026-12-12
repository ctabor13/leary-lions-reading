// Checks a teacher's story: which words fit the chosen patterns, which are sight words, and which don't fit yet.
import type { PatternId } from '../types';
import { SIGHT_WORDS } from './stories';
import { WORDS } from './words';

const C = '(?:[bcdfghjklmnpqrstvwxyz])';
const DIG = '(?:sh|ch|th|wh|ph|ck|ng|nk|tch)';
const ONSET = `(?:${DIG}|${C}{1,3}|qu)?`;
const CODA = `(?:${DIG}|${C}{1,3}|ll|ss|ff|zz)?`;
const SUFFIX = '(?:s|es|ed|ing)?';

const RULES: { id: PatternId; re: RegExp }[] = [
  { id: 'cvce', re: new RegExp(`^${ONSET}[aeiou]${C}e${'(?:s|d)?'}$`) },
  { id: 'r-ctrl', re: new RegExp(`^${ONSET}(?:ar|or|er|ir|ur|ore)${CODA}e?${SUFFIX}$`) },
  { id: 'vowel-team', re: new RegExp(`^${ONSET}(?:ai|ay|ee|ea|oa|ow|oe|igh|ie|oo|ue|ew)${CODA}${SUFFIX}$`) },
  { id: 'diphthong', re: new RegExp(`^${ONSET}(?:oi|oy|ou|ow|au|aw)${CODA}e?${SUFFIX}$`) },
  { id: 'cle', re: /^[a-z]+[bcdfgkptz]le[s]?$/ },
];

const isCvc = (w: string) => new RegExp(`^${ONSET}[aeiou]${CODA}${SUFFIX}$`).test(w);

export type WordKind = PatternId | 'sight' | 'cvc' | 'name' | 'other';

export function classifyWord(raw: string, names: string[] = []): WordKind {
  const w = raw.toLowerCase().replace(/[^a-z']/g, '').replace(/'s$/, '');
  if (!w) return 'other';
  if (names.map((n) => n.toLowerCase()).includes(w)) return 'name';
  const known = WORDS.find((x) => x.word === w || x.word + 's' === w);
  if (known) return known.pattern.startsWith('cvc-') ? 'cvc' : known.pattern;
  if (SIGHT_WORDS.includes(w)) return 'sight';
  if (isCvc(w)) {
    // A CVC word with a two-letter onset or coda is a blend/digraph word.
    const onset = w.match(/^[^aeiou]*/)![0];
    const coda = w.replace(/^[^aeiou]*[aeiou]/, '').replace(/(s|es|ed|ing)$/, '');
    if (/^(sh|ch|th|wh|ph)$/.test(onset) || /(sh|ch|th|ck|tch|ng)$/.test(coda)) return 'digraph';
    if (onset.length > 1 || (coda.length > 1 && !/^(ll|ss|ff|zz|ck)$/.test(coda))) return 'blend';
    return 'cvc';
  }
  for (const r of RULES) if (r.re.test(w)) return r.id;
  if (/^[a-z]+[aeiou][a-z]*[aeiou][a-z]*$/.test(w) && w.length >= 5) return 'two-syl';
  return 'other';
}

/** Does a word fit what the teacher picked (patterns learned so far, plus sight words and names)? */
export function fits(kind: WordKind, patterns: PatternId[]): boolean {
  if (kind === 'sight' || kind === 'name') return true;
  if (kind === 'other') return false;
  if (kind === 'cvc') return true; // short vowels are the base everything builds on
  if (!patterns.length) return true;
  return patterns.includes(kind);
}

export function checkText(text: string, patterns: PatternId[], names: string[] = []) {
  const words = text.split(/(\s+)/);
  return words.map((token) => {
    if (!token.trim()) return { token, ok: true, kind: 'space' as const };
    const kind = classifyWord(token, names);
    return { token, ok: fits(kind, patterns), kind };
  });
}
