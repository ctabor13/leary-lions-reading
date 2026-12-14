// Every line the game can say. scripts/voice-lines.ts writes them out for scripts/make-voice.py to record.
import { CHAINS, KEYWORDS, rhymeFamilies, SOUND_SKILLS } from './phonics';
import { buildStory, LIBRARY, NAMES } from './stories';
import { CVC_PATTERNS, tilesFor, WORDS, wordsFor } from './words';
import { CHEERS, HALFWAY, L, LAST, LEO_TAPS, letterClip, PRAISE, RETRY, STARTS, storyWord, STREAKS, TICKLES, type Parts } from '../lib/lines';
import { RANKS, STARS_PER_STICKER } from './fun';
import { ANIMAL_WORDS, SURPRISES } from '../world/surpriseData';
import { DEN_ITEMS } from '../world/den';
import { NEIGHBORS, neighborLine } from '../world/neighbors';
import { voiceKey } from '../lib/voiceKey';

export function collectLines() {
  const lines = new Map<string, { text: string; timed: boolean }>();
  const add = (parts: Parts | string, timed = false) => {
    for (const t of Array.isArray(parts) ? parts : [parts]) {
      if (!t.trim()) continue;
      const key = voiceKey(t);
      const had = lines.get(key);
      if (had && had.text !== t) throw new Error(`Two lines share a key: "${t}" and "${had.text}"`);
      lines.set(key, { text: t, timed: timed || !!had?.timed });
    }
  };

  // Every line that takes no input.
  for (const f of Object.values(L)) if (f.length === 0) add((f as () => Parts)());
  add(L.questionsIntro(true));
  add(L.questionsIntro(false));
  for (const n of ['Sound Builder', 'Word Builder', 'Story Builder']) add(L.levelName(n));
  for (const s of SOUND_SKILLS) add(L.skillName(s.kid));
  for (const c of CHEERS) for (const n of [1, 2, 3]) add(L.roundEnd(c, n));
  for (const pool of [PRAISE, RETRY, STARTS, HALFWAY, LAST, TICKLES, Object.values(STREAKS)]) for (const t of pool) add(t);
  for (let n = 1; n <= STARS_PER_STICKER; n++) add(L.starsToSticker(n));
  for (const r of RANKS) add(L.rankUp(r.name));
  for (const p of ['sounds', 'words', 'stories', 'den'] as const) add(L.arrive(p));
  for (const s of SURPRISES) add(L.found(s.a, s.word, s.letter));
  for (const it of DEN_ITEMS) add(L.bought(it.a, it.name));
  add(L.worldBits());
  for (const t of LEO_TAPS) add([t]);
  add(L.signTap());
  add(L.journey());
  for (const n of NEIGHBORS) add(neighborLine(n));
  for (const v of Object.values(ANIMAL_WORDS)) add(L.animal(v.a, v.word, v.letter));
  add(L.buildAlmost(null));
  add(L.buildClose(null));

  // Letters
  for (const l of 'abcdefghijklmnopqrstuvwxyz') {
    add(letterClip(l));
    add(L.findLetter(l));
    add(L.findPartner(l));
    add(L.thatsLetter(l));
    const kw = KEYWORDS[l];
    const where = kw.pos === 'last' ? 'last' : 'first';
    add(L.firstSoundOfKeyword(kw.word, where));
    add(L.keywordPraise(kw.word, where, l));
  }

  // Words
  const fams = rhymeFamilies();
  const allWords = new Set<string>([...WORDS.map((w) => w.word), ...Object.values(fams).flat().map((w) => w.word)]);
  for (const c of CHAINS) for (const w of c.words) allWords.add(w.replace(/\./g, ''));
  for (const w of allWords) add(L.word(w));

  for (const w of WORDS) {
    if (w.tiles.length === w.word.length) {
      for (const which of ['first', 'last'] as const) {
        const l = which === 'first' ? w.word[0] : w.word[w.word.length - 1];
        add(L.edgeSound(w.word, which));
        add(L.edgePraise(w.word, which, l));
      }
    }
    add(L.buildListenFirst(w.word));
    add(L.buildListen(w.word));
    add(L.built(w.word));
    add(L.buildReveal(w.word, tilesFor(w, true)));
    add(L.buildReveal(w.word, tilesFor(w, false)));
    add(L.buildAlmost(w.word));
    add(L.buildClose(w.word));
  }
  for (const w of wordsFor(CVC_PATTERNS)) {
    add(L.middleSound(w.word));
    add(L.middlePraise(w.word, w.word[1]));
  }

  // Rhymes
  for (const fam of Object.values(fams)) {
    for (const a of fam) {
      add(L.rhymeWith(a.word));
      for (const b of fam) if (a !== b) add(L.rhymePraise(a.word, b.word));
    }
  }

  // Word chains
  for (const c of CHAINS) {
    for (let i = 1; i < c.words.length; i++) {
      const from = c.words[i - 1].replace(/\./g, '');
      const to = c.words[i].replace(/\./g, '');
      add(L.chainIntro(from, to));
      add(L.chainNext(from, to));
      add(L.chainWrong(to, true));
      add(L.chainWrong(to, false));
      add(L.chainRight(to));
      add(L.chainReveal(to));
    }
  }

  // Stories, for every name and animal a child can pick.
  for (const n of NAMES) add(L.name(n.name));
  for (const s of LIBRARY) {
    for (const h of s.heroes) {
      add(L.heroWord(h.word));
      for (const n of NAMES) {
        add(L.building(n.name, h.word));
        const b = buildStory(s, n.name, h);
        add(L.title(b.title));
        for (const p of b.pages) {
          add(p.text, true);
          for (const tok of p.text.split(/\s+/)) add(storyWord(tok));
        }
        for (const q of b.questions) {
          add(L.question(q.q, q.choices));
          add(L.storyWrong(q.choices[q.answer]));
        }
      }
    }
  }

  return lines;
}
