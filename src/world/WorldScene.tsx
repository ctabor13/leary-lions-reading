import { Html, PerformanceMonitor } from '@react-three/drei';
import { Bloom, BrightnessContrast, EffectComposer, HueSaturation, SMAA, Vignette } from '@react-three/postprocessing';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { forwardRef, Suspense, useImperativeHandle, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { sfx } from '../lib/sound';
import { CRANE, heightAt, HOME, HUTS, JUNGLE, MUSIC_HUT, placeById, PLACES, walkHeight, type PlaceId } from './ground';
import { Crane, JungleCorner, MusicHut, NeighborHuts } from './Village';
import { Villagers } from './Villagers';
import { Leo3D, type LeoState } from './Leo3D';
import { Surprises } from './Surprises';
import type { Surprise } from './surpriseData';
import { Campfire, Den, SoundHut, StoryTree, Tent, WordHut } from './Places';
import { BigSign, Bridges, PawPaths, Plateau, StreamLife, Watchtower } from './Center';
import { Cliffs, CloudSea, FloatingRocks, Springs, Stream } from './Island';
import { Clouds, Ground, Rocks, Sky } from './Scenery';
import { Bushes, Flowers, Grass, Trees } from './Plants';
import { Birds, Butterflies, Dust } from './Life';
import { byTier, QualityContext, type Tier } from './quality';

export interface WorldHandle {
  /** Walk Leo to a place; onArrive fires when he gets there. */
  walkTo(id: PlaceId): void;
  /** Walk Leo back to his rock to read. */
  goHome(): void;
  /** Make Leo jump for joy. */
  cheer(): void;
  /** Spin the camera once around the island. */
  spin(): void;
  /** Zoom in (+1) or out (-1). */
  zoom(dir: 1 | -1): void;
  /** Back to the usual view. */
  resetView(): void;
}

interface Props {
  missions: Partial<Record<PlaceId, number>>;
  /** Leo arrived at a place he was sent to. */
  onArrive: (id: PlaceId) => void;
  /** Text in Leo's speech bubble (empty for none). */
  bubble?: string;
  /** Leo was tapped. */
  onLeo?: () => void;
  /** Extra things to put in the world (den decorations). */
  children?: ReactNode;
  /** Stop drawing (an activity covers the world). */
  paused?: boolean;
  /** Surprises already found, and what to do when one is. */
  found?: Set<string>;
  onFind?: (s: Surprise) => void;
  /** A place to frame up close (while its panel is open). */
  focus?: PlaceId | null;
  /** The camera was swiped (to hide the hint). */
  onSwipe?: () => void;
}

interface Ctrl {
  /** Points still to walk through. */
  queue: [number, number][];
  pending: PlaceId | null;
  /** The path Leo is on (null: at home on his rock). */
  spoke: PlaceId | null;
  onArrive: (id: PlaceId) => void;
  /** How far the camera has been swiped around the island (radians). */
  yaw: number;
  /** When the last swipe ended (ms), so the camera can drift back to its usual view. */
  lastSwipe: number;
  /** Radians of a 360 spin still to go. */
  spin: number;
  zoom: number;
  focus: PlaceId | null;
  cheer?: () => void;
}

/** A point on a place's path, d from the middle of the island. */
function onSpoke(id: PlaceId, d: number): [number, number] {
  const [x, z] = placeById(id).door;
  const len = Math.hypot(x, z);
  return [(x / len) * d, (z / len) * d];
}

/** Leo always goes by way of his rock: back along the path he is on, then out along the new one. */
function sendTo(c: Ctrl, id: PlaceId | null) {
  const q: [number, number][] = [];
  if (c.spoke && c.spoke !== id) q.push(onSpoke(c.spoke, 2.2));
  if (id) {
    if (c.spoke !== id) q.push(onSpoke(id, 2.2));
    q.push(placeById(id).door);
  } else q.push(HOME);
  c.queue = q;
  c.pending = id;
  c.spoke = id;
}

const SPEED = 5.4;

function LeoController({ ctrl, bubble, leoPos, onLeo }: { ctrl: React.MutableRefObject<Ctrl>; bubble?: string; leoPos: React.MutableRefObject<THREE.Vector3>; onLeo?: () => void }) {
  const group = useRef<THREE.Group>(null);
  const state = useRef<LeoState>({ walk: 0, cheer: 0, sit: 1 });
  const heading = useRef(Math.PI / 4);
  const idle = useRef(0);
  const camLook = useRef(new THREE.Vector3(0, 1, 0));
  const intro = useRef(0);
  const { camera } = useThree();

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const pos = leoPos.current;
    const c = ctrl.current;
    const s = state.current;
    let moving = false;
    const home = !c.spoke && !c.queue.length;
    // Leo sits and reads at home; he stands up before he walks anywhere.
    s.sit = (s.sit ?? 0) + ((home && Math.hypot(pos.x - HOME[0], pos.z - HOME[1]) < 0.3 ? 1 : 0) - (s.sit ?? 0)) * Math.min(1, dt * (home ? 2.5 : 7));
    if (c.queue.length && (s.sit ?? 0) < 0.15) {
      const [tx, tz] = c.queue[0];
      const dx = tx - pos.x;
      const dz = tz - pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.15) {
        c.queue.shift();
        if (!c.queue.length && c.pending) {
          const id = c.pending;
          c.pending = null;
          c.onArrive(id);
        }
      } else {
        moving = true;
        const step = Math.min(d, SPEED * dt * Math.min(1, d / 0.8 + 0.35));
        pos.x += (dx / d) * step;
        pos.z += (dz / d) * step;
        const want = Math.atan2(dx, dz);
        let diff = want - heading.current;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        heading.current += diff * Math.min(1, dt * 10);
      }
    }
    // The camera: spins on request, drifts back after a swipe.
    if (c.spin > 0) {
      const step = Math.min(c.spin, dt * 1.15);
      c.spin -= step;
      c.yaw += step;
      c.lastSwipe = performance.now();
    }
    c.yaw = Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw));
    if (performance.now() - c.lastSwipe > 6000) c.yaw *= Math.exp(-dt * 0.9);
    const camYaw = Math.PI / 4 + c.yaw;
    if (!moving) {
      // Standing still, Leo turns to face the kids.
      idle.current += dt;
      if (idle.current > 0.4) {
        const diff = Math.atan2(Math.sin(camYaw - heading.current), Math.cos(camYaw - heading.current));
        heading.current += diff * Math.min(1, dt * 3);
      }
    } else idle.current = 0;
    pos.y = walkHeight(pos.x, pos.z);
    s.walk += ((moving ? 1 : 0) - s.walk) * Math.min(1, dt * 8);
    if (group.current) {
      group.current.position.copy(pos);
      group.current.rotation.y = heading.current;
    }
    // The camera looks down on the whole island from the south-east, like a diorama (a long lens keeps it close
    // to isometric). It sweeps in at the start, and glides close to a place while its panel is open.
    intro.current = Math.min(1, intro.current + dt / 4.5);
    const ease = 1 - Math.pow(1 - intro.current, 3);
    const yaw = camYaw - (1 - ease) * 1.3;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    // zoomed in, look at the middle of the island rather than below it
    let center = new THREE.Vector3(0, -5 + Math.min(1, (1 - c.zoom) / 0.5) * 6, 0);
    let dist = 90 * c.zoom;
    if (c.focus) {
      const fp = placeById(c.focus);
      // Aim a little in front of the place, so it sits in the top half of the screen, above its panel.
      center = new THREE.Vector3(fp.at[0] + sin * 7, heightAt(fp.at[0], fp.at[1]) + 1.5, fp.at[1] + cos * 7);
      dist = 42;
    }
    dist *= 1 + (1 - ease) * 0.9;
    const pitch = (c.focus ? 0.72 : 0.5) + (1 - ease) * 0.25;
    const want = new THREE.Vector3(center.x + sin * Math.cos(pitch) * dist, center.y + Math.sin(pitch) * dist, center.z + cos * Math.cos(pitch) * dist);
    const rate = intro.current < 1 ? 3 : 2.2;
    camera.position.lerp(want, 1 - Math.exp(-dt * rate));
    camLook.current.lerp(center, 1 - Math.exp(-dt * 3));
    camera.lookAt(camLook.current);
  });

  ctrl.current.cheer = () => {
    state.current.cheer = 0.7;
  };

  return (
    <group
      ref={group}
      onClick={(e) => {
        if (e.delta > 10) return;
        e.stopPropagation();
        state.current.cheer = 0.7;
        onLeo?.();
      }}
    >
      <group scale={2.3}>
        <Leo3D state={state} />
      </group>
      {bubble && (
        <Html position={[0, 6.4, 0]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
          <div className="leo-bubble" key={bubble}>{bubble}</div>
        </Html>
      )}
    </group>
  );
}

