import { motion } from 'motion/react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { MASCOT } from '../config';
import { ART } from '../data/art';
import { L } from '../lib/lines';
import { sfx } from '../lib/sound';
import { say } from '../lib/speech';

export type Mood = 'idle' | 'happy' | 'oops' | 'think' | 'talk';

// ---------- 3D pictures ----------

const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
const codeOf = (g: string) => [...g].filter((c) => c !== '️').map((c) => c.codePointAt(0)!.toString(16)).join('-');
export const artUrl = (g: string) => `art/${codeOf(g)}.webp`;

/** An emoji drawn as glossy 3D art (Fluent 3D emoji), falling back to the font emoji if there's no image. */
export function Pic({ e, size = 96, className = '', style }: { e: string; size?: number; className?: string; style?: React.CSSProperties }) {
  const parts = [...seg.segment(e)].map((s) => s.segment).filter((g) => g.trim());
  return (
    <span className={`pic3d ${className}`} style={style}>
      {parts.map((g, i) =>
        ART.has(codeOf(g)) ? (
          <img key={i} src={artUrl(g)} width={size} height={size} alt="" draggable={false} />
        ) : (
          <span key={i} className="emoji" style={{ fontSize: size * 0.86 }}>
            {g}
          </span>
        ),
      )}
    </span>
  );
}

// ---------- Leo ----------

