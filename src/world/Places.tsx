import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { Pic } from '../ui/common';
import { heightAt, placeById, type PlaceId } from './ground';
import { Sprite } from './Scenery';
import { Water, Waterfall, LilyPads } from './Water';
import { Fireflies, Smoke } from './Life';
import { worldSay } from './events';
import { sfx } from '../lib/sound';
import { tileParts } from '../lib/lines';

const flat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, ...extra });

const wood = flat('#a4693a');
const woodDark = flat('#7a4a25');
const roofMat = flat('#d9a441');
const stone = flat('#b9a48a');
const stone2 = flat('#9e8a72');
const leaf = flat('#5fa04a');
const leaf2 = flat('#7cbf52');

/** A place in the world: tap it and Leo walks there. Shows its name, and a bouncing star when a mission waits. */
function PlaceShell(props: { id: PlaceId; label: string; missions: number; onPick: (id: PlaceId) => void; children: ReactNode; labelY?: number }) {
  const p = placeById(props.id);
  const star = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (star.current) {
      star.current.position.y = (props.labelY ?? 5) + 1.6 + Math.sin(clock.elapsedTime * 3) * 0.25;
      star.current.rotation.y = clock.elapsedTime * 1.5;
    }
  });
  return (
    <group
      position={[p.at[0], heightAt(p.at[0], p.at[1]), p.at[1]]}
      onClick={(e) => {
        if (e.delta > 10) return; // a swipe to look around, not a tap
        e.stopPropagation();
        props.onPick(props.id);
      }}
    >
      {props.children}
      <Html position={[0, props.labelY ?? 5, 0]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
        <div className="place-label" style={{ ['--c' as string]: p.color }}>
          <Pic e={p.icon} size={30} />
          {props.label}
          {props.missions > 0 && <span className="place-badge">{props.missions}</span>}
        </div>
      </Html>
      {props.missions > 0 && (
        <group ref={star}>
          <mesh>
            <octahedronGeometry args={[0.55, 0]} />
            <meshStandardMaterial color="#ffd23f" emissive="#ffb800" emissiveIntensity={0.7} flatShading />
          </mesh>
        </group>
      )}
    </group>
  );
}

/** A sprite that hops and says its letter when tapped. */
function Critter({ e, size, position, word, letter }: { e: string; size: number; position: [number, number, number]; word: string; letter: string }) {
  const g = useRef<THREE.Group>(null);
  const hop = useRef(0);
  useFrame((_, dt) => {
    if (hop.current > 0) hop.current = Math.max(0, hop.current - dt * 1.8);
    if (g.current) g.current.position.y = Math.sin(hop.current * Math.PI) * 1.1;
  });
  return (
    <group ref={g}>
      <Sprite
        e={e}
        size={size}
        position={position}
        onTap={() => {
          hop.current = 1;
          sfx.boing();
          worldSay(`${letter} is for ${word}!`, [`${letter} is for ${word}!`]);
        }}
      />
    </group>
  );
}

