// Leo's neighbors in Lion Village: each has a name that starts with their animal's letter.

export interface Neighbor {
  id: string;
  name: string;
  animal: string;
  letter: string;
  body: string;
  belly: string;
  dark: string;
  shape: 'zebra' | 'elephant' | 'giraffe' | 'monkey' | 'hippo';
}

export const NEIGHBORS: Neighbor[] = [
  { id: 'zara', name: 'Zara', animal: 'zebra', letter: 'Z', body: '#f4f4f4', belly: '#ffffff', dark: '#2a2a2a', shape: 'zebra' },
  { id: 'ellie', name: 'Ellie', animal: 'elephant', letter: 'E', body: '#a9b4c6', belly: '#c9d2e0', dark: '#6b7689', shape: 'elephant' },
  { id: 'gigi', name: 'Gigi', animal: 'giraffe', letter: 'G', body: '#ffc94a', belly: '#fff0c4', dark: '#b8661e', shape: 'giraffe' },
  { id: 'momo', name: 'Momo', animal: 'monkey', letter: 'M', body: '#9a6233', belly: '#f2c99a', dark: '#5e3618', shape: 'monkey' },
  { id: 'hugo', name: 'Hugo', animal: 'hippo', letter: 'H', body: '#b49ad0', belly: '#e6d6f2', dark: '#7c62a0', shape: 'hippo' },
];

export const neighborLine = (n: Neighbor) => [`Hi! I'm ${n.name} ${cap(n.animal)}.`, `${n.letter} is for ${n.animal}!`];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

