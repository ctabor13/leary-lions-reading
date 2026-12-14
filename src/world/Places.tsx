// The five places on the island. Tap one and Leo walks there over a bridge. Each has a carved wooden sign.
import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { CAMPFIRE, heightAt, placeById, uv, type PlaceId } from './ground';
import { Sprite } from './Scenery';
import { Baobab } from './Plants';
import { Flag, LeoHouse, RoundHut, Treehouse } from './Village';
import { Fireflies, Smoke } from './Life';
import { worldSay } from './events';
import { sfx } from '../lib/sound';
import { tileParts } from '../lib/lines';
import { artUrl } from '../ui/common';
import { Sign } from './Sign';
import { Lantern } from './Center';

const flat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, ...extra });

const wood = flat('#a4693a');
const woodDark = flat('#7a4a25');
const roofMat = flat('#d9a441');
const stone2 = flat('#9e8a72');
const leaf = flat('#5fa04a');
const leaf2 = flat('#7cbf52');

/** Where each place's sign stands, relative to the place (in screen terms: right, and away from the camera). */
const SIGN_AT: Record<PlaceId, [number, number]> = {
  stories: [3.4, -3.2],
  words: [-3.2, -3.4],
  sounds: [0.2, -3.9],
  den: [0.6, -4.1],
  tent: [0.2, -3.9],
};

/** The round picture badge that floats over a place: its color, a white rim, its picture, and a pin pointing down. */
function badgeTexture(color: string, icon: string) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 300;
  const g = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (img?: HTMLImageElement) => {
    g.clearRect(0, 0, 256, 300);
    g.fillStyle = 'rgba(40,20,0,0.25)';
    g.beginPath();
    g.arc(128, 134, 122, 0, Math.PI * 2);
    g.fill();
    // the pin
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(92, 220);
    g.lineTo(128, 296);
    g.lineTo(164, 220);
    g.fill();
    g.beginPath();
    g.arc(128, 126, 122, 0, Math.PI * 2);
    g.fill();
    const grad = g.createRadialGradient(110, 90, 10, 128, 126, 108);
    grad.addColorStop(0, new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.35).getStyle());
    grad.addColorStop(1, color);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(128, 126, 106, 0, Math.PI * 2);
    g.fill();
    if (img) g.drawImage(img, 50, 48, 156, 156);
    tex.needsUpdate = true;
  };
  draw();
  const img = new Image();
  img.onload = () => draw(img);
  img.src = artUrl(icon);
  return tex;
}

/** A badge that bobs over a place and draws on top of everything, so kids always see where they can go. */
function Badge({ color, icon, y }: { color: string; icon: string; y: number }) {
  const tex = useMemo(() => badgeTexture(color, icon), [color, icon]);
  const g = useRef<THREE.Group>(null);
  const seed = useMemo(() => Math.random() * 6, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed;
    if (g.current) {
      g.current.position.y = y + Math.sin(t * 2.2) * 0.35;
      g.current.scale.setScalar(1 + Math.sin(t * 4.4) * 0.04);
    }
  });
  return (
    <group ref={g}>
      <Billboard>
        <mesh renderOrder={20}>
          <planeGeometry args={[4, 4 * (300 / 256)]} />
          <meshBasicMaterial map={tex} transparent depthTest={false} depthWrite={false} toneMapped={false} />
        </mesh>
      </Billboard>
    </group>
  );
}