/** The hippo: tap it and it ducks under, then bursts up with a splash. */
function Hippo() {
  const g = useRef<THREE.Group>(null);
  const rings = useRef<THREE.Group>(null);
  const dive = useRef(0);
  useFrame(({ clock }, dt) => {
    if (dive.current > 0) dive.current = Math.max(0, dive.current - dt * 0.9);
    const d = dive.current;
    // down for the first half, then a jump up out of the water
    const y = d > 0.5 ? -1.4 * Math.sin(((1 - d) / 0.5) * (Math.PI / 2)) : d > 0 ? Math.sin((d / 0.5) * Math.PI) * 1.2 : Math.sin(clock.elapsedTime * 1.2) * 0.06;
    if (g.current) g.current.position.y = y;
    rings.current?.children.forEach((r, i) => {
      const t = d > 0 && d < 0.5 ? (0.5 - d) * 2 + i * 0.15 : 1;
      r.scale.setScalar(0.3 + Math.min(1, t) * 2.4);
      ((r as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.8 * (1 - t));
    });
  });
  return (
    <group position={[1.8, 0, 0.6]}>
      <group ref={g}>
        <Sprite
          e="🦛"
          size={1.9}
          position={[0, 0.6, 0]}
          onTap={() => {
            if (dive.current > 0) return;
            dive.current = 1;
            setTimeout(() => sfx.splash(), 600);
            worldSay('Splash! H is for hippo!', ['Splash!', 'H is for hippo!']);
          }}
        />
      </group>
      <group ref={rings}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation-x={-Math.PI / 2} position-y={0.1}>
            <ringGeometry args={[0.4, 0.6, 24]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Ripples() {
  const rings = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  useFrame(({ clock }) => {
    rings.forEach((r, i) => {
      if (!r.current) return;
      const t = (clock.elapsedTime * 0.35 + i / 3) % 1;
      r.current.scale.setScalar(0.4 + t * 4);
      (r.current.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - t);
    });
  });
  return (
    <>
      {rings.map((r, i) => (
        <mesh key={i} ref={r} rotation-x={-Math.PI / 2} position={[i - 1, 0.08, (i % 2) - 0.5]}>
          <ringGeometry args={[0.45, 0.5, 32]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.4} depthWrite={false} />
        </mesh>
      ))}
    </>
  );
}

export function WateringHole({ missions, onPick }: { missions: number; onPick: (id: PlaceId) => void }) {
  const stones = useMemo(
    () => Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2;
      return { x: Math.cos(a) * 5.3, z: Math.sin(a) * 4.1, s: 0.45 + ((i * 7) % 5) * 0.1, m: i % 2 ? stone : stone2 };
    }),
    [],
  );
  return (
    <PlaceShell id="sounds" label="Watering Hole" missions={missions} onPick={onPick} labelY={4.2}>
      <Water radius={4.4} scaleX={1.25} />
      <LilyPads pads={[[-1.4, 1.2, 1], [2.6, -1.6, 0.8], [-3.2, -0.8, 0.9], [0.8, 2.4, 0.7]]} />
      {/* rocks with a little waterfall at the back of the pond */}
      <mesh position={[-1.4, 1.1, -5.3]} scale={[1.8, 1.6, 1.1]} material={stone} castShadow>
        <dodecahedronGeometry args={[1, 0]} />
      </mesh>
      <mesh position={[-3, 0.7, -5]} scale={[1.2, 1.1, 1]} material={stone2} castShadow>
        <dodecahedronGeometry args={[1, 0]} />
      </mesh>
      <mesh position={[0.3, 0.6, -5.1]} scale={[1, 0.9, 0.9]} material={stone2} castShadow>
        <dodecahedronGeometry args={[1, 0]} />
      </mesh>
      <Waterfall position={[-1.4, 0, -4.25]} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.03} scale={[1.25, 1, 1]}>
        <circleGeometry args={[4.9, 40]} />
        <meshStandardMaterial color="#e8cf8c" />
      </mesh>
      <Ripples />
      {stones.map((s, i) => (
        <mesh key={i} position={[s.x, 0.15, s.z]} scale={[s.s * 1.3, s.s * 0.8, s.s]} material={s.m} castShadow>
          <dodecahedronGeometry args={[1, 0]} />
        </mesh>
      ))}
      {[-3.6, -3.1, 3.4, 3.9].map((x, i) => (
        <group key={i} position={[x, 0, i < 2 ? 2.6 : -2.4]}>
          {[0, 0.25, -0.2].map((dx, j) => (
            <mesh key={j} position={[dx, 0.7 + j * 0.1, j * 0.15]} rotation-z={dx * 0.6} material={leaf}>
              <cylinderGeometry args={[0.03, 0.05, 1.5 + j * 0.2, 4]} />
            </mesh>
          ))}
        </group>
      ))}
      <Critter e="🦩" size={1.8} position={[-2.2, 1, -1.2]} word="flamingo" letter="F" />
      <Hippo />
      <Sprite e="🎵" size={1} position={[0.4, 2.4, -0.4]} />
    </PlaceShell>
  );
}

let letterCache: Record<string, THREE.CanvasTexture> = {};
function letterTexture(l: string, color: string) {
  const key = l + color;
  if (letterCache[key]) return letterCache[key];
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f6d39a';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#b97a3e';
  g.lineWidth = 10;
  g.strokeRect(5, 5, 118, 118);
  g.fillStyle = color;
  g.font = 'bold 92px Andika, Fredoka, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(l, 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  letterCache[key] = t;
  return t;
}

function LetterCrate({ l, color, position, r = 0, s = 1 }: { l: string; color: string; position: [number, number, number]; r?: number; s?: number }) {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: letterTexture(l, color), roughness: 0.8 }), [l, color]);
  const m = useRef<THREE.Mesh>(null);
  const hop = useRef(0);
  useFrame((_, dt) => {
    if (hop.current > 0) hop.current = Math.max(0, hop.current - dt * 1.6);
    if (m.current) {
      m.current.position.y = position[1] + Math.sin(hop.current * Math.PI) * 1.3;
      m.current.rotation.y = r + (1 - hop.current) * 0 + hop.current * Math.PI * 2;
    }
  });
  return (
    <mesh
      ref={m}
      position={position}
      rotation-y={r}
      scale={s}
      material={mat}
      castShadow
      receiveShadow
      onClick={(e) => {
        if (e.delta > 10) return;
        e.stopPropagation();
        hop.current = 1;
        sfx.boing();
        worldSay(l.length > 1 ? `${l}!` : `${l.toUpperCase()} ${l}!`, tileParts(l));
      }}
    >
      <boxGeometry args={[0.9, 0.9, 0.9]} />
    </mesh>
  );
}

