import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { burst, centerOf, rain, sparkles } from '../lib/confetti';
import { sfx } from '../lib/sound';
import { CHEERS, L, STREAKS } from '../lib/lines';
import { hush, say } from '../lib/speech';
import type { ItemDetail } from '../types';
import { rankFor, STARS_PER_STICKER, stickerCount, stickerOrder } from '../data/fun';
import { Btn, flyStar, Guide, Lion, Overlay, Pic, popPics, StarCount, vh, type Mood } from '../ui/common';

export interface RoundOutcome {
  details: ItemDetail[];
  seconds: number;
}

/** Score keeping shared by every activity, plus the fun around it: streaks, callouts and one golden question. */
export function useRound(total: number) {
  const [index, setIndex] = useState(0);
  const [details, setDetails] = useState<ItemDetail[]>([]);
  const [streakShow, setStreakShow] = useState<string | null>(null);
  const [mood, setMood] = useState<Mood>('idle');
  const streak = useRef(0);
  const started = useRef(Date.now());
  // One question per round (never the first or last) is golden: extra celebration if they get it first try.
  const [golden] = useState(() => (total >= 4 ? 1 + Math.floor(Math.random() * (total - 2)) : -1));

  const record = (d: ItemDetail) => {
    setDetails((x) => [...x, d]);
    if (d.correct && d.tries === 1) {
      const s = ++streak.current;
      if (STREAKS[s]) {
        setStreakShow(s === 3 ? '🔥 3 in a row!' : s === 5 ? '🚀 5 in a row!' : '🌟 8 in a row!');
        setTimeout(() => sfx.sparkle(), 250);
        setTimeout(() => setStreakShow(null), 1900);
      }
    } else streak.current = 0;
    return streak.current;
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
    isGolden: index === golden,
    /** A right answer: record it, then celebrate with a streak callout or fresh praise, then the item's own words. */
    win(el: Element | null | undefined, d: ItemDetail, words: string[] = []): Promise<void> {
      const s = record(d);
      const gold = index === golden && d.tries === 1;
      const lead = gold ? L.goldenWin() : STREAKS[s] ? L.streak(s) : L.praise();
      setMood('happy');
      return cheer(el, [...lead, ...words], s, gold);
    },
    /** Said before a question's prompt the first time: a start, golden, halfway or last-one callout. */
    lead(): string[] {
      if (index === 0) return L.start();
      if (index === golden) return L.golden();
      if (index === total - 1 && total > 2) return L.last();
      if (index === Math.floor(total / 2) && total >= 6) return L.halfway();
      return [];
    },
    outcome: (): RoundOutcome => ({ details, seconds: Math.round((Date.now() - started.current) / 1000) }),
  };
}

const POPS = ['🎉', '💖', '🌟', '🎈', '🍭', '🌈'];

/** Celebrate a right answer at an element: a chime that climbs with the streak, one of several effects, a star
 *  flying to the progress track, and Leo's words. */
export function cheer(el?: Element | null, words?: string[], streak = 0, golden = false): Promise<void> {
  sfx.correct(streak);
  const [x, y] = centerOf(el);
  if (golden) {
    sfx.fanfare();
    popPics(x, y, ['🪙', '🪙', '⭐', '🪙', '💎', '🪙', '⭐', '🪙'], 14);
    burst(x, y, 90);
    [0, 160, 320].forEach((d) => flyStar(el, document.getElementById('track-head'), () => sfx.star(2), d));
  } else {
    const style = Math.floor(Math.random() * 4);
    if (style === 0) sparkles(x, y, 30);
    else if (style === 1) burst(x, y, 45);
    else if (style === 2) popPics(x, y, [POPS[Math.floor(Math.random() * POPS.length)]], 7);
    else {
      sparkles(x, y, 18);
      popPics(x, y, ['⭐', '✨'], 5);
    }
    flyStar(el, document.getElementById('track-head'), () => sfx.star(1), 120);
  }
  const spoken = words?.length ? new Promise<void>((r) => setTimeout(() => void say(words).then(r), 350)) : Promise.resolve();
  // Resolves when Leo has finished (and the celebration has had time to play), so the next question waits for him.
  return Promise.all([spoken, wait(golden ? 2600 : 1700)]).then(() => wait(450));
}

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Say something, then wait a moment (so a question doesn't vanish while Leo is still talking). */
export const sayThen = (line: string[], minMs = 1500) => Promise.all([say(line), wait(minMs)]).then(() => wait(450));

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
  golden?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      {props.golden && <div className="golden-glow" />}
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
      <div className="stage">
        {props.golden && (
          <motion.span className="golden-tag" initial={{ scale: 0, rotate: -10 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 12 }}>
            <Pic e="🌟" size={30} /> Golden question!
          </motion.span>
        )}
        {props.children}
      </div>
    </>
  );
}

/** The end-of-round celebration: stars fly in one at a time, then a present (a new sticker) or how many stars
 *  until the next one, then a rank-up if they've grown. */
