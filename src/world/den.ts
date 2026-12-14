// Leo's Den: things kids buy with their stars to decorate the den's yard.
// What a child owns is kept on their Chromebook (each child has their own device).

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

/** Spots in the den's front yard, filled in order. */
export const YARD: [number, number][] = [
  [-4.6, 2.4], [4.6, 2.4], [-6.4, -0.6], [6.4, -0.6], [-3.4, 5.2], [3.4, 5.2], [-8, 3], [8, 3],
  [-6.6, -4.6], [6.6, -4.6], [-9.2, -1], [9.2, -1], [-5.2, 7.6], [5.2, 7.6], [-10.4, 5.2], [10.4, 5.2],
  [-8.6, 8.4], [8.6, 8.4],
];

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