function Scene(props: Props & { ctrl: React.MutableRefObject<Ctrl>; tier: Tier; leoPos: React.MutableRefObject<THREE.Vector3> }) {
  const shadows = props.tier !== 'low';
  const pick = (id: PlaceId) => {
    sendTo(props.ctrl.current, id);
    sfx.tap();
  };
  return (
    <>
      <Sky />
      <fog attach="fog" args={['#d8ecff', 150, 380]} />
      <CloudSea />
      <FloatingRocks />
      <hemisphereLight args={['#fff0d6', '#9ab460', 1.05]} />
      <directionalLight
        position={[34, 30, -22]}
        intensity={2.9}
        color="#ffd79c"
        castShadow={shadows}
        shadow-mapSize={[byTier(props.tier, 2048, 1024, 512), byTier(props.tier, 2048, 1024, 512)]}
        shadow-camera-left={-36}
        shadow-camera-right={36}
        shadow-camera-top={36}
        shadow-camera-bottom={-36}
        shadow-camera-far={140}
        shadow-bias={-0.0006}
      />
      <Ground />
      <Cliffs />
      <Stream />
      <Springs />
      <Clouds />
      <Trees />
      <Bushes />
      <Flowers />
      <Rocks />
      <Grass />
      <Birds />
      <Butterflies />
      <Dust />
      <Plateau />
      <BigSign />
      <Bridges />
      <PawPaths />
      <StreamLife />
      <SoundHut missions={props.missions.sounds ?? 0} onPick={pick} />
      <WordHut missions={props.missions.words ?? 0} onPick={pick} />
      <StoryTree missions={props.missions.stories ?? 0} onPick={pick} />
      <Campfire />
      <Den onPick={pick} />
      <Tent onPick={pick} />
      <JungleCorner at={JUNGLE} />
      <Watchtower />
      <NeighborHuts spots={HUTS} />
      <group position={[MUSIC_HUT[0], heightAt(...MUSIC_HUT), MUSIC_HUT[1]]} rotation-y={Math.atan2(-MUSIC_HUT[0], -MUSIC_HUT[1])}>
        <MusicHut />
      </group>
      <group position={[CRANE[0], heightAt(...CRANE), CRANE[1]]}>
        <Crane />
      </group>
      <Surprises found={props.found ?? new Set()} onFind={props.onFind ?? (() => {})} />
      <Villagers />
      <LeoController ctrl={props.ctrl} bubble={props.bubble} leoPos={props.leoPos} onLeo={props.onLeo} />
      {props.children}
    </>
  );
}

