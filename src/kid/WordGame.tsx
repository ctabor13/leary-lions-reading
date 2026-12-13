import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CVC_PATTERNS, distractorTiles, pickN, shuffle, tilesFor, wordsFor, type Word } from '../data/words';
import { sfx } from '../lib/sound';
import { L } from '../lib/lines';
import { hush, preload, say } from '../lib/speech';
import type { ActivitySpec, WordMode } from '../types';
import { Pic } from '../ui/common';
import { RoundShell, sayThen, useRound, type RoundOutcome } from './round';
import { vh } from './SoundGame';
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
      progress={round.details.length / words.length}
      steps={words.length}
      stars={props.stars}
      onExit={props.onExit}
      mood={round.mood}
      streak={round.streakShow}
      golden={round.isGolden}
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

  const prompt = (lead: string[] = []) => {
    if (mode === 'listen') return say([...lead, ...(props.first ? L.buildListenFirst(word.word) : L.buildListen(word.word))]);
    return say([...lead, ...(props.first ? L.buildPictureFirst() : L.buildPicture())]);
  };

  useEffect(() => {
    round.setMood('talk');
    preload(L.built(word.word), L.word(word.word), L.buildAlmost(word.word), L.buildClose(word.word));
    const lead = round.lead();
    const t = setTimeout(() => void prompt(lead), 300);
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
      void round.win(box.current, { item: word.word, answer: got.join(''), correct: true, tries: n }, L.built(word.word)).then(round.next);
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
        void sayThen(L.buildReveal(word.word, answer), 3000).then(round.next);
      } else if (n === 2) {
        // Show the next tile that belongs.
        const firstEmpty = keep.findIndex((t) => !t);
        void say(L.buildAlmost(mode === 'listen' || hints ? word.word : null));
        setTimeout(() => {
          setTray((tr) => {
            const g = tr.find((t) => t && t.text === answer[firstEmpty]);
            setGlow(g?.id);
            return tr;
          });
        }, 50);
      } else {
        void say(L.buildClose(mode === 'listen' ? word.word : null));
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
        <motion.div
          className="prompt-pic"
          onClick={() => { sfx.tap(); void say(L.word(word.word)); setHints((h) => Math.min(1, h + 1)); }}
          role="button"
          aria-label="Hear the word"
          initial={{ scale: 0.2, rotate: -25, opacity: 0 }}
          animate={win ? { scale: [1, 1.18, 1], rotate: [0, -6, 6, 0], opacity: 1 } : { scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 15 }}
          whileTap={{ scale: 0.92 }}
        >
          <Pic e={word.pic} size={vh(17, 74, 132)} className="float" />
        </motion.div>
      ) : win ? (
        <motion.div className="prompt-pic" initial={{ scale: 0, rotate: 30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 12 }}>
          <Pic e={word.pic} size={vh(17, 74, 132)} />
        </motion.div>
      ) : (
        <motion.button className="listen-btn" onClick={() => { sfx.tap(); void say(L.word(word.word)); }} aria-label="Hear the word" whileTap={{ scale: 0.9 }} initial={{ scale: 0 }} animate={{ scale: 1 }}>
          <Pic e="🔊" size={vh(12, 60, 96)} />
        </motion.button>
      )}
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
      <button className="btn white hear-again" onClick={() => { sfx.tap(); void (mode === 'listen' ? say(L.word(word.word)) : prompt()); }}>
        <Pic e="🔊" size={26} /> Hear it again
      </button>
    </div>
  );
}