function Palm({ position, s = 1 }: { position: [number, number, number]; s?: number }) {
  return (
    <group position={position} scale={s}>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[i * 0.06, 0.45 + i * 0.85, 0]} rotation-z={-0.05 * i} material={i % 2 ? wood : woodDark} castShadow>
          <cylinderGeometry args={[0.17 - i * 0.015, 0.2 - i * 0.015, 0.9, 6]} />
        </mesh>
      ))}
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[0.3, 4.4, 0]} rotation={[0, (i / 7) * Math.PI * 2, -1.1]} material={i % 2 ? leaf : leaf2} castShadow>
          <coneGeometry args={[0.35, 2.6, 3]} />
        </mesh>
      ))}
    </group>
  );
}

export function Workshop({ missions, onPick }: { missions: number; onPick: (id: PlaceId) => void }) {
  return (
    <PlaceShell id="words" label="Jungle Workshop" missions={missions} onPick={onPick} labelY={5.4}>
      <group rotation-y={-0.85}>
        <mesh position={[0, 1.3, 0]} material={wood} castShadow receiveShadow>
          <boxGeometry args={[4.2, 2.6, 3.2]} />
        </mesh>
        <mesh position={[0, 3.35, 0]} rotation-y={Math.PI / 4} scale={[1.6, 1, 1.25]} material={roofMat} castShadow>
          <coneGeometry args={[2.4, 1.6, 4]} />
        </mesh>
        <mesh position={[0, 1.0, 1.62]} material={woodDark}>
          <boxGeometry args={[1.2, 2, 0.1]} />
        </mesh>
        <mesh position={[1.4, 1.6, 1.62]}>
          <boxGeometry args={[0.8, 0.7, 0.08]} />
          <meshStandardMaterial color="#ffe9a8" emissive="#ffcf5a" emissiveIntensity={0.6} />
        </mesh>
        <mesh position={[-1.2, 3.6, -0.5]} material={stone2} castShadow>
          <boxGeometry args={[0.6, 1.6, 0.6]} />
        </mesh>
        <Smoke position={[-1.2, 4.5, -0.5]} />
        {[-0.85, 0.85].map((x) => (
          <group key={x} position={[x, 2.35, 1.75]}>
            <mesh>
              <boxGeometry args={[0.22, 0.3, 0.22]} />
              <meshStandardMaterial color="#ffcf5a" emissive="#ffb020" emissiveIntensity={1.6} />
            </mesh>
            <pointLight color="#ffc060" intensity={2.5} distance={4} />
          </group>
        ))}
      </group>
      <LetterCrate l="a" color="#ff6a4a" position={[2.6, 0.45, 2.2]} r={0.3} />
      <LetterCrate l="b" color="#3a86ff" position={[3.4, 0.45, 1.3]} r={-0.4} />
      <LetterCrate l="c" color="#2bb673" position={[2.95, 1.35, 1.8]} r={0.1} s={0.85} />
      <LetterCrate l="sh" color="#8f6bff" position={[-2.8, 0.45, 2.2]} r={-0.2} />
      <Palm position={[-3.6, 0, -1.8]} s={1.1} />
      <Palm position={[3.8, 0, -1.4]} s={0.9} />
      <Sprite e="🔤" size={1.3} position={[0, 4.6, 0.4]} />
    </PlaceShell>
  );
}

