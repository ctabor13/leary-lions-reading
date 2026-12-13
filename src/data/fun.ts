// Rewards kids collect: ranks (by total stars) and stickers (one for every few stars, in an order unique to each child).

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

/** A new sticker every this many stars. */
export const STARS_PER_STICKER = 4;

export const STICKERS = [
  '🦄', '🐉', '🦖', '🐬', '🦜', '🦩', '🐳', '🦔', '🐝', '🦋', '🐞', '🐌', '🐙', '🦀', '🐠', '🦕', '🐿️', '🦥', '🦦', '🦚',
  '🍕', '🍩', '🧁', '🍦', '🍓', '🍉', '🍪', '🥨', '🌮', '🍿', '🚀', '🛸', '🚂', '🚁', '🏎️', '🚒', '⛵', '🎈', '🎸', '🥁',
  '🏰', '🌋', '🌈', '⚽', '🏀', '🪁', '🎨', '👑', '💎', '🔮', '🪐', '☄️', '🌻', '🍄', '🎃', '⛄',
];

function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** The order this child earns stickers in (the same every time for the same child). */
export function stickerOrder(studentId: string) {
  const rnd = seeded(studentId);
  const a = [...STICKERS];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const stickerCount = (stars: number) => Math.min(STICKERS.length, Math.floor(stars / STARS_PER_STICKER));
