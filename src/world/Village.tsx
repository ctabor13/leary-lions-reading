// The buildings on Leo's island: chunky, rounded, cozy pieces.
import { RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { audioContext, sfx } from '../lib/sound';
import { worldSay } from './events';
import { heightAt } from './ground';
import { Sprite } from './Scenery';
import { Waterfall } from './Water';

const mat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
const M = {
  wall: mat('#fff1d2'),
  wall2: mat('#ffe2b0'),
  beam: mat('#9a6233'),
  beamDark: mat('#6f4320'),
  thatch: mat('#e8b04e', { flatShading: true }),
  thatch2: mat('#d89a3a', { flatShading: true }),
  thatch3: mat('#f5c868', { flatShading: true }),
  door: mat('#7a4a25'),
  glow: mat('#ffe28a', { emissive: '#ffb733', emissiveIntensity: 1.2 }),
  red: mat('#ff6b5a'),
  flower: mat('#ff8fc0', { emissive: '#ff5aa0', emissiveIntensity: 0.15 }),
  leaf: mat('#5fa64a', { flatShading: true }),
  leaf2: mat('#7cc254', { flatShading: true }),
  leaf3: mat('#3f8f3f', { flatShading: true }),
  stone: mat('#b7a58f', { flatShading: true }),
  rope: mat('#c9a06a'),
  water: mat('#46c3e6', { roughness: 0.2, emissive: '#1b80b0', emissiveIntensity: 0.25 }),
};

/** A round hut with a thatched roof, a door and windows facing +z. */
export function RoundHut({ r = 2, h = 1.8, wall = M.wall, roof = M.thatch, roof2 = M.thatch2, windows = true }: { r?: number; h?: number; wall?: THREE.Material; roof?: THREE.Material; roof2?: THREE.Material; windows?: boolean }) {
  return (
    <group>
      <mesh position-y={0.12} material={M.stone} receiveShadow>
        <cylinderGeometry args={[r + 0.35, r + 0.45, 0.24, 20]} />
      </mesh>
      <mesh position-y={h / 2 + 0.2} material={wall} castShadow receiveShadow>
        <cylinderGeometry args={[r, r * 1.04, h, 24]} />
      </mesh>
      {/* wooden beams around the wall */}
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        return (
          <mesh key={i} position={[Math.sin(a) * (r + 0.02), h / 2 + 0.2, Math.cos(a) * (r + 0.02)]} rotation-y={a} material={M.beam}>
            <boxGeometry args={[0.16, h, 0.08]} />
          </mesh>
        );
      })}
      {/* layered thatch: three rings, then a knob */}
      <mesh position-y={h + 0.55} material={roof} castShadow>
        <coneGeometry args={[r * 1.38, r * 0.85, 22, 1, true]} />
      </mesh>
      <mesh position-y={h + 1.05} material={roof2} castShadow>
        <coneGeometry args={[r * 1.02, r * 0.75, 20, 1, true]} />
      </mesh>
      <mesh position-y={h + 1.5} material={roof} castShadow>
        <coneGeometry args={[r * 0.62, r * 0.7, 16]} />
      </mesh>
      <mesh position-y={h + 1.95} material={M.beamDark}>
        <sphereGeometry args={[0.16, 10, 8]} />
      </mesh>
      {/* round-topped door */}
      <group position={[0, 0.2, r + 0.01]}>
        <mesh position-y={0.62} material={M.door}>
          <boxGeometry args={[0.85, 1.25, 0.1]} />
        </mesh>
        <mesh position-y={1.24} rotation-x={Math.PI / 2} material={M.door}>
          <cylinderGeometry args={[0.425, 0.425, 0.1, 16, 1, false, 0, Math.PI]} />
        </mesh>
        <mesh position={[0.22, 0.65, 0.07]} material={M.glow}>
          <sphereGeometry args={[0.05, 8, 6]} />
        </mesh>
      </group>
      {windows &&
        [-0.85, 0.85].map((a) => (
          <group key={a} position={[Math.sin(a) * (r + 0.01), h * 0.62 + 0.2, Math.cos(a) * (r + 0.01)]} rotation-y={a}>
            <mesh material={M.glow}>
              <circleGeometry args={[0.28, 16]} />
            </mesh>
            <mesh position-z={0.01} material={M.beam}>
              <boxGeometry args={[0.06, 0.56, 0.03]} />
            </mesh>
            <mesh position={[0, -0.36, 0.12]} material={M.beam}>
              <boxGeometry args={[0.7, 0.14, 0.26]} />
            </mesh>
            {[-0.2, 0, 0.2].map((x) => (
              <mesh key={x} position={[x, -0.24, 0.14]} material={M.flower}>
                <icosahedronGeometry args={[0.09, 0]} />
              </mesh>
            ))}
          </group>
        ))}
    </group>
  );
}