/** The floating island kids explore. */
export const WorldScene = forwardRef<WorldHandle, Props>(function WorldScene(props, ref) {
  const leoPos = useRef(new THREE.Vector3(HOME[0], 0, HOME[1]));
  const ctrl = useRef<Ctrl>({ queue: [], pending: null, spoke: null, onArrive: props.onArrive, yaw: 0, lastSwipe: 0, spin: 0, zoom: 1, focus: null });
  ctrl.current.onArrive = props.onArrive;
  ctrl.current.focus = props.focus ?? null;
  // The quality is settled in the first seconds (during the fly-in) and remembered on this device, so the
  // picture never changes mid-play (each change redraws the whole world, which shows as a blink).
  const [tier, setTier] = useState<Tier>(() => (localStorage.getItem('llr-tier') as Tier | null) ?? 'high');
  const born = useRef(performance.now());
  const swipe = useRef<{ x: number; id: number } | null>(null);

  useImperativeHandle(ref, () => ({
    walkTo(id) {
      sendTo(ctrl.current, id);
    },
    goHome() {
      const c = ctrl.current;
      if (c.spoke && !c.pending) sendTo(c, null);
    },
    cheer() {
      ctrl.current.cheer?.();
    },
    spin() {
      ctrl.current.spin = Math.PI * 2;
    },
    zoom(dir) {
      const c = ctrl.current;
      c.zoom = Math.max(0.5, Math.min(1.25, c.zoom * (dir > 0 ? 0.8 : 1.25)));
    },
    resetView() {
      const c = ctrl.current;
      c.zoom = 1;
      c.lastSwipe = 0;
      c.spin = 0;
    },
  }));

  return (
    <div
      className="world3d"
      // One finger (or the mouse) dragged sideways spins the camera around Leo. A tap still walks him.
      onPointerDown={(e) => {
        swipe.current = { x: e.clientX, id: e.pointerId };
      }}
      onPointerMove={(e) => {
        const s = swipe.current;
        if (!s || s.id !== e.pointerId) return;
        ctrl.current.yaw -= (e.clientX - s.x) * 0.0075;
        ctrl.current.lastSwipe = performance.now();
        ctrl.current.spin = 0;
        if (Math.abs(e.clientX - s.x) > 2) props.onSwipe?.();
        s.x = e.clientX;
      }}
      onPointerUp={() => {
        swipe.current = null;
      }}
      onPointerCancel={() => {
        swipe.current = null;
      }}
    >
      <Canvas
        shadows={tier !== 'low'}
        dpr={byTier(tier, Math.min(1.6, devicePixelRatio), 1.1, 0.8)}
        frameloop={props.paused ? 'never' : 'always'}
        camera={{ fov: 30, near: 1, far: 900, position: [20, 100, 150] }}
        gl={{ antialias: tier !== 'high', powerPreference: 'high-performance', stencil: false }}
      >
        <PerformanceMonitor
          // A slower Chromebook: step down to fewer effects and pixels, then to no shadows.
          onDecline={() => {
            if (performance.now() - born.current > 15000) return;
            setTier((t) => {
              const next = t === 'high' ? 'medium' : 'low';
              localStorage.setItem('llr-tier', next);
              return next;
            });
          }}
        />
        <QualityContext.Provider value={tier}>
          <Suspense fallback={null}>
            <Scene {...props} ctrl={ctrl} tier={tier} leoPos={leoPos} />
          </Suspense>
        </QualityContext.Provider>
        {tier === 'high' && (
          <EffectComposer multisampling={0} enableNormalPass={false}>
            <Bloom mipmapBlur intensity={0.6} luminanceThreshold={0.82} luminanceSmoothing={0.25} />
            <HueSaturation saturation={0.14} />
            <BrightnessContrast contrast={0.07} />
            <Vignette offset={0.3} darkness={0.42} />
            <SMAA />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
});

export { PLACES };
