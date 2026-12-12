import { useEffect, useMemo, useRef, useState } from 'react';
import { patternInfo } from '../data/words';
import { buildStory, LIBRARY, NAMES, storiesFor, type BuiltStory, type Hero, type LibraryStory } from '../data/stories';
import { burst, centerOf } from '../lib/confetti';
import { sfx } from '../lib/sound';
import { hush, say, sayTracked } from '../lib/speech';
import type { ActivitySpec, CustomStory } from '../types';
import { Btn } from '../ui/common';
import { cheer, RoundShell, useRound, type RoundOutcome } from './round';

const COVER_COLORS = ['#ff7a59', '#8f6bff', '#2ec4b6', '#ff4f8b', '#3a86ff', '#f9844a', '#43aa8b', '#b5179e'];

type Phase = 'pick' | 'name' | 'hero' | 'building' | 'read' | 'quiz';

export function StoryGame(props: {
  spec: ActivitySpec;
  stars: number;
  readAloud: boolean;
  customStories: CustomStory[];
  onExit: () => void;
  onFinish: (o: RoundOutcome, label: string) => void;
}) {
  const custom = props.customStories;
  const fixedLib = LIBRARY.find((s) => s.id === props.spec.storyId);
  const fixedCustom = custom.find((s) => s.id === props.spec.storyId);
  const [lib, setLib] = useState<LibraryStory | undefined>(fixedLib);
  const [name, setName] = useState<string>('');
  const [story, setStory] = useState<BuiltStory | undefined>(
    fixedCustom ? { id: fixedCustom.id, title: fixedCustom.title, pages: fixedCustom.pages, questions: fixedCustom.questions } : undefined,
  );
  const [phase, setPhase] = useState<Phase>(fixedCustom ? 'read' : fixedLib ? 'name' : 'pick');
  const [mood, setMood] = useState<'idle' | 'happy' | 'talk' | 'think' | 'oops'>('idle');

  const choices = useMemo(() => {
    const libs = storiesFor(props.spec.patterns);
    const pats = props.spec.patterns ?? [];
    const cust = custom.filter((c) => !pats.length || c.patterns.some((p) => pats.includes(p)));
    return { libs, cust };
  }, [props.spec.patterns, custom]);

  const guideText: Record<Phase, string> = {
    pick: 'Pick a story!',
    name: 'Who is in your story?',
    hero: 'Pick an animal friend!',
    building: 'Building your story…',
    read: props.readAloud ? 'Read along with me!' : 'Read the story!',
    quiz: 'Answer the questions!',
  };

  useEffect(() => {
    const lines: Partial<Record<Phase, string>> = {
      pick: 'Pick a story to build!',
      name: 'Who should be in your story? Pick a name.',
      hero: 'Now pick an animal friend for the story.',
    };
    if (lines[phase]) {
      setMood('talk');
      const t = setTimeout(() => void say(lines[phase]!), 250);
      const m = setTimeout(() => setMood('idle'), 2200);
      return () => {
        clearTimeout(t);
        clearTimeout(m);
      };
    }
  }, [phase]);

  const pickHero = (h: Hero, el: Element) => {
    sfx.sparkle();
    const [x, y] = centerOf(el);
    burst(x, y, 40);
    setStory(buildStory(lib!, name, h));
    setPhase('building');
    setMood('happy');
    void say(`${name} and the ${h.word}! Let's build it!`);
    setTimeout(() => {
      sfx.fanfare();
      setPhase('read');
      setMood('idle');
    }, 2400);
  };

  if (phase === 'read' && story) {
    return (
      <Reader
        story={story}
        readAloud={props.readAloud}
        stars={props.stars}
        onExit={props.onExit}
        onDone={() => setPhase('quiz')}
      />
    );
  }
  if (phase === 'quiz' && story) {
    return (
      <Quiz
        story={story}
        readAloud={props.readAloud}
        stars={props.stars}
        onExit={props.onExit}
        onFinish={(o) => props.onFinish(o, `Story: ${story.title}`)}
      />
    );
  }

  return (
    <RoundShell title="Story Builder" progress={phase === 'pick' ? 0.05 : phase === 'name' ? 0.1 : 0.15} stars={props.stars} onExit={props.onExit} mood={mood} guideText={guideText[phase]}>
      {phase === 'pick' && (
        <div className="missions" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
          {choices.libs.map((s, i) => (
            <button
              key={s.id}
              className="cover"
              style={{ ['--c' as string]: COVER_COLORS[i % COVER_COLORS.length], animationDelay: `${i * 0.05}s` }}
              onClick={() => {
                sfx.page();
                setLib(s);
                setPhase('name');
              }}
            >
              <span className="c-pic emoji">{s.heroes.map((h) => h.pic).slice(0, 3).join('')}</span>
              <span>
                <div className="c-title">{s.title}</div>
                <div style={{ opacity: 0.85, fontSize: 16 }}>{s.pattern === 'cvc' ? 'short vowels' : patternInfo(s.pattern)?.short}</div>
              </span>
            </button>
          ))}
          {choices.cust.map((s, i) => (
            <button
              key={s.id}
              className="cover"
              style={{ ['--c' as string]: COVER_COLORS[(i + 3) % COVER_COLORS.length] }}
              onClick={() => {
                sfx.page();
                setStory({ id: s.id, title: s.title, pages: s.pages, questions: s.questions });
                setPhase('read');
              }}
            >
              <span className="c-pic emoji">{s.pages[0]?.pic || '📖'}</span>
              <span>
                <div className="c-title">{s.title}</div>
                <div style={{ opacity: 0.85, fontSize: 16 }}>from your teacher</div>
              </span>
            </button>
          ))}
        </div>
      )}
      {phase === 'name' && (
        <div className="avatar-grid">
          {NAMES.map((n, i) => (
            <button
              key={n.name}
              className="avatar-pick"
              style={{ animationDelay: `${i * 0.04}s` }}
              onClick={() => {
                sfx.tap();
                void say(n.name);
                setName(n.name);
                setPhase('hero');
              }}
            >
              <span className="emoji" style={{ fontSize: 60 }}>{n.pic}</span>
              <span style={{ fontFamily: 'var(--read)', fontSize: 28 }}>{n.name}</span>
            </button>
          ))}
        </div>
      )}
      {phase === 'hero' && lib && (
        <div className="choices">
          {lib.heroes.map((h) => (
            <button key={h.word} className="choice" onClick={(e) => pickHero(h, e.currentTarget)}>
              <span className="pic emoji">{h.pic}</span>
              <span className="label">{h.word}</span>
            </button>
          ))}
        </div>
      )}
      {phase === 'building' && story && (
        <div className="book" style={{ minHeight: 300, animation: 'pop-in 0.6s cubic-bezier(0.2,1.6,0.4,1)' }}>
          <div className="book-page pic-side emoji">{story.hero?.pic}📖</div>
          <div className="book-page text-side" style={{ fontSize: 50 }}>{story.title}</div>
        </div>
      )}
    </RoundShell>
  );
}

