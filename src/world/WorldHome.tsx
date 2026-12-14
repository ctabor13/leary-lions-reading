import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { L } from '../lib/lines';
import { isMuted, setMuted, sfx } from '../lib/sound';
import { hush, say } from '../lib/speech';
import type { ActivitySpec, Assignment, Level, StudentHome } from '../types';
import { Avatar, Pic, rankFor, StarCount } from '../ui/common';
import { stickerCount } from '../data/fun';
import { rain } from '../lib/confetti';
import { placeById, type PlaceId } from './ground';
import { SURPRISES, type Surprise } from './surpriseData';
import { loadDen, saveDen, type DenItem, type DenState } from './den';
import { DenShop } from './DenShop';
import { DenYard } from './DenYard';
import type { WorldSay } from './events';
import { WorldScene, type WorldHandle } from './WorldScene';

const LEVEL_PLACE: Record<Level, PlaceId> = { sounds: 'sounds', words: 'words', stories: 'stories' };

/** The kid home screen as a 3D floating island: tap a place and Leo walks there to play. */
export default function WorldHome(props: {
  home: StudentHome;
  paused: boolean;
  onSignOut: () => void;
  onPlay: (spec: ActivitySpec, assignment?: Assignment) => void;
  /** The free-play chooser for a level (skills or word types), shown in a panel. */
  renderHub: (level: 'sounds' | 'words', close: () => void) => ReactNode;
  /** Total stars earned (kids spend them in the den shop). */
  stars: number;
  onBook: () => void;
}) {
  const { home } = props;
  const world = useRef<WorldHandle>(null);
  const [bubble, setBubble] = useState(`Hi, ${home.student.name}! Tap a hut to play!`);
  const [panel, setPanel] = useState<PlaceId | null>(null);
  const [journey, setJourney] = useState(false);
  const [settings, setSettings] = useState(false);
  const [muted, setMute] = useState(isMuted);
  const [hint, setHint] = useState(() => localStorage.getItem('llr-swiped') !== '1');
  const [arrivals, setArrivals] = useState(0);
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

  const onLeo = () => {
    const line = L.leoTap();
    setBubble(line[0]);
    sfx.boing();
    void say(line);
  };

  const swiped = () => {
    if (!hint) return;
    setHint(false);
    localStorage.setItem('llr-swiped', '1');
  };

  // With nothing open, Leo wanders back to his rock after a while to read.
  useEffect(() => {
    if (panel || props.paused || journey) return;
    let said = '';
    setBubble((b) => (said = b));
    const t = setTimeout(() => world.current?.goHome(), 4500);
    // once he is back reading, his last words fade away
    const t2 = setTimeout(() => setBubble((b) => (b === said ? '' : b)), 9000);
    return () => {
      clearTimeout(t);
      clearTimeout(t2);
    };
  }, [panel, props.paused, journey, arrivals]);

  const missionsAt = (id: PlaceId) => home.assignments.filter((a) => LEVEL_PLACE[a.level] === id);
  const homeView = () => {
    sfx.tap();
    setPanel(null);
    setJourney(false);
    setSettings(false);
    world.current?.resetView();
    world.current?.goHome();
  };
  const goPlace = (id: PlaceId) => {
    sfx.tap();
    setPanel(null);
    setJourney(false);
    setBubble("Let's go!");
    world.current?.walkTo(id);
  };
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
    setArrivals((n) => n + 1);
    world.current?.cheer();
    sfx.sparkle();
    if (id === 'tent') {
      setBubble('Your stickers!');
      props.onBook();
      return;
    }
    if (mission) {
      setBubble(`Let's play ${mission.title}!`);
      props.onPlay(mission, mission);
      return;
    }
    if (id !== 'den' && !freePlay && !missionsAt(id as Level).length) {
      setBubble('Missions first!');
      void say(L.missionsFirst());
      return;
    }
    setBubble(id === 'den' ? "Welcome to Leo's Den!" : `Welcome to ${p.name}!`);
    void say(L.arrive(id));
    setPanel(id);
  };

  const goMission = (a: Assignment) => {
    sfx.tap();
    goingFor.current = a;
    setPanel(null);
    setJourney(false);
    setBubble("Let's go!");
    world.current?.walkTo(LEVEL_PLACE[a.level]);
  };

  const rank = rankFor(props.stars);
  return (
    <div className="world3d-wrap">
      <WorldScene ref={world} missions={counts} onArrive={arrive} bubble={bubble} paused={props.paused} found={found} onFind={onFind} onLeo={onLeo} focus={panel} onSwipe={swiped}>
        <DenYard items={den.items} freshFrom={freshFrom.current} />
      </WorldScene>

      <div className="isle-top">
        <button className="wood-btn" onClick={homeView} aria-label="Home">
          <Pic e="🏠" size={34} />
        </button>
        <div className="isle-me">
          <Avatar pic={home.student.avatar} />
          <div>
            <b>{home.student.name}</b>
            <small>
              <Pic e={rank.pic} size={18} /> {rank.name}
            </small>
          </div>
        </div>
        <div className="title-plaque">
          <Pic e="🦁" size={34} /> Leary Lions Reading
        </div>
        <span className="spacer" />
        <StarCount stars={props.stars} />
        <button
          className="wood-btn"
          aria-label={muted ? 'Sound on' : 'Sound off'}
          onClick={() => {
            setMuted(!muted);
            setMute(!muted);
            if (muted) sfx.tap();
          }}
        >
          <Pic e={muted ? '🔇' : '🔊'} size={30} />
        </button>
        <button className="wood-btn" aria-label="Settings" onClick={() => { sfx.tap(); setSettings((v) => !v); }}>
          <Pic e="⚙️" size={30} />
        </button>
        <AnimatePresence>
          {settings && (
            <motion.div className="glass settings-pop" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <button className="menu-row" onClick={() => { hush(); props.onSignOut(); }}>
                <Pic e="👋" size={30} /> This is not me
              </button>
              <button className="menu-row" onClick={() => { localStorage.setItem('llr-flat', '1'); location.reload(); }}>
                <Pic e="🗂️" size={30} /> Simple screen
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="isle-menu">
        <motion.button className="menu-btn" whileHover={{ x: 4 }} whileTap={{ scale: 0.92 }} onClick={() => { sfx.tap(); setPanel(null); setJourney(true); void say(L.journey()); }}>
          <Pic e="🗺️" size={40} />
          <span>My Journey</span>
        </motion.button>
        <motion.button className="menu-btn" whileHover={{ x: 4 }} whileTap={{ scale: 0.92 }} onClick={() => { sfx.tap(); props.onBook(); }}>
          <Pic e="🏆" size={40} />
          <span>Rewards</span>
          <em>{stickerCount(props.stars)}</em>
        </motion.button>
        <motion.button className="menu-btn" whileHover={{ x: 4 }} whileTap={{ scale: 0.92 }} onClick={() => goPlace('den')}>
          <Pic e="🎒" size={40} />
          <span>My Stuff</span>
        </motion.button>
      </div>

      <div className="isle-view">
        <motion.button className="view-btn wide" whileTap={{ scale: 0.9 }} onClick={() => { sfx.whoosh(); setPanel(null); world.current?.spin(); swiped(); }}>
          <Pic e="🔄" size={30} /> 360° View
        </motion.button>
        <motion.button className="view-btn" whileTap={{ scale: 0.9 }} onClick={() => { sfx.pop(); world.current?.zoom(1); }} aria-label="Zoom in">
          +
        </motion.button>
        <motion.button className="view-btn" whileTap={{ scale: 0.9 }} onClick={() => { sfx.pop(); world.current?.zoom(-1); }} aria-label="Zoom out">
          −
        </motion.button>
      </div>

      <div className="explorer-chip">
        <Pic e="🔍" size={24} /> {found.size} of {SURPRISES.length} surprises found
      </div>

      <AnimatePresence>
        {hint && !panel && !journey && (
          <motion.div className={`drag-hint ${home.assignments.length ? 'raised' : ''}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <motion.span animate={{ x: [-14, 14, -14] }} transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}>
              <Pic e="👆" size={30} />
            </motion.span>
            Drag to turn the island
          </motion.div>
        )}
      </AnimatePresence>

      {home.assignments.length > 0 && !panel && !journey && (
        <div className="mission-dock">
          <div className="dock-title">
            <Pic e="🎯" size={28} /> Missions from {home.klass.teacherName}
          </div>
          <div className="dock-row">
            {home.assignments.map((a) => (
              <MissionCard key={a.id} a={a} done={home.doneToday[a.id]} onGo={() => goMission(a)} />
            ))}
          </div>
        </div>
      )}

      <AnimatePresence>
        {journey && (
          <motion.div
            className="place-panel"
            key="journey"
            initial={{ y: 60, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 60, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          >
            <div className="glass panel-inner">
              <div className="panel-head">
                <span className="dock-icon" style={{ background: '#2ec4b6' }}>
                  <Pic e="🗺️" size={38} />
                </span>
                <h2>My Journey</h2>
                <span className="spacer" />
                <button className="glass-x" onClick={() => { sfx.tap(); setJourney(false); }} aria-label="Close">
                  <Pic e="✖️" size={22} />
                </button>
              </div>
              <div className="journey-row">
                <div className="journey-stat">
                  <Pic e={rank.pic} size={54} />
                  <b>{rank.name}</b>
                  {rank.next && (
                    <span className="rank-bar wide">
                      <div style={{ width: `${rank.pct * 100}%` }} />
                    </span>
                  )}
                </div>
                <div className="journey-stat">
                  <Pic e="⭐" size={54} />
                  <b>{props.stars}</b>
                </div>
                <div className="journey-stat">
                  <Pic e="🏆" size={54} />
                  <b>{stickerCount(props.stars)}</b>
                </div>
                <div className="journey-stat">
                  <Pic e="🔍" size={54} />
                  <b>
                    {found.size} / {SURPRISES.length}
                  </b>
                </div>
              </div>
              {home.assignments.length > 0 && (
                <div className="dock-row" style={{ justifyContent: 'flex-start', marginTop: 14 }}>
                  {home.assignments.map((a) => (
                    <MissionCard key={a.id} a={a} done={home.doneToday[a.id]} onGo={() => goMission(a)} />
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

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

function MissionCard({ a, done, onGo }: { a: Assignment; done?: number; onGo: () => void }) {
  const p = placeById(LEVEL_PLACE[a.level]);
  return (
    <motion.button className={`dock-card ${done ? 'done' : ''}`} onClick={onGo} whileHover={{ y: -6 }} whileTap={{ scale: 0.94 }}>
      <span className="dock-icon" style={{ background: p.color }}>
        <Pic e={p.icon} size={34} />
      </span>
      <span className="dock-text">
        <b>{a.title}</b>
        <small>{done ? <Pic e={'⭐'.repeat(done)} size={16} /> : p.name}</small>
      </span>
    </motion.button>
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