/** A flag that waves. */
export function Flag({ color = '#ff6b5a', pic }: { color?: string; pic?: string }) {
  const cloth = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => new THREE.PlaneGeometry(1.1, 0.7, 10, 4), []);
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array as Float32Array), [geo]);
  useFrame(({ clock }) => {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3] + 0.55;
      pos.setZ(i, Math.sin(x * 5 - clock.elapsedTime * 4) * 0.1 * x);
    }
    pos.needsUpdate = true;
  });
  return (
    <group>
      <mesh position-y={0.9} material={M.beamDark}>
        <cylinderGeometry args={[0.04, 0.05, 1.8, 6]} />
      </mesh>
      <mesh ref={cloth} geometry={geo} position={[0.57, 1.45, 0]}>
        <meshStandardMaterial color={color} side={THREE.DoubleSide} />
      </mesh>
      {pic && <Sprite e={pic} size={0.5} position={[0.57, 1.45, 0.05]} />}
    </group>
  );
}

/** Leo's house: the biggest, coziest hut, with a lion flag. */
export function LeoHouse() {
  return (
    <group>
      <RoundHut r={2.7} h={2.2} roof={M.thatch3} roof2={M.thatch} />
      <group position={[0, 5.2, 0]}>
        <Flag color="#ffb627" pic="🦁" />
      </group>
      {/* a little fence and path stones out front */}
      {Array.from({ length: 9 }, (_, i) => {
        const a = -1.1 + (i / 8) * 2.2;
        if (Math.abs(a) < 0.3) return null;
        return (
          <mesh key={i} position={[Math.sin(a) * 4.2, 0.4, Math.cos(a) * 4.2]} material={M.beam} castShadow>
            <boxGeometry args={[0.14, 0.8, 0.14]} />
          </mesh>
        );
      })}
      {[0.9, 1.9, 2.9].map((z, i) => (
        <mesh key={i} position={[(i % 2) * 0.2 - 0.1, 0.05, 2.9 + z * 0.4]} rotation-x={-Math.PI / 2} material={M.stone}>
          <circleGeometry args={[0.32, 8]} />
        </mesh>
      ))}
    </group>
  );
}

/** The music hut on the pond's shore: bongo drums and a rainbow xylophone you can tap. */
export function MusicHut() {
  const bars = ['#ff5a5a', '#ff9a3c', '#ffd23f', '#5ccf5a', '#3fa9ff', '#8f6bff'];
  const notes = [523, 587, 659, 698, 784, 880];
  const tapBar = (i: number) => {
    const ctx = audioContext();
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = notes[i];
    o.type = 'sine';
    g.gain.setValueAtTime(0.25, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.85);
  };
  return (
    <group>
      <RoundHut r={1.5} h={1.5} roof={M.thatch2} roof2={M.thatch3} windows={false} />
      <group position={[2.4, 0, 1.2]}>
        {[0, 0.55].map((x, i) => (
          <mesh
            key={i}
            position={[x, 0.45 + i * 0.1, 0]}
            castShadow
            onClick={(e) => {
              if (e.delta > 10) return;
              e.stopPropagation();
              sfx.boing();
            }}
          >
            <cylinderGeometry args={[0.26, 0.2, 0.9 + i * 0.2, 14]} />
            <meshStandardMaterial color={i ? '#e0565b' : '#ff8a4c'} />
          </mesh>
        ))}
      </group>
      <group position={[-2.6, 0.55, 1.1]} rotation-y={0.4}>
        {bars.map((c, i) => (
          <mesh
            key={i}
            position={[-0.75 + i * 0.3, 0, 0]}
            castShadow
            onClick={(e) => {
              if (e.delta > 10) return;
              e.stopPropagation();
              tapBar(i);
            }}
          >
            <boxGeometry args={[0.24, 0.12, 1.1 - i * 0.1]} />
            <meshStandardMaterial color={c} />
          </mesh>
        ))}
        <mesh position-y={-0.3} material={M.beam}>
          <boxGeometry args={[1.9, 0.1, 0.3]} />
        </mesh>
      </group>
    </group>
  );
}

/** A wooden dock reaching into the pond. */
export function Dock() {
  return (
    <group>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} position={[0, 0.25, i * 0.55]} material={i % 2 ? M.beam : M.wall2} castShadow receiveShadow>
          <boxGeometry args={[1.4, 0.1, 0.5]} />
        </mesh>
      ))}
      {[0, 2.8].map((z) => [-0.65, 0.65].map((x) => (
        <mesh key={`${x}${z}`} position={[x, 0, z]} material={M.beamDark}>
          <cylinderGeometry args={[0.08, 0.08, 0.8, 6]} />
        </mesh>
      )))}
    </group>
  );
}

