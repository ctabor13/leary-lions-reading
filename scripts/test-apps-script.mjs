// Runs apps-script/Code.gs against a pretend Google Sheet, to check the code the teacher pastes really works.
// Run: node scripts/test-apps-script.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

function makeSheet(name) {
  let rows = [];
  const width = () => Math.max(0, ...rows.map((r) => r.length));
  const range = (r, c, nr, nc) => ({
    getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => rows[r - 1 + i]?.[c - 1 + j] ?? '')),
    setValues: (vals) => {
      vals.forEach((v, i) => {
        rows[r - 1 + i] ??= [];
        v.forEach((x, j) => {
          // Sheets stores 'text as text and drops the apostrophe.
          rows[r - 1 + i][c - 1 + j] = typeof x === 'string' && x.startsWith("'") ? x.slice(1) : x;
        });
      });
      return range(r, c, nr, nc);
    },
    setFontWeight() { return this; },
    setBackground() { return this; },
  });
  return {
    name,
    getRange: range,
    getLastRow: () => rows.length,
    getLastColumn: () => width(),
    appendRow: (v) => rows.push(v.map((x) => (typeof x === 'string' && x.startsWith("'") ? x.slice(1) : x))),
    deleteRow: (i) => rows.splice(i - 1, 1),
    setFrozenRows() {},
    _rows: () => rows,
  };
}

const sheets = [makeSheet('Sheet1')];
const props = {};
const ctx = {
  SpreadsheetApp: {
    getActiveSpreadsheet: () => ({
      getSheetByName: (n) => sheets.find((s) => s.name === n) ?? null,
      insertSheet: (n) => { const s = makeSheet(n); sheets.push(s); return s; },
      getSheets: () => sheets,
      deleteSheet: (s) => sheets.splice(sheets.indexOf(s), 1),
    }),
  },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
  ContentService: {
    MimeType: { JSON: 'json' },
    createTextOutput: (text) => ({ text, setMimeType() { return this; } }),
  },
  Utilities: { getUuid: () => Math.random().toString(36).slice(2) },
};
vm.createContext(ctx);
vm.runInContext(readFileSync('apps-script/Code.gs', 'utf8'), ctx);

const post = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).text);
const ok = (body) => {
  const r = post(body);
  assert.equal(r.ok, true, JSON.stringify(r));
  return r.data;
};

ctx.setup();
assert.deepEqual(sheets.map((s) => s.name).sort(), ['Assignments', 'Classes', 'Groups', 'Results', 'Stories', 'Students']);
assert.equal(JSON.parse(ctx.doGet({ parameter: {} }).text).ok, true);

const k = ok({ action: 'createClass', teacherName: 'Mrs. Tabor', className: 'First', passcode: 'roar' });
assert.equal(post({ action: 'teacher', classId: k.id, passcode: 'nope', op: 'load' }).ok, false);
const maya = ok({ action: 'join', classId: k.id, name: 'maya', avatar: '🦊' });
assert.equal(ok({ action: 'join', classId: k.id, name: 'Maya', avatar: '🐼' }).id, maya.id);
const T = (op, data) => ok({ action: 'teacher', classId: k.id, passcode: 'roar', op, data });
const g = T('saveGroup', { name: 'Bluebirds', studentIds: [maya.id] });
const a = T('saveAssignment', { title: 'Short a', targetType: 'group', targetIds: [g.id], level: 'words', skill: 'build', patterns: ['cvc-a'], chunks: true, count: 6 });
T('saveStudent', { ...maya, readAloud: true });
const ts = new Date().toISOString();
ok({ action: 'saveResult', result: { id: 'r1', ts, classId: k.id, studentId: maya.id, level: 'words', skill: 'build', label: 'Build short a', patterns: 'cvc-a', correct: 5, total: 6, stars: 2, seconds: 80, assignmentId: a.id, details: [{ item: 'cat', answer: 'cat', correct: true, tries: 1 }] } });
ok({ action: 'saveResult', result: { id: 'r1', ts, classId: k.id, studentId: maya.id, correct: 5, total: 6 } }); // retry ignored

const home = ok({ action: 'home', classId: k.id, studentId: maya.id, since: '2000-01-01T00:00:00.000Z' });
assert.equal(home.assignments.length, 1);
assert.deepEqual(home.assignments[0].patterns, ['cvc-a']);
assert.equal(home.assignments[0].chunks, true);
assert.equal(home.student.readAloud, true);
assert.equal(home.stars, 2);
assert.equal(home.doneToday[a.id], 2);

const all = T('load', {});
assert.equal(all.results.length, 1);
assert.equal(all.results[0].percent, 83);
assert.equal(all.results[0].ts, ts, 'times stay as text');
assert.equal(all.results[0].details[0].item, 'cat');
T('deleteStudent', { id: maya.id });
assert.deepEqual(T('load', {}).groups[0].studentIds, []);
console.log('Apps Script server: all checks passed');
