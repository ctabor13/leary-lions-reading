// The game's "server": every rule about classes, students, assignments and scores lives here, once.
// It runs in two places:
//   - in Google Apps Script, bundled into apps-script/Code.gs, where the tables are tabs of a Google Sheet;
//   - in the browser, on localStorage, for trying the game out before the Sheet is connected.
// So it must stay plain synchronous code with no browser or Node APIs.

import { sha256 } from './sha256';

export type Row = Record<string, unknown>;

export type TableName = 'classes' | 'students' | 'groups' | 'assignments' | 'stories' | 'results';

/** Columns of each table, in the order they appear in the Sheet. Fields marked json are stored as JSON text. */
export const TABLES: Record<TableName, { cols: string[]; json: string[]; sheet: string }> = {
  classes: { sheet: 'Classes', cols: ['id', 'teacherName', 'className', 'freePlay', 'passHash', 'createdAt'], json: [] },
  students: { sheet: 'Students', cols: ['id', 'classId', 'name', 'avatar', 'readAloud', 'createdAt'], json: [] },
  groups: { sheet: 'Groups', cols: ['id', 'classId', 'name', 'studentIds'], json: ['studentIds'] },
  assignments: {
    sheet: 'Assignments',
    cols: [
      'id', 'classId', 'title', 'active', 'targetType', 'targetIds', 'level', 'skill', 'patterns', 'mode', 'count',
      'letterCase', 'letters', 'chunks', 'storyId', 'createdAt',
    ],
    json: ['targetIds', 'patterns'],
  },
  stories: {
    sheet: 'Stories',
    cols: ['id', 'classId', 'title', 'patterns', 'pages', 'questions', 'createdAt'],
    json: ['patterns', 'pages', 'questions'],
  },
  results: {
    sheet: 'Results',
    cols: [
      'id', 'ts', 'date', 'classId', 'studentId', 'studentName', 'level', 'skill', 'label', 'patterns', 'correct',
      'total', 'percent', 'stars', 'seconds', 'assignmentId', 'details',
    ],
    json: ['details'],
  },
};

export interface Store {
  all(table: TableName): Row[];
  insert(table: TableName, row: Row): void;
  update(table: TableName, id: string, row: Row): void;
  remove(table: TableName, id: string): void;
  /** A per-install secret, created once. */
  secret(): string;
  /** Run writes one at a time. */
  locked<T>(fn: () => T): T;
}

export class ApiError extends Error {}

const fail = (msg: string): never => {
  throw new ApiError(msg);
};

export function newId(prefix: string) {
  let s = '';
  for (let i = 0; i < 10; i++) s += 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)];
  return prefix + s;
}

const str = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max);
const bool = (v: unknown) => v === true || v === 'true' || v === 'TRUE' || v === 1 || v === '1';
const nowIso = () => new Date().toISOString();

