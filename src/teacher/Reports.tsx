import { useMemo, useRef, useState } from 'react';
import { SOUND_SKILLS } from '../data/phonics';
import { PATTERNS } from '../data/words';
import type { ResultRow, Student } from '../types';
import { Avatar } from '../ui/common';
import type { Ctx } from './TeacherApp';

const RANGES = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
  { days: 0, label: 'All time' },
];

const pctOf = (r: ResultRow) => (r.total ? (Number(r.correct) / Number(r.total)) * 100 : 0);
const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

/** Columns of the class grid: one per sound skill, one per word type, one for stories. */
function columnsOf(r: ResultRow): string[] {
  if (r.level === 'sounds') return ['s:' + r.skill];
  if (r.level === 'words') return String(r.patterns || '').split(/\s+/).filter(Boolean).map((p) => 'w:' + p);
  return ['stories'];
}

function columnLabel(c: string) {
  if (c === 'stories') return '📖 Stories (questions)';
  if (c.startsWith('s:')) return '👂 ' + (SOUND_SKILLS.find((s) => s.id === c.slice(2))?.label ?? c.slice(2));
  return '🧱 ' + (PATTERNS.find((p) => p.id === c.slice(2))?.short ?? c.slice(2));
}

const ORDER = [...SOUND_SKILLS.map((s) => 's:' + s.id), ...PATTERNS.map((p) => 'w:' + p.id), 'stories'];

function Mastery({ pct, n }: { pct: number | null; n: number }) {
  if (pct === null) return <span className="m-cell m-none">–</span>;
  const [cls, icon, word] = pct >= 80 ? ['m-good', '✓', 'got it'] : pct >= 60 ? ['m-warn', '~', 'growing'] : ['m-crit', '!', 'needs help'];
  return (
    <span className={`m-cell ${cls}`} title={`${pct}% first-try accuracy over ${n} round${n === 1 ? '' : 's'}`}>
      {pct}%
      <small>{icon} {word}</small>
    </span>
  );
}