/** Leo, the lion cub guide: blinks, twitches an ear, cheers, frets, thinks and talks. */
export function Lion({ mood = 'idle', size = 140 }: { mood?: Mood; size?: number }) {
  const id = useId().replace(/:/g, '');
  const petals = Array.from({ length: 16 }, (_, i) => (i / 16) * 360);
  const happy = mood === 'happy';
  const open = happy || mood === 'talk';
  return (
    <svg className={`lion ${mood}`} width={size} height={size} viewBox="0 0 160 160" aria-label={`${MASCOT} the lion`}>
      <defs>
        <radialGradient id={`mane${id}`} cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#ffb347" />
          <stop offset="70%" stopColor="#f08a24" />
          <stop offset="100%" stopColor="#d8661a" />
        </radialGradient>
        <radialGradient id={`face${id}`} cx="45%" cy="38%" r="65%">
          <stop offset="0%" stopColor="#ffe6a8" />
          <stop offset="75%" stopColor="#ffcf73" />
          <stop offset="100%" stopColor="#f6b85a" />
        </radialGradient>
        <radialGradient id={`muz${id}`} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#fffaf0" />
          <stop offset="100%" stopColor="#ffe9c4" />
        </radialGradient>
      </defs>
      <ellipse className="lion-shadow" cx="80" cy="152" rx="44" ry="6" fill="rgba(120,60,0,0.18)" />
      <g className="bob">
        <g className="mane">
          <circle cx="80" cy="78" r="56" fill={`url(#mane${id})`} />
          {petals.map((a, i) => (
            <ellipse key={i} cx="80" cy="26" rx="15" ry="20" fill={i % 2 ? '#f39a2e' : '#e8781c'} transform={`rotate(${a} 80 78)`} />
          ))}
          <path d="M66 22 q6 -14 12 -2 q6 -14 12 0 q-12 8 -24 2z" fill="#e8781c" />
        </g>
        <g className="ear-l">
          <circle cx="44" cy="42" r="14" fill="#ffcf73" />
          <circle cx="44" cy="42" r="8" fill="#f7a6a0" />
        </g>
        <g className="ear-r">
          <circle cx="116" cy="42" r="14" fill="#ffcf73" />
          <circle cx="116" cy="42" r="8" fill="#f7a6a0" />
        </g>
        <circle cx="80" cy="82" r="40" fill={`url(#face${id})`} />
        <circle cx="56" cy="96" r="7" fill="#ff8f7a" opacity="0.4" />
        <circle cx="104" cy="96" r="7" fill="#ff8f7a" opacity="0.4" />

        {/* brows */}
        {mood === 'oops' && (
          <>
            <path d="M56 64 q8 -6 14 0" stroke="#8a4a1d" strokeWidth="3" fill="none" strokeLinecap="round" transform="rotate(12 63 62)" />
            <path d="M90 64 q8 -6 14 0" stroke="#8a4a1d" strokeWidth="3" fill="none" strokeLinecap="round" transform="rotate(-12 97 62)" />
          </>
        )}
        {mood === 'think' && (
          <>
            <path d="M56 62 q8 -4 14 0" stroke="#8a4a1d" strokeWidth="3" fill="none" strokeLinecap="round" />
            <path d="M90 58 q8 -8 15 -2" stroke="#8a4a1d" strokeWidth="3" fill="none" strokeLinecap="round" />
          </>
        )}

        {/* eyes */}
        {happy ? (
          <>
            <path d="M56 78 q7 -10 14 0" stroke="#3b2314" strokeWidth="4.5" fill="none" strokeLinecap="round" />
            <path d="M90 78 q7 -10 14 0" stroke="#3b2314" strokeWidth="4.5" fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <g className="eye">
              <ellipse cx="63" cy="77" rx="7" ry={mood === 'oops' ? 6.5 : 8.5} fill="#3b2314" />
              <circle cx={mood === 'think' ? 66 : 65.5} cy="73.5" r="2.8" fill="#fff" />
              <circle cx="61" cy="80" r="1.3" fill="#fff" opacity="0.8" />
            </g>
            <g className="eye">
              <ellipse cx="97" cy="77" rx="7" ry={mood === 'oops' ? 6.5 : 8.5} fill="#3b2314" />
              <circle cx={mood === 'think' ? 100 : 99.5} cy="73.5" r="2.8" fill="#fff" />
              <circle cx="95" cy="80" r="1.3" fill="#fff" opacity="0.8" />
            </g>
          </>
        )}

        {/* muzzle, nose, mouth */}
        <ellipse cx="71" cy="101" rx="13" ry="10" fill={`url(#muz${id})`} />
        <ellipse cx="89" cy="101" rx="13" ry="10" fill={`url(#muz${id})`} />
        <g fill="#c98a54">
          <circle cx="66" cy="100" r="1.3" />
          <circle cx="71" cy="104" r="1.3" />
          <circle cx="89" cy="104" r="1.3" />
          <circle cx="94" cy="100" r="1.3" />
        </g>
        <path d="M72 90 q8 -4 16 0 q-1 7 -8 9 q-7 -2 -8 -9z" fill="#6e3414" />
        <ellipse cx="77" cy="91.5" rx="3" ry="1.4" fill="#fff" opacity="0.55" />
        {open ? (
          <g className="mouth-open">
            <path d="M68 104 q12 18 24 0 z" fill="#8f2a1c" />
            <path d="M73 110 q7 8 14 0 q-7 -4 -14 0z" fill="#ff7f8a" />
          </g>
        ) : mood === 'oops' ? (
          <ellipse cx="80" cy="109" rx="4" ry="3.5" fill="#8f2a1c" />
        ) : (
          <path d="M80 99 v4 M80 103 q-6 6 -10 1 M80 103 q6 6 10 1" stroke="#6e3414" strokeWidth="2.8" fill="none" strokeLinecap="round" />
        )}
      </g>
      {happy && (
        <g className="sparkle-ring">
          {[
            [18, 30],
            [140, 26],
            [150, 96],
            [10, 100],
          ].map(([x, y], i) => (
            <path
              key={i}
              d={`M${x} ${y - 8} L${x + 2.5} ${y - 2.5} L${x + 8} ${y} L${x + 2.5} ${y + 2.5} L${x} ${y + 8} L${x - 2.5} ${y + 2.5} L${x - 8} ${y} L${x - 2.5} ${y - 2.5}z`}
              fill="#ffd93d"
              style={{ animationDelay: `${i * 0.12}s` }}
            />
          ))}
        </g>
      )}
    </svg>
  );
}

const TRICKS = ['trick-spin', 'trick-hop', 'trick-wiggle', 'trick-flip'];

