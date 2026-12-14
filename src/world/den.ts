// Leo's Den: things kids buy with their stars to decorate the den's yard.
// What a child owns is kept on their Chromebook (each child has their own device).
import { pathDistance, placeById, RING, shoreDistance, STREAM, streamDistance } from './ground';

export interface DenItem {
  id: string;
  e: string;
  name: string;
  /** "a" or "an" */
  a: string;
  cost: number;
  kind: 'plant' | 'thing' | 'toy' | 'friend';
}

export const DEN_ITEMS: DenItem[] = [
  { id: 'mushroom', e: '🍄', name: 'mushroom', a: 'a', cost: 2, kind: 'plant' },
  { id: 'ball', e: '⚽', name: 'ball', a: 'a', cost: 2, kind: 'toy' },
  { id: 'sunflower', e: '🌻', name: 'sunflower', a: 'a', cost: 3, kind: 'plant' },
  { id: 'cactus', e: '🌵', name: 'cactus', a: 'a', cost: 3, kind: 'plant' },
  { id: 'balloon', e: '🎈', name: 'balloon', a: 'a', cost: 3, kind: 'toy' },
  { id: 'lantern', e: '🏮', name: 'lantern', a: 'a', cost: 4, kind: 'thing' },
  { id: 'kite', e: '🪁', name: 'kite', a: 'a', cost: 4, kind: 'toy' },
  { id: 'palm', e: '🌴', name: 'palm tree', a: 'a', cost: 5, kind: 'plant' },
  { id: 'teddy', e: '🧸', name: 'teddy bear', a: 'a', cost: 5, kind: 'toy' },
  { id: 'bunny', e: '🐇', name: 'bunny', a: 'a', cost: 6, kind: 'friend' },
  { id: 'turtle', e: '🐢', name: 'turtle', a: 'a', cost: 6, kind: 'friend' },
  { id: 'puppy', e: '🐕', name: 'puppy', a: 'a', cost: 8, kind: 'friend' },
  { id: 'kitty', e: '🐈', name: 'kitty', a: 'a', cost: 8, kind: 'friend' },
  { id: 'tent', e: '⛺', name: 'tent', a: 'a', cost: 10, kind: 'thing' },
  { id: 'parrot', e: '🦜', name: 'parrot', a: 'a', cost: 10, kind: 'friend' },
  { id: 'slide', e: '🛝', name: 'slide', a: 'a', cost: 12, kind: 'toy' },
  { id: 'castle', e: '🏰', name: 'castle', a: 'a', cost: 15, kind: 'thing' },
  { id: 'unicorn', e: '🦄', name: 'unicorn', a: 'a', cost: 20, kind: 'friend' },
];

export const denItem = (id: string) => DEN_ITEMS.find((i) => i.id === id);

// Spots in the den's yard (world coordinates), filled in order: nearest first, on the island and clear of the
// stream and the path.
function yardSpots(): [number, number][] {
  const [dx, dz] = placeById('den').at;
  const out: [number, number][] = [];
  const cands: [number, number, number][] = [];
  for (const r of [4.6, 6.3, 8]) {
    const n = Math.round(r * 2.6);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r;
      const x = dx + Math.cos(a) * r;
      const z = dz + Math.sin(a) * r;
      // the front (toward the camera, +x +z) first, so new things are easy to see
      cands.push([x, z, r * 2 - (Math.cos(a) + Math.sin(a)) * 0.9]);
    }
  }
  cands.sort((p, q) => p[2] - q[2]);
  for (const [x, z] of cands) {
    if (out.length >= 18) break;
    if (shoreDistance(x, z) < 2.4 || streamDistance(x, z) < STREAM + 1.5 || Math.hypot(x, z) < RING + STREAM + 1.4) continue;
    if (pathDistance(x, z) < 1.4 || out.some(([ox, oz]) => Math.hypot(ox - x, oz - z) < 2)) continue;
    out.push([x, z]);
  }
  return out;
}
export const YARD: [number, number][] = yardSpots();

export interface DenState {
  /** Stars spent so far. */
  spent: number;
  /** Item ids, in the order bought (each takes the next yard spot). */
  items: string[];
}

const key = (studentId: string) => `llr-den-${studentId}`;

export function loadDen(studentId: string): DenState {
  try {
    const s = JSON.parse(localStorage.getItem(key(studentId)) || 'null');
    if (s && Array.isArray(s.items)) return { spent: Number(s.spent) || 0, items: s.items.filter((i: string) => denItem(i)) };
  } catch {
    /* start fresh */
  }
  return { spent: 0, items: [] };
}

export function saveDen(studentId: string, s: DenState) {
  localStorage.setItem(key(studentId), JSON.stringify(s));
}

export const yardFull = (s: DenState) => s.items.length >= YARD.length;