export function Reports({ ctx, studentId, onStudent }: { ctx: Ctx; studentId: string | null; onStudent: (id: string | null) => void }) {
  const { data } = ctx;
  const [days, setDays] = useState(30);
  const since = days ? Date.now() - days * 864e5 : 0;
  const results = useMemo(() => data.results.filter((r) => new Date(r.ts).getTime() >= since), [data.results, since]);
  const student = data.students.find((s) => s.id === studentId);

  const download = () => {
    const rows = (student ? results.filter((r) => r.studentId === student.id) : results).sort((a, b) => (a.ts < b.ts ? -1 : 1));
    const head = ['Date', 'Time', 'Student', 'Level', 'Activity', 'Word types', 'Correct (first try)', 'Total', 'Percent', 'Stars', 'Minutes', 'Missed'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = rows.map((r) => {
      const d = new Date(r.ts);
      const missed = (r.details || []).filter((x) => !x.correct || x.tries > 1).map((x) => x.item).join(' ');
      return [d.toLocaleDateString(), d.toLocaleTimeString(), r.studentName, r.level, r.label, r.patterns, r.correct, r.total, Math.round(pctOf(r)), r.stars, (r.seconds / 60).toFixed(1), missed].map(esc).join(',');
    });
    const blob = new Blob([[head.map(esc).join(','), ...lines].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${student ? student.name : data.klass.className}-reading-report.csv`.replace(/[^\w.-]+/g, '-');
    a.click();
  };

  return (
    <>
      <div className="t-row no-print" style={{ marginBottom: 16 }}>
        <select className="t-select" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Date range">
          {RANGES.map((r) => <option key={r.days} value={r.days}>{r.label}</option>)}
        </select>
        <select className="t-select" value={studentId ?? ''} onChange={(e) => onStudent(e.target.value || null)} aria-label="Student">
          <option value="">Whole class</option>
          {[...data.students].sort((a, b) => a.name.localeCompare(b.name)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <div style={{ flex: 1 }} />
        <button className="t-btn" onClick={download}>⬇ Download CSV</button>
        <button className="t-btn" onClick={() => print()}>🖨 Print</button>
      </div>
      {student ? <StudentReport student={student} results={results.filter((r) => r.studentId === student.id)} rangeLabel={RANGES.find((r) => r.days === days)!.label} onBack={() => onStudent(null)} /> : <ClassGrid ctx={ctx} results={results} onStudent={onStudent} />}
    </>
  );
}

function ClassGrid({ ctx, results, onStudent }: { ctx: Ctx; results: ResultRow[]; onStudent: (id: string) => void }) {
  const cols = ORDER.filter((c) => results.some((r) => columnsOf(r).includes(c)));
  const students = [...ctx.data.students].sort((a, b) => a.name.localeCompare(b.name));
  const cell = (s: Student, c: string) => {
    const rs = results.filter((r) => r.studentId === s.id && columnsOf(r).includes(c));
    return { pct: avg(rs.map(pctOf)), n: rs.length };
  };
  return (
    <div className="t-card">
      <h2>📊 Class progress</h2>
      <div className="legend-row">
        <span>First-try accuracy per skill:</span>
        <span className="m-cell m-good">80%+<small>✓ got it</small></span>
        <span className="m-cell m-warn">60–79%<small>~ growing</small></span>
        <span className="m-cell m-crit">under 60%<small>! needs help</small></span>
        <span>Click a name for their full report.</span>
      </div>
      {!cols.length ? (
        <div className="t-muted">No rounds played in this date range yet.</div>
      ) : (
        <div className="grid-wrap">
          <table className="t-table">
            <thead>
              <tr>
                <th>Student</th>
                <th className="rot">Rounds</th>
                {cols.map((c) => <th key={c} className="rot">{columnLabel(c)}</th>)}
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <td>
                    <span className="t-name">
                      <Avatar pic={s.avatar} />
                      <button className="t-link" onClick={() => onStudent(s.id)}>{s.name}</button>
                    </span>
                  </td>
                  <td style={{ textAlign: 'center' }}>{results.filter((r) => r.studentId === s.id).length}</td>
                  {cols.map((c) => {
                    const { pct, n } = cell(s, c);
                    return <td key={c} style={{ textAlign: 'center' }}><Mastery pct={pct} n={n} /></td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function StudentReport({ student, results, rangeLabel, onBack }: { student: Student; results: ResultRow[]; rangeLabel: string; onBack: () => void }) {
  const sorted = [...results].sort((a, b) => (a.ts < b.ts ? -1 : 1));
  const stars = sorted.reduce((n, r) => n + (Number(r.stars) || 0), 0);
  const minutes = Math.round(sorted.reduce((n, r) => n + (Number(r.seconds) || 0), 0) / 60);
  const days = new Set(sorted.map((r) => new Date(r.ts).toDateString())).size;

  // Items missed (or needing more than one try), most often first.
  const tricky = new Map<string, { item: string; level: string; misses: number; seen: number }>();
  for (const r of sorted) {
    for (const d of r.details || []) {
      const key = r.level + '|' + d.item;
      const t = tricky.get(key) ?? { item: d.item, level: r.level, misses: 0, seen: 0 };
      t.seen++;
      if (!d.correct || d.tries > 1) t.misses++;
      tricky.set(key, t);
    }
  }
  const trickyList = [...tricky.values()].filter((t) => t.misses > 0).sort((a, b) => b.misses - a.misses || b.seen - a.seen).slice(0, 18);

  const byCol = ORDER.map((c) => {
    const rs = sorted.filter((r) => columnsOf(r).includes(c));
    return { c, pct: avg(rs.map(pctOf)), n: rs.length, first: rs.length > 1 ? Math.round(pctOf(rs[0])) : null, last: rs.length > 1 ? Math.round(pctOf(rs[rs.length - 1])) : null };
  }).filter((x) => x.n);

  return (
    <>
      <div className="t-card">
        <h2>
          <Avatar pic={student.avatar} /> {student.name}
          <span className="t-muted" style={{ fontWeight: 400 }}>· {rangeLabel}</span>
          <span className="spacer" />
          <button className="t-btn small no-print" onClick={onBack}>← Whole class</button>
        </h2>
        <div className="tiles" style={{ marginBottom: 0 }}>
          <div className="stat"><div className="v">{sorted.length}</div><div className="k">rounds played</div></div>
          <div className="stat"><div className="v">{days}</div><div className="k">days practiced</div></div>
          <div className="stat"><div className="v">{minutes}</div><div className="k">minutes</div></div>
          <div className="stat"><div className="v">{avg(sorted.map(pctOf)) ?? '–'}{sorted.length ? '%' : ''}</div><div className="k">first-try accuracy</div></div>
          <div className="stat"><div className="v">⭐ {stars}</div><div className="k">stars earned</div></div>
        </div>
      </div>

      <div className="t-card">
        <h2>📈 Accuracy over time</h2>
        {sorted.length < 2 ? <div className="t-muted">The chart appears after two or more rounds.</div> : <ProgressChart results={sorted} />}
      </div>

      <div className="t-card">
        <h2>🧩 By skill</h2>
        {!byCol.length && <div className="t-muted">No rounds in this date range.</div>}
        {byCol.length > 0 && (
          <table className="t-table">
            <thead><tr><th>Skill</th><th>Rounds</th><th>Average</th><th>First round → latest</th></tr></thead>
            <tbody>
              {byCol.map((x) => (
                <tr key={x.c}>
                  <td>{columnLabel(x.c)}</td>
                  <td>{x.n}</td>
                  <td><Mastery pct={x.pct} n={x.n} /></td>
                  <td>
                    {x.first === null ? '–' : (
                      <>
                        {x.first}% → {x.last}%{' '}
                        <b style={{ color: x.last! > x.first ? '#006c10' : x.last! < x.first ? '#9c1f20' : '#6b5844' }}>
                          {x.last! > x.first ? `▲ ${x.last! - x.first}` : x.last! < x.first ? `▼ ${x.first - x.last!}` : '='}
                        </b>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="t-card">
        <h2>🔍 Tricky items</h2>
        <p className="t-muted" style={{ marginTop: 0 }}>
          Letters, words and questions {student.name} missed or needed more than one try on. 👂 Sound Builder · 🧱 Word Builder · 📖 Story questions
        </p>
        {!trickyList.length ? (
          <div className="t-muted">Nothing tricky yet. 🎉</div>
        ) : (
          <div className="chips">
            {trickyList.map((t) => (
              <span key={t.level + t.item} className="chip" style={{ cursor: 'default', fontFamily: t.level === 'stories' ? 'var(--ui)' : 'var(--read)', fontSize: t.level === 'stories' ? 14 : 18 }}>
                <span className="emoji" style={{ fontSize: 14 }}>{t.level === 'sounds' ? '👂' : t.level === 'words' ? '🧱' : '📖'}</span> {t.item}{' '}
                <span className="t-muted" style={{ fontSize: 13 }}>missed {t.misses} of {t.seen}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="t-card">
        <h2>🗓 Every round</h2>
        <table className="t-table">
          <thead><tr><th>Date</th><th>Activity</th><th>Score</th><th>Stars</th><th>Minutes</th><th>Missed</th></tr></thead>
          <tbody>
            {[...sorted].reverse().map((r) => (
              <tr key={r.id}>
                <td style={{ whiteSpace: 'nowrap' }}>{new Date(r.ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</td>
                <td>{r.label}</td>
                <td>{r.correct}/{r.total} ({Math.round(pctOf(r))}%)</td>
                <td className="emoji">{'⭐'.repeat(Number(r.stars) || 0)}</td>
                <td>{(r.seconds / 60).toFixed(1)}</td>
                <td className="t-muted" style={{ fontFamily: 'var(--read)' }}>
                  {(r.details || []).filter((d) => !d.correct || d.tries > 1).map((d) => d.item).join(', ') || '–'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** One series: first-try accuracy for each round, oldest to newest, with a hover tooltip. */
function ProgressChart({ results }: { results: ResultRow[] }) {
  const W = 900;
  const H = 260;
  const pad = { l: 44, r: 16, t: 14, b: 30 };
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const n = results.length;
  const x = (i: number) => pad.l + (n === 1 ? 0 : (i / (n - 1)) * (W - pad.l - pad.r));
  const y = (p: number) => pad.t + (1 - p / 100) * (H - pad.t - pad.b);
  const pts = results.map((r, i) => ({ x: x(i), y: y(pctOf(r)), r }));
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const dateTicks = [0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i);
  const LINE = '#e8711a';
  const oneDay = new Date(results[0].ts).toDateString() === new Date(results[n - 1].ts).toDateString();
  const tickLabel = (iso: string) =>
    oneDay
      ? new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
      : new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    pts.forEach((p, i) => {
      if (Math.abs(p.x - px) < Math.abs(pts[best].x - px)) best = i;
    });
    setHover(best);
  };

  const hp = hover !== null ? pts[hover] : null;
  return (
    <div className="chart-box" ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="First-try accuracy for each round" onPointerMove={onMove} onPointerLeave={() => setHover(null)} style={{ touchAction: 'none' }}>
        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke={v === 0 ? '#c2c2c2' : '#e7e7e7'} strokeWidth="1" />
            <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="#8a7660">{v}%</text>
          </g>
        ))}
        <line x1={pad.l} x2={W - pad.r} y1={y(80)} y2={y(80)} stroke="#0aac23" strokeDasharray="4 4" strokeWidth="1" />
        <text x={W - pad.r} y={y(80) - 5} textAnchor="end" fontSize="11" fill="#006c10">80% goal</text>
        {dateTicks.map((i) => (
          <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} fontSize="12" fill="#8a7660">
            {tickLabel(results[i].ts)}
          </text>
        ))}
        <path d={path} fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={hover === i ? 6 : 4} fill={LINE} stroke="#fff" strokeWidth="2" />
        ))}
        {hp && <line x1={hp.x} x2={hp.x} y1={pad.t} y2={H - pad.b} stroke="#c2c2c2" strokeWidth="1" />}
      </svg>
      {hp && (
        <div className="chart-tip" style={{ left: `${(hp.x / W) * 100}%`, top: `${(hp.y / H) * 100}%` }}>
          <b>{Math.round(pctOf(hp.r))}%</b> · {hp.r.correct}/{hp.r.total}
          <br />
          {hp.r.label}
          <br />
          {new Date(hp.r.ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
        </div>
      )}
    </div>
  );
}