function Fire() {
  const flames = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const light = useRef<THREE.PointLight>(null);
  const sparks = useRef<THREE.Group>(null);
  const roar = useRef(0);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    roar.current = Math.max(0, roar.current - 1 / 90);
    const big = 1 + roar.current * 1.3;
    flames.forEach((f, i) => {
      if (!f.current) return;
      const k = (1 + Math.sin(t * (9 + i * 3) + i) * 0.12 + Math.sin(t * 17 + i * 2) * 0.06) * big;
      f.current.scale.set(k, k * (1.1 + Math.sin(t * 7 + i) * 0.15), k);
      f.current.rotation.y = t * (1 + i * 0.5);
    });
    if (light.current) light.current.intensity = (14 + Math.sin(t * 13) * 2.5 + Math.sin(t * 7.3) * 2) * (1 + roar.current * 1.5);
    sparks.current?.children.forEach((s, i) => {
      const p = (t * (0.6 + roar.current * 1.4) + i * 0.17) % 1;
      const spread = 0.3 + roar.current * 1.6;
      s.position.set(Math.sin(i * 7 + t) * spread * p, 0.6 + p * (2.6 + roar.current * 3), Math.cos(i * 5 + t) * spread * p);
      s.scale.setScalar(1 - p);
    });
  });
  return (
    <group
      onClick={(e) => {
        if (e.delta > 10) return;
        e.stopPropagation();
        roar.current = 1;
        sfx.whoosh2();
        worldSay('Whoosh! What a big fire!', ['Whoosh! What a big fire!']);
      }}
    >
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0, 0.15, 0]} rotation={[0, (i * Math.PI) / 4, Math.PI / 2]} material={woodDark} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 1.5, 6]} />
        </mesh>
      ))}
      <mesh ref={flames[0]} position={[0, 0.65, 0]}>
        <coneGeometry args={[0.45, 1.2, 6]} />
        <meshBasicMaterial color="#ff7a1a" />
      </mesh>
      <mesh ref={flames[1]} position={[0, 0.6, 0]}>
        <coneGeometry args={[0.3, 0.9, 6]} />
        <meshBasicMaterial color="#ffc23a" />
      </mesh>
      <mesh ref={flames[2]} position={[0, 0.5, 0]}>
        <coneGeometry args={[0.16, 0.55, 6]} />
        <meshBasicMaterial color="#fff2a8" />
      </mesh>
      <pointLight ref={light} position={[0, 1.3, 0]} color="#ffae50" intensity={14} distance={9} decay={1.6} />
      <group ref={sparks}>
        {Array.from({ length: 14 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.05, 6, 4]} />
            <meshBasicMaterial color="#ffd27a" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function Campfire({ missions, onPick }: { missions: number; onPick: (id: PlaceId) => void }) {
  return (
    <PlaceShell id="stories" label="Campfire Stories" missions={missions} onPick={onPick} labelY={4.4}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.04}>
        <circleGeometry args={[1.3, 20]} />
        <meshStandardMaterial color="#8c7a68" />
      </mesh>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 1.3, 0.12, Math.sin(a) * 1.3]} scale={0.25} material={stone2}>
            <dodecahedronGeometry args={[1, 0]} />
          </mesh>
        );
      })}
      <Fire />
      <Smoke position={[0, 1.8, 0]} color="#d8d0c8" size={0.35} rate={0.28} />
      <Fireflies position={[0, 1.6, 0]} />
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        return (
          <mesh key={i} position={[Math.cos(a) * 3.2, 0.35, Math.sin(a) * 3.2]} rotation-y={-a} material={wood} castShadow>
            <cylinderGeometry args={[0.45, 0.5, 0.7, 8]} />
          </mesh>
        );
      })}
      {/* a big storybook on a stand */}
      <group position={[0, 0, -3.4]}>
        <mesh position={[0, 0.6, 0]} material={woodDark} castShadow>
          <boxGeometry args={[0.25, 1.2, 0.25]} />
        </mesh>
        <mesh position={[0, 1.3, 0.05]} rotation-x={-0.5} material={flat('#2ec4b6')} castShadow>
          <boxGeometry args={[1.6, 0.12, 1.1]} />
        </mesh>
        <mesh position={[0, 1.38, 0.08]} rotation-x={-0.5} material={flat('#fffaf0')}>
          <boxGeometry args={[1.45, 0.06, 0.95]} />
        </mesh>
      </group>
      <Sprite e="📖" size={1.2} position={[0, 3.2, -3.4]} />
      <Sprite e="🦉" size={1.3} position={[3.6, 1.3, -1.6]} />
    </PlaceShell>
  );
}

