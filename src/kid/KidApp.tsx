import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { APP_NAME } from '../config';
import { SOUND_SKILLS, soundSkill } from '../data/phonics';
import { patternInfo, PATTERNS, picFor } from '../data/words';
import { api, flushResults, localDate, saveResult } from '../lib/api';
import { sfx, unlockAudio } from '../lib/sound';
import { L } from '../lib/lines';
import { hush, say } from '../lib/speech';
import type { ActivitySpec, Assignment, ClassInfo, Level, ResultRow, Student, StudentHome } from '../types';
import { Avatar, AVATARS, Btn, Guide, Loading, Pic, rankFor, StarCount, World } from '../ui/common';
import { vh } from './SoundGame';
import { STARS_PER_STICKER, stickerCount, stickerOrder, STICKERS } from '../data/fun';
import { motion } from 'motion/react';
import { burst } from '../lib/confetti';
import { RoundEnd, starsFor, type RoundOutcome } from './round';
import { SoundGame } from './SoundGame';
import { StoryGame } from './StoryGame';
import { WordGame } from './WordGame';

const SESSION = 'llr-kid';

// The 3D world loads separately, so the rest of the game starts fast.
const WorldHome = lazy(() => import('../world/WorldHome'));

/** Whether this device can draw the 3D world (the 2D home is used if not, or with ?flat=1). */
function canDraw3D() {
  // ?flat=1 switches this device to the 2D home (for a slow Chromebook) and remembers it; ?flat=0 undoes it.
  const flat = new URLSearchParams(location.search).get('flat');
  if (flat === '1') localStorage.setItem('llr-flat', '1');
  if (flat === '0') localStorage.removeItem('llr-flat');
  if (localStorage.getItem('llr-flat') === '1') return false;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

interface Saved {
  classId: string;
  studentId?: string;
}

const loadSaved = (): Saved | null => {
  try {
    return JSON.parse(localStorage.getItem(SESSION) || 'null');
  } catch {
    return null;
  }
};

export const LEVELS: { id: Level; name: string; icon: string; art: string; c: string; d: string; num: number }[] = [
  { id: 'sounds', name: 'Sound Builder', icon: '👂', art: '👂🎵', c: '#ff7a59', d: '#d9502f', num: 1 },
  { id: 'words', name: 'Word Builder', icon: '🧱', art: '🔤🧱', c: '#8f6bff', d: '#6747d8', num: 2 },
  { id: 'stories', name: 'Story Builder', icon: '📖', art: '📖✨', c: '#2ec4b6', d: '#1a9488', num: 3 },
];

export function KidApp({ onTeacher }: { onTeacher: () => void }) {
  const [saved, setSaved] = useState<Saved | null>(() => {
    const fromLink = new URLSearchParams(location.search).get('class');
    const s = loadSaved();
    if (fromLink && s?.classId !== fromLink) return { classId: fromLink };
    return s;
  });

  const save = (s: Saved | null) => {
    setSaved(s);
    if (s) localStorage.setItem(SESSION, JSON.stringify(s));
    else localStorage.removeItem(SESSION);
  };

  if (!saved?.classId) return <PickClass onPick={(c) => save({ classId: c.id })} onTeacher={onTeacher} />;
  if (!saved.studentId)
    return (
      <PickStudent
        classId={saved.classId}
        onBack={() => save(null)}
        onPick={(s) => save({ classId: saved.classId, studentId: s.id })}
      />
    );
  return <Home classId={saved.classId} studentId={saved.studentId} onSignOut={() => save({ classId: saved.classId })} onBadClass={() => save(null)} />;
}

function PickClass({ onPick, onTeacher }: { onPick: (c: ClassInfo) => void; onTeacher: () => void }) {
  const [classes, setClasses] = useState<ClassInfo[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    api.listClasses().then(setClasses, (e) => setErr(e.message));
    const t = setTimeout(() => void say(L.tapTeacher()), 500);
    return () => clearTimeout(t);
  }, []);
  return (
    <World>
      <div className="center-col">
        <h1 className="title-xl">{APP_NAME}</h1>
        <Guide text="Tap your teacher!" mood="talk" />
        {err && <div className="err">{err}</div>}
        {!classes && !err && <Loading />}
        {classes && classes.length === 0 && (
          <div className="card" style={{ fontSize: 22, textAlign: 'center' }}>
            No classes yet. A teacher needs to make one first.
            <div style={{ marginTop: 14 }}>
              <Btn color="grape" onClick={onTeacher}>I'm a teacher</Btn>
            </div>
          </div>
        )}
        <div className="avatar-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
          {classes?.map((c, i) => (
            <button
              key={c.id}
              className="avatar-pick"
              style={{ animationDelay: `${i * 0.05}s` }}
              onClick={() => {
                unlockAudio();
                sfx.tap();
                onPick(c);
              }}
            >
              <Pic e="🍎" size={64} className="float" />
              <span>{c.teacherName}</span>
              <span style={{ fontSize: 16, color: 'var(--ink-soft)' }}>{c.className}</span>
            </button>
          ))}
        </div>
      </div>
    </World>
  );
}

