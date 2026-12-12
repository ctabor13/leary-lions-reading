import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { burst, centerOf, rain, sparkles } from '../lib/confetti';
import { sfx } from '../lib/sound';
import { CHEERS, L } from '../lib/lines';
import { hush, say } from '../lib/speech';
import type { ItemDetail } from '../types';
import { Btn, flyStar, Guide, Lion, Overlay, Pic, StarCount, type Mood } from '../ui/common';

export interface RoundOutcome {
  details: ItemDetail[];
  seconds: number;
}

/** Score keeping shared by every activity. */
export function useRound(total: number) {
  const [index, setIndex] = useState(0);
  const [details, setDetails] = useState<ItemDetail[]>([]);
  const [streak, setStreak] = useState(0);
  const [streakShow, setStreakShow] = useState<string | null>(null);
  const [mood, setMood] = useState<Mood>('idle');
  const started = useRef(Date.now());

  const record = (d: ItemDetail) => {
    setDetails((x) => [...x, d]);
    if (d.correct && d.tries === 1) {
      const s = streak + 1;
      setStreak(s);
      if (s === 3 || s === 5 || s === 8) {
        setStreakShow(s === 3 ? '🔥 3 in a row!' : s === 5 ? '🚀 5 in a row!' : '🌟 8 in a row!');
        setTimeout(() => sfx.sparkle(), 250);
        setTimeout(() => setStreakShow(null), 1700);
      }
    } else setStreak(0);
  };

  return {
    index,
    next: () => setIndex((i) => i + 1),
    done: index >= total,
    details,
    record,
    streakShow,
    mood,
    setMood,
    outcome: (): RoundOutcome => ({ details, seconds: Math.round((Date.now() - started.current) / 1000) }),
  };
}

/** Celebrate a right answer at an element: chime, sparkles, a star that flies to the progress track, and praise. */
export function cheer(el?: Element | null, words?: string[]) {
  sfx.correct();
  const [x, y] = centerOf(el);
  sparkles(x, y, 26);
  flyStar(el, document.getElementById('track-head'), () => sfx.star(1), 120);
  if (words) setTimeout(() => void say(words), 350);
}

export function starsFor(details: ItemDetail[]) {
  if (!details.length) return 1;
  const firstTry = details.filter((d) => d.correct && d.tries === 1).length / details.length;
  if (firstTry >= 0.9) return 3;
  if (firstTry >= 0.65) return 2;
  return 1;
}

/** The frame around every activity: exit, Leo, stars, and a progress track a star rides along. */
export function RoundShell(props: {
  title: string;
  progress: number;
  /** Number of questions in the round (draws a tick for each). */
  steps?: number;
  stars: number;
  onExit: () => void;
  guideText?: string;
  mood: Mood;
  streak?: string | null;
  children: ReactNode;
}) {
  return (
    <>
      <div className="topbar" style={{ paddingTop: 10 }}>
        <Btn color="white" round small icon="🏠" aria-label="Go home" onClick={() => { hush(); props.onExit(); }} />
        <Guide mood={props.mood} text={props.guideText} size={84} />
        <div className="spacer" />
        <StarCount stars={props.stars} />
      </div>
      <div className="progress-row" style={{ paddingRight: 46 }}>
        <div className="track" aria-label="Progress">
          {props.steps && (
            <div className="ticks">
              {Array.from({ length: props.steps - 1 }, (_, i) => <span key={i} />)}
            </div>
          )}
          <div className="fill" style={{ width: `${Math.max(3, props.progress * 100)}%` }}>
            <span className="head" id="track-head">
              <Pic e="⭐" size={44} />
            </span>
          </div>
        </div>
      </div>
      <AnimatePresence>
        {props.streak && (
          <motion.div
            className="streak-pop"
            initial={{ scale: 0.3, y: -40, opacity: 0, x: '-50%' }}
            animate={{ scale: 1, y: 0, opacity: 1, x: '-50%' }}
            exit={{ scale: 0.6, y: -30, opacity: 0, x: '-50%' }}
            transition={{ type: 'spring', stiffness: 500, damping: 16 }}
          >
            <Pic e={props.streak.split(' ')[0]} size={40} /> {props.streak.split(' ').slice(1).join(' ')}
          </motion.div>
        )}
      </AnimatePresence>
      <div className="stage">{props.children}</div>
    </>
  );
}

/** The end-of-round celebration: stars fly in one at a time. */
export function RoundEnd(props: {
  name: string;
  details: ItemDetail[];
  onAgain?: () => void;
  onHome: () => void;
  extra?: ReactNode;
}) {
  const stars = starsFor(props.details);
  const correct = props.details.filter((d) => d.correct && d.tries === 1).length;
  const [shown, setShown] = useState(0);
  const [title] = useState(() => CHEERS[Math.floor(Math.random() * CHEERS.length)]);
  const starRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    sfx.fanfare();
    rain(140);
    void say(L.roundEnd(title, stars));
    const timers = [0, 1, 2].slice(0, stars).map((i) =>
      setTimeout(() => {
        setShown(i + 1);
        sfx.star(i);
        const [x, y] = centerOf(starRefs.current[i]);
        burst(x, y, 40);
      }, 700 + i * 550),
    );
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Overlay>
      <motion.div
        className="win-card"
        initial={{ scale: 0.4, y: 80, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
      >
        <div className="sunburst" />
        <div className="row" style={{ alignItems: 'flex-end', gap: 4 }}>
          <Lion mood="happy" size={104} />
          <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.25, type: 'spring', stiffness: 300, damping: 10 }}>
            <Pic e="🏆" size={110} />
          </motion.span>
        </div>
        <h2>{title}</h2>
        <div className="win-stars">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              ref={(el) => { starRefs.current[i] = el; }}
              className={`win-star ${shown > i ? 'on' : ''}`}
              animate={shown > i ? { scale: [0, 1.5, 1], rotate: [-120, 20, 0] } : {}}
              transition={{ duration: 0.6, ease: 'easeOut' }}
            >
              <Pic e="⭐" size={i === 1 ? 116 : 96} />
            </motion.span>
          ))}
        </div>
        <div className="win-score">
          {correct} out of {props.details.length} right on the first try
        </div>
        {props.extra}
        <div className="row">
          {props.onAgain && (
            <Btn color="leaf" big icon="🔁" onClick={props.onAgain}>
              Again
            </Btn>
          )}
          <Btn color="sky" big icon="🏠" onClick={props.onHome}>
            Home
          </Btn>
        </div>
      </motion.div>
    </Overlay>
  );
}