function Reader(props: { story: BuiltStory; readAloud: boolean; stars: number; onExit: () => void; onDone: () => void }) {
  const { story } = props;
  const [page, setPage] = useState(0);
  const [hi, setHi] = useState(-1);
  const [turning, setTurning] = useState(false);
  const [mood, setMood] = useState<'idle' | 'talk' | 'happy'>('idle');
  const p = story.pages[page];
  const words = useMemo(() => p.text.split(/\s+/).filter(Boolean), [p.text]);
  const starts = useMemo(() => {
    const out: number[] = [];
    let at = 0;
    for (const w of words) {
      at = p.text.indexOf(w, at);
      out.push(at);
      at += w.length;
    }
    return out;
  }, [p.text, words]);

  const readPage = () => {
    let boundary = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    setMood('talk');
    void sayTracked(p.text, {
      rate: 0.8,
      onBoundary: (ci) => {
        boundary = true;
        if (timer) clearInterval(timer);
        let idx = 0;
        while (idx + 1 < starts.length && starts[idx + 1] <= ci) idx++;
        setHi(idx);
      },
      onStart: () => {
        // Voices that don't report words: step through them at reading pace.
        let i = 0;
        setTimeout(() => {
          if (boundary) return;
          setHi(0);
          timer = setInterval(() => {
            if (boundary) return clearInterval(timer);
            i++;
            if (i >= words.length) return clearInterval(timer);
            setHi(i);
          }, 430);
        }, 120);
      },
    }).then(() => {
      if (timer) clearInterval(timer);
      setHi(-1);
      setMood('idle');
    });
  };

  useEffect(() => {
    if (page === 0) {
      const t = setTimeout(() => {
        if (props.readAloud) void say(story.title).then(readPage);
        else void say('Read each page. Tap the arrow when you are ready for the next page.');
      }, 400);
      return () => {
        clearTimeout(t);
        hush();
      };
    }
    if (props.readAloud) {
      const t = setTimeout(readPage, 500);
      return () => {
        clearTimeout(t);
        hush();
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const go = (d: number) => {
    hush();
    setHi(-1);
    if (page + d >= story.pages.length) {
      sfx.sparkle();
      props.onDone();
      return;
    }
    if (page + d < 0) return;
    sfx.page();
    setTurning(true);
    setTimeout(() => setTurning(false), 450);
    setPage(page + d);
  };

  return (
    <RoundShell
      title={story.title}
      progress={(page + 1) / (story.pages.length + 1) * 0.6}
      stars={props.stars}
      onExit={props.onExit}
      mood={mood}
      guideText={page === 0 ? story.title : undefined}
    >
      <div className={`book ${turning ? 'turning' : ''}`} key={page}>
        <div className="book-page pic-side emoji">{p.pic || '📖'}</div>
        <div className="book-page text-side">
          <div>
            {words.map((w, i) => (
              <span key={i}>
                <span
                  className={`word ${hi === i ? 'on' : ''}`}
                  onClick={() => {
                    if (!props.readAloud) return;
                    setHi(i);
                    void say(w.replace(/[^A-Za-z'-]/g, '')).then(() => setHi(-1));
                  }}
                >
                  {w}
                </span>{' '}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="row" style={{ alignItems: 'center' }}>
        <Btn color="white" round onClick={() => go(-1)} disabled={page === 0} aria-label="Back a page">
          ⬅️
        </Btn>
        {props.readAloud && (
          <Btn color="sky" onClick={readPage}>
            🔊 Read to me
          </Btn>
        )}
        <div className="page-dots">
          {story.pages.map((_, i) => (
            <span key={i} className={i === page ? 'on' : ''} />
          ))}
        </div>
        <Btn color={page === story.pages.length - 1 ? 'leaf' : 'coral'} round onClick={() => go(1)} aria-label="Next page">
          {page === story.pages.length - 1 ? '✅' : '➡️'}
        </Btn>
      </div>
    </RoundShell>
  );
}

function Quiz(props: { story: BuiltStory; readAloud: boolean; stars: number; onExit: () => void; onFinish: (o: RoundOutcome) => void }) {
  const qs = props.story.questions;
  const round = useRound(qs.length);
  const q = qs[round.index];
  const [picked, setPicked] = useState<number | null>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (round.done) props.onFinish(round.outcome());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.done]);

  const readQ = () => {
    if (!q) return;
    void say(`${q.q} ${q.choices.join('? ')}?`);
  };

  useEffect(() => {
    setPicked(null);
    if (!q) return;
    const t = setTimeout(() => {
      if (round.index === 0) void say(props.readAloud ? `Now some questions. ${q.q}` : 'Now answer some questions about the story.').then(() => props.readAloud && readQ());
      else if (props.readAloud) readQ();
    }, 400);
    return () => {
      clearTimeout(t);
      hush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.index]);

  if (!q) return null;

  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    const ok = i === q.answer;
    round.record({ item: q.q, answer: q.choices[i], correct: ok, tries: 1 });
    if (ok) {
      round.setMood('happy');
      cheer(refs.current[i], 'Yes! You got it!');
    } else {
      sfx.wrong();
      round.setMood('oops');
      void say(`Not quite. The answer is: ${q.choices[q.answer]}.`);
    }
    setTimeout(() => {
      round.setMood('idle');
      round.next();
    }, ok ? 2000 : 3200);
  };

  return (
    <RoundShell
      title="Questions"
      progress={0.6 + (round.index / qs.length) * 0.4}
      stars={props.stars}
      onExit={props.onExit}
      mood={round.mood}
      streak={round.streakShow}
      guideText={`Question ${round.index + 1} of ${qs.length}`}
    >
      <div className="prompt-text" style={{ fontFamily: 'var(--read)', fontSize: 38, borderRadius: 30, padding: '14px 30px' }} key={round.index}>
        {q.q}
      </div>
      <div className="choices">
        {q.choices.map((c, i) => {
          const cls = picked === null ? '' : i === q.answer ? (picked === i ? 'right' : 'reveal') : picked === i ? 'wrong' : 'dim';
          return (
            <button key={round.index + '-' + i} ref={(el) => { refs.current[i] = el; }} className={`choice ${cls}`} style={{ minWidth: 220 }} onClick={() => choose(i)}>
              {q.pics?.[i] && <span className="pic emoji">{q.pics[i]}</span>}
              <span className="label" style={{ fontSize: 28 }}>{c}</span>
              {picked !== null && i === q.answer && <span className="emoji" style={{ position: 'absolute', top: -14, right: -10, fontSize: 40 }}>✅</span>}
              {picked === i && i !== q.answer && <span className="emoji" style={{ position: 'absolute', top: -14, right: -10, fontSize: 40 }}>❌</span>}
            </button>
          );
        })}
      </div>
      {props.readAloud && (
        <button className="btn white hear-again" onClick={() => { sfx.tap(); readQ(); }}>
          🔊 Hear it again
        </button>
      )}
    </RoundShell>
  );
}