export function Den({ onPick, children }: { onPick: (id: PlaceId) => void; children?: ReactNode }) {
  return (
    <PlaceShell id="den" label="Leo's Den" missions={0} onPick={onPick} labelY={4.4}>
      {/* a big rocky hill with a cozy doorway */}
      <mesh position={[0, 1.2, -1.4]} scale={[3.6, 2.7, 2.9]} material={stone} castShadow receiveShadow>
        <dodecahedronGeometry args={[1, 1]} />
      </mesh>
      <mesh position={[-3.1, 0.7, -0.6]} scale={[1.5, 1.3, 1.4]} material={stone2} castShadow>
        <dodecahedronGeometry args={[1, 0]} />
      </mesh>
      <mesh position={[3, 0.6, -0.4]} scale={[1.4, 1.2, 1.3]} material={stone2} castShadow>
        <dodecahedronGeometry args={[1, 0]} />
      </mesh>
      <mesh position={[0, 0.02, 1.25]} rotation-x={-0.12}>
        <circleGeometry args={[1.25, 24, 0, Math.PI]} />
        <meshBasicMaterial color="#3a2212" />
      </mesh>
      <mesh position={[0, 0.04, 2.3]} rotation-x={-Math.PI / 2} scale={[1.4, 1, 1]}>
        <circleGeometry args={[1.3, 28]} />
        <meshStandardMaterial color="#e0565b" />
      </mesh>
      <pointLight position={[0, 1.2, 2.4]} color="#ffcf7a" intensity={4} distance={5} />
      {[-1.9, 1.9].map((x) => (
        <group key={x} position={[x, 0, 2.2]}>
          <mesh position-y={0.8} material={woodDark}>
            <cylinderGeometry args={[0.06, 0.08, 1.6, 6]} />
          </mesh>
          <mesh position-y={1.7}>
            <icosahedronGeometry args={[0.2, 0]} />
            <meshStandardMaterial color="#ffd27a" emissive="#ffb020" emissiveIntensity={1.8} flatShading />
          </mesh>
        </group>
      ))}
      {children}
    </PlaceShell>
  );
}
