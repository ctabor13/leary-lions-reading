import { useState } from 'react';
import { SOUND_SKILLS, soundSkill } from '../data/phonics';
import { LIBRARY, storiesFor } from '../data/stories';
import { PATTERNS, patternInfo } from '../data/words';
import { LEVELS } from '../kid/KidApp';
import type { Assignment, LetterCase, PatternId, SoundSkill, WordMode } from '../types';
import type { Ctx } from './TeacherApp';

function autoTitle(a: Partial<Assignment>, storyTitle?: string) {
  const pats = (a.patterns ?? []).map((p) => patternInfo(p)?.short).filter(Boolean).join(' + ');
  if (a.level === 'sounds') {
    const s = soundSkill(a.skill ?? '');
    const letters = a.letters ? `: ${a.letters.split('').join(' ')}` : '';
    return (s?.kid ?? 'Sounds') + (a.skill?.startsWith('letter') ? letters : pats ? `: ${pats}` : '');
  }
  if (a.level === 'words') return `Build ${pats || 'words'}`;
  return storyTitle ? `Story: ${storyTitle}` : `Story: ${pats || 'any'}`;
}

export function Assignments({ ctx }: { ctx: Ctx }) {
  const { data } = ctx;
  const [edit, setEdit] = useState<Partial<Assignment> | null>(null);

  const who = (a: Assignment) => {
    if (a.targetType === 'class') return 'Whole class';
    const names = a.targetIds
      .map((id) => (a.targetType === 'group' ? data.groups.find((g) => g.id === id)?.name : data.students.find((s) => s.id === id)?.name))
      .filter(Boolean);
    return names.join(', ') || '(nobody yet)';
  };
  const doneCount = (a: Assignment) => new Set(data.results.filter((r) => r.assignmentId === a.id).map((r) => r.studentId)).size;

  const list = [...data.assignments].sort((a, b) => Number(b.active) - Number(a.active) || (a.createdAt < b.createdAt ? 1 : -1));

  return (
    <>
      <div className="t-card">
        <h2>
          🎯 Assignments<span className="spacer" />
          <button className="t-btn primary" onClick={() => setEdit({ level: 'sounds', skill: 'rhyme', targetType: 'class', targetIds: [], active: true, count: 8, letterCase: 'lower' })}>
            + New assignment
          </button>
        </h2>
        <p className="t-muted" style={{ marginTop: 0 }}>Kids see active assignments as missions on their home screen. Turn one off to hide it without losing its scores.</p>
        {!list.length && <div className="t-muted">No assignments yet.</div>}
        {list.length > 0 && (
          <table className="t-table">
            <thead>
              <tr><th>On</th><th>Mission</th><th>Level</th><th>For</th><th>Kids who played</th><th /></tr>
            </thead>
            <tbody>
              {list.map((a) => {
                const lv = LEVELS.find((l) => l.id === a.level);
                return (
                  <tr key={a.id} style={{ opacity: a.active ? 1 : 0.55 }}>
                    <td>
                      <button className={`toggle ${a.active ? 'on' : ''}`} aria-label="Active" onClick={() => ctx.act(() => ctx.t.saveAssignment({ ...a, active: !a.active }), a.active ? 'Hidden from kids' : 'Showing to kids')} />
                    </td>
                    <td><b>{a.title}</b></td>
                    <td><span className="emoji">{lv?.icon}</span> {lv?.name}</td>
                    <td className="t-muted">{who(a)}</td>
                    <td>{doneCount(a)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="t-btn small" onClick={() => setEdit(a)}>Edit</button>{' '}
                      <button className="t-btn small danger" onClick={() => confirm(`Delete "${a.title}"? Scores already saved stay.`) && ctx.act(() => ctx.t.deleteAssignment(a.id), 'Deleted')}>
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {edit && <Editor ctx={ctx} initial={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function Editor({ ctx, initial, onClose }: { ctx: Ctx; initial: Partial<Assignment>; onClose: () => void }) {
  const { data } = ctx;
  const [a, setA] = useState<Partial<Assignment>>(initial);
  const [titleTouched, setTitleTouched] = useState(!!initial.id);
  const storyTitle = [...LIBRARY, ...data.stories].find((s) => s.id === a.storyId)?.title;
  const title = titleTouched ? a.title ?? '' : autoTitle(a, storyTitle);
  const set = (patch: Partial<Assignment>) => setA((x) => ({ ...x, ...patch }));
  const togglePat = (p: PatternId) => {
    const cur = a.patterns ?? [];
    set({ patterns: cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p] });
  };
  const toggleTarget = (id: string) => {
    const cur = a.targetIds ?? [];
    set({ targetIds: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  };

  const usesPatterns = a.level === 'words' || a.level === 'stories' || ['first-sound', 'last-sound', 'chains'].includes(a.skill ?? '');
  const valid =
    (a.targetType === 'class' || (a.targetIds?.length ?? 0) > 0) && (a.level !== 'words' || (a.patterns?.length ?? 0) > 0);

  const save = async () => {
    const out = { ...a, title };
    if (out.level === 'words') out.skill = 'build';
    if (out.level === 'stories') out.skill = 'read';
    if (await ctx.act(() => ctx.t.saveAssignment(out), 'Assignment saved')) onClose();
  };

  const storyOptions = a.level === 'stories' ? storiesFor(a.patterns) : [];
  const customOptions = data.stories.filter((s) => !(a.patterns?.length) || s.patterns.some((p) => a.patterns!.includes(p)));

  return (
    <div className="t-modal-bg" onClick={onClose}>
      <div className="t-modal" onClick={(e) => e.stopPropagation()}>
        <h2>{a.id ? 'Edit assignment' : 'New assignment'}</h2>

        <div className="t-field">
          <span className="t-label">1. Who is it for?</span>
          <div className="t-row">
            {(['class', 'group', 'student'] as const).map((t) => (
              <span key={t} className={`chip ${a.targetType === t ? 'on' : ''}`} onClick={() => set({ targetType: t, targetIds: [] })}>
                {t === 'class' ? 'Whole class' : t === 'group' ? 'Groups' : 'Certain students'}
              </span>
            ))}
          </div>
          {a.targetType === 'group' && (
            <div className="chips">
              {!data.groups.length && <span className="t-muted">Make groups on the Groups tab first.</span>}
              {data.groups.map((g) => (
                <span key={g.id} className={`chip ${a.targetIds?.includes(g.id) ? 'on' : ''}`} onClick={() => toggleTarget(g.id)}>{g.name}</span>
              ))}
            </div>
          )}
          {a.targetType === 'student' && (
            <div className="chips">
              {[...data.students].sort((x, y) => x.name.localeCompare(y.name)).map((s) => (
                <span key={s.id} className={`chip ${a.targetIds?.includes(s.id) ? 'on' : ''}`} onClick={() => toggleTarget(s.id)}>
                  <span className="emoji">{s.avatar}</span> {s.name}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="t-field">
          <span className="t-label">2. Which level?</span>
          <div className="choice-cards">
            {LEVELS.map((l) => (
              <button
                key={l.id}
                className={`choice-card ${a.level === l.id ? 'on' : ''}`}
                onClick={() =>
                  set({
                    level: l.id,
                    skill: l.id === 'sounds' ? 'rhyme' : l.id === 'words' ? 'build' : 'read',
                    count: l.id === 'sounds' ? 8 : l.id === 'words' ? 6 : undefined,
                    mode: l.id === 'words' ? 'mixed' : undefined,
                    chunks: l.id === 'words' ? true : undefined,
                    storyId: undefined,
                  })
                }
              >
                <span className="ic emoji">{l.icon}</span>
                <b>Level {l.num}: {l.name}</b>
              </button>
            ))}
          </div>
        </div>

        {a.level === 'sounds' && (
          <div className="t-field">
            <span className="t-label">3. Which skill?</span>
            <div className="choice-cards">
              {SOUND_SKILLS.map((s) => (
                <button key={s.id} className={`choice-card ${a.skill === s.id ? 'on' : ''}`} onClick={() => set({ skill: s.id as SoundSkill })}>
                  <span className="ic emoji">{s.icon}</span>
                  <b>{s.label}</b>
                  <span className="t-muted">{s.blurb}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {a.level === 'sounds' && (a.skill === 'letter-names' || a.skill === 'letter-sounds') && (
          <div className="t-row" style={{ alignItems: 'flex-start' }}>
            <div className="t-field">
              <label>Letters to practice (blank = all)</label>
              <input className="t-input" placeholder="s a t p i n" value={a.letters ?? ''} onChange={(e) => set({ letters: e.target.value.replace(/[^a-zA-Z ]/g, '') })} />
            </div>
            <div className="t-field">
              <label>Letters shown as</label>
              <select className="t-select" value={a.letterCase ?? 'lower'} onChange={(e) => set({ letterCase: e.target.value as LetterCase })}>
                <option value="lower">lowercase</option>
                <option value="upper">UPPERCASE</option>
                {a.skill === 'letter-names' && <option value="match">Match big to little (B → b)</option>}
              </select>
            </div>
          </div>
        )}

        {usesPatterns && (
          <div className="t-field">
            <span className="t-label">
              {a.level === 'sounds' ? 'Word types (optional)' : '3. What kind of words?'}
            </span>
            <div className="chips">
              {PATTERNS.map((p) => (
                <span key={p.id} className={`chip ${a.patterns?.includes(p.id) ? 'on' : ''}`} onClick={() => togglePat(p.id)} title={p.example}>
                  {p.label}
                </span>
              ))}
            </div>
          </div>
        )}

        {a.level === 'words' && (
          <div className="t-row" style={{ alignItems: 'flex-start' }}>
            <div className="t-field">
              <label>How kids get the word</label>
              <select className="t-select" value={a.mode ?? 'mixed'} onChange={(e) => set({ mode: e.target.value as WordMode })}>
                <option value="picture">See a picture, build the word</option>
                <option value="listen">Hear the word, build it</option>
                <option value="mixed">Mix of both</option>
              </select>
            </div>
            <div className="t-field">
              <label>Tiles</label>
              <select className="t-select" value={a.chunks === false ? 'letters' : 'chunks'} onChange={(e) => set({ chunks: e.target.value === 'chunks' })}>
                <option value="chunks">Sound chunks (sh, ai, ar, syllables)</option>
                <option value="letters">Single letters</option>
              </select>
            </div>
          </div>
        )}

        {(a.level === 'sounds' || a.level === 'words') && (
          <div className="t-field" style={{ maxWidth: 220 }}>
            <label>Questions per round</label>
            <select className="t-select" value={a.count ?? 8} onChange={(e) => set({ count: Number(e.target.value) })}>
              {[4, 5, 6, 8, 10, 12].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        )}

        {a.level === 'stories' && (
          <div className="t-field">
            <span className="t-label">4. Which story?</span>
            <select className="t-select" value={a.storyId ?? ''} onChange={(e) => set({ storyId: e.target.value || undefined })}>
              <option value="">Let kids pick from stories that fit these word types</option>
              <optgroup label="Story library (kids choose the characters)">
                {storyOptions.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              </optgroup>
              {customOptions.length > 0 && (
                <optgroup label="Your stories">
                  {customOptions.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                </optgroup>
              )}
            </select>
            <span className="t-muted">Turn the computer reader on or off for each child on the Students tab.</span>
          </div>
        )}

        <div className="t-field">
          <label>Mission name kids see</label>
          <input className="t-input" value={title} onChange={(e) => { setTitleTouched(true); set({ title: e.target.value }); }} />
        </div>

        <div className="t-row">
          <button className="t-btn primary" disabled={!valid} onClick={save}>Save assignment</button>
          <button className="t-btn" onClick={onClose}>Cancel</button>
          {!valid && <span className="t-muted">{a.level === 'words' && !a.patterns?.length ? 'Pick at least one word type.' : 'Pick who it is for.'}</span>}
        </div>
      </div>
    </div>
  );
}
