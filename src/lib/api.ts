// How the game talks to its data. With a Google Apps Script address (config.ts or ?api= in the link) it uses the
// teacher's Google Sheet. Without one it runs in try-it-out mode, keeping everything on this one device.

import { API_URL } from '../config';
import { handle } from '../server/core';
import { memoryStore } from '../server/memoryStore';
import type {
  Assignment, ClassInfo, CustomStory, Group, ResultRow, Student, StudentHome, TeacherData,
} from '../types';

function apiUrl(): string {
  const fromLink = new URLSearchParams(location.search).get('api');
  // ?api=demo runs try-it-out mode on this device (for testing); ?api=<Apps Script URL> points at another Sheet.
  if (fromLink === 'demo' || (fromLink && /^https:\/\/script\.google(usercontent)?\.com\//.test(fromLink))) {
    localStorage.setItem('llr-api', fromLink);
  }
  const saved = localStorage.getItem('llr-api');
  if (saved === 'demo') return '';
  return saved || API_URL;
}

export const isDemo = () => !apiUrl();

let local: ReturnType<typeof memoryStore> | null = null;

async function call<T>(req: Record<string, unknown>): Promise<T> {
  const url = apiUrl();
  if (!url) {
    local ??= memoryStore('llr-demo-db');
    // A short pause so the app behaves the same as with a real server.
    await new Promise((r) => setTimeout(r, 60));
    try {
      return JSON.parse(JSON.stringify(handle(local, req))) as T;
    } catch (e) {
      throw new Error((e as Error).message);
    }
  }
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      // text/plain keeps this a "simple" request, which Apps Script accepts from another site.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(req),
      redirect: 'follow',
    });
  } catch {
    throw new Error("Can't reach the internet right now. Check the Wi-Fi and try again.");
  }
  let body: { ok: boolean; data?: T; error?: string };
  try {
    body = await res.json();
  } catch {
    throw new Error('The game server did not answer properly. Ask your teacher to check the setup.');
  }
  if (!body.ok) throw new Error(body.error || 'Something went wrong.');
  return body.data as T;
}

/** Local midnight as an ISO time, for "done today". */
export function todayStartIso() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export function localDate(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const api = {
  listClasses: () => call<ClassInfo[]>({ action: 'listClasses' }),
  getClass: (classId: string) => call<ClassInfo>({ action: 'getClass', classId }),
  createClass: (teacherName: string, className: string, passcode: string) =>
    call<ClassInfo>({ action: 'createClass', teacherName, className, passcode }),
  roster: (classId: string) => call<Pick<Student, 'id' | 'name' | 'avatar'>[]>({ action: 'roster', classId }),
  join: (classId: string, name: string, avatar: string) => call<Student>({ action: 'join', classId, name, avatar }),
  home: (classId: string, studentId: string) =>
    call<StudentHome>({ action: 'home', classId, studentId, since: todayStartIso() }),
};

export function teacherApi(classId: string, passcode: string) {
  const t = <T>(op: string, data: Record<string, unknown> = {}) => call<T>({ action: 'teacher', classId, passcode, op, data });
  return {
    load: (since?: string) => t<TeacherData>('load', { since }),
    updateClass: (d: Partial<ClassInfo> & { newPasscode?: string }) => t<ClassInfo>('updateClass', d),
    saveStudent: (s: Partial<Student>) => t<Student>('saveStudent', s),
    deleteStudent: (id: string) => t('deleteStudent', { id }),
    saveGroup: (g: Partial<Group>) => t<Group>('saveGroup', g),
    deleteGroup: (id: string) => t('deleteGroup', { id }),
    saveAssignment: (a: Partial<Assignment>) => t<Assignment>('saveAssignment', a as Record<string, unknown>),
    deleteAssignment: (id: string) => t('deleteAssignment', { id }),
    saveStory: (s: Partial<CustomStory>) => t<CustomStory>('saveStory', s as Record<string, unknown>),
    deleteStory: (id: string) => t('deleteStory', { id }),
  };
}
export type TeacherApi = ReturnType<typeof teacherApi>;

// ---- Results: saved on the device first, then sent, so a Wi-Fi blip never loses a kid's work. ----

const QUEUE = 'llr-result-queue';

function queue(): ResultRow[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE) || '[]');
  } catch {
    return [];
  }
}

let flushing = false;

export async function flushResults() {
  if (flushing) return;
  flushing = true;
  try {
    let q = queue();
    while (q.length) {
      const next = q[0];
      try {
        await call({ action: 'saveResult', result: next });
      } catch (e) {
        // Keep it for later only if the problem was the connection.
        if (/internet|did not answer/i.test((e as Error).message)) break;
      }
      q = queue().filter((r) => r.id !== next.id);
      localStorage.setItem(QUEUE, JSON.stringify(q));
    }
  } finally {
    flushing = false;
  }
}

export function saveResult(r: ResultRow) {
  localStorage.setItem(QUEUE, JSON.stringify([...queue(), r]));
  return flushResults();
}

addEventListener('online', () => void flushResults());
