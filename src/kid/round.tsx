import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MASCOT } from '../config';
import { burst, centerOf, rain, sparkles } from '../lib/confetti';
import { sfx } from '../lib/sound';
import { hush, say } from '../lib/speech';
import type { ItemDetail } from '../types';
import { Btn, Guide, Overlay, StarCount, type Mood } from '../ui/common';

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

/** Celebrate a right answer at an element. */
export function cheer(el?: Element | null, words?: string) {
  sfx.correct();
  const [x, y] = centerOf(el);
  sparkles(x, y, 22);
  if (words) setTimeout(() => void say(words), 350);
}

export function starsFor(details: ItemDetail[]) {
  if (!details.length) return 1;
  const firstTry = details.filter((d) => d.correct && d.tries === 1).length / details.length;
  if (firstTry >= 0.9) return 3;
  if (firstTry >= 0.65) return 2;
  return 1;
}

/** The frame around every activity: exit, progress, stars, and Leo. */
export function RoundShell(props: {
  title: string;
  progress: number;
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
        <Btn color="white" round small aria-label="Go home" onClick={() => { hush(); props.onExit(); }}>
          🏠
        </Btn>
        <Guide mood={props.mood} text={props.guideText} size={78} />
        <div className="spacer" />
        <StarCount stars={props.stars} />
      </div>
      <div className="progress-row">
        <div className="progress" aria-label="Progress">
          <div style={{ width: `${Math.max(4, props.progress * 100)}%` }} />
        </div>
      </div>
      {props.streak && <div className="streak">{props.streak}</div>}
      <div className="stage">{props.children}</div>
    </>
  );
}

const CHEERS = ['Roar-some!', 'Amazing!', 'You did it!', 'Super star!', 'Way to go!', 'Fantastic!'];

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
    void say(`${title} ${props.name}, you earned ${stars} ${stars === 1 ? 'star' : 'stars'}!`);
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
      <div className="win-card">
        <Guide mood="happy" size={110} />
        <h2>{title}</h2>
        <div className="win-stars">
          {[0, 1, 2].map((i) => (
            <span key={i} ref={(el) => { starRefs.current[i] = el; }} className={`win-star emoji ${shown > i ? 'on' : ''}`}>
              ⭐
            </span>
          ))}
        </div>
        <div className="win-score">
          {correct} out of {props.details.length} right on the first try
        </div>
        {props.extra}
        <div className="row">
          {props.onAgain && (
            <Btn color="leaf" big onClick={props.onAgain}>
              🔁 Again
            </Btn>
          )}
          <Btn color="sky" big onClick={props.onHome}>
            🏠 Home
          </Btn>
        </div>
      </div>
    </Overlay>
  );
}

export const guideName = MASCOT;
