import { Html, PerformanceMonitor } from '@react-three/drei';
import { Bloom, BrightnessContrast, EffectComposer, HueSaturation, SMAA, Vignette } from '@react-three/postprocessing';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { forwardRef, Suspense, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { sfx } from '../lib/sound';
import { heightAt, isOpen, placeById, PLACES, rand, route, START, WORLD_RADIUS, type PlaceId } from './ground';
import { Leo3D, type LeoState } from './Leo3D';
import { Surprises } from './Surprises';
import type { Surprise } from './surpriseData';
import { Campfire, Den, WateringHole, Workshop } from './Places';
import { Clouds, Ground, Mountains, Rocks, Sky, Sprite } from './Scenery';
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
    // The camera: a sweeping fly-in at the start, then it follows Leo from behind and above. A swipe spins it
    // around Leo; after a few quiet seconds it drifts back to the usual view, so nobody gets lost.
    intro.current = Math.min(1, intro.current + dt / 4);
    const ease = 1 - Math.pow(1 - intro.current, 3);
    if (performance.now() - c.lastSwipe > 5000) c.yaw *= Math.exp(-dt * 0.9);
    const yaw = c.yaw - (1 - ease) * 1.1;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    let center = pos;
    let dist = 1;
    if (c.focus) {
      const fp = placeById(c.focus);
      center = new THREE.Vector3(fp.at[0], heightAt(fp.at[0], fp.at[1]), fp.at[1] + 3);
      dist = 0.68;
    }
    const back = 15.5 * dist * (1 + (1 - ease) * 0.7);
    const up = 15 * dist * (1 + (1 - ease) * 0.6);
    const want = new THREE.Vector3(center.x + sin * back, center.y + up, center.z + cos * back);
    const rate = intro.current < 1 ? 3.5 : 2.4;
    camera.position.lerp(want, 1 - Math.exp(-dt * rate));
    camLook.current.lerp(new THREE.Vector3(center.x - sin * 3.5, center.y + 0.8, center.z - cos * 3.5), 1 - Math.exp(-dt * 3.5));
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
        <group scale={1.35}>
          <Leo3D state={state} />
        </group>
        {bubble && (
          <Html position={[0, 4.1, 0]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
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

const WANDERERS = ['🦒', '🦓', '🐘', '🦏', '🐆', '🐪'];

/** Animals strolling around the savanna. Tap one and it hops. */
function Animal({ e, seed, onTap }: { e: string; seed: number; onTap?: (e: string) => void }) {
  const group = useRef<THREE.Group>(null);
  const r = useMemo(() => rand(seed * 31 + 7), [seed]);
  const st = useRef({ x: 0, z: 0, tx: 0, tz: 0, wait: 0, hop: 0 });
  const pick = () => {
    for (let i = 0; i < 30; i++) {
      const a = r() * Math.PI * 2;
      const d = 12 + r() * (WORLD_RADIUS - 14);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (isOpen(x, z, 1)) return [x, z];
    }
    return [0, -28];
  };
  useMemo(() => {
    const [x, z] = pick();
    const [tx, tz] = pick();
    Object.assign(st.current, { x, z, tx, tz });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useFrame(({ clock }, dt) => {
    const s = st.current;
    if (s.wait > 0) s.wait -= dt;
    else {
      const dx = s.tx - s.x;
      const dz = s.tz - s.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.3) {
        s.wait = 2 + r() * 5;
        [s.tx, s.tz] = pick();
      } else {
        s.x += (dx / d) * dt * 1.4;
        s.z += (dz / d) * dt * 1.4;
      }
    }
    if (s.hop > 0) s.hop = Math.max(0, s.hop - dt * 1.6);
    const bob = s.wait > 0 ? 0 : Math.abs(Math.sin(clock.elapsedTime * 6 + seed)) * 0.12;
    group.current?.position.set(s.x, heightAt(s.x, s.z) + bob + Math.sin(s.hop * Math.PI) * 1.4, s.z);
  });
  return (
    <group ref={group}>
      <Sprite
        e={e}
        size={2.2}
        position={[0, 1.1, 0]}
        onTap={() => {
          st.current.hop = 1;
          sfx.boing();
          onTap?.(e);
        }}
      />
      <mesh rotation-x={-Math.PI / 2} position-y={0.03}>
        <circleGeometry args={[0.6, 16]} />
        <meshBasicMaterial color="#7a4a10" transparent opacity={0.18} depthWrite={false} />
      </mesh>
    </group>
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
      <fog attach="fog" args={['#ffe6bd', 50, 115]} />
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
          const d = Math.hypot(p.x, p.z);
          const k = d > WORLD_RADIUS - 3 ? (WORLD_RADIUS - 3) / d : 1;
          sendTo(props.ctrl.current, props.leoPos.current, p.x * k, p.z * k, null);
        }}
      />
      <Mountains />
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
      <Surprises found={props.found ?? new Set()} onFind={props.onFind ?? (() => {})} />
      {WANDERERS.map((e, i) => (
        <Animal key={e} e={e} seed={i + 1} onTap={props.onAnimal} />
      ))}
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
        camera={{ fov: 48, near: 0.5, far: 400, position: [START[0] - 22, 26, START[1] + 22] }}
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
