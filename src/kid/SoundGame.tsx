import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { makeSoundItems, soundSkill, type ChainItem, type ChoiceItem } from '../data/phonics';
import { distractorTiles, shuffle } from '../data/words';
import { sfx } from '../lib/sound';
import { L, tileParts } from '../lib/lines';
import { hush, preload, say, sayAll } from '../lib/speech';
import type { ActivitySpec, SoundSkill } from '../types';
import { Pic } from '../ui/common';
import { cheer, RoundShell, useRound, type RoundOutcome } from './round';
import { TileBoard, type TileT } from './TileBoard';

export function SoundGame(props: { spec: ActivitySpec; stars: number; onExit: () => void; onFinish: (o: RoundOutcome) => void }) {
  const skill = props.spec.skill as SoundSkill;
  const items = useMemo(
    () =>
      makeSoundItems(skill, {
        count: props.spec.count || (skill === 'chains' ? 8 : 8),
        letterCase: props.spec.letterCase,
        letters: props.spec.letters,
        patterns: props.spec.patterns,
      }),
    [props.spec, skill],
  );
  const round = useRound(items.length);
  const info = soundSkill(skill);
  const item = items[round.index];

  useEffect(() => {
    if (round.done) props.onFinish(round.outcome());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.done]);

  if (!item) return null;

  return (
    <RoundShell
      title={info?.kid ?? ''}
      progress={round.details.length / items.length}
      steps={items.length}
      stars={props.stars}
      onExit={props.onExit}
      mood={round.mood}
      streak={round.streakShow}
      guideText={item.kind === 'chain' ? 'Change one letter!' : item.display}
    >
      {item.kind === 'choice' ? (
        <ChoiceRound key={round.index} item={item} round={round} />
      ) : (
        <ChainRound key={round.index} item={item} round={round} first={round.index === 0} />
      )}
    </RoundShell>
  );
}

type Round = ReturnType<typeof useRound>;

