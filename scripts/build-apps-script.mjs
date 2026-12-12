// Bundles src/server (core + Google Sheet store) into apps-script/Code.gs, the one file a teacher pastes
// into the Sheet's Apps Script editor. Run: npm run build:server
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';

const out = await build({
  entryPoints: ['src/server/appsScript.ts'],
  bundle: true,
  format: 'iife',
  globalName: 'LLR',
  target: 'es2019',
  write: false,
  legalComments: 'none',
});

const header = `/**
 * Leary Lions Reading: game server.
 * Paste this whole file into Extensions > Apps Script of your Google Sheet (replacing what is there).
 * Setup steps: see SETUP.md in https://github.com/ctabor13/leary-lions-reading
 * This file is generated from src/server by "npm run build:server": edit those, not this.
 */
`;
const footer = `
// Apps Script looks for these names.
function doGet(e) { return LLR.doGet(e); }
function doPost(e) { return LLR.doPost(e); }
function setup() { LLR.setup(); }
`;
writeFileSync('apps-script/Code.gs', header + out.outputFiles[0].text + footer);
console.log('Wrote apps-script/Code.gs');
