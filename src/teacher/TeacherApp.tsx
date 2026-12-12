import { useCallback, useEffect, useMemo, useState } from 'react';
import { APP_NAME } from '../config';
import { api, isDemo, teacherApi, type TeacherApi } from '../lib/api';
import type { ClassInfo, Group, Student, TeacherData } from '../types';
import { Avatar, AVATARS, Lion } from '../ui/common';
import { Assignments } from './Assignments';
import { Reports } from './Reports';
import { Stories } from './Stories';

const SESSION = 'llr-teacher';

export interface Ctx {
  data: TeacherData;
  t: TeacherApi;
  reload: () => Promise<void>;
  toast: (msg: string) => void;
  /** Run a change, show errors, then reload. */
  act: (fn: () => Promise<unknown>, ok?: string) => Promise<boolean>;
}

export function TeacherApp({ onExit }: { onExit: () => void }) {
  const [session, setSession] = useState<{ classId: string; passcode: string } | null>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(SESSION) || 'null');
    } catch {
      return null;
    }
  });
  const signIn = (s: { classId: string; passcode: string } | null) => {
    setSession(s);
    if (s) sessionStorage.setItem(SESSION, JSON.stringify(s));
    else sessionStorage.removeItem(SESSION);
  };
  if (!session) return <Login onIn={signIn} onExit={onExit} />;
  return <Dashboard session={session} onOut={() => signIn(null)} onExit={onExit} />;
}

function Login({ onIn, onExit }: { onIn: (s: { classId: string; passcode: string }) => void; onExit: () => void }) {
  const [classes, setClasses] = useState<ClassInfo[] | null>(null);
  const [mode, setMode] = useState<'in' | 'new'>('in');
  const [classId, setClassId] = useState('');
  const [pass, setPass] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [className, setClassName] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.listClasses().then(
      (c) => {
        setClasses(c);
        if (c.length) setClassId(c[0].id);
        else setMode('new');
      },
      (e) => setErr(e.message),
    );
  }, []);

  const go = async () => {
    setErr('');
    setBusy(true);
    try {
      if (mode === 'new') {
        const k = await api.createClass(teacherName, className, pass);
        onIn({ classId: k.id, passcode: pass });
      } else {
        await teacherApi(classId, pass).load(new Date().toISOString());
        onIn({ classId, passcode: pass });
      }
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <div className="t-app t-login">
      <div className="t-card">
        <div style={{ textAlign: 'center' }}>
          <Lion mood="idle" size={110} />
          <h2 style={{ justifyContent: 'center', fontSize: 26 }}>{APP_NAME}: Teacher</h2>
        </div>
        {isDemo() && (
          <p className="t-muted" style={{ background: '#fff7e6', padding: 10, borderRadius: 10 }}>
            Try-it-out mode: classes and scores are saved only in this browser. Connect a Google Sheet (see SETUP.md) to
            share them across Chromebooks.
          </p>
        )}
        {classes && classes.length > 0 && (
          <div className="t-row" style={{ marginBottom: 14 }}>
            <span className={`chip ${mode === 'in' ? 'on' : ''}`} onClick={() => setMode('in')}>Sign in to my class</span>
            <span className={`chip ${mode === 'new' ? 'on' : ''}`} onClick={() => setMode('new')}>Make a new class</span>
          </div>
        )}
        {mode === 'in' && classes && (
          <div className="t-field">
            <label>Class</label>
            <select className="t-select" value={classId} onChange={(e) => setClassId(e.target.value)}>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.teacherName}: {c.className}
                </option>
              ))}
            </select>
          </div>
        )}
        {mode === 'new' && (
          <>
            <div className="t-field">
              <label>Teacher name (kids see this)</label>
              <input className="t-input" value={teacherName} onChange={(e) => setTeacherName(e.target.value)} placeholder="Mrs. Smith" />
            </div>
            <div className="t-field">
              <label>Class name</label>
              <input className="t-input" value={className} onChange={(e) => setClassName(e.target.value)} placeholder="1st Grade, Room 12" />
            </div>
          </>
        )}
        <div className="t-field">
          <label>{mode === 'new' ? 'Pick a passcode (at least 4 characters)' : 'Passcode'}</label>
          <input className="t-input" type="password" value={pass} onChange={(e) => setPass(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} />
        </div>
        {err && <div className="err" style={{ fontSize: 15, marginBottom: 12 }}>{err}</div>}
        <div className="t-row">
          <button className="t-btn primary" disabled={busy || !pass || (mode === 'new' && !teacherName)} onClick={go}>
            {mode === 'new' ? 'Create class' : 'Sign in'}
          </button>
          <button className="t-btn" onClick={onExit}>Back to the game</button>
        </div>
      </div>
    </div>
  );
}