/** The lion with a speech bubble. Tap Leo and he does a trick; now and then he does one on his own. */
export function Guide({ text, mood = 'idle', size = 120 }: { text?: ReactNode; mood?: Mood; size?: number }) {
  const [trick, setTrick] = useState('');
  const [laugh, setLaugh] = useState(false);
  const busy = useRef(false);
  const doTrick = (t = TRICKS[Math.floor(Math.random() * TRICKS.length)]) => {
    if (busy.current) return;
    busy.current = true;
    setTrick(t);
    setTimeout(() => {
      setTrick('');
      busy.current = false;
    }, 900);
  };
  useEffect(() => {
    if (mood !== 'idle') return;
    const t = setTimeout(() => doTrick(), 9000 + Math.random() * 9000);
    return () => clearTimeout(t);
  }, [mood, trick]);
  return (
    <div className="guide">
      <span
        className={`leo-tap ${trick}`}
        role="button"
        aria-label="Leo"
        onClick={() => {
          sfx.boing();
          setLaugh(true);
          setTimeout(() => setLaugh(false), 1200);
          doTrick();
          void say(L.tickle());
        }}
      >
        <Lion mood={laugh ? 'happy' : mood} size={size} />
      </span>
      {text && (
        <motion.div
          className="bubble"
          key={typeof text === 'string' ? text : undefined}
          initial={{ scale: 0.5, opacity: 0, x: -20 }}
          animate={{ scale: 1, opacity: 1, x: 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 22 }}
        >
          {text}
        </motion.div>
      )}
    </div>
  );
}

// ---------- The savanna ----------

function Acacia({ x, y, s, c }: { x: number; y: number; s: number; c: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={c}>
      <path d="M-4 0 L-2 -60 Q-14 -78 -30 -84 L-27 -88 Q-10 -82 0 -68 Q8 -84 26 -92 L28 -88 Q12 -78 3 -60 L5 0z" />
      <ellipse cx="-20" cy="-92" rx="44" ry="13" />
      <ellipse cx="22" cy="-98" rx="48" ry="14" />
      <ellipse cx="0" cy="-104" rx="36" ry="11" />
    </g>
  );
}

/** The illustrated savanna every kid screen sits in. */
export function World({ children, glass }: { children: ReactNode; glass?: boolean }) {
  // Over the 3D world, activities sit on frosted glass instead of the drawn savanna.
  if (glass)
    return (
      <div className="world glass-world">
        <div className="world-inner">{children}</div>
      </div>
    );
  return (
    <div className="world">
      <svg className="scene" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice" aria-hidden>
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffd98f" />
            <stop offset="45%" stopColor="#ffe6b0" />
            <stop offset="100%" stopColor="#ffd29a" />
          </linearGradient>
          <radialGradient id="sunglow">
            <stop offset="0%" stopColor="#fffbe0" />
            <stop offset="35%" stopColor="#ffe680" />
            <stop offset="100%" stopColor="#ffe680" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e6b94f" />
            <stop offset="100%" stopColor="#d49a36" />
          </linearGradient>
        </defs>
        <rect width="1440" height="900" fill="url(#sky)" />
        <g className="sun" transform="translate(1180 160)">
          <g className="rays">
            {Array.from({ length: 18 }, (_, i) => (
              <path key={i} d="M-14 -120 L14 -120 L0 -250z" fill="#fff1b8" opacity="0.55" transform={`rotate(${i * 20})`} />
            ))}
          </g>
          <circle r="170" fill="url(#sunglow)" />
          <circle r="78" fill="#ffe27a" />
          <circle r="62" fill="#fff0a8" />
        </g>
        <g className="birds" fill="none" stroke="#8a5a2b" strokeWidth="3" strokeLinecap="round">
          <path d="M0 0 q8 -8 16 0 q8 -8 16 0" />
          <path d="M40 22 q6 -6 12 0 q6 -6 12 0" />
          <path d="M-30 30 q6 -6 12 0 q6 -6 12 0" />
        </g>
        <path d="M0 560 L140 470 L260 520 L420 430 L560 510 L700 450 L860 520 L1000 440 L1160 500 L1300 450 L1440 500 V900 H0z" fill="#f2c48d" opacity="0.7" />
        <path d="M0 620 C 240 560 420 590 640 610 S 1080 560 1440 600 V900 H0z" fill="#efb866" />
        <Acacia x={180} y={640} s={1.1} c="#b07a33" />
        <Acacia x={1290} y={630} s={0.9} c="#b07a33" />
        <Acacia x={980} y={660} s={0.55} c="#c08a40" />
        <path d="M0 700 C 300 650 560 690 820 700 S 1200 660 1440 690 V900 H0z" fill="url(#grass)" />
        <path d="M0 790 C 360 760 700 780 1000 790 S 1300 770 1440 780 V900 H0z" fill="#c98a2e" />
        {Array.from({ length: 22 }, (_, i) => {
          const x = 30 + i * 66 + (i % 3) * 9;
          const y = 760 + (i % 4) * 22;
          return <path key={i} className="tuft" d={`M${x} ${y} q-6 -26 -14 -34 M${x} ${y} q2 -30 0 -42 M${x} ${y} q8 -24 16 -32`} stroke="#a87424" strokeWidth="4" fill="none" strokeLinecap="round" style={{ animationDelay: `${(i % 5) * 0.4}s` }} />;
        })}
      </svg>
      <Wanderers />
      <div className="world-inner">{children}</div>
    </div>
  );
}

