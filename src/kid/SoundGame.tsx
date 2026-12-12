import { useEffect, useMemo, useRef, useState } from 'react';
import { makeSoundItems, soundSkill, type ChainItem, type ChoiceItem } from '../data/phonics';
import { distractorTiles, shuffle } from '../data/words';
import { sfx } from '../lib/sound';
import { hush, letterName, say, sayAll } from '../lib/speech';
import type { ActivitySpec, SoundSkill } from '../types';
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
      progress={round.index / items.length}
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
      void sayAll([item.prompt, ...item.choices.map((c) => c.say ?? c.label)], 300, (i) => setReading(i - 1));
    } else void say(item.prompt);
  };

  useEffect(() => {
    round.setMood('talk');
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
        const c = item.choices[item.answer];
        void say(`This one! ${c.say ?? (c.label.length === 1 ? letterName(c.label) : c.label)}.`);
        setTimeout(() => round.next(), 2800);
      } else {
        void say(item.readChoices ? `Not quite. Try again! ${item.prompt}` : 'Oops! Try again.');
        setTimeout(() => round.setMood('think'), 700);
      }
    }
  };

  return (
    <>
      {item.pic && (
        <div className="prompt-pic emoji" onClick={() => { sfx.tap(); speakPrompt(); }} role="button" aria-label="Hear it again">
          {item.pic}
        </div>
      )}
      {item.showLetter && (
        <div className="prompt-pic" onClick={() => { sfx.tap(); speakPrompt(); }} role="button">
          <span className="prompt-letter">{item.showLetter}</span>
        </div>
      )}
      {!item.pic && !item.showLetter && (
        <button className="listen-btn emoji" onClick={() => { sfx.tap(); speakPrompt(); }} aria-label="Hear it again">
          🔊
        </button>
      )}
      <div className="choices">
        {item.choices.map((c, i) => {
          const cls = right && i === item.answer ? 'right' : reveal && i === item.answer ? 'reveal' : wrong.includes(i) ? (reveal ? 'dim' : 'wrong') : busy ? 'dim' : '';
          return (
            <button
              key={i + c.label}
              ref={(el) => { refs.current[i] = el; }}
              className={`choice ${cls} ${reading === i ? 'reading' : ''}`}
              onClick={() => pick(i)}
            >
              {item.readChoices ? (
                <>
                  <span className="pic emoji">{c.pic}</span>
                  <span className="label">{c.label}</span>
                </>
              ) : (
                <>
                  <span className="letter">{c.label}</span>
                  {c.pic && <span className="small-pic emoji">{c.pic}</span>}
                </>
              )}
            </button>
          );
        })}
      </div>
      <button className="btn white hear-again" onClick={() => { sfx.tap(); speakPrompt(); }}>
        🔊 Hear it again
      </button>
    </>
  );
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

  const prompt = () => say(first ? `This says ${from}. Change ${from} to ${to}. Drag a new letter on top of one letter.` : `Now change ${from} to ${to}.`);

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
      cheer(box.current, `Yes! ${to}!`);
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
          void say(`That says ${word}. We want ${to}. Try the shiny one!`);
        } else void say(`That says ${word}. We want ${to}. Try again!`);
        round.setMood('think');
      }, 600);
      if (n >= 3) {
        round.record({ item: `${from}→${to}`, answer: word, correct: false, tries: n });
        setTimeout(() => {
          setSlots(item.to.map(mk));
          setWin(true);
          void say(`It's ${to}. Let's keep going!`);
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
          if (id !== selected) void say('Now tap the letter to change.');
        }}
        onTapSlot={(i) => {
          if (selected) {
            sfx.snap();
            place(selected, i);
          } else void say(slots[i].text.length === 1 ? letterName(slots[i].text) : slots[i].text);
        }}
      />
      <button className="btn white hear-again" onClick={() => { sfx.tap(); void prompt(); }}>
        🔊 Hear it again
      </button>
    </div>
  );
}
