import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { L } from '../lib/lines';
import { sfx } from '../lib/sound';
import { say } from '../lib/speech';
import type { ActivitySpec, Assignment, Level, StudentHome } from '../types';
import { Pic } from '../ui/common';
import { rain } from '../lib/confetti';
import { placeById, type PlaceId } from './ground';
import { ANIMAL_WORDS, SURPRISES, type Surprise } from './surpriseData';
import { loadDen, saveDen, type DenItem, type DenState } from './den';
import { DenShop } from './DenShop';
import { DenYard } from './DenYard';
import type { WorldSay } from './events';
import { WorldScene, type WorldHandle } from './WorldScene';

const LEVEL_PLACE: Record<Level, PlaceId> = { sounds: 'sounds', words: 'words', stories: 'stories' };

/** The kid home screen as a 3D world: walk Leo to a place to play there. */
export default function WorldHome(props: {
  home: StudentHome;
  paused: boolean;
  hud: ReactNode;
  onPlay: (spec: ActivitySpec, assignment?: Assignment) => void;
  /** The free-play chooser for a level (skills or word types), shown in a panel. */
  renderHub: (level: 'sounds' | 'words', close: () => void) => ReactNode;
  /** Total stars earned (kids spend them in the den shop). */
  stars: number;
  onBook: () => void;
}) {
  const { home } = props;
  const world = useRef<WorldHandle>(null);
  const [bubble, setBubble] = useState(`Hi, ${home.student.name}! Tap a place to play!`);
  const [panel, setPanel] = useState<PlaceId | null>(null);
  const goingFor = useRef<Assignment | null>(null);
  const [den, setDen] = useState<DenState>(() => loadDen(home.student.id));
  const freshFrom = useRef(den.items.length);
  const buy = (item: DenItem) => {
    const next = { spent: den.spent + item.cost, items: [...den.items, item.id] };
    setDen(next);
    saveDen(home.student.id, next);
    setBubble(`A new ${item.name}!`);
    world.current?.cheer();
  };
  const foundKey = `llr-found-${home.student.id}`;
  const [found, setFound] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(foundKey) || '[]'));
    } catch {
      return new Set();
    }
  });

  const onFind = (s: Surprise) => {
    world.current?.cheer();
    setBubble(`${s.letter} is for ${s.word}!`);
    if (found.has(s.id)) {
      void say(L.found(s.a, s.word, s.letter).slice(1));
      return;
    }
    const next = new Set(found).add(s.id);
    setFound(next);
    localStorage.setItem(foundKey, JSON.stringify([...next]));
    sfx.sparkle();
    void say(L.found(s.a, s.word, s.letter)).then(() => {
      if (next.size === SURPRISES.length) {
        sfx.fanfare();
        rain(160);
        setBubble('You found everything!');
        void say(L.allFound());
      }
    });
  };

  const onAnimal = (e: string) => {
    const v = ANIMAL_WORDS[e];
    if (!v) return;
    setBubble(`${v.letter} is for ${v.word}!`);
    void say(L.animal(v.a, v.word, v.letter));
  };

  const missionsAt = (id: PlaceId) => home.assignments.filter((a) => LEVEL_PLACE[a.level] === id);
  const counts = { sounds: missionsAt('sounds').length, words: missionsAt('words').length, stories: missionsAt('stories').length };
  const freePlay = home.klass.freePlay || !home.assignments.length;

  useEffect(() => {
    const t = setTimeout(() => void say(L.worldHello()), 700);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!props.paused) setPanel(null);
  }, [props.paused]);

  // Little things in the world (the hippo, the fire, letter crates) ask Leo to say something.
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<WorldSay>).detail;
      setBubble(d.bubble);
      void say(d.line);
    };
    addEventListener('llr-world-say', on);
    return () => removeEventListener('llr-world-say', on);
  }, []);

  const arrive = (id: PlaceId) => {
    const p = placeById(id);
    const mission = goingFor.current;
    goingFor.current = null;
    world.current?.cheer();
    sfx.sparkle();
    if (mission) {
      setBubble(`Let's play ${mission.title}!`);
      props.onPlay(mission, mission);
      return;
    }
    if (id !== 'den' && !freePlay && !missionsAt(id).length) {
      setBubble('Missions first!');
      void say(L.missionsFirst());
      return;
    }
    setBubble(id === 'den' ? "Welcome to Leo's Den!" : `Welcome to the ${p.name}!`);
    void say(L.arrive(id));
    setPanel(id);
  };

  const goMission = (a: Assignment) => {
    sfx.tap();
    goingFor.current = a;
    setPanel(null);
    setBubble("Let's go!");
    world.current?.walkTo(LEVEL_PLACE[a.level]);
  };

  return (
    <div className="world3d-wrap">
      <WorldScene ref={world} missions={counts} onArrive={arrive} bubble={bubble} paused={props.paused} found={found} onFind={onFind} onAnimal={onAnimal} focus={panel}>
        <DenYard items={den.items} freshFrom={freshFrom.current} />
      </WorldScene>
      <div className="hud">
        {props.hud}
        <div className="explorer-chip">
          <Pic e="🔍" size={24} /> {found.size} of {SURPRISES.length} surprises found
        </div>
      </div>

      {home.assignments.length > 0 && !panel && (
        <div className="mission-dock">
          <div className="dock-title">
            <Pic e="🎯" size={28} /> Missions from {home.klass.teacherName}
          </div>
          <div className="dock-row">
            {home.assignments.map((a) => {
              const p = placeById(LEVEL_PLACE[a.level]);
              const done = home.doneToday[a.id];
              return (
                <motion.button key={a.id} className={`dock-card ${done ? 'done' : ''}`} onClick={() => goMission(a)} whileHover={{ y: -6 }} whileTap={{ scale: 0.94 }}>
                  <span className="dock-icon" style={{ background: p.color }}>
                    <Pic e={p.icon} size={34} />
                  </span>
                  <span className="dock-text">
                    <b>{a.title}</b>
                    <small>{done ? <Pic e={'⭐'.repeat(done)} size={16} /> : p.name}</small>
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      <AnimatePresence>
        {panel && (
          <motion.div
            className="place-panel"
            key={panel}
            initial={{ y: 60, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 60, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          >
            <PlacePanel
              id={panel}
              missions={missionsAt(panel)}
              doneToday={home.doneToday}
              freePlay={freePlay}
              onClose={() => setPanel(null)}
              onMission={(a) => props.onPlay(a, a)}
              onStories={() => props.onPlay({ level: 'stories', skill: 'read' })}
              renderHub={props.renderHub}
              den={<DenShop stars={props.stars} den={den} onBuy={buy} onBook={props.onBook} />}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PlacePanel(props: {
  id: PlaceId;
  missions: Assignment[];
  doneToday: Record<string, number>;
  freePlay: boolean;
  onClose: () => void;
  onMission: (a: Assignment) => void;
  onStories: () => void;
  renderHub: (level: 'sounds' | 'words', close: () => void) => ReactNode;
  den: ReactNode;
}) {
  const p = placeById(props.id);
  return (
    <div className="glass panel-inner">
      <div className="panel-head">
        <span className="dock-icon" style={{ background: p.color }}>
          <Pic e={p.icon} size={38} />
        </span>
        <h2>{p.name}</h2>
        <span className="spacer" />
        <button className="glass-x" onClick={() => { sfx.tap(); props.onClose(); }} aria-label="Close">
          <Pic e="✖️" size={22} />
        </button>
      </div>
      {props.missions.length > 0 && (
        <div className="dock-row" style={{ justifyContent: 'flex-start', marginBottom: 14 }}>
          {props.missions.map((a) => (
            <motion.button key={a.id} className="dock-card mission-glow" onClick={() => { sfx.tap(); props.onMission(a); }} whileHover={{ y: -4 }} whileTap={{ scale: 0.94 }}>
              <span className="dock-icon" style={{ background: '#ffb627' }}>
                <Pic e="🎯" size={30} />
              </span>
              <span className="dock-text">
                <b>{a.title}</b>
                <small>{props.doneToday[a.id] ? <Pic e={'⭐'.repeat(props.doneToday[a.id])} size={16} /> : 'Mission'}</small>
              </span>
            </motion.button>
          ))}
        </div>
      )}
      {props.id === 'den' && props.den}
      {props.freePlay && (props.id === 'sounds' || props.id === 'words') && props.renderHub(props.id, props.onClose)}
      {props.freePlay && props.id === 'stories' && (
        <motion.button className="big-go" onClick={() => { sfx.tap(); props.onStories(); }} whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.95 }}>
          <Pic e="📖" size={44} /> Pick a story to build!
        </motion.button>
      )}
    </div>
  );
}