function cleanName(v: unknown) {
  // First names only: letters, spaces, hyphens and apostrophes, capitalized.
  const s = str(v, 24).replace(/[^\p{L}' -]/gu, '').replace(/\s+/g, ' ').trim();
  if (!s) fail('Please type a first name.');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function hashPass(store: Store, classId: string, pass: string) {
  return sha256(store.secret() + '|' + classId + '|' + pass);
}

function publicClass(r: Row) {
  return { id: r.id, teacherName: r.teacherName, className: r.className, freePlay: bool(r.freePlay) };
}

function studentOut(r: Row) {
  return { ...r, readAloud: bool(r.readAloud) };
}

function assignmentOut(r: Row): Row {
  return { ...r, active: bool(r.active), chunks: bool(r.chunks), count: Number(r.count) || undefined };
}

function findClass(store: Store, classId: unknown) {
  const k = store.all('classes').find((c) => c.id === classId);
  if (!k) fail('That class was not found.');
  return k!;
}

function checkTeacher(store: Store, classId: unknown, pass: unknown) {
  const k = findClass(store, classId);
  if (hashPass(store, String(classId), str(pass, 100)) !== k.passHash) fail('That passcode is not right.');
  return k;
}

function ofClass(store: Store, table: TableName, classId: unknown) {
  return store.all(table).filter((r) => r.classId === classId);
}

function assignmentsFor(store: Store, classId: unknown, studentId: string) {
  const groups = ofClass(store, 'groups', classId).filter((g) => (g.studentIds as string[] | undefined)?.includes(studentId));
  const groupIds = groups.map((g) => g.id);
  return ofClass(store, 'assignments', classId)
    .map(assignmentOut)
    .filter((a) => {
      if (!a.active) return false;
      const ids = (a.targetIds as string[]) || [];
      if (a.targetType === 'class') return true;
      if (a.targetType === 'group') return ids.some((id) => groupIds.includes(id));
      return ids.includes(studentId);
    });
}

type Payload = Record<string, unknown>;

/** Every request comes through here: { action, ...fields } in, plain JSON-able data out. */
export function handle(store: Store, req: Payload): unknown {
  const action = str(req.action, 40);
  switch (action) {
    case 'ping':
      return { ok: true, time: nowIso() };

    case 'listClasses':
      return store.all('classes').map(publicClass);

    case 'getClass':
      return publicClass(findClass(store, req.classId));

    case 'createClass': {
      const teacherName = str(req.teacherName, 60);
      const className = str(req.className, 60);
      const pass = str(req.passcode, 100);
      if (!teacherName) fail('Please type the teacher name.');
      if (pass.length < 4) fail('Pick a passcode of at least 4 characters.');
      return store.locked(() => {
        const id = newId('c_');
        store.insert('classes', {
          id, teacherName, className: className || teacherName + "'s class", freePlay: true,
          passHash: hashPass(store, id, pass), createdAt: nowIso(),
        });
        return publicClass(findClass(store, id));
      });
    }

    case 'roster': {
      findClass(store, req.classId);
      return ofClass(store, 'students', req.classId)
        .map((s) => ({ id: s.id, name: s.name, avatar: s.avatar }))
        .sort((a, b) => String(a.name).localeCompare(String(b.name)));
    }

    case 'join': {
      findClass(store, req.classId);
      const name = cleanName(req.name);
      const avatar = str(req.avatar, 16) || '🦁';
      return store.locked(() => {
        const existing = ofClass(store, 'students', req.classId).find(
          (s) => String(s.name).toLowerCase() === name.toLowerCase(),
        );
        if (existing) return studentOut(existing);
        const row = { id: newId('s_'), classId: req.classId, name, avatar, readAloud: false, createdAt: nowIso() };
        store.insert('students', row);
        return studentOut(row);
      });
    }

    case 'home': {
      const klass = findClass(store, req.classId);
      const student = ofClass(store, 'students', req.classId).find((s) => s.id === req.studentId);
      if (!student) fail('We could not find you in this class. Ask your teacher!');
      const mine = store.all('results').filter((r) => r.studentId === req.studentId);
      const since = str(req.since, 40); // local midnight, from the device
      const doneToday: Record<string, number> = {};
      for (const r of mine) {
        if (r.assignmentId && since && String(r.ts) >= since) {
          const id = String(r.assignmentId);
          doneToday[id] = Math.max(doneToday[id] ?? 0, Number(r.stars) || 0);
        }
      }
      return {
        student: studentOut(student!),
        klass: publicClass(klass),
        assignments: assignmentsFor(store, req.classId, String(req.studentId)),
        stories: ofClass(store, 'stories', req.classId),
        stars: mine.reduce((n, r) => n + (Number(r.stars) || 0), 0),
        doneToday,
      };
    }

    case 'saveResult': {
      const r = (req.result ?? {}) as Payload;
      findClass(store, r.classId);
      const student = ofClass(store, 'students', r.classId).find((s) => s.id === r.studentId);
      if (!student) fail('Unknown student.');
      const correct = Math.max(0, Number(r.correct) || 0);
      const total = Math.max(0, Number(r.total) || 0);
      const ts = str(r.ts, 40) || nowIso();
      const id = str(r.id, 40) || newId('r_');
      return store.locked(() => {
        // The device may resend a result it already saved (it retries when offline), so ignore repeats.
        if (store.all('results').some((x) => x.id === id)) return { id, duplicate: true };
        store.insert('results', {
          id, ts, date: str(r.date, 20) || ts.slice(0, 10), classId: r.classId, studentId: r.studentId,
          studentName: student!.name, level: str(r.level, 20), skill: str(r.skill, 40), label: str(r.label, 120),
          patterns: str(r.patterns, 200), correct, total, percent: total ? Math.round((correct / total) * 100) : 0,
          stars: Math.min(3, Math.max(0, Number(r.stars) || 0)), seconds: Math.round(Number(r.seconds) || 0),
          assignmentId: str(r.assignmentId, 40), details: Array.isArray(r.details) ? r.details.slice(0, 60) : [],
        });
        return { id };
      });
    }

    case 'teacher':
      return teacherOp(store, req);

    default:
      return fail('Unknown request: ' + action);
  }
}

function teacherOp(store: Store, req: Payload): unknown {
  const klass = checkTeacher(store, req.classId, req.passcode);
  const classId = String(klass.id);
  const op = str(req.op, 40);
  const d = (req.data ?? {}) as Payload;

  const owned = (table: TableName, id: unknown) => {
    const row = store.all(table).find((r) => r.id === id);
    if (!row || row.classId !== classId) fail('Not found in this class.');
    return row!;
  };

  switch (op) {
    case 'load': {
      const since = str(d.since, 40);
      return {
        klass: publicClass(klass),
        students: ofClass(store, 'students', classId).map(studentOut),
        groups: ofClass(store, 'groups', classId),
        assignments: ofClass(store, 'assignments', classId).map(assignmentOut),
        stories: ofClass(store, 'stories', classId),
        results: ofClass(store, 'results', classId).filter((r) => !since || String(r.ts) >= since),
      };
    }

    case 'updateClass':
      return store.locked(() => {
        const next: Row = {
          ...klass,
          teacherName: str(d.teacherName, 60) || klass.teacherName,
          className: str(d.className, 60) || klass.className,
          freePlay: d.freePlay === undefined ? bool(klass.freePlay) : bool(d.freePlay),
        };
        if (d.newPasscode) {
          const p = str(d.newPasscode, 100);
          if (p.length < 4) fail('Pick a passcode of at least 4 characters.');
          next.passHash = hashPass(store, classId, p);
        }
        store.update('classes', classId, next);
        return publicClass(next);
      });

    case 'saveStudent':
      return store.locked(() => {
        const name = cleanName(d.name);
        const clash = ofClass(store, 'students', classId).find(
          (s) => String(s.name).toLowerCase() === name.toLowerCase() && s.id !== d.id,
        );
        if (clash) fail('There is already a ' + name + ' in this class. Try adding a last initial, like ' + name + ' B.');
        if (d.id) {
          const row = owned('students', d.id);
          const next = { ...row, name, avatar: str(d.avatar, 16) || row.avatar, readAloud: bool(d.readAloud) };
          store.update('students', String(row.id), next);
          return studentOut(next);
        }
        const row = { id: newId('s_'), classId, name, avatar: str(d.avatar, 16) || '🦁', readAloud: bool(d.readAloud), createdAt: nowIso() };
        store.insert('students', row);
        return studentOut(row);
      });

    case 'deleteStudent':
      return store.locked(() => {
        owned('students', d.id);
        store.remove('students', String(d.id));
        for (const g of ofClass(store, 'groups', classId)) {
          const ids = (g.studentIds as string[]) || [];
          if (ids.includes(String(d.id))) store.update('groups', String(g.id), { ...g, studentIds: ids.filter((x) => x !== d.id) });
        }
        return { ok: true };
      });

    case 'saveGroup':
      return store.locked(() => {
        const name = str(d.name, 60) || 'Group';
        const valid = new Set(ofClass(store, 'students', classId).map((s) => s.id));
        const studentIds = ((d.studentIds as string[]) || []).filter((x) => valid.has(x));
        if (d.id) {
          const row = owned('groups', d.id);
          const next = { ...row, name, studentIds };
          store.update('groups', String(row.id), next);
          return next;
        }
        const row = { id: newId('g_'), classId, name, studentIds };
        store.insert('groups', row);
        return row;
      });

    case 'deleteGroup':
      return store.locked(() => {
        owned('groups', d.id);
        store.remove('groups', String(d.id));
        return { ok: true };
      });

    case 'saveAssignment':
      return store.locked(() => {
        const row: Row = {
          classId, title: str(d.title, 120) || 'Practice', active: d.active === undefined ? true : bool(d.active),
          targetType: ['class', 'group', 'student'].includes(String(d.targetType)) ? d.targetType : 'class',
          targetIds: Array.isArray(d.targetIds) ? d.targetIds.map(String) : [],
          level: str(d.level, 20), skill: str(d.skill, 40), patterns: Array.isArray(d.patterns) ? d.patterns.map(String) : [],
          mode: str(d.mode, 20), count: Number(d.count) || '', letterCase: str(d.letterCase, 10),
          letters: str(d.letters, 60).toLowerCase(), chunks: bool(d.chunks), storyId: str(d.storyId, 40),
        };
        if (d.id) {
          const old = owned('assignments', d.id);
          const next = { ...old, ...row };
          store.update('assignments', String(old.id), next);
          return assignmentOut(next);
        }
        const next = { ...row, id: newId('a_'), createdAt: nowIso() };
        store.insert('assignments', next);
        return assignmentOut(next);
      });

    case 'deleteAssignment':
      return store.locked(() => {
        owned('assignments', d.id);
        store.remove('assignments', String(d.id));
        return { ok: true };
      });

    case 'saveStory':
      return store.locked(() => {
        const pages = Array.isArray(d.pages) ? (d.pages as Payload[]).slice(0, 20).map((p) => ({ text: str(p.text, 400), pic: str(p.pic, 40) })) : [];
        const questions = Array.isArray(d.questions)
          ? (d.questions as Payload[]).slice(0, 8).map((q) => ({
              q: str(q.q, 200),
              choices: (Array.isArray(q.choices) ? q.choices : []).slice(0, 4).map((c) => str(c, 80)),
              pics: (Array.isArray(q.pics) ? q.pics : []).slice(0, 4).map((c) => str(c, 16)),
              answer: Math.max(0, Number(q.answer) || 0),
            }))
          : [];
        if (!str(d.title)) fail('Give the story a title.');
        if (!pages.some((p) => p.text)) fail('Add at least one page of text.');
        const row = {
          classId, title: str(d.title, 100), patterns: Array.isArray(d.patterns) ? d.patterns.map(String) : [], pages, questions,
        };
        if (d.id) {
          const old = owned('stories', d.id);
          const next = { ...old, ...row };
          store.update('stories', String(old.id), next);
          return next;
        }
        const next = { ...row, id: newId('t_'), createdAt: nowIso() };
        store.insert('stories', next);
        return next;
      });

    case 'deleteStory':
      return store.locked(() => {
        owned('stories', d.id);
        store.remove('stories', String(d.id));
        return { ok: true };
      });

    default:
      return fail('Unknown teacher request: ' + op);
  }
}
