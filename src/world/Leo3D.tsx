import { useFrame } from '@react-three/fiber';
import { forwardRef, useMemo, useRef } from 'react';
import * as THREE from 'three';

let gradient: THREE.DataTexture | null = null;
/** Three-step shading, for a cartoon look. */
export function toonGradient() {
  if (!gradient) {
    const data = new Uint8Array([90, 90, 90, 255, 180, 180, 180, 255, 255, 255, 255, 255]);
    gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
    gradient.minFilter = THREE.NearestFilter;
    gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
  }
  return gradient;
}

const toon = (color: string) => new THREE.MeshToonMaterial({ color, gradientMap: toonGradient() });

export interface LeoState {
  /** 0 standing, 1 full walk. */
  walk: number;
  /** Counts up while cheering. */
  cheer: number;
}

/** Leo in 3D: a round, friendly lion cub. The parent moves the group; `state` drives the animation. */
export const Leo3D = forwardRef<THREE.Group, { state: React.MutableRefObject<LeoState> }>(function Leo3D({ state }, ref) {
  const mats = useMemo(
    () => ({
      fur: toon('#ffc95c'),
      furLight: toon('#ffe3a3'),
      mane: toon('#e8781c'),
      mane2: toon('#f39a2e'),
      dark: new THREE.MeshBasicMaterial({ color: '#2b1a0e' }),
      white: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      nose: toon('#6e3414'),
      pink: toon('#f7a6a0'),
      cheek: new THREE.MeshBasicMaterial({ color: '#ff8f7a', transparent: true, opacity: 0.45 }),
    }),
    [],
  );
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const legs = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const tail = useRef<THREE.Group>(null);
  const blink = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const s = state.current;
    const w = s.walk;
    const step = t * 11;
    legs.forEach((l, i) => {
      if (l.current) l.current.rotation.x = Math.sin(step + (i % 2 === (i < 2 ? 0 : 1) ? 0 : Math.PI)) * 0.7 * w;
    });
    if (body.current) {
      const cheer = s.cheer > 0 ? Math.abs(Math.sin(s.cheer * 9)) * 0.9 : 0;
      body.current.position.y = Math.abs(Math.sin(step)) * 0.12 * w + Math.sin(t * 2.2) * 0.03 * (1 - w) + cheer;
      body.current.rotation.z = Math.sin(step) * 0.05 * w;
    }
    if (head.current) {
      head.current.rotation.x = Math.sin(t * 1.6) * 0.05 - 0.05 * w;
      head.current.rotation.z = Math.sin(t * 1.1) * 0.06;
    }
    if (tail.current) tail.current.rotation.y = Math.sin(t * 3 + w) * 0.5;
    if (blink.current) blink.current.scale.y = t % 4.2 < 0.12 ? 0.1 : 1;
    if (s.cheer > 0) s.cheer = Math.max(0, s.cheer - 1 / 60);
  });

  const petals = Array.from({ length: 14 }, (_, i) => (i / 14) * Math.PI * 2);

  return (
    <group ref={ref}>
      {/* soft shadow under Leo */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
        <circleGeometry args={[0.75, 24]} />
        <meshBasicMaterial color="#7a4a10" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      <group ref={body}>
        {/* legs */}
        {[
          [-0.32, 0.38],
          [0.32, 0.38],
          [-0.32, -0.38],
          [0.32, -0.38],
        ].map(([x, z], i) => (
          <mesh key={i} ref={legs[i]} position={[x, 0.42, z]} material={mats.fur} castShadow>
            <capsuleGeometry args={[0.15, 0.4, 4, 10]} />
          </mesh>
        ))}
        {/* body */}
        <mesh position={[0, 0.85, 0]} scale={[0.95, 0.75, 1.15]} material={mats.fur} castShadow>
          <sphereGeometry args={[0.62, 24, 18]} />
        </mesh>
        <mesh position={[0, 0.78, 0.25]} scale={[0.7, 0.55, 0.8]} material={mats.furLight}>
          <sphereGeometry args={[0.5, 20, 14]} />
        </mesh>
        {/* tail */}
        <group ref={tail} position={[0, 1, -0.65]}>
          <mesh position={[0, 0.15, -0.3]} rotation-x={-0.9} material={mats.fur}>
            <capsuleGeometry args={[0.06, 0.6, 4, 8]} />
          </mesh>
          <mesh position={[0, 0.42, -0.58]} material={mats.mane}>
            <sphereGeometry args={[0.15, 12, 10]} />
          </mesh>
        </group>
        {/* head */}
        <group ref={head} position={[0, 1.65, 0.45]}>
          {petals.map((a, i) => (
            <mesh key={i} position={[Math.cos(a) * 0.62, Math.sin(a) * 0.62, -0.18]} material={i % 2 ? mats.mane2 : mats.mane} castShadow>
              <sphereGeometry args={[0.3, 12, 10]} />
            </mesh>
          ))}
          <mesh position={[0, 0, -0.25]} material={mats.mane}>
            <sphereGeometry args={[0.66, 20, 16]} />
          </mesh>
          <mesh material={mats.fur} castShadow>
            <sphereGeometry args={[0.55, 24, 18]} />
          </mesh>
          {/* ears */}
          {[-1, 1].map((sx) => (
            <group key={sx} position={[sx * 0.4, 0.42, 0]}>
              <mesh material={mats.fur}>
                <sphereGeometry args={[0.17, 12, 10]} />
              </mesh>
              <mesh position={[0, 0, 0.08]} material={mats.pink}>
                <sphereGeometry args={[0.09, 10, 8]} />
              </mesh>
            </group>
          ))}
          {/* muzzle */}
          <mesh position={[-0.13, -0.17, 0.44]} scale={[1, 0.8, 0.8]} material={mats.furLight}>
            <sphereGeometry args={[0.18, 14, 10]} />
          </mesh>
          <mesh position={[0.13, -0.17, 0.44]} scale={[1, 0.8, 0.8]} material={mats.furLight}>
            <sphereGeometry args={[0.18, 14, 10]} />
          </mesh>
          <mesh position={[0, -0.04, 0.55]} scale={[1.2, 0.8, 0.8]} material={mats.nose}>
            <sphereGeometry args={[0.08, 12, 8]} />
          </mesh>
          {/* eyes */}
          <group ref={blink} position={[0, 0.12, 0]}>
            {[-1, 1].map((sx) => (
              <group key={sx} position={[sx * 0.2, 0, 0.47]}>
                <mesh scale={[1, 1.3, 0.6]} material={mats.dark}>
                  <sphereGeometry args={[0.085, 12, 10]} />
                </mesh>
                <mesh position={[0.03, 0.05, 0.05]} material={mats.white}>
                  <sphereGeometry args={[0.03, 8, 6]} />
                </mesh>
              </group>
            ))}
          </group>
          {/* cheeks */}
          {[-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * 0.33, -0.12, 0.38]} material={mats.cheek}>
              <sphereGeometry args={[0.08, 10, 8]} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
});
