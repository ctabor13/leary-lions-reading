// Lists every line the game can say, for scripts/make-voice.py to record.
// Run: npm run voice:lines   (writes voice-lines.json)
import { writeFileSync } from 'node:fs';
import { collectLines } from '../src/data/voiceLines';

const out = [...collectLines()].map(([key, v]) => ({ key, ...v }));
writeFileSync('voice-lines.json', JSON.stringify(out, null, 0));
const chars = out.reduce((n, l) => n + l.text.length, 0);
console.log(`${out.length} lines, ${chars} characters, ${out.filter((l) => l.timed).length} story sentences`);