const TABS = ['Overview', 'Students', 'Groups', 'Assignments', 'Stories', 'Reports', 'Settings'] as const;
type Tab = (typeof TABS)[number];

function Dashboard({ session, onOut, onExit }: { session: { classId: string; passcode: string }; onOut: () => void; onExit: () => void }) {
  const t = useMemo(() => teacherApi(session.classId, session.passcode), [session]);
  const [data, setData] = useState<TeacherData | null>(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState<Tab>('Overview');
  const [msg, setMsg] = useState('');
  const [focusStudent, setFocusStudent] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setData(await t.load());
      setErr('');
    } catch (e) {
      const m = (e as Error).message;
      setErr(m);
      if (/passcode|not found/i.test(m)) setTimeout(onOut, 1500);
    }
  }, [t, onOut]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const toast = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(''), 2500);
  };

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      await reload();
      if (ok) toast(ok);
      return true;
    } catch (e) {
      alert((e as Error).message);
      return false;
    }
  };

  if (!data)
    return (
      <div className="t-app t-login">
        <div className="t-card" style={{ textAlign: 'center' }}>
          {err ? <div className="err">{err}</div> : 'Loading your class…'}
        </div>
      </div>
    );

  const ctx: Ctx = { data, t, reload, toast, act };

  return (
    <div className="t-app">
      <div className="t-head">
        <span className="emoji" style={{ fontSize: 34 }}>🦁</span>
        <div>
          <h1>{data.klass.className}</h1>
          <div className="sub">{data.klass.teacherName} · {APP_NAME}</div>
        </div>
        <div className="spacer" />
        <button className="t-btn" onClick={() => reload().then(() => toast('Up to date'))}>↻ Refresh</button>
        <button className="t-btn" onClick={onExit}>🎮 Game</button>
        <button className="t-btn" onClick={onOut}>Sign out</button>
      </div>
      <div className="t-tabs">
        {TABS.map((x) => (
          <button key={x} className={`t-tab ${tab === x ? 'on' : ''}`} onClick={() => setTab(x)}>
            {x}
          </button>
        ))}
      </div>
      <div className="t-body">
        {tab === 'Overview' && <Overview ctx={ctx} onStudent={(id) => { setFocusStudent(id); setTab('Reports'); }} />}
        {tab === 'Students' && <Students ctx={ctx} onReport={(id) => { setFocusStudent(id); setTab('Reports'); }} />}
        {tab === 'Groups' && <Groups ctx={ctx} />}
        {tab === 'Assignments' && <Assignments ctx={ctx} />}
        {tab === 'Stories' && <Stories ctx={ctx} />}
        {tab === 'Reports' && <Reports ctx={ctx} studentId={focusStudent} onStudent={setFocusStudent} />}
        {tab === 'Settings' && <Settings ctx={ctx} />}
      </div>
      {msg && <div className="toast">{msg}</div>}
    </div>
  );
}

export function kidLink(classId: string) {
  const u = new URL(location.href);
  u.hash = '#/play';
  u.search = '';
  u.searchParams.set('class', classId);
  const custom = localStorage.getItem('llr-api');
  if (custom) u.searchParams.set('api', custom);
  return u.toString();
}

function CopyLink({ classId, toast }: { classId: string; toast: (m: string) => void }) {
  const link = kidLink(classId);
  return (
    <div className="copy-box">
      <input className="t-input" readOnly value={link} onFocus={(e) => e.target.select()} />
      <button className="t-btn primary" onClick={() => navigator.clipboard.writeText(link).then(() => toast('Link copied'))}>
        Copy
      </button>
    </div>
  );
}

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