/** A little crane over the workshop, swinging a letter block. */
export function Crane() {
  const arm = useRef<THREE.Group>(null);
  const block = useRef<THREE.Group>(null);
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffd23f';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#e0565b';
    g.font = 'bold 96px Andika, Fredoka, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('L', 64, 70);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (arm.current) arm.current.rotation.y = Math.sin(t * 0.4) * 0.6;
    if (block.current) {
      block.current.position.y = -2.1 + Math.sin(t * 0.8) * 0.45;
      block.current.rotation.y = t * 0.6;
    }
  });
  return (
    <group>
      <mesh position-y={2.6} material={M.red} castShadow>
        <boxGeometry args={[0.3, 5.2, 0.3]} />
      </mesh>
      <group ref={arm} position-y={5.2}>
        <mesh position-x={1.6} material={M.red} castShadow>
          <boxGeometry args={[3.6, 0.25, 0.25]} />
        </mesh>
        <mesh position-x={-0.6} material={M.stone}>
          <boxGeometry args={[0.7, 0.5, 0.5]} />
        </mesh>
        <group position-x={3.1}>
          <mesh position-y={-0.9} material={M.rope}>
            <cylinderGeometry args={[0.02, 0.02, 1.8, 4]} />
          </mesh>
          <group ref={block} position-y={-2.1}>
            <RoundedBox args={[0.8, 0.8, 0.8]} radius={0.12}>
              <meshStandardMaterial map={tex} />
            </RoundedBox>
          </group>
        </group>
      </group>
    </group>
  );
}