/** A glowing ring on the ground around a place, gently pulsing in its color. */
function GlowRing({ color }: { color: string }) {
  const ring = useRef<THREE.MeshBasicMaterial>(null);
  const disc = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    const k = (Math.sin(clock.elapsedTime * 2.4) + 1) / 2;
    if (ring.current) ring.current.opacity = 0.45 + k * 0.4;
    if (disc.current) disc.current.opacity = 0.1 + k * 0.1;
  });
  return (
    <group position-y={0.22} rotation-x={-Math.PI / 2}>
      <mesh renderOrder={3}>
        <ringGeometry args={[4.7, 5.3, 64]} />
        <meshBasicMaterial ref={ring} color={color} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh renderOrder={3}>
        <circleGeometry args={[4.7, 64]} />
        <meshBasicMaterial ref={disc} color={color} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** A place in the world: tap it and Leo walks there. The building turns its door toward the middle of the island;
 * the sign faces the camera. A badge with its picture floats over it, a ring glows around it, and a spinning star
 * floats above while a mission waits there. */
function PlaceShell(props: { id: PlaceId; missions: number; onPick: (id: PlaceId) => void; children: ReactNode; starY?: number; badgeY?: number; signWidth?: number }) {
  const p = placeById(props.id);
  const star = useRef<THREE.Group>(null);
  const building = useRef<THREE.Group>(null);
  const pop = useRef(0);
  const badgeY = props.badgeY ?? (props.starY ?? 5.5) + 1.6;
  useFrame(({ clock }, dt) => {
    if (star.current) {
      star.current.position.y = badgeY + 2.9 + Math.sin(clock.elapsedTime * 3) * 0.3;
      star.current.rotation.y = clock.elapsedTime * 1.5;
    }
    pop.current = Math.max(0, pop.current - dt * 2.2);
    if (building.current) {
      // a springy squash when tapped
      const k = Math.sin(pop.current * Math.PI * 3) * pop.current * 0.12;
      building.current.scale.set(1 - k * 0.5, 1 + k, 1 - k * 0.5);
    }
  });
  const turn = Math.atan2(-p.at[0], -p.at[1]);
  const [sx, sz] = uv(...SIGN_AT[props.id]);
  const pick = () => {
    pop.current = 1;
    props.onPick(props.id);
  };
  return (
    <group
      position={[p.at[0], heightAt(p.at[0], p.at[1]), p.at[1]]}
      onClick={(e) => {
        if (e.delta > 10) return; // a swipe to look around, not a tap
        e.stopPropagation();
        pick();
      }}
    >
      <group ref={building}>
        <group rotation-y={turn}>{props.children}</group>
      </group>
      <GlowRing color={p.color} />
      <group position={[sx, heightAt(p.at[0] + sx, p.at[1] + sz) - heightAt(p.at[0], p.at[1]) - 0.1, sz]} rotation-y={Math.PI / 4}>
        <Sign text={p.name} icon={p.icon} width={props.signWidth ?? 5.6} lift={1.1} wood={p.color} color="#ffffff" />
      </group>
      <Badge color={p.color} icon={p.icon} y={badgeY} />
      {props.missions > 0 && (
        <group ref={star}>
          <mesh scale={[1, 1, 0.45]}>
            <octahedronGeometry args={[0.8, 0]} />
            <meshStandardMaterial color="#ffd23f" emissive="#ffb800" emissiveIntensity={0.9} flatShading />
          </mesh>
          <pointLight color="#ffd66b" intensity={4} distance={6} />
        </group>
      )}
    </group>
  );
}

/** A sprite that hops and says its letter when tapped. */
export function Critter({ e, size, position, word, letter }: { e: string; size: number; position: [number, number, number]; word: string; letter: string }) {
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
export function Hippo() {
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
    <group>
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

export function LetterCrate({ l, color, position, r = 0, s = 1 }: { l: string; color: string; position: [number, number, number]; r?: number; s?: number }) {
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

/** A gramophone horn: the Sound Builder's trademark. Tap it for a toot. */
function Horn() {
  const g = useRef<THREE.Group>(null);
  const toot = useRef(0);
  useFrame((_, dt) => {
    toot.current = Math.max(0, toot.current - dt * 2);
    if (g.current) g.current.scale.setScalar(1 + Math.sin(toot.current * Math.PI * 3) * 0.12);
  });
  return (
    <group
      ref={g}
      onClick={(e) => {
        if (e.delta > 10) return;
        e.stopPropagation();
        toot.current = 1;
        sfx.boing();
      }}
    >
      <mesh position-y={0.35} material={woodDark} castShadow>
        <boxGeometry args={[0.9, 0.7, 0.9]} />
      </mesh>
      <mesh position={[0, 0.9, 0]} rotation-x={0.5} material={flat('#e0a63a', { metalness: 0.4, roughness: 0.4 })}>
        <cylinderGeometry args={[0.06, 0.06, 0.6, 6]} />
      </mesh>
      <mesh position={[0, 1.45, 0.4]} rotation-x={-1.0} material={flat('#ffc94a', { metalness: 0.5, roughness: 0.35 })} castShadow>
        <cylinderGeometry args={[0.75, 0.08, 1.2, 14, 1, true]} />
      </mesh>
    </group>
  );
}

export function SoundHut({ missions, onPick }: { missions: number; onPick: (id: PlaceId) => void }) {
  return (
    <PlaceShell id="sounds" missions={missions} onPick={onPick} starY={6.4}>
      <RoundHut r={2.5} h={2.1} />
      <group position={[0, 4.7, 0]}>
        <Flag color="#ff7a59" pic="👂" />
      </group>
      <LetterCrate l="a" color="#ff6a4a" position={[-2.6, 0.45, 2.4]} r={0.3} />
      <LetterCrate l="b" color="#3a86ff" position={[-3.5, 0.45, 1.5]} r={-0.4} />
      <LetterCrate l="c" color="#2bb673" position={[-3.05, 1.35, 2.0]} r={0.1} s={0.85} />
      <group position={[2.7, 0, 2.1]} rotation-y={-0.5}>
        <Horn />
      </group>
      <Lantern position={[1.3, 0, 3.2]} />
      <Sprite e="🎵" size={1} position={[1.4, 5.2, 0.6]} />
    </PlaceShell>
  );
}

export function WordHut({ missions, onPick }: { missions: number; onPick: (id: PlaceId) => void }) {
  return (
    <PlaceShell id="words" missions={missions} onPick={onPick} starY={6.6}>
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
        <mesh key={x} position={[x, 2.35, 1.75]}>
          <boxGeometry args={[0.22, 0.3, 0.22]} />
          <meshStandardMaterial color="#ffcf5a" emissive="#ffb020" emissiveIntensity={1.6} />
        </mesh>
      ))}
      {/* c-a-t spelled out in blocks, and a pile of spare letters */}
      <LetterCrate l="c" color="#ff6a4a" position={[-1.1, 0.45, 3.1]} r={0.15} />
      <LetterCrate l="a" color="#3a86ff" position={[0, 0.45, 3.25]} r={-0.1} />
      <LetterCrate l="t" color="#2bb673" position={[1.1, 0.45, 3.1]} r={0.2} />
      <LetterCrate l="sh" color="#8f6bff" position={[2.9, 0.45, 1.4]} r={-0.2} />
      <LetterCrate l="m" color="#ff9f1c" position={[2.8, 1.35, 1.2]} r={0.3} s={0.8} />
      <Palm position={[-3.4, 0, -1.6]} s={1} />
      <Sprite e="🔤" size={1.3} position={[0, 4.9, 0.4]} />
    </PlaceShell>
  );
}

export function StoryTree({ missions, onPick }: { missions: number; onPick: (id: PlaceId) => void }) {
  return (
    <PlaceShell id="stories" missions={missions} onPick={onPick} badgeY={7.4}>
      <group position={[0, 0, -0.6]}>
        <Baobab x={0} z={0} s={1.35} />
        <group scale={1.35}>
          <Treehouse />
        </group>
      </group>
      {/* a big storybook on a stand by the ladder */}
      <group position={[2.4, 0, 2.6]} rotation-y={-0.5}>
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
      {/* stacks of books */}
      {[
        [-2.2, 2.4],
        [-2.9, 1.5],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]} rotation-y={i}>
          {['#ff6b5a', '#ffd23f', '#3a86ff', '#8f6bff'].slice(0, 4 - i).map((c, j) => (
            <mesh key={j} position-y={0.12 + j * 0.22} rotation-y={j * 0.4} material={flat(c)} castShadow>
              <boxGeometry args={[0.9, 0.2, 0.65]} />
            </mesh>
          ))}
        </group>
      ))}
      <Lantern position={[-1.2, 0, 3.4]} />
      <Lantern position={[3.4, 0, 0.6]} />
      <Sprite e="📖" size={1.2} position={[2.4, 2.6, 2.6]} />
      <Sprite e="🦉" size={1.4} position={[1, 8.8, -1.6]} />
    </PlaceShell>
  );
}