function Overview({ ctx, onStudent }: { ctx: Ctx; onStudent: (id: string) => void }) {
  const { data } = ctx;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const today = data.results.filter((r) => new Date(r.ts) >= start);
  const kidsToday = new Set(today.map((r) => r.studentId)).size;
  const pct = today.length ? Math.round((today.reduce((n, r) => n + (r.total ? r.correct / r.total : 0), 0) / today.length) * 100) : null;
  const recent = [...data.results].sort((a, b) => (a.ts < b.ts ? 1 : -1)).slice(0, 25);
  const stu = (id: string) => data.students.find((s) => s.id === id);

  return (
    <>
      <div className="tiles">
        <div className="stat"><div className="v">{data.students.length}</div><div className="k">students</div></div>
        <div className="stat"><div className="v">{kidsToday}</div><div className="k">played today</div></div>
        <div className="stat"><div className="v">{today.length}</div><div className="k">rounds today</div></div>
        <div className="stat"><div className="v">{pct === null ? '–' : pct + '%'}</div><div className="k">first-try accuracy today</div></div>
        <div className="stat"><div className="v">{data.assignments.filter((a) => a.active).length}</div><div className="k">active assignments</div></div>
      </div>
      {!data.students.length && (
        <div className="t-card">
          <h2>👋 Getting started</h2>
          <ol style={{ lineHeight: 1.8, margin: 0, fontSize: 16 }}>
            <li>Share this link with your class (Google Classroom works well). Kids tap their name, or type their first name and pick an animal:</li>
          </ol>
          <div style={{ margin: '8px 0 14px' }}><CopyLink classId={data.klass.id} toast={ctx.toast} /></div>
          <ol start={2} style={{ lineHeight: 1.8, margin: 0, fontSize: 16 }}>
            <li>Or add your students yourself on the <b>Students</b> tab, so kids just tap their name.</li>
            <li>Make <b>Groups</b>, then give each group <b>Assignments</b>. Kids see them as missions.</li>
            <li>Watch progress here and on <b>Reports</b>.</li>
          </ol>
        </div>
      )}
      <div className="t-card">
        <h2>🕒 Recent activity</h2>
        {!recent.length && <div className="t-muted">No rounds played yet.</div>}
        {recent.length > 0 && (
          <table className="t-table">
            <thead>
              <tr><th>When</th><th>Student</th><th>Activity</th><th>Score</th><th>Stars</th><th>Time</th></tr>
            </thead>
            <tbody>
              {recent.map((r) => (
                <tr key={r.id}>
                  <td>{fmtDay(r.ts)} {fmtTime(r.ts)}</td>
                  <td>
                    <span className="t-name">
                      <Avatar pic={stu(r.studentId)?.avatar ?? '🦁'} />
                      <button className="t-link" onClick={() => onStudent(r.studentId)}>{r.studentName}</button>
                    </span>
                  </td>
                  <td>{r.label}</td>
                  <td>{r.correct}/{r.total} ({r.total ? Math.round((r.correct / r.total) * 100) : 0}%)</td>
                  <td className="emoji">{'⭐'.repeat(Number(r.stars) || 0)}</td>
                  <td>{Math.round(r.seconds / 60) || '<1'} min</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

function StudentModal({ ctx, student, onClose }: { ctx: Ctx; student: Partial<Student>; onClose: () => void }) {
  const [s, setS] = useState(student);
  return (
    <div className="t-modal-bg" onClick={onClose}>
      <div className="t-modal" onClick={(e) => e.stopPropagation()}>
        <h2>{student.id ? 'Edit student' : 'Add a student'}</h2>
        <div className="t-field">
          <label>First name</label>
          <input className="t-input" autoFocus value={s.name ?? ''} onChange={(e) => setS({ ...s, name: e.target.value })} />
        </div>
        <div className="t-field">
          <label>Avatar</label>
          <div className="chips">
            {AVATARS.map((a) => (
              <span key={a} className={`chip emoji ${s.avatar === a ? 'on' : ''}`} style={{ fontSize: 26 }} onClick={() => setS({ ...s, avatar: a })}>
                {a}
              </span>
            ))}
          </div>
        </div>
        <div className="t-row" style={{ marginBottom: 16 }}>
          <button className={`toggle ${s.readAloud ? 'on' : ''}`} onClick={() => setS({ ...s, readAloud: !s.readAloud })} aria-label="Computer reader" />
          <span>Computer reader in Story Builder (reads the story aloud and lets them tap words)</span>
        </div>
        <div className="t-row">
          <button
            className="t-btn primary"
            disabled={!s.name?.trim()}
            onClick={async () => {
              if (await ctx.act(() => ctx.t.saveStudent(s), 'Saved')) onClose();
            }}
          >
            Save
          </button>
          <button className="t-btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

function Students({ ctx, onReport }: { ctx: Ctx; onReport: (id: string) => void }) {
  const { data } = ctx;
  const [edit, setEdit] = useState<Partial<Student> | null>(null);
  const [bulk, setBulk] = useState('');
  const stats = (id: string) => {
    const mine = data.results.filter((r) => r.studentId === id);
    const last = mine.reduce((m, r) => (r.ts > m ? r.ts : m), '');
    const stars = mine.reduce((n, r) => n + (Number(r.stars) || 0), 0);
    const recent = mine.filter((r) => Date.now() - new Date(r.ts).getTime() < 14 * 864e5);
    const pct = recent.length ? Math.round((recent.reduce((n, r) => n + (r.total ? r.correct / r.total : 0), 0) / recent.length) * 100) : null;
    return { last, stars, pct, rounds: mine.length };
  };
  const groupsOf = (id: string) => data.groups.filter((g) => g.studentIds.includes(id)).map((g) => g.name).join(', ');
  const sorted = [...data.students].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <div className="t-card">
        <h2>
          🧒 Students ({data.students.length})<span className="spacer" />
          <button className="t-btn primary" onClick={() => setEdit({ avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)], readAloud: false })}>
            + Add student
          </button>
        </h2>
        {!sorted.length && <div className="t-muted">No students yet. Add them here, or share the class link and they'll add themselves.</div>}
        {sorted.length > 0 && (
          <table className="t-table">
            <thead>
              <tr><th>Student</th><th>Computer reader</th><th>Groups</th><th>Last played</th><th>Rounds</th><th>Stars</th><th>Last 2 weeks</th><th /></tr>
            </thead>
            <tbody>
              {sorted.map((s) => {
                const st = stats(s.id);
                return (
                  <tr key={s.id}>
                    <td>
                      <span className="t-name">
                        <Avatar pic={s.avatar} />
                        <button className="t-link" onClick={() => onReport(s.id)}>{s.name}</button>
                      </span>
                    </td>
                    <td>
                      <button
                        className={`toggle ${s.readAloud ? 'on' : ''}`}
                        aria-label={`Computer reader for ${s.name}`}
                        onClick={() => ctx.act(() => ctx.t.saveStudent({ ...s, readAloud: !s.readAloud }), `Reader ${s.readAloud ? 'off' : 'on'} for ${s.name}`)}
                      />
                    </td>
                    <td className="t-muted">{groupsOf(s.id) || '–'}</td>
                    <td className="t-muted">{st.last ? fmtDay(st.last) : 'never'}</td>
                    <td>{st.rounds}</td>
                    <td>⭐ {st.stars}</td>
                    <td>{st.pct === null ? '–' : st.pct + '%'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="t-btn small" onClick={() => setEdit(s)}>Edit</button>{' '}
                      <button
                        className="t-btn small danger"
                        onClick={() => confirm(`Remove ${s.name}? Their past scores stay in the Sheet.`) && ctx.act(() => ctx.t.deleteStudent(s.id), 'Removed')}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <div className="t-card">
        <h2>📋 Add many at once</h2>
        <p className="t-muted" style={{ marginTop: 0 }}>Type first names, one per line or separated by commas. Each gets a random animal they can keep.</p>
        <textarea className="t-textarea" style={{ fontFamily: 'var(--ui)' }} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={'Maya\nLeo\nAva'} />
        <div style={{ marginTop: 10 }}>
          <button
            className="t-btn primary"
            disabled={!bulk.trim()}
            onClick={async () => {
              const names = bulk.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);
              const ok = await ctx.act(async () => {
                for (const name of names) {
                  if (data.students.some((s) => s.name.toLowerCase() === name.toLowerCase())) continue;
                  await ctx.t.saveStudent({ name, avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)], readAloud: false });
                }
              }, `Added ${names.length} students`);
              if (ok) setBulk('');
            }}
          >
            Add students
          </button>
        </div>
      </div>
      {edit && <StudentModal ctx={ctx} student={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function Groups({ ctx }: { ctx: Ctx }) {
  const { data } = ctx;
  const [edit, setEdit] = useState<Partial<Group> | null>(null);
  const sorted = [...data.students].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <div className="t-card">
        <h2>
          👥 Groups<span className="spacer" />
          <button className="t-btn primary" onClick={() => setEdit({ name: '', studentIds: [] })}>+ New group</button>
        </h2>
        {!data.groups.length && <div className="t-muted">Make groups (like "Bluebirds" or "Short vowel group") to give the same assignment to several kids at once.</div>}
        <div className="choice-cards">
          {data.groups.map((g) => (
            <div key={g.id} className="choice-card" style={{ cursor: 'default' }}>
              <b>{g.name}</b>
              <div className="t-muted" style={{ margin: '6px 0 10px' }}>
                {g.studentIds.map((id) => data.students.find((s) => s.id === id)?.name).filter(Boolean).join(', ') || 'No students yet'}
              </div>
              <button className="t-btn small" onClick={() => setEdit(g)}>Edit</button>{' '}
              <button className="t-btn small danger" onClick={() => confirm(`Delete group ${g.name}?`) && ctx.act(() => ctx.t.deleteGroup(g.id), 'Deleted')}>
                Delete
              </button>
            </div>
          ))}
        </div>
      </div>
      {edit && (
        <div className="t-modal-bg" onClick={() => setEdit(null)}>
          <div className="t-modal" onClick={(e) => e.stopPropagation()}>
            <h2>{edit.id ? 'Edit group' : 'New group'}</h2>
            <div className="t-field">
              <label>Group name</label>
              <input className="t-input" autoFocus value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </div>
            <div className="t-field">
              <label>Students (tap to add or remove)</label>
              <div className="chips">
                {sorted.map((s) => {
                  const on = edit.studentIds?.includes(s.id);
                  return (
                    <span
                      key={s.id}
                      className={`chip ${on ? 'on' : ''}`}
                      onClick={() => setEdit({ ...edit, studentIds: on ? edit.studentIds!.filter((x) => x !== s.id) : [...(edit.studentIds ?? []), s.id] })}
                    >
                      <span className="emoji">{s.avatar}</span> {s.name}
                    </span>
                  );
                })}
              </div>
            </div>
            <div className="t-row">
              <button className="t-btn primary" disabled={!edit.name?.trim()} onClick={async () => (await ctx.act(() => ctx.t.saveGroup(edit), 'Saved')) && setEdit(null)}>
                Save
              </button>
              <button className="t-btn" onClick={() => setEdit(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Settings({ ctx }: { ctx: Ctx }) {
  const k = ctx.data.klass;
  const [teacherName, setTeacherName] = useState(k.teacherName);
  const [className, setClassName] = useState(k.className);
  const [newPass, setNewPass] = useState('');
  return (
    <>
      <div className="t-card">
        <h2>🔗 Link for your students</h2>
        <p className="t-muted" style={{ marginTop: 0 }}>Post this in Google Classroom or add it to a Google Site. It opens straight to your class.</p>
        <CopyLink classId={k.id} toast={ctx.toast} />
      </div>
      <div className="t-card">
        <h2>🏫 Class</h2>
        <div className="t-row" style={{ alignItems: 'flex-start' }}>
          <div className="t-field"><label>Teacher name</label><input className="t-input" value={teacherName} onChange={(e) => setTeacherName(e.target.value)} /></div>
          <div className="t-field"><label>Class name</label><input className="t-input" value={className} onChange={(e) => setClassName(e.target.value)} /></div>
        </div>
        <div className="t-row" style={{ marginBottom: 16 }}>
          <button className={`toggle ${k.freePlay ? 'on' : ''}`} onClick={() => ctx.act(() => ctx.t.updateClass({ freePlay: !k.freePlay }), 'Saved')} aria-label="Free play" />
          <span>Free play: kids can also pick any level, not just their missions</span>
        </div>
        <button className="t-btn primary" onClick={() => ctx.act(() => ctx.t.updateClass({ teacherName, className }), 'Saved')}>Save</button>
      </div>
      <div className="t-card">
        <h2>🔒 Change passcode</h2>
        <div className="t-row">
          <input className="t-input" type="password" placeholder="New passcode" value={newPass} onChange={(e) => setNewPass(e.target.value)} />
          <button
            className="t-btn"
            disabled={newPass.length < 4}
            onClick={async () => {
              if (await ctx.act(() => ctx.t.updateClass({ newPasscode: newPass }), 'Passcode changed. Sign in again with the new one.')) {
                sessionStorage.removeItem(SESSION);
                setTimeout(() => location.reload(), 1200);
              }
            }}
          >
            Change
          </button>
        </div>
      </div>
      <div className="t-card">
        <h2>🛡️ Privacy</h2>
        <p style={{ margin: 0, lineHeight: 1.6 }}>
          Kids give a first name only, and pick an animal instead of a photo. {isDemo()
            ? 'Right now everything is saved only in this browser (try-it-out mode).'
            : 'Names and scores are saved in your Google Sheet, in your own Google account. Nothing else is collected.'}
        </p>
      </div>
    </>
  );
}
