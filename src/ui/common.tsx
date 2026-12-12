import { useEffect, useState, type ReactNode } from 'react';
import { MASCOT } from '../config';
import { sfx } from '../lib/sound';

export type Mood = 'idle' | 'happy' | 'oops' | 'think' | 'talk';

/** Leo, the lion cub guide, drawn in SVG so he can blink, bounce, cheer and talk. */
export function Lion({ mood = 'idle', size = 140 }: { mood?: Mood; size?: number }) {
  const petals = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    return { x: 60 + Math.cos(a) * 38, y: 62 + Math.sin(a) * 38, c: i % 2 ? '#e8871e' : '#f5a524' };
  });
  const open = mood === 'happy' || mood === 'talk';
  return (
    <svg className={`lion ${mood}`} width={size} height={size} viewBox="0 0 120 120" aria-label={`${MASCOT} the lion`}>
      <g className="bob">
        <g className="mane">
          <circle cx="60" cy="62" r="42" fill="#e8871e" />
          {petals.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r="15" fill={p.c} />
          ))}
        </g>
        <circle cx="34" cy="36" r="11" fill="#ffcf6e" />
        <circle cx="34" cy="36" r="6" fill="#f3a05a" />
        <circle cx="86" cy="36" r="11" fill="#ffcf6e" />
        <circle cx="86" cy="36" r="6" fill="#f3a05a" />
        <circle cx="60" cy="64" r="31" fill="#ffd68a" />
        <ellipse cx="60" cy="80" rx="17" ry="12" fill="#fff1d6" />
        <circle cx="41" cy="76" r="5.5" fill="#ff8f7a" opacity="0.45" />
        <circle cx="79" cy="76" r="5.5" fill="#ff8f7a" opacity="0.45" />
        {mood === 'think' && (
          <>
            <path d="M42 49 q7 -5 13 -1" stroke="#7a3e1d" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <path d="M66 47 q7 -3 12 2" stroke="#7a3e1d" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </>
        )}
        {mood === 'happy' ? (
          <>
            <path d="M43 61 q6 -7 12 0" stroke="#3b2314" strokeWidth="3.5" fill="none" strokeLinecap="round" />
            <path d="M65 61 q6 -7 12 0" stroke="#3b2314" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <g className="eye">
              <ellipse cx="49" cy="60" rx="4.5" ry={mood === 'oops' ? 4 : 6} fill="#3b2314" />
              <circle cx="50.5" cy="57.5" r="1.7" fill="#fff" />
            </g>
            <g className="eye">
              <ellipse cx="71" cy="60" rx="4.5" ry={mood === 'oops' ? 4 : 6} fill="#3b2314" />
              <circle cx="72.5" cy="57.5" r="1.7" fill="#fff" />
            </g>
          </>
        )}
        <path d="M54 71 q6 -3 12 0 q-2 6 -6 7 q-4 -1 -6 -7z" fill="#7a3e1d" />
        {open ? (
          <path className="mouth-open" d="M51 82 q9 12 18 0 z" fill="#c2412d" stroke="#7a3e1d" strokeWidth="2" strokeLinejoin="round" />
        ) : mood === 'oops' ? (
          <path d="M52 87 q8 -5 16 0" stroke="#7a3e1d" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        ) : (
          <path d="M60 78 v4 M60 82 q-5 5 -9 1 M60 82 q5 5 9 1" stroke="#7a3e1d" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        )}
      </g>
    </svg>
  );
}

/** The lion with a speech bubble. */
export function Guide({ text, mood = 'idle', size = 120 }: { text?: ReactNode; mood?: Mood; size?: number }) {
  return (
    <div className="guide">
      <Lion mood={mood} size={size} />
      {text && (
        <div className="bubble" key={typeof text === 'string' ? text : undefined}>
          {text}
        </div>
      )}
    </div>
  );
}

