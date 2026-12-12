import { useEffect, useMemo, useRef, useState } from 'react';
import { CVC_PATTERNS, distractorTiles, pickN, shuffle, tilesFor, wordsFor, type Word } from '../data/words';
import { sfx } from '../lib/sound';
import { hush, say } from '../lib/speech';
import type { ActivitySpec, WordMode } from '../types';
import { cheer, RoundShell, useRound, type RoundOutcome } from './round';
import { TileBoard, type TileT } from './TileBoard';

export function WordGame(props: { spec: ActivitySpec; stars: number; onExit: () => void; onFinish: (o: RoundOutcome) => void }) {
  const mode: WordMode = props.spec.mode || 'mixed';
  const chunks = props.spec.chunks ?? true;
  const words = useMemo(() => {
    const pats = props.spec.patterns?.length ? props.spec.patterns : CVC_PATTERNS;
    const pool = wordsFor(pats);
    const count = props.spec.count || 6;
    // Picture mode needs pictures that can only mean one word.
    const usable = mode === 'picture' ? pool.filter((w) => w.clear) : pool;
    return pickN(usable.length >= count ? usable : pool, count).map((w, i) => ({
      w,
      mode: (mode === 'mixed' ? (i % 2 ? 'listen' : w.clear ? 'picture' : 'listen') : mode === 'picture' && !w.clear ? 'listen' : mode) as 'picture' | 'listen',
    }));
  }, [props.spec, mode]);

  const round = useRound(words.length);
  const cur = words[round.index];

  useEffect(() => {
    if (round.done) props.onFinish(round.outcome());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.done]);

  if (!cur) return null;
  return (
    <RoundShell
      title="Word Builder"
      progress={round.index / words.length}
      stars={props.stars}
      onExit={props.onExit}
      mood={round.mood}
      streak={round.streakShow}
      guideText={cur.mode === 'picture' ? 'Spell the picture!' : 'Listen and build it!'}
    >
      <BuildOne key={round.index} word={cur.w} mode={cur.mode} chunks={chunks} round={round} first={round.index === 0} />
    </RoundShell>
  );
}

let tid = 0;
const mk = (text: string): TileT => ({ id: 'w' + tid++, text });

