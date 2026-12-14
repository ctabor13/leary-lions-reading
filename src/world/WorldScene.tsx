import { Html, PerformanceMonitor } from '@react-three/drei';
import { Bloom, BrightnessContrast, EffectComposer, HueSaturation, SMAA, Vignette } from '@react-three/postprocessing';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { forwardRef, Suspense, useImperativeHandle, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { sfx } from '../lib/sound';
import { clampToIsland, CRANE, heightAt, HUTS, JUNGLE, MUSIC_HUT, placeById, PLACES, route, START, type PlaceId } from './ground';
import { Sea } from './Sea';
import { Crane, JungleCorner, MusicHut, NeighborHuts } from './Village';
import { Villagers } from './Villagers';
import { Leo3D, type LeoState } from './Leo3D';
import { Surprises } from './Surprises';
import type { Surprise } from './surpriseData';
import { Campfire, Den, WateringHole, Workshop } from './Places';
import { Clouds, Ground, Rocks, Sky } from './Scenery';
import { Bushes, Flowers, Grass, Trees } from './Plants';
import { Birds, Butterflies, Dust } from './Life';
import { byTier, QualityContext, type Tier } from './quality';

export interface WorldHandle {
  /** Walk Leo to a place; onArrive fires when he gets there. */
  walkTo(id: PlaceId): void;
  /** Make Leo jump for joy. */
  cheer(): void;
}

interface Props {
  missions: Partial<Record<PlaceId, number>>;
  /** Leo arrived at a place he was sent to. */
  onArrive: (id: PlaceId) => void;
  /** Text in Leo's speech bubble (empty for none). */
  bubble?: string;
  /** A wandering animal was tapped. */
  onAnimal?: (emoji: string) => void;
  /** Extra things to put in the world (surprises, den decorations). */
  children?: ReactNode;
  /** Stop drawing (an activity covers the world). */
  paused?: boolean;
  /** Surprises already found, and what to do when one is. */
  found?: Set<string>;
  onFind?: (s: Surprise) => void;
  /** A place to frame up close (while its panel is open). */
  focus?: PlaceId | null;
}

interface Ctrl {
  target: THREE.Vector3 | null;
  /** Points still to walk through after the target. */
  queue: [number, number][];
  pending: PlaceId | null;
  onArrive: (id: PlaceId) => void;
  /** How far the camera has been swiped around Leo (radians). */
  yaw: number;
  /** When the last swipe ended (ms), so the camera can drift back to its usual view. */
  lastSwipe: number;
  focus: PlaceId | null;
}

/** Send Leo somewhere, routing around the den, pond and workshop. */
function sendTo(c: Ctrl, from: THREE.Vector3, x: number, z: number, pending: PlaceId | null) {
  const pts = route(from.x, from.z, x, z);
  const [first, ...rest] = pts;
  c.target = new THREE.Vector3(first[0], 0, first[1]);
  c.queue = rest;
  c.pending = pending;
}

const SPEED = 5.2;

function LeoController({ ctrl, bubble, leoPos }: { ctrl: React.MutableRefObject<Ctrl>; bubble?: string; leoPos: React.MutableRefObject<THREE.Vector3> }) {
  const group = useRef<THREE.Group>(null);
  const state = useRef<LeoState>({ walk: 0, cheer: 0 });
  const heading = useRef(0);
  const idle = useRef(0);
  const camLook = useRef(new THREE.Vector3(0, 0, 2));
  const intro = useRef(0);
  const { camera } = useThree();
  const marker = useRef<THREE.Mesh>(null);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const pos = leoPos.current;
    const c = ctrl.current;
    let moving = false;
    if (c.target) {
      const dx = c.target.x - pos.x;
      const dz = c.target.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.15 && c.queue.length) {
        const [nx, nz] = c.queue.shift()!;
        c.target = new THREE.Vector3(nx, 0, nz);
      } else if (d < 0.15) {
        c.target = null;
        if (c.pending) {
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
    if (!moving) {
      // Standing still, Leo turns to face the kids.
      idle.current += dt;
      if (idle.current > 0.6) {
        const diff = Math.atan2(Math.sin(-heading.current), Math.cos(-heading.current));
        heading.current += diff * Math.min(1, dt * 3);
      }
    } else idle.current = 0;
    pos.y = heightAt(pos.x, pos.z);
    state.current.walk += ((moving ? 1 : 0) - state.current.walk) * Math.min(1, dt * 8);
    if (group.current) {
      group.current.position.copy(pos);
      group.current.rotation.y = heading.current;
    }
    // The camera looks down on the whole island from the south-east, like a diorama (a long lens keeps it close
    // to isometric). It sweeps in at the start, glides close to a place while its panel is open, and a swipe turns
    // the island; after a few quiet seconds it turns back on its own, so nobody gets lost.
    intro.current = Math.min(1, intro.current + dt / 4.5);
    const ease = 1 - Math.pow(1 - intro.current, 3);
    if (performance.now() - c.lastSwipe > 5000) c.yaw *= Math.exp(-dt * 0.9);
    const yaw = Math.PI / 4 + c.yaw - (1 - ease) * 1.3;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    let center = new THREE.Vector3(-1.5, 0, -1.5);
    let dist = 72;
    if (c.focus) {
      const fp = placeById(c.focus);
      // Aim a little in front of the place, so it sits in the top half of the screen, above its panel.
      center = new THREE.Vector3(fp.at[0] + sin * 3.2, heightAt(fp.at[0], fp.at[1]) + 1.5, fp.at[1] + cos * 3.2);
      dist = 36;
    }
    dist *= 1 + (1 - ease) * 0.9;
    const pitch = 0.64 + (1 - ease) * 0.25;
    const want = new THREE.Vector3(center.x + sin * Math.cos(pitch) * dist, center.y + Math.sin(pitch) * dist, center.z + cos * Math.cos(pitch) * dist);
    const rate = intro.current < 1 ? 3 : 2.2;
    camera.position.lerp(want, 1 - Math.exp(-dt * rate));
    camLook.current.lerp(center, 1 - Math.exp(-dt * 3));
    camera.lookAt(camLook.current);
    if (marker.current) {
      const m = marker.current;
      if (c.target && !c.pending) {
        m.visible = true;
        const end = c.queue.length ? c.queue[c.queue.length - 1] : [c.target.x, c.target.z];
        m.position.set(end[0], heightAt(end[0], end[1]) + 0.06, end[1]);
        m.rotation.z += dt * 2;
      } else m.visible = false;
    }
  });

  (ctrl.current as Ctrl & { cheer?: () => void }).cheer = () => {
    state.current.cheer = 0.7;
  };

  return (
    <>
      <group ref={group}>
        <group scale={1.9}>
          <Leo3D state={state} />
        </group>
        {bubble && (
          <Html position={[0, 5.6, 0]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
            <div className="leo-bubble" key={bubble}>{bubble}</div>
          </Html>
        )}
      </group>
      <mesh ref={marker} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[0.35, 0.55, 5]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.85} depthWrite={false} />
      </mesh>
    </>
  );
}

function Scene(props: Props & { ctrl: React.MutableRefObject<Ctrl>; tier: Tier; leoPos: React.MutableRefObject<THREE.Vector3> }) {
  const shadows = props.tier !== 'low';
  const pick = (id: PlaceId) => {
    const p = placeById(id);
    sendTo(props.ctrl.current, props.leoPos.current, p.door[0], p.door[1], id);
    sfx.tap();
  };
  return (
    <>
      <Sky />
      <fog attach="fog" args={['#cdeaff', 110, 260]} />
      <Sea />
      <hemisphereLight args={['#cfe6ff', '#e0a85a', 1.1]} />
      <directionalLight
        position={[28, 24, -16]}
        intensity={2.7}
        color="#ffdfae"
        castShadow={shadows}
        shadow-mapSize={[byTier(props.tier, 2048, 1024, 512), byTier(props.tier, 2048, 1024, 512)]}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
        shadow-camera-far={120}
        shadow-bias={-0.0006}
      />
      <Ground
        onTap={(p) => {
          const [x, z] = clampToIsland(p.x, p.z);
          sendTo(props.ctrl.current, props.leoPos.current, x, z, null);
        }}
      />
      <Clouds />
      <Trees />
      <Bushes />
      <Flowers />
      <Rocks />
      <Grass />
      <Birds />
      <Butterflies />
      <Dust />
      <WateringHole missions={props.missions.sounds ?? 0} onPick={pick} />
      <Workshop missions={props.missions.words ?? 0} onPick={pick} />
      <Campfire missions={props.missions.stories ?? 0} onPick={pick} />
      <Den onPick={pick} />
      <JungleCorner at={JUNGLE} />
      <NeighborHuts spots={HUTS} />
      <group position={[MUSIC_HUT[0], heightAt(...MUSIC_HUT), MUSIC_HUT[1]]} rotation-y={Math.atan2(START[0] - MUSIC_HUT[0], START[1] - MUSIC_HUT[1])}>
        <MusicHut />
      </group>
      <group position={[CRANE[0], heightAt(...CRANE), CRANE[1]]}>
        <Crane />
      </group>
      <Surprises found={props.found ?? new Set()} onFind={props.onFind ?? (() => {})} />
      <Villagers />
      <LeoController ctrl={props.ctrl} bubble={props.bubble} leoPos={props.leoPos} />
      {props.children}
    </>
  );
}

/** The 3D savanna kids explore. */
export const WorldScene = forwardRef<WorldHandle, Props>(function WorldScene(props, ref) {
  const leoPos = useRef(new THREE.Vector3(START[0], 0, START[1]));
  const ctrl = useRef<Ctrl>({ target: null, queue: [], pending: null, onArrive: props.onArrive, yaw: 0, lastSwipe: 0, focus: null });
  ctrl.current.onArrive = props.onArrive;
  ctrl.current.focus = props.focus ?? null;
  const [tier, setTier] = useState<Tier>('high');
  const swipe = useRef<{ x: number; id: number } | null>(null);

  useImperativeHandle(ref, () => ({
    walkTo(id) {
      const p = placeById(id);
      sendTo(ctrl.current, leoPos.current, p.door[0], p.door[1], id);
    },
    cheer() {
      (ctrl.current as Ctrl & { cheer?: () => void }).cheer?.();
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
        camera={{ fov: 30, near: 1, far: 600, position: [START[0] + 20, 90, START[1] + 140] }}
        gl={{ antialias: tier !== 'high', powerPreference: 'high-performance', stencil: false }}
      >
        <PerformanceMonitor
          // A slower Chromebook: step down to fewer effects and pixels, then to no shadows.
          onDecline={() => setTier((t) => (t === 'high' ? 'medium' : 'low'))}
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