/** The story campfire with log seats, beside the treehouse. Tap the fire for a big whoosh. */
export function Campfire() {
  const y = heightAt(...CAMPFIRE);
  return (
    <group position={[CAMPFIRE[0], y, CAMPFIRE[1]]}>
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
        const a = (i / 4) * Math.PI * 2 + 0.4 + Math.PI / 4;
        return (
          <mesh key={i} position={[Math.sin(a) * 3.1, 0.3, Math.cos(a) * 3.1]} rotation={[0, a, Math.PI / 2]} material={wood} castShadow>
            <cylinderGeometry args={[0.32, 0.36, 1.5, 8]} />
          </mesh>
        );
      })}
    </group>
  );
}

/** Leo's Den: his cozy house, with a painter's easel out front. */
export function Den({ onPick, children }: { onPick: (id: PlaceId) => void; children?: ReactNode }) {
  return (
    <PlaceShell id="den" missions={0} onPick={onPick}>
      <LeoHouse />
      <group position={[-2.9, 0, 2.2]} rotation-y={0.5}>
        {[-0.4, 0.4].map((x) => (
          <mesh key={x} position={[x, 0.9, 0]} rotation-z={-x * 0.3} material={woodDark}>
            <boxGeometry args={[0.1, 1.9, 0.1]} />
          </mesh>
        ))}
        <mesh position={[0, 1.35, 0.08]} rotation-x={-0.12} material={flat('#fffaf0')} castShadow>
          <boxGeometry args={[1.2, 1, 0.06]} />
        </mesh>
        {['#ff6b5a', '#ffd23f', '#3a86ff', '#2bb673'].map((c, i) => (
          <mesh key={c} position={[-0.3 + (i % 2) * 0.55, 1.15 + Math.floor(i / 2) * 0.42, 0.13]} rotation-x={-0.12} material={flat(c)}>
            <circleGeometry args={[0.17, 10]} />
          </mesh>
        ))}
      </group>
      <Lantern position={[2.3, 0, 3.6]} />
      <Lantern position={[-1.2, 0, 4]} />
      {children}
    </PlaceShell>
  );
}