function BuildOne(props: { word: Word; mode: 'picture' | 'listen'; chunks: boolean; round: ReturnType<typeof useRound>; first: boolean }) {
  const { word, mode, round } = props;
  const answer = useMemo(() => tilesFor(word, props.chunks), [word, props.chunks]);
  const syllables = props.chunks && !!word.syllables && (word.pattern === 'two-syl' || word.pattern === 'cle');
  const [slots, setSlots] = useState<(TileT | null)[]>(() => answer.map(() => null));
  const [tray, setTray] = useState<(TileT | null)[]>(() =>
    shuffle([...answer, ...distractorTiles(answer, Math.min(3, Math.max(2, 7 - answer.length)))]).map(mk),
  );
  const [locked, setLocked] = useState<boolean[]>(() => answer.map(() => false));
  const [shake, setShake] = useState<number[]>([]);
  const [win, setWin] = useState(false);
  const [tries, setTries] = useState(0);
  const [hints, setHints] = useState(0);
  const [glow, setGlow] = useState<string | undefined>();
  const box = useRef<HTMLDivElement>(null);

  const prompt = () => {
    if (mode === 'listen') return say(props.first ? `Listen. ${word.word}. Build the word ${word.word}.` : `${word.word}. Build ${word.word}.`);
    return say(props.first ? 'What is this? Build the word with the tiles.' : 'Build the word for this picture.');
  };

  useEffect(() => {
    round.setMood('talk');
    const t = setTimeout(() => void prompt(), 300);
    const m = setTimeout(() => round.setMood('idle'), 2200);
    return () => {
      clearTimeout(t);
      clearTimeout(m);
      hush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const check = (next: (TileT | null)[]) => {
    if (next.some((t) => !t)) return;
    const n = tries + 1;
    setTries(n);
    const got = next.map((t) => t!.text);
    if (got.join('') === word.word) {
      setWin(true);
      setLocked(answer.map(() => true));
      round.setMood('happy');
      cheer(box.current);
      setTimeout(() => void say(`${word.word}! You built ${word.word}!`), 300);
      round.record({ item: word.word, answer: got.join(''), correct: true, tries: n });
      setTimeout(() => round.next(), 2600);
      return;
    }
    sfx.wrong();
    round.setMood('oops');
    const bad = got.map((t, i) => (t === answer[i] ? -1 : i)).filter((i) => i >= 0);
    setShake(bad);
    // Right tiles in the right place stay (and turn green); the rest fly back to the tray.
    setTimeout(() => {
      setShake([]);
      const keep = next.map((t, i) => (bad.includes(i) ? null : t));
      setSlots(keep);
      setLocked(keep.map((t) => !!t));
      setTray((tr) => {
        const back = bad.map((i) => next[i]!);
        const out = [...tr];
        for (const b of back) {
          const gap = out.indexOf(null);
          if (gap >= 0) out[gap] = b;
          else out.push(b);
        }
        return out;
      });
      sfx.whoosh();
      if (n >= 3) {
        round.record({ item: word.word, answer: got.join(''), correct: false, tries: n });
        setSlots(answer.map(mk));
        setLocked(answer.map(() => true));
        setWin(true);
        void say(`It's ${word.word}. ${answer.join(', ')}. ${word.word}. Let's keep going!`);
        setTimeout(() => round.next(), 3600);
      } else if (n === 2) {
        // Show the next tile that belongs.
        const firstEmpty = keep.findIndex((t) => !t);
        void say(`Almost! ${mode === 'listen' || hints ? word.word + '.' : ''} Try the shiny tile.`);
        setTimeout(() => {
          setTray((tr) => {
            const g = tr.find((t) => t && t.text === answer[firstEmpty]);
            setGlow(g?.id);
            return tr;
          });
        }, 50);
      } else {
        void say(mode === 'listen' ? `Close! Listen: ${word.word}.` : 'So close! Try again.');
      }
      round.setMood('think');
    }, 600);
  };

  const put = (tileId: string, slot: number | null) => {
    if (win) return;
    const fromTray = tray.findIndex((t) => t?.id === tileId);
    const fromSlot = slots.findIndex((t) => t?.id === tileId);
    const tile = fromTray >= 0 ? tray[fromTray]! : slots[fromSlot]!;
    const nextSlots = [...slots];
    const nextTray = [...tray];
    if (fromSlot >= 0) nextSlots[fromSlot] = null;
    if (fromTray >= 0) nextTray[fromTray] = null;
    if (slot !== null) {
      if (locked[slot]) return;
      const bumped = nextSlots[slot];
      nextSlots[slot] = tile;
      if (bumped) {
        if (fromSlot >= 0) nextSlots[fromSlot] = bumped;
        else nextTray[fromTray] = bumped;
      }
    } else {
      const gap = nextTray.indexOf(null);
      if (gap >= 0) nextTray[gap] = tile;
      else nextTray.push(tile);
    }
    if (tile.id === glow) setGlow(undefined);
    setSlots(nextSlots);
    setTray(nextTray);
    check(nextSlots);
  };

  return (
    <div ref={box} style={{ display: 'flex', flexDirection: 'column', gap: 22, alignItems: 'center' }}>
      {mode === 'picture' ? (
        <div className="prompt-pic emoji" onClick={() => { sfx.tap(); void say(word.word); setHints((h) => Math.min(1, h + 1)); }} role="button" aria-label="Hear the word">
          {word.pic}
        </div>
      ) : (
        <button className="listen-btn emoji" onClick={() => { sfx.tap(); void say(word.word); }} aria-label="Hear the word">
          🔊
        </button>
      )}
      {mode === 'listen' && win && <div className="prompt-pic emoji" style={{ width: 120, height: 120, fontSize: 76 }}>{word.pic}</div>}
      <TileBoard
        slots={slots}
        tray={tray}
        locked={locked}
        shake={shake}
        win={win}
        glowId={glow}
        syllables={syllables}
        disabled={win}
        onDrop={put}
        onTapTray={(id) => {
          const empty = slots.findIndex((t, i) => !t && !locked[i]);
          if (empty >= 0) {
            sfx.snap();
            put(id, empty);
          }
        }}
        onTapSlot={(i) => {
          const t = slots[i];
          if (t && !locked[i]) {
            sfx.whoosh();
            put(t.id, null);
          }
        }}
      />
      <button className="btn white hear-again" onClick={() => { sfx.tap(); void (mode === 'listen' ? say(word.word) : prompt()); }}>
        🔊 Hear it again
      </button>
    </div>
  );
}