function PickStudent({ classId, onPick, onBack }: { classId: string; onPick: (s: Student) => void; onBack: () => void }) {
  const [roster, setRoster] = useState<{ id: string; name: string; avatar: string }[] | null>(null);
  const [klass, setKlass] = useState<ClassInfo | null>(null);
  const [step, setStep] = useState<'list' | 'name' | 'avatar'>('list');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    Promise.all([api.getClass(classId), api.roster(classId)]).then(
      ([k, r]) => {
        setKlass(k);
        setRoster(r);
        if (!r.length) setStep('name');
      },
      (e) => {
        setErr(e.message);
        if (/not found/i.test(e.message)) setTimeout(onBack, 1800);
      },
    );
  }, [classId, onBack]);

  useEffect(() => {
    const lines = { list: L.findName(), name: L.typeName(), avatar: L.pickAnimal() };
    const t = setTimeout(() => void say(lines[step]), 300);
    return () => clearTimeout(t);
  }, [step]);

  const join = async (avatar: string) => {
    setBusy(true);
    setErr('');
    try {
      const s = await api.join(classId, name, avatar);
      sfx.sparkle();
      burst(innerWidth / 2, innerHeight / 2, 80);
      void say(L.hiThere());
      setTimeout(() => onPick(s), 700);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <World>
      <div className="topbar">
        <Btn color="white" round small icon="⬅️" onClick={step === 'list' || !roster?.length ? onBack : () => setStep(step === 'avatar' ? 'name' : 'list')} aria-label="Back">
        </Btn>
        <div className="spacer" />
        {klass && <span className="star-count" style={{ fontSize: 20 }}><Pic e="🍎" size={30} /> {klass.teacherName}</span>}
      </div>
      <div className="center-col" style={{ justifyContent: 'flex-start' }}>
        {err && <div className="err">{err}</div>}
        {!roster && !err && <Loading />}
        {roster && step === 'list' && (
          <>
            <Guide text="Tap your name!" mood="talk" />
            <div className="avatar-grid">
              {roster.map((s, i) => (
                <button
                  key={s.id}
                  className="avatar-pick"
                  style={{ animationDelay: `${Math.min(i, 20) * 0.03}s` }}
                  onClick={() => {
                    unlockAudio();
                    sfx.tap();
                    onPick({ ...s, classId, readAloud: false, createdAt: '' });
                  }}
                >
                  <Avatar pic={s.avatar} />
                  <span style={{ fontFamily: 'var(--read)' }}>{s.name}</span>
                </button>
              ))}
            </div>
            <Btn color="grape" big icon="✨" onClick={() => setStep('name')}>
              I'm new!
            </Btn>
          </>
        )}
        {step === 'name' && (
          <>
            <Guide text="Type your first name." mood="talk" />
            <input
              className="name-input"
              autoFocus
              maxLength={20}
              value={name}
              placeholder="Name"
              onChange={(e) => {
                sfx.tap();
                setName(e.target.value.replace(/[^\p{L}' -]/gu, ''));
              }}
              onKeyDown={(e) => e.key === 'Enter' && name.trim() && setStep('avatar')}
            />
            <Btn color="leaf" big disabled={!name.trim()} onClick={() => setStep('avatar')}>
              Next <Pic e="➡️" size={36} />
            </Btn>
          </>
        )}
        {step === 'avatar' && (
          <>
            <Guide text={`Hi ${name.trim()}! Pick your animal.`} mood="happy" />
            <div className="avatar-grid">
              {AVATARS.map((a, i) => (
                <button key={a} className="avatar-pick" disabled={busy} style={{ animationDelay: `${i * 0.025}s` }} onClick={() => { sfx.tap(); void join(a); }}>
                  <Avatar pic={a} size="xl" />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </World>
  );
}

type Screen =
  | { kind: 'home' }
  | { kind: 'hub'; level: Level }
  | { kind: 'play'; spec: ActivitySpec; assignment?: Assignment; label: string };

function specLabel(spec: ActivitySpec) {
  if (spec.level === 'sounds') return soundSkill(spec.skill)?.label ?? 'Sounds';
  if (spec.level === 'words') return 'Word Builder: ' + (spec.patterns ?? []).map((p) => patternInfo(p)?.short).join(', ');
  return 'Story Builder';
}

function Home({ classId, studentId, onSignOut, onBadClass }: { classId: string; studentId: string; onSignOut: () => void; onBadClass: () => void }) {
  const [home, setHome] = useState<StudentHome | null>(null);
  const [err, setErr] = useState('');
  const [screen, setScreen] = useState<Screen>({ kind: 'home' });
  const [end, setEnd] = useState<{ outcome: RoundOutcome; screen: Screen & { kind: 'play' } } | null>(null);
  const [extraStars, setExtraStars] = useState(0);
  const [playKey, setPlayKey] = useState(0);
  const [book, setBook] = useState(false);
  const [use3D] = useState(canDraw3D);

  const load = useCallback(() => {
    api.home(classId, studentId).then(
      (h) => {
        setHome(h);
        setExtraStars(0);
      },
      (e) => {
        setErr(e.message);
        if (/not found|could not find/i.test(e.message)) setTimeout(onSignOut, 2500);
        if (/class was not found/i.test(e.message)) setTimeout(onBadClass, 2500);
      },
    );
  }, [classId, studentId, onSignOut, onBadClass]);

  useEffect(() => {
    load();
    void flushResults();
  }, [load]);

  useEffect(() => {
    if (home && screen.kind === 'home') {
      const t = setTimeout(() => void say(home.assignments.length ? L.homeMissions() : L.homeFree()), 400);
      return () => clearTimeout(t);
    }
  }, [home, screen.kind]);

  if (err && !home)
    return (
      <World>
        <div className="center-col">
          <div className="err">{err}</div>
          <Btn color="sky" onClick={() => { setErr(''); load(); }}>Try again</Btn>
        </div>
      </World>
    );
  if (!home)
    return (
      <World>
        <div className="center-col">
          <Loading text="Getting your games ready…" />
        </div>
      </World>
    );

  const stars = home.stars + extraStars;
  const goHome = () => {
    hush();
    setEnd(null);
    setScreen({ kind: 'home' });
    load();
  };

  const finish = (s: Screen & { kind: 'play' }, outcome: RoundOutcome, label?: string) => {
    const earned = starsFor(outcome.details);
    const now = new Date();
    const row: ResultRow = {
      id: 'r_' + now.getTime().toString(36) + Math.random().toString(36).slice(2, 7),
      ts: now.toISOString(),
      classId,
      studentId,
      studentName: home.student.name,
      level: s.spec.level,
      skill: s.spec.skill,
      label: label ?? s.label,
      patterns: (s.spec.patterns ?? []).join(' '),
      correct: outcome.details.filter((d) => d.correct && d.tries === 1).length,
      total: outcome.details.length,
      stars: earned,
      seconds: outcome.seconds,
      assignmentId: s.assignment?.id,
      details: outcome.details,
      date: localDate(now),
    };
    void saveResult(row);
    setExtraStars((x) => x + earned);
    if (s.assignment) setHome((h) => h && { ...h, doneToday: { ...h.doneToday, [s.assignment!.id]: Math.max(h.doneToday[s.assignment!.id] ?? 0, earned) } });
    setEnd({ outcome, screen: s });
  };

  const rank = rankFor(stars);
  const play = (spec: ActivitySpec, assignment?: Assignment) => {
    unlockAudio();
    setScreen({ kind: 'play', spec, assignment, label: assignment?.title ?? specLabel(spec) });
  };

  let activity: React.ReactNode = null;
  if (screen.kind === 'play') {
    const common = { spec: screen.spec, stars, onExit: goHome };
    activity = (
      <World>
        {screen.spec.level === 'sounds' && <SoundGame key={playKey} {...common} onFinish={(o) => finish(screen, o)} />}
        {screen.spec.level === 'words' && <WordGame key={playKey} {...common} onFinish={(o) => finish(screen, o)} />}
        {screen.spec.level === 'stories' && (
          <StoryGame key={playKey} {...common} readAloud={home.student.readAloud} customStories={home.stories} onFinish={(o, label) => finish(screen, o, label)} />
        )}
        {end && (
          <RoundEnd
            name={home.student.name}
            details={end.outcome.details}
            studentId={studentId}
            totalStars={stars}
            onHome={goHome}
            onAgain={() => {
              setEnd(null);
              setPlayKey((k) => k + 1);
            }}
          />
        )}
      </World>
    );
    if (!use3D) return activity;
  }

  const hud = (
    <div className="topbar">
      <Avatar pic={home.student.avatar} />
      <div>
        <div style={{ fontSize: 28, fontWeight: 700, fontFamily: 'var(--read)' }}>{home.student.name}</div>
        <div className="rank">
          <Pic e={rank.pic} size={22} /> {rank.name}
          {rank.next && (
            <span className="rank-bar" title={`${rank.next.at - stars} stars to ${rank.next.name}`}>
              <div style={{ width: `${rank.pct * 100}%` }} />
            </span>
          )}
        </div>
      </div>
      <div className="spacer" />
      <Btn color="grape" icon="📒" onClick={() => { setBook(true); void say(L.stickerBook()); }} aria-label="My stickers" style={{ fontSize: 20, padding: '8px 16px' }}>
        {stickerCount(stars)}
      </Btn>
      <StarCount stars={stars} />
      <Btn color="white" round small icon="👋" onClick={() => { hush(); onSignOut(); }} aria-label="Not me" />
    </div>
  );

  if (use3D) {
    return (
      <>
        <Suspense fallback={<World><div className="center-col"><Loading text="Building the savanna…" /></div></World>}>
          <WorldHome
            home={home}
            paused={screen.kind === 'play' || book}
            hud={hud}
            onPlay={play}
            renderHub={(level, close) => <Hub level={level} onBack={close} onPlay={play} embedded />}
            renderDen={() => (
              <div className="dock-row" style={{ justifyContent: 'flex-start' }}>
                <button className="big-go" onClick={() => { sfx.tap(); setBook(true); void say(L.stickerBook()); }}>
                  <Pic e="📒" size={44} /> My Sticker Book
                </button>
              </div>
            )}
          />
        </Suspense>
        {activity && <div className="activity-layer">{activity}</div>}
        {book && <StickerBook studentId={studentId} stars={stars} onClose={() => { hush(); setBook(false); }} />}
      </>
    );
  }

  return (
    <World>
      {hud}

      {screen.kind === 'home' && (
        <div className="center-col" style={{ justifyContent: 'flex-start', gap: 22 }}>
          <Guide text={`Hi, ${home.student.name}! ${home.assignments.length ? 'Pick a mission!' : 'What should we play?'}`} mood="idle" size={vh(15, 80, 120)} />
          {home.assignments.length > 0 && (
            <>
              <div className="section-title">
                <Pic e="🎯" size={40} /> Missions from {home.klass.teacherName}
              </div>
              <div className="missions">
                {home.assignments.map((a, i) => {
                  const lv = LEVELS.find((l) => l.id === a.level)!;
                  const done = home.doneToday[a.id];
                  return (
                    <button key={a.id} className={`mission ${done ? 'done' : ''}`} style={{ animationDelay: `${i * 0.05}s` }} onClick={() => { sfx.tap(); play(a, a); }}>
                      <span className="m-icon" style={{ background: lv.c + '33' }}><Pic e={lv.icon} size={48} /></span>
                      <span>
                        <div className="m-title">{a.title}</div>
                        <div className="m-sub">
                          {done ? <Pic e={'⭐'.repeat(done)} size={22} /> : lv.name}
                        </div>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {(home.klass.freePlay || !home.assignments.length) && (
            <>
              <div className="section-title">
                <Pic e="🦁" size={40} /> {home.assignments.length ? 'Free play' : 'Pick a game!'}
              </div>
              <div className="levels">
                {LEVELS.map((l) => (
                  <button
                    key={l.id}
                    className="level-card"
                    style={{ ['--c' as string]: l.c, ['--d' as string]: l.d }}
                    onClick={() => {
                      sfx.tap();
                      void say(L.levelName(l.name));
                      if (l.id === 'stories') play({ level: 'stories', skill: 'read' });
                      else setScreen({ kind: 'hub', level: l.id });
                    }}
                  >
                    <span className="num">Level {l.num}</span>
                    <span className="shine" />
                    <span className="icon">
                      <Pic e={l.art} size={vh(15, 70, 112)} />
                    </span>
                    <div className="name">{l.name}</div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {screen.kind === 'hub' && <Hub level={screen.level} onBack={() => setScreen({ kind: 'home' })} onPlay={(s) => play(s)} />}
      {book && <StickerBook studentId={studentId} stars={stars} onClose={() => { hush(); setBook(false); }} />}
    </World>
  );
}

function Hub({ level, onBack, onPlay, embedded }: { level: Level; onBack: () => void; onPlay: (s: ActivitySpec) => void; embedded?: boolean }) {
  const lv = LEVELS.find((l) => l.id === level)!;
  useEffect(() => {
    if (embedded) return;
    const t = setTimeout(() => void say(level === 'sounds' ? L.pickSoundGame() : L.pickWordKind()), 300);
    return () => clearTimeout(t);
  }, [level, embedded]);

  return (
    <div className={embedded ? '' : 'center-col'} style={{ justifyContent: 'flex-start' }}>
      {!embedded && (
        <div className="row" style={{ alignItems: 'center' }}>
          <Btn color="white" round small icon="⬅️" onClick={onBack} aria-label="Back" />
          <div className="section-title">
            <Pic e={lv.icon} size={40} /> {lv.name}
          </div>
        </div>
      )}
      <div className="missions">
        {level === 'sounds' &&
          SOUND_SKILLS.map((s, i) => (
            <button
              key={s.id}
              className="mission"
              style={{ animationDelay: `${i * 0.04}s` }}
              onClick={() => { sfx.tap(); void say(L.skillName(s.kid)); onPlay({ level: 'sounds', skill: s.id, letterCase: 'lower' }); }}
            >
              <span className="m-icon" style={{ background: lv.c + '33' }}><Pic e={s.icon} size={48} /></span>
              <span className="m-title">{s.kid}</span>
            </button>
          ))}
        {level === 'words' &&
          PATTERNS.map((p, i) => (
            <button
              key={p.id}
              className="mission"
              style={{ animationDelay: `${i * 0.03}s` }}
              onClick={() => { sfx.tap(); onPlay({ level: 'words', skill: 'build', patterns: [p.id], mode: 'mixed', chunks: true, count: 6 }); }}
            >
              <span className="m-icon" style={{ background: p.color + '33' }}>
                <Pic e={picFor(p.example.split(',')[0].trim()) ?? '🔤'} size={50} />
              </span>
              <span>
                <div className="m-title">{p.short}</div>
                <div className="m-sub">{p.example}</div>
              </span>
            </button>
          ))}
      </div>
    </div>
  );
}

/** Every sticker this child has earned, plus shadows of the ones still to find. */
function StickerBook({ studentId, stars, onClose }: { studentId: string; stars: number; onClose: () => void }) {
  const order = stickerOrder(studentId);
  const have = stickerCount(stars);
  const toNext = STARS_PER_STICKER - (stars % STARS_PER_STICKER);
  return (
    <div className="overlay" onClick={onClose}>
      <motion.div
        className="win-card sticker-book"
        onClick={(e) => e.stopPropagation()}
        initial={{ scale: 0.5, rotate: -6, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 18 }}
      >
        <h2 style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          <Pic e="📒" size={44} /> My Sticker Book
        </h2>
        <div className="t-sub">
          {have} of {STICKERS.length} stickers · {toNext} more {toNext === 1 ? 'star' : 'stars'} to the next one
        </div>
        <div className="sticker-grid">
          {order.map((st, i) => (
            <motion.button
              key={st}
              className={`sticker-slot ${i < have ? 'got' : ''}`}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: Math.min(i, 30) * 0.015, type: 'spring', stiffness: 400, damping: 15 }}
              whileHover={i < have ? { scale: 1.15, rotate: -8 } : undefined}
              whileTap={i < have ? { scale: 0.85, rotate: 12 } : undefined}
              onClick={(e) => {
                if (i >= have) return;
                sfx.sparkle();
                const r = e.currentTarget.getBoundingClientRect();
                burst(r.left + r.width / 2, r.top + r.height / 2, 24);
              }}
            >
              <Pic e={st} size={52} />
            </motion.button>
          ))}
        </div>
        <Btn color="sky" icon="🏠" onClick={onClose}>
          Back
        </Btn>
      </motion.div>
    </div>
  );
}