function stripes(a: string, b: string, n: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 16;
  const g = c.getContext('2d')!;
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? b : a;
    g.fillRect((i * 256) / n, 0, 256 / n + 1, 16);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The Sticker Tent: a striped circus tent with flags. Inside is the child's sticker book. */
export function Tent({ onPick }: { onPick: (id: PlaceId) => void }) {
  const m = useMemo(() => {
    const t = stripes('#ff5d8f', '#fff3df', 16);
    const r = stripes('#ff5d8f', '#ffd23f', 16);
    return {
      wall: new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }),
      roof: new THREE.MeshStandardMaterial({ map: r, roughness: 0.8, flatShading: true }),
      dark: flat('#5a2140'),
    };
  }, []);
  return (
    <PlaceShell id="tent" missions={0} onPick={onPick} starY={6.4}>
      <mesh position-y={1} material={m.wall} castShadow receiveShadow>
        <cylinderGeometry args={[2.5, 2.6, 2, 16, 1]} />
      </mesh>
      <mesh position-y={3.2} material={m.roof} castShadow>
        <coneGeometry args={[3.1, 2.6, 16, 1]} />
      </mesh>
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.sin(a) * 3.0, 1.82, Math.cos(a) * 3.0]} rotation-y={a} material={i % 2 ? m.roof : m.wall}>
            <sphereGeometry args={[0.32, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
        );
      })}
      {/* the doorway, with its flaps tied back */}
      <mesh position={[0, 0.85, 2.52]} material={m.dark}>
        <planeGeometry args={[1.3, 1.7]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.85, 0.95, 2.6]} rotation-z={s * 0.15} material={m.wall}>
          <boxGeometry args={[0.35, 1.9, 0.08]} />
        </mesh>
      ))}
      <group position={[0, 4.4, 0]}>
        <Flag color="#ffd23f" pic="⭐" />
      </group>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 3.4, 0, 1.6]}>
          <mesh position-y={1.1} material={woodDark}>
            <cylinderGeometry args={[0.07, 0.09, 2.2, 6]} />
          </mesh>
          <mesh position-y={2.3}>
            <octahedronGeometry args={[0.26, 0]} />
            <meshStandardMaterial color="#ffd23f" emissive="#ffb800" emissiveIntensity={0.8} flatShading />
          </mesh>
        </group>
      ))}
      <Sprite e="⭐" size={1} position={[0, 2.3, 2.7]} />
    </PlaceShell>
  );
}

export function Fire() {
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

