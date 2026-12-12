import { useState } from 'react';
import { checkText } from '../data/decodable';
import { buildStory, LIBRARY, NAMES, storiesFor } from '../data/stories';
import { PATTERNS, patternInfo } from '../data/words';
import type { CustomStory, PatternId, StoryQuestion } from '../types';
import type { Ctx } from './TeacherApp';

export function Stories({ ctx }: { ctx: Ctx }) {
  const [edit, setEdit] = useState<Partial<CustomStory> | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [filter, setFilter] = useState<PatternId[]>([]);
  const lib = storiesFor(filter.length ? filter : undefined);

  return (
    <>
      <div className="t-card">
        <h2>
          ✏️ Your stories<span className="spacer" />
          <button className="t-btn primary" onClick={() => setEdit({ title: '', patterns: [], pages: [{ text: '', pic: '' }], questions: [] })}>
            + Write a story
          </button>
        </h2>
        {!ctx.data.stories.length && <div className="t-muted">Write your own decodable story, or start from a library story below and change it.</div>}
        <div className="choice-cards">
          {ctx.data.stories.map((s) => (
            <div key={s.id} className="choice-card" style={{ cursor: 'default' }}>
              <span className="ic emoji">{s.pages[0]?.pic || '📖'}</span>
              <b>{s.title}</b>
              <div className="t-muted">{s.pages.length} pages · {s.questions.length} questions</div>
              <div className="t-muted" style={{ marginBottom: 8 }}>{s.patterns.map((p) => patternInfo(p)?.short).join(', ')}</div>
              <button className="t-btn small" onClick={() => setEdit(s)}>Edit</button>{' '}
              <button className="t-btn small danger" onClick={() => confirm(`Delete "${s.title}"?`) && ctx.act(() => ctx.t.deleteStory(s.id), 'Deleted')}>
                Delete
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="t-card">
        <h2>📚 Story library</h2>
        <p className="t-muted" style={{ marginTop: 0 }}>
          Every library story is decodable for its word type, plus common sight words. Kids pick a name and an animal, and the story is built
          with their choices. Pick word types to see the stories that fit.
        </p>
        <div className="chips" style={{ marginBottom: 14 }}>
          {PATTERNS.map((p) => (
            <span key={p.id} className={`chip ${filter.includes(p.id) ? 'on' : ''}`} onClick={() => setFilter(filter.includes(p.id) ? filter.filter((x) => x !== p.id) : [...filter, p.id])}>
              {p.short}
            </span>
          ))}
        </div>
        <div className="choice-cards">
          {lib.map((s) => (
            <div key={s.id} className="choice-card" style={{ cursor: 'default' }}>
              <span className="ic emoji">{s.heroes.map((h) => h.pic).join('')}</span>
              <b>{s.title}</b>
              <div className="t-muted" style={{ marginBottom: 8 }}>{s.pattern === 'cvc' ? 'short vowels (CVC)' : patternInfo(s.pattern)?.label}</div>
              <button className="t-btn small" onClick={() => setPreview(preview === s.id ? null : s.id)}>{preview === s.id ? 'Hide' : 'Read it'}</button>{' '}
              <button
                className="t-btn small"
                onClick={() => {
                  const built = buildStory(s, NAMES[0].name, s.heroes[0]);
                  setEdit({
                    title: built.title + ' (my version)',
                    patterns: s.pattern === 'cvc' ? ['cvc-a', 'cvc-e', 'cvc-i', 'cvc-o', 'cvc-u'] : [s.pattern],
                    pages: built.pages,
                    questions: built.questions,
                  });
                }}
              >
                Copy and change
              </button>
              {preview === s.id && (
                <div className="decode" style={{ marginTop: 10 }}>
                  {buildStory(s, NAMES[0].name, s.heroes[0]).pages.map((p, i) => (
                    <div key={i}><span className="emoji">{p.pic}</span> {p.text}</div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        <p className="t-muted">{LIBRARY.length} stories in the library.</p>
      </div>
      {edit && <StoryEditor ctx={ctx} initial={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function StoryEditor({ ctx, initial, onClose }: { ctx: Ctx; initial: Partial<CustomStory>; onClose: () => void }) {
  const [s, setS] = useState<Partial<CustomStory>>(initial);
  const pats = s.patterns ?? [];
  const pages = s.pages ?? [];
  const qs = s.questions ?? [];
  const names = NAMES.map((n) => n.name).concat(ctx.data.students.map((x) => x.name));
  const setPage = (i: number, patch: Partial<{ text: string; pic: string }>) => setS({ ...s, pages: pages.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const setQ = (i: number, patch: Partial<StoryQuestion>) => setS({ ...s, questions: qs.map((q, j) => (j === i ? { ...q, ...patch } : q)) });
  const allText = pages.map((p) => p.text).join(' ');
  const badWords = [...new Set(checkText(allText, pats, names).filter((w) => !w.ok).map((w) => w.token.replace(/[^A-Za-z']/g, '').toLowerCase()))].filter(Boolean);

  return (
    <div className="t-modal-bg" onClick={onClose}>
      <div className="t-modal" style={{ width: 'min(900px, 100%)' }} onClick={(e) => e.stopPropagation()}>
        <h2>{s.id ? 'Edit story' : 'New story'}</h2>
        <div className="t-field">
          <label>Title</label>
          <input className="t-input" value={s.title ?? ''} onChange={(e) => setS({ ...s, title: e.target.value })} />
        </div>
        <div className="t-field">
          <span className="t-label">Word types this story practices</span>
          <div className="chips">
            {PATTERNS.map((p) => (
              <span key={p.id} className={`chip ${pats.includes(p.id) ? 'on' : ''}`} onClick={() => setS({ ...s, patterns: pats.includes(p.id) ? pats.filter((x) => x !== p.id) : [...pats, p.id] })}>
                {p.short}
              </span>
            ))}
          </div>
        </div>

        <span className="t-label">Pages (a picture emoji and one or two sentences each)</span>
        {pages.map((p, i) => (
          <div key={i} className="page-edit">
            <input className="t-input emoji" style={{ fontSize: 28, textAlign: 'center' }} value={p.pic} placeholder="🐱" onChange={(e) => setPage(i, { pic: e.target.value })} aria-label={`Page ${i + 1} picture`} />
            <div>
              <textarea className="t-textarea" value={p.text} placeholder={`Page ${i + 1}`} onChange={(e) => setPage(i, { text: e.target.value })} />
              {p.text.trim() && (
                <div className="decode">
                  {checkText(p.text, pats, names).map((w, j) =>
                    w.kind === 'space' ? w.token : <span key={j} className={w.ok ? (w.kind === 'sight' ? 'sight' : '') : 'bad'} title={w.ok ? String(w.kind) : 'Not in the word types you picked'}>{w.token}</span>,
                  )}
                </div>
              )}
            </div>
            <button className="t-btn small danger" onClick={() => setS({ ...s, pages: pages.filter((_, j) => j !== i) })} aria-label="Remove page">✕</button>
          </div>
        ))}
        <button className="t-btn" onClick={() => setS({ ...s, pages: [...pages, { text: '', pic: '' }] })}>+ Page</button>
        <p className="t-muted">
          {badWords.length ? (
            <>Words outside your word types (underlined in red): <b>{badWords.join(', ')}</b>. That's fine if your kids know them; purple words are sight words.</>
          ) : (
            'Every word fits your word types or the sight word list. ✓'
          )}
        </p>

        <span className="t-label">Comprehension questions (kids get one try and see the right answer right away)</span>
        {qs.map((q, i) => (
          <div key={i} className="t-card" style={{ padding: 12, marginTop: 8 }}>
            <div className="t-row" style={{ marginBottom: 8 }}>
              <input className="t-input" style={{ flex: 1 }} placeholder="Question" value={q.q} onChange={(e) => setQ(i, { q: e.target.value })} />
              <button className="t-btn small danger" onClick={() => setS({ ...s, questions: qs.filter((_, j) => j !== i) })}>✕</button>
            </div>
            {q.choices.map((c, j) => (
              <div key={j} className="t-row" style={{ marginBottom: 6 }}>
                <input type="radio" name={'ans' + i} checked={q.answer === j} onChange={() => setQ(i, { answer: j })} aria-label="Correct answer" />
                <input className="t-input emoji" style={{ width: 60, textAlign: 'center' }} placeholder="🐶" value={q.pics?.[j] ?? ''} onChange={(e) => setQ(i, { pics: q.choices.map((_, k) => (k === j ? e.target.value : q.pics?.[k] ?? '')) })} />
                <input className="t-input" style={{ flex: 1 }} placeholder={`Answer ${j + 1}`} value={c} onChange={(e) => setQ(i, { choices: q.choices.map((x, k) => (k === j ? e.target.value : x)) })} />
              </div>
            ))}
            <span className="t-muted">Pick the dot next to the right answer.</span>
          </div>
        ))}
        <div style={{ margin: '10px 0 18px' }}>
          <button className="t-btn" onClick={() => setS({ ...s, questions: [...qs, { q: '', choices: ['', '', ''], pics: ['', '', ''], answer: 0 }] })}>+ Question</button>
        </div>

        <div className="t-row">
          <button
            className="t-btn primary"
            onClick={async () => {
              const clean = {
                ...s,
                pages: pages.filter((p) => p.text.trim()),
                questions: qs.filter((q) => q.q.trim() && q.choices.filter((c) => c.trim()).length >= 2).map((q) => {
                  const keep = q.choices.map((c, k) => ({ c, p: q.pics?.[k] ?? '', k })).filter((x) => x.c.trim());
                  return { q: q.q, choices: keep.map((x) => x.c), pics: keep.map((x) => x.p), answer: Math.max(0, keep.findIndex((x) => x.k === q.answer)) };
                }),
              };
              if (await ctx.act(() => ctx.t.saveStory(clean), 'Story saved')) onClose();
            }}
          >
            Save story
          </button>
          <button className="t-btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
