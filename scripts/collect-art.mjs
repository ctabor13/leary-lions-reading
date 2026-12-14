// Finds every emoji the kid side shows and maps it to a Fluent 3D emoji image (MIT, github.com/microsoft/fluentui-emoji).
// Run with the Fluent repo's metadata checked out: node scripts/collect-art.mjs /path/to/fluentui-emoji
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const fluent = process.argv[2];
const files = [];
const walk = (d) => readdirSync(d).forEach((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : /\.(ts|tsx)$/.test(f) && files.push(join(d, f))));
['src/kid', 'src/data', 'src/ui', 'src/lib', 'src/world'].forEach(walk);
files.push('src/App.tsx');

const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
const used = new Set();
for (const f of files) {
  for (const { segment } of seg.segment(readFileSync(f, 'utf8'))) if (/\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u.test(segment)) used.add(segment);
}

const norm = (s) => s.replace(/️/g, '');
const index = new Map();
for (const dir of readdirSync(join(fluent, 'assets'))) {
  try {
    const m = JSON.parse(readFileSync(join(fluent, 'assets', dir, 'metadata.json'), 'utf8'));
    index.set(norm(m.glyph), { dir, m });
  } catch {}
}
const TONES = { '\u{1F3FB}': 'Light', '\u{1F3FC}': 'Medium-Light', '\u{1F3FD}': 'Medium', '\u{1F3FE}': 'Medium-Dark', '\u{1F3FF}': 'Dark' };
const out = {};
const missing = [];
for (const e of used) {
  let base = norm(e);
  let tone = null;
  for (const [t, name] of Object.entries(TONES)) if (base.includes(t)) { tone = name; base = base.replace(t, ''); }
  const hit = index.get(base);
  if (!hit) { missing.push(e); continue; }
  const sub = hit.m.unicodeSkintones ? `${tone ?? 'Default'}/3D` : '3D';
  out[e] = `assets/${hit.dir}/${sub}`;
}
writeFileSync('art-map.json', JSON.stringify(out, null, 1));
console.log(`${used.size} emoji used, ${Object.keys(out).length} mapped, missing: ${missing.join(' ')}`);
