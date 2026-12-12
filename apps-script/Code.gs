/**
 * Leary Lions Reading: game server.
 * Paste this whole file into Extensions > Apps Script of your Google Sheet (replacing what is there).
 * Setup steps: see SETUP.md in https://github.com/ctabor13/leary-lions-reading
 * This file is generated from src/server by "npm run build:server": edit those, not this.
 */
"use strict";
var LLR = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/server/appsScript.ts
  var appsScript_exports = {};
  __export(appsScript_exports, {
    doGet: () => doGet,
    doPost: () => doPost,
    setup: () => setup
  });

  // src/server/sha256.ts
  function sha256(msg) {
    const K = [
      1116352408,
      1899447441,
      3049323471,
      3921009573,
      961987163,
      1508970993,
      2453635748,
      2870763221,
      3624381080,
      310598401,
      607225278,
      1426881987,
      1925078388,
      2162078206,
      2614888103,
      3248222580,
      3835390401,
      4022224774,
      264347078,
      604807628,
      770255983,
      1249150122,
      1555081692,
      1996064986,
      2554220882,
      2821834349,
      2952996808,
      3210313671,
      3336571891,
      3584528711,
      113926993,
      338241895,
      666307205,
      773529912,
      1294757372,
      1396182291,
      1695183700,
      1986661051,
      2177026350,
      2456956037,
      2730485921,
      2820302411,
      3259730800,
      3345764771,
      3516065817,
      3600352804,
      4094571909,
      275423344,
      430227734,
      506948616,
      659060556,
      883997877,
      958139571,
      1322822218,
      1537002063,
      1747873779,
      1955562222,
      2024104815,
      2227730452,
      2361852424,
      2428436474,
      2756734187,
      3204031479,
      3329325298
    ];
    const bytes = [];
    const utf8 = unescape(encodeURIComponent(msg));
    for (let i = 0; i < utf8.length; i++) bytes.push(utf8.charCodeAt(i));
    const bitLen = bytes.length * 8;
    bytes.push(128);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (let i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : bitLen >>> i * 8 & 255);
    const H = [1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225];
    const W = new Array(64);
    const rotr = (x, n) => x >>> n | x << 32 - n;
    for (let off = 0; off < bytes.length; off += 64) {
      for (let t = 0; t < 16; t++)
        W[t] = bytes[off + t * 4] << 24 | bytes[off + t * 4 + 1] << 16 | bytes[off + t * 4 + 2] << 8 | bytes[off + t * 4 + 3];
      for (let t = 16; t < 64; t++) {
        const s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ W[t - 15] >>> 3;
        const s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ W[t - 2] >>> 10;
        W[t] = W[t - 16] + s0 + W[t - 7] + s1 | 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = e & f ^ ~e & g;
        const t1 = h + S1 + ch + K[t] + W[t] | 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = a & b ^ a & c ^ b & c;
        const t2 = S0 + maj | 0;
        h = g;
        g = f;
        f = e;
        e = d + t1 | 0;
        d = c;
        c = b;
        b = a;
        a = t1 + t2 | 0;
      }
      H[0] = H[0] + a | 0;
      H[1] = H[1] + b | 0;
      H[2] = H[2] + c | 0;
      H[3] = H[3] + d | 0;
      H[4] = H[4] + e | 0;
      H[5] = H[5] + f | 0;
      H[6] = H[6] + g | 0;
      H[7] = H[7] + h | 0;
    }
    return H.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
  }

  // src/server/core.ts
  var TABLES = {
    classes: { sheet: "Classes", cols: ["id", "teacherName", "className", "freePlay", "passHash", "createdAt"], json: [] },
    students: { sheet: "Students", cols: ["id", "classId", "name", "avatar", "readAloud", "createdAt"], json: [] },
    groups: { sheet: "Groups", cols: ["id", "classId", "name", "studentIds"], json: ["studentIds"] },
    assignments: {
      sheet: "Assignments",
      cols: [
        "id",
        "classId",
        "title",
        "active",
        "targetType",
        "targetIds",
        "level",
        "skill",
        "patterns",
        "mode",
        "count",
        "letterCase",
        "letters",
        "chunks",
        "storyId",
        "createdAt"
      ],
      json: ["targetIds", "patterns"]
    },
    stories: {
      sheet: "Stories",
      cols: ["id", "classId", "title", "patterns", "pages", "questions", "createdAt"],
      json: ["patterns", "pages", "questions"]
    },
    results: {
      sheet: "Results",
      cols: [
        "id",
        "ts",
        "date",
        "classId",
        "studentId",
        "studentName",
        "level",
        "skill",
        "label",
        "patterns",
        "correct",
        "total",
        "percent",
        "stars",
        "seconds",
        "assignmentId",
        "details"
      ],
      json: ["details"]
    }
  };
  var ApiError = class extends Error {
  };
  var fail = (msg) => {
    throw new ApiError(msg);
  };
  function newId(prefix) {
    let s = "";
    for (let i = 0; i < 10; i++) s += "abcdefghjkmnpqrstuvwxyz23456789"[Math.floor(Math.random() * 31)];
    return prefix + s;
  }
  var str = (v, max = 200) => String(v != null ? v : "").trim().slice(0, max);
  var bool = (v) => v === true || v === "true" || v === "TRUE" || v === 1 || v === "1";
  var nowIso = () => (/* @__PURE__ */ new Date()).toISOString();
  function cleanName(v) {
    const s = str(v, 24).replace(/[^\p{L}' -]/gu, "").replace(/\s+/g, " ").trim();
    if (!s) fail("Please type a first name.");
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function hashPass(store, classId, pass) {
    return sha256(store.secret() + "|" + classId + "|" + pass);
  }
  function publicClass(r) {
    return { id: r.id, teacherName: r.teacherName, className: r.className, freePlay: bool(r.freePlay) };
  }
  function studentOut(r) {
    return { ...r, readAloud: bool(r.readAloud) };
  }
  function assignmentOut(r) {
    return { ...r, active: bool(r.active), chunks: bool(r.chunks), count: Number(r.count) || void 0 };
  }
  function findClass(store, classId) {
    const k = store.all("classes").find((c) => c.id === classId);
    if (!k) fail("That class was not found.");
    return k;
  }
  function checkTeacher(store, classId, pass) {
    const k = findClass(store, classId);
    if (hashPass(store, String(classId), str(pass, 100)) !== k.passHash) fail("That passcode is not right.");
    return k;
  }
  function ofClass(store, table, classId) {
    return store.all(table).filter((r) => r.classId === classId);
  }
  function assignmentsFor(store, classId, studentId) {
    const groups = ofClass(store, "groups", classId).filter((g) => {
      var _a;
      return (_a = g.studentIds) == null ? void 0 : _a.includes(studentId);
    });
    const groupIds = groups.map((g) => g.id);
    return ofClass(store, "assignments", classId).map(assignmentOut).filter((a) => {
      if (!a.active) return false;
      const ids = a.targetIds || [];
      if (a.targetType === "class") return true;
      if (a.targetType === "group") return ids.some((id) => groupIds.includes(id));
      return ids.includes(studentId);
    });
  }
  function handle(store, req) {
    var _a, _b;
    const action = str(req.action, 40);
    switch (action) {
      case "ping":
        return { ok: true, time: nowIso() };
      case "listClasses":
        return store.all("classes").map(publicClass);
      case "getClass":
        return publicClass(findClass(store, req.classId));
      case "createClass": {
        const teacherName = str(req.teacherName, 60);
        const className = str(req.className, 60);
        const pass = str(req.passcode, 100);
        if (!teacherName) fail("Please type the teacher name.");
        if (pass.length < 4) fail("Pick a passcode of at least 4 characters.");
        return store.locked(() => {
          const id = newId("c_");
          store.insert("classes", {
            id,
            teacherName,
            className: className || teacherName + "'s class",
            freePlay: true,
            passHash: hashPass(store, id, pass),
            createdAt: nowIso()
          });
          return publicClass(findClass(store, id));
        });
      }
      case "roster": {
        findClass(store, req.classId);
        return ofClass(store, "students", req.classId).map((s) => ({ id: s.id, name: s.name, avatar: s.avatar })).sort((a, b) => String(a.name).localeCompare(String(b.name)));
      }
      case "join": {
        findClass(store, req.classId);
        const name = cleanName(req.name);
        const avatar = str(req.avatar, 16) || "\u{1F981}";
        return store.locked(() => {
          const existing = ofClass(store, "students", req.classId).find(
            (s) => String(s.name).toLowerCase() === name.toLowerCase()
          );
          if (existing) return studentOut(existing);
          const row = { id: newId("s_"), classId: req.classId, name, avatar, readAloud: false, createdAt: nowIso() };
          store.insert("students", row);
          return studentOut(row);
        });
      }
      case "home": {
        const klass = findClass(store, req.classId);
        const student = ofClass(store, "students", req.classId).find((s) => s.id === req.studentId);
        if (!student) fail("We could not find you in this class. Ask your teacher!");
        const mine = store.all("results").filter((r) => r.studentId === req.studentId);
        const since = str(req.since, 40);
        const doneToday = {};
        for (const r of mine) {
          if (r.assignmentId && since && String(r.ts) >= since) {
            const id = String(r.assignmentId);
            doneToday[id] = Math.max((_a = doneToday[id]) != null ? _a : 0, Number(r.stars) || 0);
          }
        }
        return {
          student: studentOut(student),
          klass: publicClass(klass),
          assignments: assignmentsFor(store, req.classId, String(req.studentId)),
          stories: ofClass(store, "stories", req.classId),
          stars: mine.reduce((n, r) => n + (Number(r.stars) || 0), 0),
          doneToday
        };
      }
      case "saveResult": {
        const r = (_b = req.result) != null ? _b : {};
        findClass(store, r.classId);
        const student = ofClass(store, "students", r.classId).find((s) => s.id === r.studentId);
        if (!student) fail("Unknown student.");
        const correct = Math.max(0, Number(r.correct) || 0);
        const total = Math.max(0, Number(r.total) || 0);
        const ts = str(r.ts, 40) || nowIso();
        const id = str(r.id, 40) || newId("r_");
        return store.locked(() => {
          if (store.all("results").some((x) => x.id === id)) return { id, duplicate: true };
          store.insert("results", {
            id,
            ts,
            date: str(r.date, 20) || ts.slice(0, 10),
            classId: r.classId,
            studentId: r.studentId,
            studentName: student.name,
            level: str(r.level, 20),
            skill: str(r.skill, 40),
            label: str(r.label, 120),
            patterns: str(r.patterns, 200),
            correct,
            total,
            percent: total ? Math.round(correct / total * 100) : 0,
            stars: Math.min(3, Math.max(0, Number(r.stars) || 0)),
            seconds: Math.round(Number(r.seconds) || 0),
            assignmentId: str(r.assignmentId, 40),
            details: Array.isArray(r.details) ? r.details.slice(0, 60) : []
          });
          return { id };
        });
      }
      case "teacher":
        return teacherOp(store, req);
      default:
        return fail("Unknown request: " + action);
    }
  }
  function teacherOp(store, req) {
    var _a;
    const klass = checkTeacher(store, req.classId, req.passcode);
    const classId = String(klass.id);
    const op = str(req.op, 40);
    const d = (_a = req.data) != null ? _a : {};
    const owned = (table, id) => {
      const row = store.all(table).find((r) => r.id === id);
      if (!row || row.classId !== classId) fail("Not found in this class.");
      return row;
    };
    switch (op) {
      case "load": {
        const since = str(d.since, 40);
        return {
          klass: publicClass(klass),
          students: ofClass(store, "students", classId).map(studentOut),
          groups: ofClass(store, "groups", classId),
          assignments: ofClass(store, "assignments", classId).map(assignmentOut),
          stories: ofClass(store, "stories", classId),
          results: ofClass(store, "results", classId).filter((r) => !since || String(r.ts) >= since)
        };
      }
      case "updateClass":
        return store.locked(() => {
          const next = {
            ...klass,
            teacherName: str(d.teacherName, 60) || klass.teacherName,
            className: str(d.className, 60) || klass.className,
            freePlay: d.freePlay === void 0 ? bool(klass.freePlay) : bool(d.freePlay)
          };
          if (d.newPasscode) {
            const p = str(d.newPasscode, 100);
            if (p.length < 4) fail("Pick a passcode of at least 4 characters.");
            next.passHash = hashPass(store, classId, p);
          }
          store.update("classes", classId, next);
          return publicClass(next);
        });
      case "saveStudent":
        return store.locked(() => {
          const name = cleanName(d.name);
          const clash = ofClass(store, "students", classId).find(
            (s) => String(s.name).toLowerCase() === name.toLowerCase() && s.id !== d.id
          );
          if (clash) fail("There is already a " + name + " in this class. Try adding a last initial, like " + name + " B.");
          if (d.id) {
            const row2 = owned("students", d.id);
            const next = { ...row2, name, avatar: str(d.avatar, 16) || row2.avatar, readAloud: bool(d.readAloud) };
            store.update("students", String(row2.id), next);
            return studentOut(next);
          }
          const row = { id: newId("s_"), classId, name, avatar: str(d.avatar, 16) || "\u{1F981}", readAloud: bool(d.readAloud), createdAt: nowIso() };
          store.insert("students", row);
          return studentOut(row);
        });
      case "deleteStudent":
        return store.locked(() => {
          owned("students", d.id);
          store.remove("students", String(d.id));
          for (const g of ofClass(store, "groups", classId)) {
            const ids = g.studentIds || [];
            if (ids.includes(String(d.id))) store.update("groups", String(g.id), { ...g, studentIds: ids.filter((x) => x !== d.id) });
          }
          return { ok: true };
        });
      case "saveGroup":
        return store.locked(() => {
          const name = str(d.name, 60) || "Group";
          const valid = new Set(ofClass(store, "students", classId).map((s) => s.id));
          const studentIds = (d.studentIds || []).filter((x) => valid.has(x));
          if (d.id) {
            const row2 = owned("groups", d.id);
            const next = { ...row2, name, studentIds };
            store.update("groups", String(row2.id), next);
            return next;
          }
          const row = { id: newId("g_"), classId, name, studentIds };
          store.insert("groups", row);
          return row;
        });
      case "deleteGroup":
        return store.locked(() => {
          owned("groups", d.id);
          store.remove("groups", String(d.id));
          return { ok: true };
        });
      case "saveAssignment":
        return store.locked(() => {
          const row = {
            classId,
            title: str(d.title, 120) || "Practice",
            active: d.active === void 0 ? true : bool(d.active),
            targetType: ["class", "group", "student"].includes(String(d.targetType)) ? d.targetType : "class",
            targetIds: Array.isArray(d.targetIds) ? d.targetIds.map(String) : [],
            level: str(d.level, 20),
            skill: str(d.skill, 40),
            patterns: Array.isArray(d.patterns) ? d.patterns.map(String) : [],
            mode: str(d.mode, 20),
            count: Number(d.count) || "",
            letterCase: str(d.letterCase, 10),
            letters: str(d.letters, 60).toLowerCase(),
            chunks: bool(d.chunks),
            storyId: str(d.storyId, 40)
          };
          if (d.id) {
            const old = owned("assignments", d.id);
            const next2 = { ...old, ...row };
            store.update("assignments", String(old.id), next2);
            return assignmentOut(next2);
          }
          const next = { ...row, id: newId("a_"), createdAt: nowIso() };
          store.insert("assignments", next);
          return assignmentOut(next);
        });
      case "deleteAssignment":
        return store.locked(() => {
          owned("assignments", d.id);
          store.remove("assignments", String(d.id));
          return { ok: true };
        });
      case "saveStory":
        return store.locked(() => {
          const pages = Array.isArray(d.pages) ? d.pages.slice(0, 20).map((p) => ({ text: str(p.text, 400), pic: str(p.pic, 40) })) : [];
          const questions = Array.isArray(d.questions) ? d.questions.slice(0, 8).map((q) => ({
            q: str(q.q, 200),
            choices: (Array.isArray(q.choices) ? q.choices : []).slice(0, 4).map((c) => str(c, 80)),
            pics: (Array.isArray(q.pics) ? q.pics : []).slice(0, 4).map((c) => str(c, 16)),
            answer: Math.max(0, Number(q.answer) || 0)
          })) : [];
          if (!str(d.title)) fail("Give the story a title.");
          if (!pages.some((p) => p.text)) fail("Add at least one page of text.");
          const row = {
            classId,
            title: str(d.title, 100),
            patterns: Array.isArray(d.patterns) ? d.patterns.map(String) : [],
            pages,
            questions
          };
          if (d.id) {
            const old = owned("stories", d.id);
            const next2 = { ...old, ...row };
            store.update("stories", String(old.id), next2);
            return next2;
          }
          const next = { ...row, id: newId("t_"), createdAt: nowIso() };
          store.insert("stories", next);
          return next;
        });
      case "deleteStory":
        return store.locked(() => {
          owned("stories", d.id);
          store.remove("stories", String(d.id));
          return { ok: true };
        });
      default:
        return fail("Unknown teacher request: " + op);
    }
  }

  // src/server/appsScript.ts
  function sheetStore() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const cache = {};
    const sheet = (t) => {
      const def = TABLES[t];
      let sh = ss.getSheetByName(def.sheet);
      if (!sh) {
        sh = ss.insertSheet(def.sheet);
        sh.getRange(1, 1, 1, def.cols.length).setValues([def.cols]).setFontWeight("bold").setBackground("#ffe8b0");
        sh.setFrozenRows(1);
      }
      return sh;
    };
    const toRow = (t, values, headers) => {
      const r = {};
      headers.forEach((h, i) => {
        let v = values[i];
        if (v instanceof Date) v = v.toISOString();
        if (TABLES[t].json.includes(h)) {
          try {
            v = v === "" || v == null ? [] : JSON.parse(String(v));
          } catch {
            v = [];
          }
        }
        r[h] = v;
      });
      return r;
    };
    const toValues = (t, row, headers) => headers.map((h) => {
      const v = row[h];
      if (TABLES[t].json.includes(h)) return JSON.stringify(v != null ? v : []);
      if (v === void 0 || v === null) return "";
      if (typeof v === "string" && (h === "ts" || h === "createdAt" || h === "date")) return "'" + v;
      return v;
    });
    const headersOf = (t) => {
      const sh = sheet(t);
      const width = Math.max(sh.getLastColumn(), 1);
      const headers = sh.getRange(1, 1, 1, width).getValues()[0].map(String);
      const missing = TABLES[t].cols.filter((c) => !headers.includes(c));
      if (missing.length) {
        sh.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]).setFontWeight("bold").setBackground("#ffe8b0");
        headers.push(...missing);
      }
      return { sh, headers };
    };
    const all = (t) => {
      if (cache[t]) return cache[t];
      const { sh, headers } = headersOf(t);
      const last = sh.getLastRow();
      const rows = last < 2 ? [] : sh.getRange(2, 1, last - 1, headers.length).getValues();
      cache[t] = rows.filter((v) => v[0] !== "").map((v) => toRow(t, v, headers));
      return cache[t];
    };
    const rowIndex = (t, id) => {
      const { sh } = headersOf(t);
      const last = sh.getLastRow();
      if (last < 2) return -1;
      const ids = sh.getRange(2, 1, last - 1, 1).getValues().map((v) => String(v[0]));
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
        let s = props.getProperty("LLR_SECRET");
        if (!s) {
          s = Utilities.getUuid() + Utilities.getUuid();
          props.setProperty("LLR_SECRET", s);
        }
        return s;
      },
      locked(fn) {
        const lock = LockService.getScriptLock();
        lock.waitLock(2e4);
        try {
          return fn();
        } finally {
          lock.releaseLock();
        }
      }
    };
  }
  function reply(body) {
    return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
  }
  function run(req) {
    var _a;
    try {
      return reply({ ok: true, data: handle(sheetStore(), req) });
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Something went wrong on the server: " + String((_a = e == null ? void 0 : e.message) != null ? _a : e);
      return reply({ ok: false, error: msg });
    }
  }
  function doPost(e) {
    var _a;
    let req = {};
    try {
      req = JSON.parse(((_a = e == null ? void 0 : e.postData) == null ? void 0 : _a.contents) || "{}");
    } catch {
      return reply({ ok: false, error: "Bad request." });
    }
    return run(req);
  }
  function doGet(e) {
    var _a;
    const p = (_a = e == null ? void 0 : e.parameter) != null ? _a : {};
    if (!p.action) return reply({ ok: true, data: { app: "Leary Lions Reading", status: "The game server is running." } });
    return run(p);
  }
  function setup() {
    const store = sheetStore();
    Object.keys(TABLES).forEach((t) => store.all(t));
    store.secret();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const blank = ss.getSheetByName("Sheet1");
    if (blank && ss.getSheets().length > 1 && blank.getLastRow() === 0) ss.deleteSheet(blank);
  }
  return __toCommonJS(appsScript_exports);
})();

// Apps Script looks for these names.
function doGet(e) { return LLR.doGet(e); }
function doPost(e) { return LLR.doPost(e); }
function setup() { LLR.setup(); }