const WALKERS = ['🦒', '🐘', '🦓', '🦏', '🐆', '🦛', '🐪', '🦬'];

/** Now and then an animal strolls across the far savanna. Tap it and it hops. */
function Wanderers() {
  const [walker, setWalker] = useState<{ e: string; id: number; dir: 1 | -1; dur: number } | null>(null);
  const [hop, setHop] = useState(0);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const next = (first = false) => {
      t = setTimeout(() => {
        const dur = 22 + Math.random() * 12;
        setWalker({ e: WALKERS[Math.floor(Math.random() * WALKERS.length)], id: Date.now(), dir: Math.random() < 0.5 ? 1 : -1, dur });
        t = setTimeout(() => {
          setWalker(null);
          next();
        }, dur * 1000);
      }, first ? 3000 : 8000 + Math.random() * 14000);
    };
    next(true);
    return () => clearTimeout(t);
  }, []);
  if (!walker) return null;
  return (
    <div
      key={walker.id}
      className="walker"
      style={{ animationDuration: `${walker.dur}s`, animationName: walker.dir === 1 ? 'walk-right' : 'walk-left' }}
      onClick={() => {
        sfx.boing();
        setHop((h) => h + 1);
      }}
    >
      <span key={hop} className={hop ? 'walker-hop' : ''} style={{ display: 'inline-block', transform: walker.dir === 1 ? 'scaleX(-1)' : undefined }}>
        <span className="walker-step">
          <Pic e={walker.e} size={58} />
        </span>
      </span>
    </div>
  );
}

// ---------- Avatars, ranks, stars ----------

export const AVATARS = ['🦁', '🐯', '🐻', '🐼', '🐨', '🐰', '🦊', '🐸', '🐵', '🦄', '🐶', '🐱', '🐧', '🦉', '🐢', '🐙', '🦒', '🦓', '🐘', '🦋'];

const AV_BG = ['#ffe08a', '#ffc4a8', '#c9f0d6', '#cfe6ff', '#e6d9ff', '#ffd1e3', '#d7f5b8', '#fff1a8'];

export function Avatar({ pic, size, className = '' }: { pic: string; size?: 'xl'; className?: string }) {
  const bg = AV_BG[(AVATARS.indexOf(pic) + AV_BG.length) % AV_BG.length];
  return (
    <span className={`avatar ${size ?? ''} ${className}`} style={{ ['--bg' as string]: bg }}>
      <Pic e={pic} size={size === 'xl' ? 96 : 46} />
    </span>
  );
}

export { RANKS, rankFor } from '../data/fun';