/** A treehouse platform up in the story treehouse, with a rope ladder and a string of lights. */
export function Treehouse() {
  const lights = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    lights.current?.children.forEach((l, i) => {
      ((l as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = 1 + Math.sin(clock.elapsedTime * 2 + i) * 0.6;
    });
  });
  return (
    <group>
      <mesh position-y={5.3} material={M.beam} castShadow receiveShadow>
        <cylinderGeometry args={[2.6, 2.6, 0.22, 20]} />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.sin(a) * 2.45, 5.75, Math.cos(a) * 2.45]} material={M.beamDark}>
            <boxGeometry args={[0.08, 0.7, 0.08]} />
          </mesh>
        );
      })}
      <mesh position-y={6.1} rotation-x={Math.PI / 2} material={M.beamDark}>
        <torusGeometry args={[2.45, 0.05, 6, 32]} />
      </mesh>
      {/* rope ladder */}
      <group position={[0, 0, 2.55]}>
        {[-0.3, 0.3].map((x) => (
          <mesh key={x} position={[x, 2.7, 0]} material={M.rope}>
            <cylinderGeometry args={[0.03, 0.03, 5.4, 4]} />
          </mesh>
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} position={[0, 0.5 + i * 0.62, 0]} rotation-z={Math.PI / 2} material={M.beam}>
            <cylinderGeometry args={[0.05, 0.05, 0.7, 5]} />
          </mesh>
        ))}
      </group>
      <group ref={lights}>
        {Array.from({ length: 14 }, (_, i) => {
          const a = (i / 14) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.sin(a) * 2.5, 6.05 - Math.abs(Math.sin(a * 3)) * 0.15, Math.cos(a) * 2.5]}>
              <sphereGeometry args={[0.09, 8, 6]} />
              <meshStandardMaterial color={['#ffd23f', '#ff8fc0', '#7ad7ff'][i % 3]} emissive={['#ffb020', '#ff5aa0', '#3fb0ff'][i % 3]} emissiveIntensity={1} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

function Palm({ position, s = 1, lean = 0 }: { position: [number, number, number]; s?: number; lean?: number }) {
  const top = useRef<THREE.Group>(null);
  const seed = useMemo(() => position[0] + position[2], [position]);
  useFrame(({ clock }) => {
    if (top.current) top.current.rotation.z = Math.sin(clock.elapsedTime * 1.1 + seed) * 0.05;
  });
  return (
    <group position={position} scale={s} rotation-z={lean}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh key={i} position={[i * 0.05, 0.4 + i * 0.75, 0]} material={i % 2 ? M.beam : M.beamDark} castShadow>
          <cylinderGeometry args={[0.17 - i * 0.012, 0.21 - i * 0.012, 0.8, 7]} />
        </mesh>
      ))}
      <group ref={top} position={[0.3, 4.6, 0]}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} rotation={[0, (i / 8) * Math.PI * 2, -1.05]} position-y={0} material={i % 2 ? M.leaf : M.leaf2} castShadow>
            <coneGeometry args={[0.4, 3, 3]} />
          </mesh>
        ))}
        {[0, 2.1, 4.2].map((a) => (
          <mesh key={a} position={[Math.sin(a) * 0.25, -0.25, Math.cos(a) * 0.25]} material={M.beamDark}>
            <sphereGeometry args={[0.17, 8, 6]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** A giant jungle leaf. */
function BigLeaf({ position, r = 0, s = 1, m = M.leaf }: { position: [number, number, number]; r?: number; s?: number; m?: THREE.Material }) {
  return (
    <mesh position={position} rotation={[-0.9, r, 0]} scale={[s, s * 1.6, s]} material={m} castShadow>
      <sphereGeometry args={[0.7, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
    </mesh>
  );
}

/** The jungle corner: palms, giant leaves, big flowers, a waterfall pool and parrots. */
export function JungleCorner({ at }: { at: [number, number] }) {
  const y = heightAt(at[0], at[1]);
  return (
    <group position={[at[0], y, at[1]]}>
      <mesh position={[-1.2, 1.6, -3.2]} scale={[2.6, 2.4, 1.8]} material={M.stone} castShadow>
        <dodecahedronGeometry args={[1, 1]} />
      </mesh>
      <mesh position={[1.8, 1.1, -3]} scale={[1.6, 1.6, 1.4]} material={M.stone} castShadow>
        <dodecahedronGeometry args={[1, 0]} />
      </mesh>
      <Waterfall position={[-0.6, 0, -1.55]} />
      <mesh position={[-0.4, 0.08, 0.4]} rotation-x={-Math.PI / 2} scale={[1.4, 1, 1]} material={M.water}>
        <circleGeometry args={[1.8, 24]} />
      </mesh>
      <Palm position={[-4, 0, -1]} s={1.15} lean={0.1} />
      <Palm position={[3.6, 0, -1.6]} s={1.3} lean={-0.12} />
      <Palm position={[1.4, 0, -5]} s={1} />
      <Palm position={[-3.2, 0, -4.6]} s={0.9} lean={0.15} />
      <BigLeaf position={[-2.4, 0.5, 1.6]} r={0.6} s={1.1} />
      <BigLeaf position={[2.4, 0.5, 1.4]} r={-0.8} s={1.2} m={M.leaf3} />
      <BigLeaf position={[3.8, 0.5, 0.2]} r={-1.4} s={0.9} m={M.leaf2} />
      <BigLeaf position={[-4, 0.4, 1.2]} r={1.2} s={0.9} m={M.leaf3} />
      {[
        [-1.6, 2.4, '#ff5a8a'],
        [1.4, 2.2, '#ffd23f'],
        [3, 1, '#ff7a3c'],
      ].map(([x, z, c], i) => (
        <group key={i} position={[x as number, 0.9, z as number]}>
          {Array.from({ length: 5 }, (_, j) => {
            const a = (j / 5) * Math.PI * 2;
            return (
              <mesh key={j} position={[Math.cos(a) * 0.28, 0, Math.sin(a) * 0.28]} rotation-x={-Math.PI / 2}>
                <circleGeometry args={[0.24, 10]} />
                <meshStandardMaterial color={c as string} side={THREE.DoubleSide} emissive={c as string} emissiveIntensity={0.2} />
              </mesh>
            );
          })}
          <mesh position-y={0.05}>
            <sphereGeometry args={[0.13, 8, 6]} />
            <meshStandardMaterial color="#ffe28a" />
          </mesh>
          <mesh position-y={-0.45} material={M.leaf}>
            <cylinderGeometry args={[0.04, 0.05, 0.9, 5]} />
          </mesh>
        </group>
      ))}
      <Sprite
        e="🦜"
        size={1.4}
        position={[3.9, 5, -1.6]}
        onTap={() => {
          sfx.chirp();
          worldSay('P is for parrot!', ['P is for parrot!']);
        }}
      />
      <Sprite
        e="🐒"
        size={1.4}
        position={[-4.3, 4.4, -1]}
        onTap={() => {
          sfx.boing();
          worldSay('M is for monkey!', ['M is for monkey!']);
        }}
      />
    </group>
  );
}

/** Small huts where Leo's animal neighbors live. */
export function NeighborHuts({ spots }: { spots: [number, number, number][] }) {
  const walls = [M.wall, M.wall2];
  return (
    <group>
      {spots.map(([x, z, turn], i) => (
        <group key={i} position={[x, heightAt(x, z), z]} rotation-y={turn} scale={0.8}>
          <RoundHut r={1.4} h={1.4} wall={walls[i % 2]} roof={i % 2 ? M.thatch : M.thatch2} roof2={M.thatch3} />
        </group>
      ))}
    </group>
  );
}
