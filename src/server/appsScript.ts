// The Google Apps Script side. scripts/build-apps-script.mjs bundles this (with core.ts) into apps-script/Code.gs.
// Each table is a tab in the Google Sheet the script is attached to; the first row holds the column names.

import { ApiError, handle, TABLES, type Row, type Store, type TableName } from './core';

/* eslint-disable @typescript-eslint/no-explicit-any */
declare const SpreadsheetApp: any;
declare const LockService: any;
declare const PropertiesService: any;
declare const ContentService: any;
declare const Utilities: any;

function sheetStore(): Store {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cache: Partial<Record<TableName, Row[]>> = {};

  const sheet = (t: TableName) => {
    const def = TABLES[t];
    let sh = ss.getSheetByName(def.sheet);
    if (!sh) {
      sh = ss.insertSheet(def.sheet);
      sh.getRange(1, 1, 1, def.cols.length).setValues([def.cols]).setFontWeight('bold').setBackground('#ffe8b0');
      sh.setFrozenRows(1);
    }
    return sh;
  };

  const toRow = (t: TableName, values: unknown[], headers: string[]): Row => {
    const r: Row = {};
    headers.forEach((h, i) => {
      let v = values[i];
      if (v instanceof Date) v = v.toISOString();
      if (TABLES[t].json.includes(h)) {
        try {
          v = v === '' || v == null ? [] : JSON.parse(String(v));
        } catch {
          v = [];
        }
      }
      r[h] = v;
    });
    return r;
  };

  const toValues = (t: TableName, row: Row, headers: string[]) =>
    headers.map((h) => {
      const v = row[h];
      if (TABLES[t].json.includes(h)) return JSON.stringify(v ?? []);
      if (v === undefined || v === null) return '';
      // Keep ids and times as text, so Sheets doesn't turn them into numbers or dates.
      if (typeof v === 'string' && (h === 'ts' || h === 'createdAt' || h === 'date')) return "'" + v;
      return v;
    });

  const headersOf = (t: TableName) => {
    const sh = sheet(t);
    const width = Math.max(sh.getLastColumn(), 1);
    const headers: string[] = sh.getRange(1, 1, 1, width).getValues()[0].map(String);
    // Add any column a newer version of the game needs.
    const missing = TABLES[t].cols.filter((c) => !headers.includes(c));
    if (missing.length) {
      sh.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]).setFontWeight('bold').setBackground('#ffe8b0');
      headers.push(...missing);
    }
    return { sh, headers };
  };

  const all = (t: TableName): Row[] => {
    if (cache[t]) return cache[t]!;
    const { sh, headers } = headersOf(t);
    const last = sh.getLastRow();
    const rows = last < 2 ? [] : sh.getRange(2, 1, last - 1, headers.length).getValues();
    cache[t] = rows.filter((v: unknown[]) => v[0] !== '').map((v: unknown[]) => toRow(t, v, headers));
    return cache[t]!;
  };

  const rowIndex = (t: TableName, id: string) => {
    const { sh } = headersOf(t);
    const last = sh.getLastRow();
    if (last < 2) return -1;
    const ids = sh.getRange(2, 1, last - 1, 1).getValues().map((v: unknown[]) => String(v[0]));
    const i = ids.indexOf(id);
    return i < 0 ? -1 : i + 2;
  };

  return {
    all: (t) => all(t).map((r) => ({ ...r })),
    insert(t, row) {
      const { sh, headers } = headersOf(t);
      sh.appendRow(toValues(t, row, headers));
      delete cache[t];
    },
    update(t, id, row) {
      const { sh, headers } = headersOf(t);
      const i = rowIndex(t, id);
      if (i > 0) sh.getRange(i, 1, 1, headers.length).setValues([toValues(t, row, headers)]);
      delete cache[t];
    },
    remove(t, id) {
      const { sh } = headersOf(t);
      const i = rowIndex(t, id);
      if (i > 0) sh.deleteRow(i);
      delete cache[t];
    },
    secret() {
      const props = PropertiesService.getScriptProperties();
      let s = props.getProperty('LLR_SECRET');
      if (!s) {
        s = Utilities.getUuid() + Utilities.getUuid();
        props.setProperty('LLR_SECRET', s);
      }
      return s;
    },
    locked(fn) {
      const lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try {
        return fn();
      } finally {
        lock.releaseLock();
      }
    },
  };
}

function reply(body: unknown) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}

function run(req: Record<string, unknown>) {
  try {
    return reply({ ok: true, data: handle(sheetStore(), req) });
  } catch (e) {
    const msg = e instanceof ApiError ? e.message : 'Something went wrong on the server: ' + String((e as Error)?.message ?? e);
    return reply({ ok: false, error: msg });
  }
}

export function doPost(e: { postData?: { contents?: string } }) {
  let req: Record<string, unknown> = {};
  try {
    req = JSON.parse(e?.postData?.contents || '{}');
  } catch {
    return reply({ ok: false, error: 'Bad request.' });
  }
  return run(req);
}

export function doGet(e: { parameter?: Record<string, string> }) {
  const p = e?.parameter ?? {};
  if (!p.action) return reply({ ok: true, data: { app: 'Leary Lions Reading', status: 'The game server is running.' } });
  return run(p);
}

/** Run once from the editor: creates every tab with its headers. */
export function setup() {
  const store = sheetStore();
  (Object.keys(TABLES) as TableName[]).forEach((t) => store.all(t));
  store.secret();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const blank = ss.getSheetByName('Sheet1');
  if (blank && ss.getSheets().length > 1 && blank.getLastRow() === 0) ss.deleteSheet(blank);
}
