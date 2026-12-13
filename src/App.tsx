import { useEffect, useRef, useState } from 'react';
import { APP_NAME } from './config';
import { KidApp } from './kid/KidApp';
import { isDemo } from './lib/api';
import { burst } from './lib/confetti';
import { sfx, unlockAudio } from './lib/sound';
import { L } from './lib/lines';
import { say } from './lib/speech';
import { TeacherApp } from './teacher/TeacherApp';
import { Btn, Lion, Pic, World } from './ui/common';

type Route = 'welcome' | 'kid' | 'teacher';

const routeFromHash = (): Route => {
  const h = location.hash.replace('#/', '');
  if (h === 'teacher') return 'teacher';
  if (h === 'play') return 'kid';
  return localStorage.getItem('llr-kid') ? 'kid' : 'welcome';
};

export function App() {
  const [route, setRoute] = useState<Route>(routeFromHash);

  useEffect(() => {
    const on = () => setRoute(routeFromHash());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    document.title = route === 'teacher' ? `${APP_NAME}: Teacher` : APP_NAME;
  }, [route]);

  const go = (r: Route) => {
    location.hash = r === 'teacher' ? '#/teacher' : r === 'kid' ? '#/play' : '';
    setRoute(r);
  };

  return (
    <>
      {route === 'welcome' && <Welcome onPlay={() => go('kid')} onTeacher={() => go('teacher')} />}
      {route === 'kid' && (
        <>
          <KidApp onTeacher={() => go('teacher')} />
          <TeacherCorner onOpen={() => go('teacher')} />
        </>
      )}
      {route === 'teacher' && <TeacherApp onExit={() => go('welcome')} />}
      {isDemo() && route !== 'teacher' && <div className="demo-flag">Try-it-out mode: saved on this device only</div>}
    </>
  );
}

/** A small teacher button in the corner of kid screens. It opens on press-and-hold, so a tap by a child does nothing. */
function TeacherCorner({ onOpen }: { onOpen: () => void }) {
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const start = () => {
    setHolding(true);
    timer.current = setTimeout(() => {
      setHolding(false);
      onOpen();
    }, 1200);
  };
  const stop = () => {
    if (holding) {
      setHint(true);
      setTimeout(() => setHint(false), 2200);
    }
    setHolding(false);
    clearTimeout(timer.current);
  };
  return (
    <button
      className={`teacher-corner ${holding ? 'holding' : ''}`}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => e.key === 'Enter' && onOpen()}
      aria-label="Teacher page (press and hold)"
    >
      <Pic e="🍎" size={20} /> {hint ? 'Hold to open' : 'Teacher'}
      <span className="hold-fill" />
    </button>
  );
}

function Welcome({ onPlay, onTeacher }: { onPlay: () => void; onTeacher: () => void }) {
  return (
    <World>
      <div className="topbar">
        <div className="spacer" />
        <button className="btn white" style={{ fontSize: 18, padding: '10px 18px' }} onClick={onTeacher}>
          <Pic e="🍎" size={24} /> Teacher
        </button>
      </div>
      <div className="center-col">
        <div onClick={() => { unlockAudio(); sfx.sparkle(); burst(innerWidth / 2, innerHeight / 3, 50); void say(L.hiLeo()); }} style={{ cursor: 'pointer' }}>
          <Lion mood="happy" size={220} />
        </div>
        <h1 className="title-xl">{APP_NAME}</h1>
        <p className="subtitle">Sounds, words and stories for Leary Lions</p>
        <Btn
          color="coral"
          big
          onClick={() => {
            unlockAudio();
            void say(L.letsPlay());
            onPlay();
          }}
          style={{ fontSize: 44, padding: '24px 60px', marginTop: 10 }}
        >
          ▶ Let's Play!
        </Btn>
      </div>
    </World>
  );
}
