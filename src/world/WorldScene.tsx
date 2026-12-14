import { AdaptiveDpr, Html, PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { forwardRef, Suspense, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { sfx } from '../lib/sound';
import { heightAt, isOpen, placeById, PLACES, rand, route, START, WORLD_RADIUS, type PlaceId } from './ground';
import { Leo3D, type LeoState } from './Leo3D';
import { Surprises } from './Surprises';
import type { Surprise } from './surpriseData';
import { Campfire, Den, WateringHole, Workshop } from './Places';
import { Clouds, Grass, Ground, Mountains, Rocks, Sky, Sprite, Trees } from './Scenery';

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
}

interface Ctrl {
  target: THREE.Vector3 | null;
  /** Points still to walk through after the target. */
  queue: [number, number][];
  pending: PlaceId | null;
  onArrive: (id: PlaceId) => void;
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
  const camLook = useRef(new THREE.Vector3());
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
    // The camera follows from behind and above, gently.
    const want = new THREE.Vector3(pos.x * 0.85, pos.y + 15, pos.z + 15.5);
    camera.position.lerp(want, 1 - Math.exp(-dt * 2.4));
    camLook.current.lerp(new THREE.Vector3(pos.x * 0.9, pos.y + 0.8, pos.z - 3.5), 1 - Math.exp(-dt * 3.5));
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
          <Html position={[0, 4.1, 0]} center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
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

function Scene(props: Props & { ctrl: React.MutableRefObject<Ctrl>; shadows: boolean; leoPos: React.MutableRefObject<THREE.Vector3> }) {
  const pick = (id: PlaceId) => {
    const p = placeById(id);
    sendTo(props.ctrl.current, props.leoPos.current, p.door[0], p.door[1], id);
    sfx.tap();
  };
  return (
    <>
      <Sky />
      <fog attach="fog" args={['#ffe6bd', 50, 115]} />
      <hemisphereLight args={['#cfe9ff', '#d9a858', 1.25]} />
      <directionalLight
        position={[22, 30, -18]}
        intensity={2.3}
        color="#fff1d6"
        castShadow={props.shadows}
        shadow-mapSize={[1536, 1536]}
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
      <Rocks />
      <Grass count={props.shadows ? 1100 : 600} />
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
  const ctrl = useRef<Ctrl>({ target: null, queue: [], pending: null, onArrive: props.onArrive });
  ctrl.current.onArrive = props.onArrive;
  const [shadows, setShadows] = useState(true);
  const [dpr, setDpr] = useState(1.5);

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
    <Canvas
      className="world3d"
      shadows={shadows}
      dpr={dpr}
      frameloop={props.paused ? 'never' : 'always'}
      camera={{ fov: 48, near: 0.5, far: 400, position: [START[0], 16, START[1] + 16] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <PerformanceMonitor
        onDecline={() => {
          // A slower Chromebook: draw fewer pixels and drop shadows.
          setDpr((d) => Math.max(0.75, d - 0.35));
          setShadows(false);
        }}
      />
      <AdaptiveDpr pixelated={false} />
      <Suspense fallback={null}>
        <Scene {...props} ctrl={ctrl} shadows={shadows} leoPos={leoPos} />
      </Suspense>
    </Canvas>
  );
});

export { PLACES };
