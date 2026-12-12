import { describe, expect, it } from 'vitest';
import { CHAINS, makeSoundItems, rhymeFamilies, SOUND_SKILLS } from './phonics';
import { PATTERNS, WORDS, wordsFor } from './words';

describe('word bank', () => {
  it('has enough clear-picture words for every pattern', () => {
    for (const p of PATTERNS) expect(wordsFor([p.id]).filter((w) => w.clear).length, p.id).toBeGreaterThanOrEqual(6);
  });
  it('has no duplicate words', () => {
    const seen = new Set<string>();
    for (const w of WORDS) {
      expect(seen.has(w.word), w.word).toBe(false);
      seen.add(w.word);
    }
  });
  it('never shows the same clear picture for two words', () => {
    const byPic = new Map<string, string>();
    for (const w of WORDS.filter((x) => x.clear)) {
      expect(byPic.get(w.pic), `${w.word} and ${byPic.get(w.pic)} share ${w.pic}`).toBeUndefined();
      byPic.set(w.pic, w.word);
    }
  });
});

describe('word chains', () => {
  it('change exactly one tile per step', () => {
    for (const c of CHAINS) {
      for (let i = 1; i < c.words.length; i++) {
        const a = c.words[i - 1].split('.');
        const b = c.words[i].split('.');
        expect(a.length, `${c.label}: ${c.words[i - 1]} -> ${c.words[i]}`).toBe(b.length);
        expect(a.filter((t, j) => t !== b[j]).length, `${c.label}: ${c.words[i - 1]} -> ${c.words[i]}`).toBe(1);
      }
    }
  });
});

describe('sound items', () => {
  it('makes items for every skill with the right answer among the choices', () => {
    for (const s of SOUND_SKILLS) {
      const items = makeSoundItems(s.id, { count: 8 });
      expect(items.length, s.id).toBeGreaterThan(0);
      for (const it of items) {
        if (it.kind === 'choice') {
          expect(it.answer).toBeGreaterThanOrEqual(0);
          expect(it.choices[it.answer]).toBeTruthy();
          expect(new Set(it.choices.map((c) => c.label)).size).toBe(it.choices.length);
        }
      }
    }
  });
  it('rhyme items have exactly one rhyming choice', () => {
    const fams = rhymeFamilies();
    const famOf = (w: string) => Object.keys(fams).find((k) => fams[k].some((x) => x.word === w));
    for (let n = 0; n < 30; n++) {
      for (const it of makeSoundItems('rhyme', { count: 5 })) {
        if (it.kind !== 'choice') continue;
        const target = famOf(it.item);
        const rhymers = it.choices.filter((c) => famOf(c.label) === target);
        expect(rhymers.length).toBe(1);
      }
    }
  });
});

describe('voice recordings', () => {
  it('cover every line a round can say', async () => {
    const { collectLines } = await import('./voiceLines');
    const { L } = await import('../lib/lines');
    const { voiceKey } = await import('../lib/voiceKey');
    const recorded = collectLines();
    const check = (parts: string[]) => {
      for (const p of parts) expect(recorded.has(voiceKey(p)), `not recorded: "${p}"`).toBe(true);
    };
    for (let n = 0; n < 20; n++) {
      for (const s of SOUND_SKILLS) {
        for (const it of makeSoundItems(s.id, { count: 10, letterCase: 'match' })) {
          if (it.kind === 'choice') {
            check(it.prompt);
            check(it.praise);
            it.choices.forEach((c) => check([c.say]));
          } else {
            const from = it.from.join('');
            const to = it.to.join('');
            check([...L.chainIntro(from, to), ...L.chainNext(from, to), ...L.chainWrong(to, true), ...L.chainRight(to), ...L.chainReveal(to)]);
          }
        }
      }
    }
  });
});