export function RoundEnd(props: {
  name: string;
  details: ItemDetail[];
  studentId: string;
  /** Total stars after this round. */
  totalStars: number;
  onAgain?: () => void;
  onHome: () => void;
  extra?: ReactNode;
}) {
  const stars = starsFor(props.details);
  const correct = props.details.filter((d) => d.correct && d.tries === 1).length;
  const [shown, setShown] = useState(0);
  const [title] = useState(() => CHEERS[Math.floor(Math.random() * CHEERS.length)]);
  const starRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const before = props.totalStars - stars;
  const order = stickerOrder(props.studentId);
  const newStickers = order.slice(stickerCount(before), stickerCount(props.totalStars));
  const toNext = STARS_PER_STICKER - (props.totalStars % STARS_PER_STICKER);
  const rankBefore = rankFor(before);
  const rankNow = rankFor(props.totalStars);
  const rankedUp = rankNow.name !== rankBefore.name;
  const [phase, setPhase] = useState<'stars' | 'gift' | 'opened' | 'rank' | 'done'>('stars');
  const giftRef = useRef<HTMLButtonElement>(null);

  const afterGift = () => {
    if (rankedUp) {
      setPhase('rank');
      sfx.fanfare();
      rain(180);
      void say(L.rankUp(rankNow.name));
    } else setPhase('done');
  };

  useEffect(() => {
    sfx.fanfare();
    rain(140);
    const timers = [0, 1, 2].slice(0, stars).map((i) =>
      setTimeout(() => {
        setShown(i + 1);
        sfx.star(i);
        const [x, y] = centerOf(starRefs.current[i]);
        burst(x, y, 40);
      }, 700 + i * 550),
    );
    void say(L.roundEnd(title, stars)).then(() => {
      if (newStickers.length) {
        setPhase('gift');
        void say(L.giftReady());
      } else {
        void say(L.starsToSticker(toNext)).then(afterGift);
      }
    });
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase !== 'gift') return;
    const t = setInterval(() => sfx.rattle(), 1400);
    return () => clearInterval(t);
  }, [phase]);

  const openGift = () => {
    if (phase !== 'gift') return;
    sfx.pop();
    const [x, y] = centerOf(giftRef.current);
    burst(x, y, 120);
    popPics(x, y, ['✨', '🌟', '💖'], 10);
    setPhase('opened');
    void say(L.newSticker()).then(() => setTimeout(afterGift, 400));
  };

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
          <Lion mood="happy" size={vh(13, 64, 104)} />
          <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.25, type: 'spring', stiffness: 300, damping: 10 }}>
            <Pic e="🏆" size={vh(14, 66, 110)} />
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
              <Pic e="⭐" size={i === 1 ? vh(14, 66, 116) : vh(12, 56, 96)} />
            </motion.span>
          ))}
        </div>
        <div className="win-score">
          {correct} out of {props.details.length} right on the first try
        </div>
        <div className="reward">
          {phase === 'gift' && (
            <motion.button
              ref={giftRef}
              className="gift"
              onClick={openGift}
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: [0, -8, 8, -8, 0] }}
              transition={{ scale: { type: 'spring', stiffness: 400, damping: 12 }, rotate: { repeat: Infinity, duration: 1.4, repeatDelay: 0.2 } }}
              whileHover={{ scale: 1.08 }}
              aria-label="Open your present"
            >
              <Pic e="🎁" size={vh(14, 70, 110)} />
              <span className="gift-hint">Tap me!</span>
            </motion.button>
          )}
          {(phase === 'opened' || ((phase === 'rank' || phase === 'done') && newStickers.length > 0)) && (
            <div className="row" style={{ alignItems: 'center' }}>
              {newStickers.map((st, i) => (
                <motion.span
                  key={st}
                  className="sticker-new"
                  initial={{ scale: 0, rotate: -180, y: 40 }}
                  animate={{ scale: 1, rotate: 0, y: 0 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 11, delay: i * 0.15 }}
                >
                  <Pic e={st} size={vh(13, 66, 104)} />
                </motion.span>
              ))}
              <span className="reward-text">New sticker!</span>
            </div>
          )}
          {!newStickers.length && phase !== 'rank' && (
            <div className="next-sticker">
              <span className="sticker-mystery"><Pic e={order[stickerCount(props.totalStars)] ?? '🎁'} size={48} /></span>
              <div>
                <div className="reward-text" style={{ fontSize: 20 }}>{toNext} more {toNext === 1 ? 'star' : 'stars'} to your next sticker!</div>
                <div className="rank-bar" style={{ width: 220, height: 14 }}>
                  <div style={{ width: `${((STARS_PER_STICKER - toNext) / STARS_PER_STICKER) * 100}%` }} />
                </div>
              </div>
            </div>
          )}
          {phase === 'rank' && (
            <motion.div className="rank-up" initial={{ scale: 0, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 12 }}>
              <Pic e={rankNow.pic} size={vh(11, 56, 84)} className="float" />
              <div>
                <div className="reward-text">Level up!</div>
                <div style={{ fontSize: 26, fontWeight: 700 }}>You're a {rankNow.name}!</div>
              </div>
            </motion.div>
          )}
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