function ChoiceRound({ item, round }: { item: ChoiceItem; round: Round }) {
  const [tries, setTries] = useState(0);
  const [wrong, setWrong] = useState<number[]>([]);
  const [right, setRight] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [reading, setReading] = useState(-1);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const busy = right || reveal;

  const speakPrompt = () => {
    if (item.readChoices) {
      void sayAll([...item.prompt, ...item.choices.map((c) => c.say)], 300, (i) => setReading(i < 0 ? -1 : i - item.prompt.length));
    } else void say(item.prompt);
  };

  useEffect(() => {
    round.setMood('talk');
    preload(item.praise, [...L.thisOne(), item.choices[item.answer].say], L.oops());
    const t = setTimeout(speakPrompt, 300);
    const m = setTimeout(() => round.setMood('idle'), 2200);
    return () => {
      clearTimeout(t);
      clearTimeout(m);
      hush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = (i: number) => {
    if (busy) return;
    setReading(-1);
    const n = tries + 1;
    setTries(n);
    if (i === item.answer) {
      setRight(true);
      round.setMood('happy');
      cheer(refs.current[i], item.praise);
      round.record({ item: item.item, answer: item.choices[i].label, correct: true, tries: n });
      setTimeout(() => round.next(), 2300);
    } else {
      sfx.wrong();
      round.setMood('oops');
      setWrong((w) => [...w, i]);
      if (n >= 2) {
        setReveal(true);
        round.record({ item: item.item, answer: item.choices[i].label, correct: false, tries: n });
        void say([...L.thisOne(), item.choices[item.answer].say]);
        setTimeout(() => round.next(), 2800);
      } else {
        void say(item.readChoices ? [...L.notQuiteTryAgain(), ...item.prompt] : L.oops());
        setTimeout(() => round.setMood('think'), 700);
      }
    }
  };

  const replay = () => {
    sfx.tap();
    speakPrompt();
  };

  return (
    <>
      {(item.pic || item.showLetter) && (
        <motion.div
          className="prompt-pic"
          onClick={replay}
          role="button"
          aria-label="Hear it again"
          initial={{ scale: 0.2, rotate: -25, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 15 }}
          whileTap={{ scale: 0.92 }}
        >
          {item.pic ? <Pic e={item.pic} size={vh(17, 74, 132)} className="float" /> : <span className="prompt-letter">{item.showLetter}</span>}
        </motion.div>
      )}
      {!item.pic && !item.showLetter && (
        <motion.button className="listen-btn" onClick={replay} aria-label="Hear it again" whileTap={{ scale: 0.9 }}>
          <Pic e="🔊" size={vh(12, 60, 96)} />
        </motion.button>
      )}
      <div className="choices">
        {item.choices.map((c, i) => {
          const cls = right && i === item.answer ? 'right' : reveal && i === item.answer ? 'reveal' : wrong.includes(i) ? (reveal ? 'dim' : 'wrong') : busy ? 'dim' : '';
          return (
            <motion.button
              key={i + c.label}
              ref={(el) => { refs.current[i] = el; }}
              className={`choice ${cls} ${reading === i ? 'reading' : ''}`}
              onClick={() => pick(i)}
              initial={{ y: 60, scale: 0.6, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.15 + i * 0.08 }}
              whileHover={busy ? undefined : { y: -6, rotate: i % 2 ? 1.5 : -1.5 }}
              whileTap={busy ? undefined : { scale: 0.9 }}
            >
              {item.readChoices ? (
                <>
                  <Pic e={c.pic ?? ''} size={vh(11, 56, 88)} />
                  <span className="label">{c.label}</span>
                </>
              ) : (
                <>
                  <span className="letter">{c.label}</span>
                  {c.pic && <Pic e={c.pic} size={36} />}
                </>
              )}
              {cls === 'right' && <Mark ok />}
              {cls === 'wrong' && <Mark />}
            </motion.button>
          );
        })}
      </div>
      <button className="btn white hear-again" onClick={replay}>
        <Pic e="🔊" size={26} /> Hear it again
      </button>
    </>
  );
}

/** A check or a cross that pops onto a card. */
export function Mark({ ok }: { ok?: boolean }) {
  return (
    <motion.span className="badge" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 600, damping: 12 }}>
      <Pic e={ok ? '✅' : '❌'} size={46} />
    </motion.span>
  );
}

/** A size that follows the screen height (Chromebook screens are short). */
export function vh(pct: number, min: number, max: number) {
  return Math.round(Math.max(min, Math.min(max, (innerHeight * pct) / 100)));
}

let tid = 0;
const mk = (text: string): TileT => ({ id: 't' + tid++, text });

function ChainRound({ item, round, first }: { item: ChainItem; round: Round; first: boolean }) {
  const [slots, setSlots] = useState<TileT[]>(() => item.from.map(mk));
  const [tray, setTray] = useState<(TileT | null)[]>(() => {
    const need = item.to.find((t, i) => t !== item.from[i])!;
    return shuffle([need, ...distractorTiles([need, ...item.from], 3)]).map(mk);
  });
  const [selected, setSelected] = useState<string | undefined>();
  const [tries, setTries] = useState(0);
  const [shake, setShake] = useState<number[]>([]);
  const [win, setWin] = useState(false);
  const [glow, setGlow] = useState<string | undefined>();
  const box = useRef<HTMLDivElement>(null);
  const from = item.from.join('');
  const to = item.to.join('');

  const prompt = () => say(first ? L.chainIntro(from, to) : L.chainNext(from, to));

  useEffect(() => {
    round.setMood('talk');
    const t = setTimeout(prompt, 300);
    const m = setTimeout(() => round.setMood('idle'), 2500);
    return () => {
      clearTimeout(t);
      clearTimeout(m);
      hush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const place = (tileId: string, slot: number | null) => {
    if (slot === null || win) return;
    const tile = tray.find((t) => t?.id === tileId);
    if (!tile) return; // tiles already in the word can't be moved around
    const next = slots.map((s, i) => (i === slot ? tile : s));
    setSlots(next);
    setSelected(undefined);
    const word = next.map((t) => t.text).join('');
    const n = tries + 1;
    setTries(n);
    if (word === to) {
      setTray((tr) => tr.map((t) => (t?.id === tileId ? null : t)));
      setWin(true);
      round.setMood('happy');
      cheer(box.current, L.chainRight(to));
      round.record({ item: `${from}→${to}`, answer: word, correct: true, tries: n });
      setTimeout(() => round.next(), 2200);
    } else {
      sfx.wrong();
      round.setMood('oops');
      setShake([slot]);
      setTimeout(() => {
        setShake([]);
        setSlots(item.from.map((t, i) => slots[i] ?? mk(t)));
        if (n >= 2) {
          const need = item.to.find((t, i) => t !== item.from[i]);
          setGlow(tray.find((t) => t?.text === need)?.id);
          void say(L.chainWrong(to, true));
        } else void say(L.chainWrong(to, false));
        round.setMood('think');
      }, 600);
      if (n >= 3) {
        round.record({ item: `${from}→${to}`, answer: word, correct: false, tries: n });
        setTimeout(() => {
          setSlots(item.to.map(mk));
          setWin(true);
          void say(L.chainReveal(to));
          setTimeout(() => round.next(), 2400);
        }, 700);
      }
    }
  };

  return (
    <div ref={box} style={{ display: 'flex', flexDirection: 'column', gap: 26, alignItems: 'center' }}>
      <div className="prompt-text">
        {from} ➜ <b>{to}</b>
      </div>
      <TileBoard
        slots={slots}
        tray={tray}
        win={win}
        shake={shake}
        glowId={glow}
        selectedId={selected}
        disabled={win}
        onDrop={place}
        onTapTray={(id) => {
          sfx.pick();
          setSelected(id === selected ? undefined : id);
          if (id !== selected) void say(L.chainTapSlot());
        }}
        onTapSlot={(i) => {
          if (selected) {
            sfx.snap();
            place(selected, i);
          } else void say(tileParts(slots[i].text));
        }}
      />
      <button className="btn white hear-again" onClick={() => { sfx.tap(); void prompt(); }}>
        <Pic e="🔊" size={26} /> Hear it again
      </button>
    </div>
  );
}
