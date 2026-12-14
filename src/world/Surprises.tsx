import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { sfx } from '../lib/sound';
import { heightAt } from './ground';
import { SURPRISES, type Surprise } from './surpriseData';
import { Sprite } from './Scenery';

const flat = (color: string) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.95 });
const rockM = flat('#b5a088');
const bushM = flat('#6fae4b');
const bushM2 = flat('#86c25a');
const trunkM = flat('#8a5a2b');
const leafM = flat('#6ea33c');
const grassM = flat('#b9c35a');
const logM = flat('#8b5a30');
const logEnd = flat('#d9a86a');

function Host({ host }: { host: Surprise['host'] }) {
  switch (host) {
    case 'rock':
      return (
        <mesh position-y={0.45} scale={[1.2, 0.85, 1]} material={rockM} castShadow>
          <dodecahedronGeometry args={[0.75, 0]} />
        </mesh>
      );
    case 'bush':
      return (
        <group>
          <mesh position={[0, 0.6, 0]} material={bushM} castShadow><icosahedronGeometry args={[0.8, 1]} /></mesh>
          <mesh position={[0.65, 0.45, 0.2]} material={bushM2} castShadow><icosahedronGeometry args={[0.55, 1]} /></mesh>
          <mesh position={[-0.6, 0.42, 0.15]} material={bushM2} castShadow><icosahedronGeometry args={[0.5, 1]} /></mesh>
        </group>
      );
    case 'tree':
      return (
        <group>
          <mesh position={[0, 1.6, 0]} material={trunkM} castShadow><cylinderGeometry args={[0.16, 0.26, 3.2, 6]} /></mesh>
          <mesh position={[0, 3.6, 0]} scale={[1.7, 1.2, 1.7]} material={leafM} castShadow><icosahedronGeometry args={[1, 1]} /></mesh>
        </group>
      );
    case 'grass':
      return (
        <group>
          {Array.from({ length: 9 }, (_, i) => {
            const a = (i / 9) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(a) * 0.35, 0.55, Math.sin(a) * 0.35]} rotation={[Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25]} material={grassM}>
                <coneGeometry args={[0.12, 1.2, 3]} />
              </mesh>
            );
          })}
        </group>
      );
    case 'log':
      return (
        <group rotation-y={0.6}>
          <mesh position-y={0.42} rotation-z={Math.PI / 2} material={logM} castShadow><cylinderGeometry args={[0.42, 0.42, 2.2, 8]} /></mesh>
          <mesh position={[1.11, 0.42, 0]} rotation-z={Math.PI / 2} material={logEnd}><cylinderGeometry args={[0.36, 0.36, 0.02, 8]} /></mesh>
        </group>
      );
  }
}

/** Where the creature pops up to, for each kind of hiding place. */
const POP_Y: Record<Surprise['host'], number> = { rock: 1.9, bush: 2.1, tree: 5.2, grass: 1.9, log: 1.8 };

function SurpriseSpot({ s, found, onFind }: { s: Surprise; found: boolean; onFind: (s: Surprise) => void }) {
  const host = useRef<THREE.Group>(null);
  const critter = useRef<THREE.Group>(null);
  const anim = useRef({ wiggle: 0, pop: found ? 1 : 0, popping: false });
  const [showLetter, setShowLetter] = useState(false);
  const y = useMemo(() => heightAt(s.at[0], s.at[1]), [s.at]);

  useFrame(({ clock }, dt) => {
    const a = anim.current;
    if (a.wiggle > 0) {
      a.wiggle = Math.max(0, a.wiggle - dt * 1.6);
      if (host.current) {
        host.current.rotation.z = Math.sin(a.wiggle * 40) * 0.12 * a.wiggle;
        host.current.scale.setScalar(1 + Math.sin(a.wiggle * 20) * 0.05 * a.wiggle);
      }
    }
    if (a.popping) a.pop = Math.min(1, a.pop + dt * 1.8);
    if (critter.current) {
      // Spring up with a little overshoot, then bob.
      const p = a.pop;
      const over = p < 1 ? Math.sin(p * Math.PI * 0.8) * 1.15 : 1;
      critter.current.position.y = 0.3 + (POP_Y[s.host] - 0.3) * Math.min(1.12, over) + (p >= 1 ? Math.sin(clock.elapsedTime * 3 + s.at[0]) * 0.12 : 0);
      critter.current.scale.setScalar(Math.max(0.01, Math.min(1, p * 1.4)));
    }
  });

  return (
    <group
      position={[s.at[0], y, s.at[1]]}
      onClick={(e) => {
        if (e.delta > 10) return;
        e.stopPropagation();
        const a = anim.current;
        a.wiggle = 1;
        sfx.rattle();
        if (!a.popping && !found) {
          setTimeout(() => {
            a.popping = true;
            sfx.pop();
            setShowLetter(true);
            setTimeout(() => setShowLetter(false), 4500);
            onFind(s);
          }, 450);
        } else if (found) {
          setShowLetter(true);
          setTimeout(() => setShowLetter(false), 3000);
          onFind(s);
        }
      }}
    >
      <group ref={host}>
        <Host host={s.host} />
      </group>
      <group ref={critter} scale={found ? 1 : 0.01}>
        <Sprite e={s.e} size={1.5} position={[0, 0, 0]} />
        {showLetter && (
          <Html position={[0, 1.4, 0]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
            <div className="letter-pop">
              {s.letter}
              <small>{s.letter.toLowerCase()}</small>
            </div>
          </Html>
        )}
      </group>
      {!found && <Sparkle />}
    </group>
  );
}

/** A faint twinkle above a spot nobody has found yet, as a hint. */
function Sparkle() {
  const ref = useRef<THREE.Mesh>(null);
  const phase = useMemo(() => Math.random() * 10, []);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = (clock.elapsedTime + phase) % 3.2;
    const on = t < 0.8 ? Math.sin((t / 0.8) * Math.PI) : 0;
    ref.current.scale.setScalar(0.01 + on * 0.35);
    ref.current.rotation.z = clock.elapsedTime * 2;
  });
  return (
    <mesh ref={ref} position={[0.4, 1.5, 0.4]}>
      <octahedronGeometry args={[0.5, 0]} />
      <meshBasicMaterial color="#fff6b0" />
    </mesh>
  );
}

export function Surprises({ found, onFind }: { found: Set<string>; onFind: (s: Surprise) => void }) {
  return (
    <group>
      {SURPRISES.map((s) => (
        <SurpriseSpot key={s.id} s={s} found={found.has(s.id)} onFind={onFind} />
      ))}
    </group>
  );
}