/** The savanna backdrop every kid screen sits in. */
export function World({ children }: { children: ReactNode }) {
  return (
    <div className="world">
      <span className="cloud emoji" style={{ top: '8%', animationDuration: '80s' }}>☁️</span>
      <span className="cloud emoji" style={{ top: '22%', animationDuration: '110s', animationDelay: '-50s', fontSize: 44 }}>☁️</span>
      <svg className="hills" viewBox="0 0 1440 300" preserveAspectRatio="none" aria-hidden>
        <path d="M0 170 C 240 90 420 120 640 160 S 1080 90 1440 150 V300 H0z" fill="#f6c46b" opacity="0.65" />
        <path d="M0 220 C 300 160 520 200 760 220 S 1200 170 1440 210 V300 H0z" fill="#e9a94a" opacity="0.6" />
        <path d="M0 260 C 360 230 700 250 1000 262 S 1300 240 1440 250 V300 H0z" fill="#d98e35" opacity="0.55" />
      </svg>
      <div className="world-inner">{children}</div>
    </div>
  );
}

export const AVATARS = ['🦁', '🐯', '🐻', '🐼', '🐨', '🐰', '🦊', '🐸', '🐵', '🦄', '🐶', '🐱', '🐧', '🦉', '🐢', '🐙', '🦒', '🦓', '🐘', '🦋'];

const AV_BG = ['#ffe08a', '#ffc4a8', '#c9f0d6', '#cfe6ff', '#e6d9ff', '#ffd1e3', '#d7f5b8', '#fff1a8'];

export function Avatar({ pic, size, className = '' }: { pic: string; size?: 'xl'; className?: string }) {
  const bg = AV_BG[(AVATARS.indexOf(pic) + AV_BG.length) % AV_BG.length];
  return (
    <span className={`avatar emoji ${size ?? ''} ${className}`} style={{ ['--bg' as string]: bg }}>
      {pic}
    </span>
  );
}

/** Ranks kids grow through as they collect stars. */
export const RANKS = [
  { at: 0, name: 'Little Cub', pic: '🐾' },
  { at: 25, name: 'Brave Cub', pic: '⭐' },
  { at: 75, name: 'Young Lion', pic: '🌟' },
  { at: 150, name: 'Mighty Lion', pic: '🏅' },
  { at: 300, name: 'Lion Leader', pic: '👑' },
  { at: 500, name: 'Lion Legend', pic: '🏆' },
];

export function rankFor(stars: number) {
  let i = 0;
  while (i + 1 < RANKS.length && stars >= RANKS[i + 1].at) i++;
  const cur = RANKS[i];
  const next = RANKS[i + 1];
  const pct = next ? (stars - cur.at) / (next.at - cur.at) : 1;
  return { ...cur, next, pct };
}

export function StarCount({ stars }: { stars: number }) {
  const [bump, setBump] = useState(false);
  useEffect(() => {
    setBump(true);
    const t = setTimeout(() => setBump(false), 500);
    return () => clearTimeout(t);
  }, [stars]);
  return (
    <span className={`star-count ${bump ? 'bump' : ''}`}>
      <span className="emoji">⭐</span>
      {stars}
    </span>
  );
}

export function Loading({ text = 'Loading…' }: { text?: string }) {
  return (
    <div className="loading">
      <span className="paw-spin emoji">🐾</span>
      {text}
    </div>
  );
}

export function Btn(
  props: React.ButtonHTMLAttributes<HTMLButtonElement> & { color?: string; big?: boolean; round?: boolean; small?: boolean },
) {
  const { color = '', big, round, small, className = '', onClick, ...rest } = props;
  return (
    <button
      {...rest}
      className={`btn ${color} ${big ? 'big' : ''} ${round ? 'round' : ''} ${small ? 'small' : ''} ${className}`}
      onClick={(e) => {
        sfx.tap();
        onClick?.(e);
      }}
    />
  );
}

export function Overlay({ children }: { children: ReactNode }) {
  return <div className="overlay">{children}</div>;
}