/** The star counter. Its star is the target that flying stars land on (id "star-target"). */
export function StarCount({ stars }: { stars: number }) {
  const [shown, setShown] = useState(stars);
  const [bump, setBump] = useState(0);
  const prev = useRef(stars);
  useEffect(() => {
    if (stars === prev.current) return;
    const from = prev.current;
    prev.current = stars;
    // Count up one at a time, with a little pop each step.
    const steps = Math.min(Math.abs(stars - from), 12);
    let i = 0;
    const t = setInterval(() => {
      i++;
      setShown(Math.round(from + ((stars - from) * i) / steps));
      setBump((b) => b + 1);
      if (i >= steps) clearInterval(t);
    }, 90);
    return () => clearInterval(t);
  }, [stars]);
  return (
    <span className="star-count">
      <motion.span id="star-target" key={bump} initial={{ scale: 1.5, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 600, damping: 12 }} style={{ display: 'inline-flex' }}>
        <Pic e="⭐" size={34} />
      </motion.span>
      {shown}
    </span>
  );
}

export function Loading({ text = 'Loading…' }: { text?: string }) {
  return (
    <div className="loading">
      <Pic e="🐾" size={60} className="paw-spin" />
      {text}
    </div>
  );
}

export function Btn(
  props: React.ButtonHTMLAttributes<HTMLButtonElement> & { color?: string; big?: boolean; round?: boolean; small?: boolean; icon?: string },
) {
  const { color = '', big, round, small, className = '', onClick, icon, children, ...rest } = props;
  return (
    <button
      {...rest}
      className={`btn ${color} ${big ? 'big' : ''} ${round ? 'round' : ''} ${small ? 'small' : ''} ${className}`}
      onClick={(e) => {
        sfx.tap();
        onClick?.(e);
      }}
    >
      {icon && <Pic e={icon} size={round ? (small ? 30 : 40) : big ? 44 : 32} />}
      {children}
    </button>
  );
}

export function Overlay({ children }: { children: ReactNode }) {
  return (
    <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      {children}
    </motion.div>
  );
}

/** Send a star flying from one element to another along an arc, then call onArrive. */
export function flyStar(from: Element | null | undefined, to: Element | null | undefined, onArrive?: () => void, delay = 0) {
  if (!from || !to) {
    onArrive?.();
    return;
  }
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const x0 = a.left + a.width / 2;
  const y0 = a.top + a.height / 2;
  const x1 = b.left + b.width / 2;
  const y1 = b.top + b.height / 2;
  const cx = (x0 + x1) / 2 + (Math.random() - 0.5) * 240;
  const cy = Math.min(y0, y1) - 140 - Math.random() * 80;
  const img = document.createElement('img');
  img.src = artUrl('⭐');
  img.className = 'fly-star';
  document.body.appendChild(img);
  const frames: Keyframe[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    const s = t < 0.2 ? 0.4 + t * 5 : 1.4 - t * 0.8;
    frames.push({ transform: `translate(${x - 32}px, ${y - 32}px) scale(${s}) rotate(${t * 540}deg)`, opacity: t > 0.96 ? 0 : 1 });
  }
  const anim = img.animate(frames, { duration: 850, delay, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'both' });
  anim.onfinish = () => {
    img.remove();
    onArrive?.();
  };
}

/** Pictures that pop out of a point and float up, fading (for right answers and surprises). */
export function popPics(x: number, y: number, pics: string[], count = 6) {
  for (let i = 0; i < count; i++) {
    const img = document.createElement('img');
    img.src = artUrl(pics[i % pics.length]);
    img.className = 'pop-pic';
    document.body.appendChild(img);
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
    const dist = 90 + Math.random() * 130;
    const dx = Math.cos(ang) * dist;
    const dy = Math.sin(ang) * dist;
    const size = 0.6 + Math.random() * 0.6;
    const anim = img.animate(
      [
        { transform: `translate(${x - 28}px, ${y - 28}px) scale(0.2) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${x - 28 + dx}px, ${y - 28 + dy}px) scale(${size}) rotate(${(Math.random() - 0.5) * 60}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${x - 28 + dx * 1.1}px, ${y - 28 + dy - 60}px) scale(${size * 0.9}) rotate(${(Math.random() - 0.5) * 90}deg)`, opacity: 0 },
      ],
      { duration: 1100 + Math.random() * 400, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' },
    );
    anim.onfinish = () => img.remove();
  }
}

/** A size that follows the screen height (Chromebook screens are short). */
export function vh(pct: number, min: number, max: number) {
  return Math.round(Math.max(min, Math.min(max, (innerHeight * pct) / 100)));
}
