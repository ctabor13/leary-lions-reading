// What's hidden around the savanna, and the letters the animals teach. (No imports, so the ground can use it too.)

export interface Surprise {
  id: string;
  host: 'rock' | 'bush' | 'tree' | 'grass' | 'log';
  at: [number, number];
  e: string;
  word: string;
  letter: string;
  /** "a" or "an" */
  a: string;
}

/** Hidden things to find. Each teaches a letter: "B is for bug!" */
export const SURPRISES: Surprise[] = [
  { id: 'bug', host: 'rock', at: [-6, 10], e: '🐛', word: 'bug', letter: 'B', a: 'a' },
  { id: 'frog', host: 'rock', at: [-24, 12], e: '🐸', word: 'frog', letter: 'F', a: 'a' },
  { id: 'rabbit', host: 'bush', at: [8, 12], e: '🐰', word: 'rabbit', letter: 'R', a: 'a' },
  { id: 'snake', host: 'grass', at: [-8, -7], e: '🐍', word: 'snake', letter: 'S', a: 'a' },
  { id: 'monkey', host: 'tree', at: [-10, -15], e: '🐒', word: 'monkey', letter: 'M', a: 'a' },
  { id: 'turtle', host: 'rock', at: [11, -13], e: '🐢', word: 'turtle', letter: 'T', a: 'a' },
  { id: 'parrot', host: 'tree', at: [24, -7], e: '🦜', word: 'parrot', letter: 'P', a: 'a' },
  { id: 'worm', host: 'log', at: [-16, -10], e: '🪱', word: 'worm', letter: 'W', a: 'a' },
  { id: 'hedgehog', host: 'bush', at: [15, 15], e: '🦔', word: 'hedgehog', letter: 'H', a: 'a' },
  { id: 'ant', host: 'rock', at: [5, -27], e: '🐜', word: 'ant', letter: 'A', a: 'an' },
];

/** The wandering animals and their letters. */
export const ANIMAL_WORDS: Record<string, { word: string; letter: string; a: string }> = {
  '🦒': { word: 'giraffe', letter: 'G', a: 'a' },
  '🦓': { word: 'zebra', letter: 'Z', a: 'a' },
  '🐘': { word: 'elephant', letter: 'E', a: 'an' },
  '🦏': { word: 'rhino', letter: 'R', a: 'a' },
  '🐆': { word: 'cheetah', letter: 'C', a: 'a' },
  '🐪': { word: 'camel', letter: 'C', a: 'a' },
};

