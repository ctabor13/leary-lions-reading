import { Outlines } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { forwardRef, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useTier } from './quality';

let gradient: THREE.DataTexture | null = null;
/** Three-step shading, for a cartoon look. */
export function toonGradient() {
  if (!gradient) {
    const data = new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]);
    gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
    gradient.minFilter = THREE.NearestFilter;
    gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
  }
  return gradient;
}

const toon = (color: string) => new THREE.MeshToonMaterial({ color, gradientMap: toonGradient() });
const INK = '#5a2a0c';

export interface LeoState {
  /** 0 standing, 1 full walk. */
  walk: number;
  /** Counts down while cheering. */
  cheer: number;
  /** 0 standing, 1 sitting down reading his book. */
  sit?: number;
}

/** A thin dark outline (on the higher detail settings), for a cartoon look. */
function Ink({ t = 0.035 }: { t?: number }) {
  const tier = useTier();
  if (tier === 'low') return null;
  return <Outlines thickness={t} color={INK} />;
}

/** Leo in 3D: a round, fluffy lion cub. The parent moves the group; `state` drives the animation. */
export const Leo3D = forwardRef<THREE.Group, { state: React.MutableRefObject<LeoState> }>(function Leo3D({ state }, ref) {
  const m = useMemo(
    () => ({
      fur: toon('#ffc552'),
      cream: toon('#fff0cc'),
      mane: toon('#c4521c'),
      mane2: toon('#de6e24'),
      mane3: toon('#f08a30'),
      dark: new THREE.MeshBasicMaterial({ color: '#24140a' }),
      white: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      iris: new THREE.MeshBasicMaterial({ color: '#6b3a12' }),
      nose: toon('#5a2a12'),
      pink: toon('#f7a3a0'),
      cheek: new THREE.MeshBasicMaterial({ color: '#ff8f7a', transparent: true, opacity: 0.5 }),
      cover: toon('#2ec4b6'),
      paper: toon('#fffaf0'),
      gold: toon('#ffd23f'),
    }),
    [],
  );
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const legs = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const tail = useRef<THREE.Group>(null);
  const tailTip = useRef<THREE.Group>(null);
  const lids = useRef<THREE.Group>(null);
  const maneRing = useRef<THREE.Group>(null);
  const book = useRef<THREE.Group>(null);
  const page = useRef<THREE.Group>(null);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const s = state.current;
    const w = s.walk;
    const step = t * 10;
    const sit = s.sit ?? 0;
    legs.forEach((l, i) => {
      // sitting: back legs fold forward, front paws come up to hold the book
      if (l.current) l.current.rotation.x = Math.sin(step + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.75 * w - sit * (i < 2 ? 1.15 : 1.45);
    });
    const cheer = s.cheer > 0 ? Math.abs(Math.sin(s.cheer * 9)) : 0;
    if (body.current) {
      body.current.position.y = Math.abs(Math.sin(step)) * 0.13 * w + Math.sin(t * 2.2) * 0.035 * (1 - w) + cheer * 0.9;
      body.current.position.y -= sit * 0.4;
      body.current.rotation.x = -0.3 * sit;
      body.current.rotation.z = Math.sin(step) * 0.05 * w;
      // squash and stretch when bouncing
      const sq = 1 + Math.sin(t * 2.2) * 0.02 * (1 - w) + cheer * 0.06;
      body.current.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    }
    if (head.current) {
      head.current.rotation.x = Math.sin(t * 1.6) * 0.05 - 0.06 * w - cheer * 0.25 + sit * (0.14 + Math.sin(t * 0.7) * 0.04);
      head.current.rotation.z = Math.sin(t * 1.1) * 0.07;
    }
    if (maneRing.current) maneRing.current.rotation.z = Math.sin(t * 2.4) * 0.04 + cheer * 0.4;
    if (tail.current) tail.current.rotation.y = Math.sin(t * 2.6 + w) * 0.55;
    if (tailTip.current) tailTip.current.rotation.x = Math.sin(t * 2.6 + 0.8) * 0.4;
    if (book.current) {
      const k = Math.max(0, (sit - 0.3) / 0.7);
      book.current.scale.setScalar(Math.max(0.001, k));
      book.current.visible = k > 0.01;
    }
    if (page.current) {
      // turn a page every few seconds
      const p = (t % 6) / 1.2;
      page.current.rotation.y = 0.38 + ((1 - Math.cos(Math.min(1, p) * Math.PI)) / 2) * (Math.PI - 0.76);
      page.current.visible = p < 1;
    }
    if (lids.current) lids.current.scale.y = t % 4.2 < 0.12 ? 0.08 : 1;
    if (s.cheer > 0) s.cheer = Math.max(0, s.cheer - dt);
  });

  const outer = Array.from({ length: 18 }, (_, i) => (i / 18) * Math.PI * 2);
  const inner = Array.from({ length: 18 }, (_, i) => (i / 18) * Math.PI * 2 + Math.PI / 18);

  return (
    <group ref={ref}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
        <circleGeometry args={[0.8, 24]} />
        <meshBasicMaterial color="#7a4a10" transparent opacity={0.24} depthWrite={false} />
      </mesh>
      <group ref={body}>
        {/* legs with cream paws */}
        {[
          [-0.32, 0.36],
          [0.32, 0.36],
          [-0.32, -0.4],
          [0.32, -0.4],
        ].map(([x, z], i) => (
          <group key={i} ref={legs[i]} position={[x, 0.72, z]}>
            <mesh position-y={-0.3} material={m.fur} castShadow>
              <capsuleGeometry args={[0.15, 0.36, 4, 10]} />
              <Ink t={0.025} />
            </mesh>
            <mesh position={[0, -0.6, 0.06]} scale={[1, 0.7, 1.2]} material={m.cream}>
              <sphereGeometry args={[0.16, 12, 10]} />
            </mesh>
          </group>
        ))}
        {/* body and cream belly */}
        <mesh position={[0, 0.88, 0]} scale={[0.95, 0.78, 1.15]} material={m.fur} castShadow>
          <sphereGeometry args={[0.62, 28, 20]} />
          <Ink t={0.03} />
        </mesh>
        <mesh position={[0, 0.78, 0.32]} scale={[0.66, 0.6, 0.55]} material={m.cream}>
          <sphereGeometry args={[0.55, 20, 14]} />
        </mesh>
        {/* his storybook (only shows while he sits and reads) */}
        <group ref={book} position={[0, 0.8, 0.98]} rotation-x={0.35} visible={false}>
          {[-1, 1].map((sx) => (
            <group key={sx} rotation-y={sx * 0.38}>
              <mesh position={[sx * 0.3, 0, 0]} material={m.cover}>
                <boxGeometry args={[0.6, 0.8, 0.05]} />
                <Ink t={0.015} />
              </mesh>
              <mesh position={[sx * 0.28, 0, -0.045]} material={m.paper}>
                <boxGeometry args={[0.54, 0.74, 0.05]} />
              </mesh>
              <mesh position={[sx * 0.3, 0.12, 0.03]} material={m.gold}>
                <octahedronGeometry args={[0.1, 0]} />
              </mesh>
            </group>
          ))}
          <group ref={page} visible={false}>
            <mesh position={[0.27, 0, -0.08]} material={m.paper}>
              <boxGeometry args={[0.52, 0.72, 0.01]} />
            </mesh>
          </group>
        </group>
        {/* tail: a curve with a fluffy tip */}
        <group ref={tail} position={[0, 1.02, -0.68]}>
          <mesh position={[0, 0.12, -0.28]} rotation-x={-0.8} material={m.fur}>
            <capsuleGeometry args={[0.06, 0.55, 4, 8]} />
          </mesh>
          <group ref={tailTip} position={[0, 0.34, -0.52]}>
            <mesh position={[0, 0.16, -0.06]} rotation-x={-0.3} material={m.fur}>
              <capsuleGeometry args={[0.055, 0.3, 4, 8]} />
            </mesh>
            <mesh position={[0, 0.38, -0.1]} material={m.mane}>
              <icosahedronGeometry args={[0.16, 1]} />
              <Ink t={0.02} />
            </mesh>
          </group>
        </group>
        {/* head */}
        <group ref={head} position={[0, 1.7, 0.42]}>
          {/* the mane: a big round ruff of pointed locks framing the face, darker than his fur */}
          <group ref={maneRing}>
            <mesh position={[0, -0.04, -0.3]} scale={[1, 1, 0.55]} material={m.mane}>
              <sphereGeometry args={[0.86, 28, 20]} />
              <Ink t={0.03} />
            </mesh>
            {outer.map((a, i) => (
              <mesh key={'o' + i} position={[Math.cos(a) * 0.86, Math.sin(a) * 0.86 - 0.04, -0.28]} rotation-z={a - Math.PI / 2} scale={[0.95, 1.45, 0.7]} material={i % 2 ? m.mane : m.mane2} castShadow>
                <sphereGeometry args={[0.24, 14, 10]} />
                <Ink t={0.02} />
              </mesh>
            ))}
            {inner.map((a, i) => (
              <mesh key={'i' + i} position={[Math.cos(a) * 0.7, Math.sin(a) * 0.7 - 0.04, -0.12]} rotation-z={a - Math.PI / 2} scale={[0.95, 1.4, 0.7]} material={i % 2 ? m.mane2 : m.mane3}>
                <sphereGeometry args={[0.2, 12, 9]} />
              </mesh>
            ))}
          </group>
          <mesh position-z={0.04} scale={[1, 0.95, 0.92]} material={m.fur} castShadow>
            <sphereGeometry args={[0.58, 28, 20]} />
            <Ink t={0.03} />
          </mesh>
          {/* ears */}
          {[-1, 1].map((sx) => (
            <group key={sx} position={[sx * 0.44, 0.5, 0.02]}>
              <mesh scale={[1, 1, 0.7]} material={m.fur}>
                <sphereGeometry args={[0.19, 14, 10]} />
                <Ink t={0.02} />
              </mesh>
              <mesh position={[0, 0, 0.08]} material={m.pink}>
                <sphereGeometry args={[0.09, 10, 8]} />
              </mesh>
            </group>
          ))}
          {/* muzzle, nose and smile */}
          <mesh position={[-0.13, -0.19, 0.44]} scale={[1, 0.82, 0.8]} material={m.cream}>
            <sphereGeometry args={[0.19, 16, 12]} />
          </mesh>
          <mesh position={[0.13, -0.19, 0.44]} scale={[1, 0.82, 0.8]} material={m.cream}>
            <sphereGeometry args={[0.19, 16, 12]} />
          </mesh>
          <mesh position={[0, -0.06, 0.56]} rotation-x={Math.PI} scale={[1.3, 0.85, 0.8]} material={m.nose}>
            <coneGeometry args={[0.08, 0.1, 3]} />
          </mesh>
          <mesh position={[0, -0.24, 0.57]} rotation={[0.2, 0, Math.PI]} material={m.nose}>
            <torusGeometry args={[0.07, 0.014, 6, 16, Math.PI]} />
          </mesh>
          {/* eyes: white, brown iris, two sparkles; brows above */}
          <group ref={lids} position={[0, 0.12, 0]}>
            {[-1, 1].map((sx) => (
              <group key={sx} position={[sx * 0.2, 0, 0.45]}>
                <mesh scale={[1, 1.25, 0.6]} material={m.white}>
                  <sphereGeometry args={[0.115, 14, 12]} />
                </mesh>
                <mesh position={[0, -0.01, 0.05]} scale={[1, 1.2, 0.6]} material={m.iris}>
                  <sphereGeometry args={[0.085, 14, 12]} />
                </mesh>
                <mesh position={[0, -0.01, 0.075]} scale={[1, 1.2, 0.6]} material={m.dark}>
                  <sphereGeometry args={[0.055, 12, 10]} />
                </mesh>
                <mesh position={[0.035, 0.05, 0.11]} material={m.white}>
                  <sphereGeometry args={[0.03, 8, 6]} />
                </mesh>
                <mesh position={[-0.03, -0.04, 0.11]} material={m.white}>
                  <sphereGeometry args={[0.014, 6, 4]} />
                </mesh>
              </group>
            ))}
          </group>
          {[-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * 0.2, 0.33, 0.44]} rotation-z={Math.PI / 2 - sx * 0.22} material={m.nose}>
              <capsuleGeometry args={[0.022, 0.1, 3, 6]} />
            </mesh>
          ))}
          {[-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * 0.34, -0.1, 0.4]} material={m.cheek}>
              <sphereGeometry args={[0.085, 10, 8]} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
});
