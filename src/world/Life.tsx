import { Sparkles } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { sfx } from '../lib/sound';
import { heightAt, pathDistance, rand } from './ground';
import { byTier, useTier } from './quality';
import { toonGradient } from './Leo3D';

/** A rounded wing, lying flat and reaching out to the side (+x) from where it joins the body. */
const wingGeo = (() => {
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.22);
  sh.bezierCurveTo(0.35, -0.3, 0.8, -0.2, 0.95, 0.02);
  sh.bezierCurveTo(0.8, 0.12, 0.55, 0.2, 0.42, 0.16);
  sh.bezierCurveTo(0.3, 0.26, 0.1, 0.26, 0, 0.2);
  sh.closePath();
  const g = new THREE.ShapeGeometry(sh, 8);
  g.rotateX(-Math.PI / 2);
  return g;
})();

const BIRD_COLORS = [
  ['#3a86ff', '#e3efff', '#2559c4'],
  ['#ff5a5f', '#ffe6dc', '#c93d42'],
  ['#ffc93c', '#fff6d0', '#e09a12'],
  ['#2ec4b6', '#e0fbf6', '#1a8f85'],
];

/** A little cartoon songbird: round body and head, a pale belly, eyes, an orange beak, a tail and two wings. Its
 * front is +z. */
function Bird({ colors }: { colors: string[] }) {
  const m = useMemo(() => {
    const toon = (c: string, extra: Partial<THREE.MeshToonMaterialParameters> = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: toonGradient(), ...extra });
    return { body: toon(colors[0]), belly: toon(colors[1]), wing: toon(colors[2], { side: THREE.DoubleSide }), beak: toon('#ff9a1f'), eye: new THREE.MeshBasicMaterial({ color: '#1d1209' }) };
  }, [colors]);
  return (
    <>
      <mesh material={m.body} scale={[0.34, 0.32, 0.5]}>
        <sphereGeometry args={[1, 14, 10]} />
      </mesh>
      <mesh material={m.belly} position={[0, -0.1, 0.12]} scale={[0.26, 0.22, 0.36]}>
        <sphereGeometry args={[1, 12, 8]} />
      </mesh>
      <mesh material={m.body} position={[0, 0.16, 0.42]}>
        <sphereGeometry args={[0.24, 14, 10]} />
      </mesh>
      {[-1, 1].map((sx) => (
        <mesh key={sx} material={m.eye} position={[sx * 0.11, 0.22, 0.6]}>
          <sphereGeometry args={[0.04, 8, 6]} />
        </mesh>
      ))}
      <mesh material={m.beak} position={[0, 0.13, 0.7]} rotation-x={Math.PI / 2}>
        <coneGeometry args={[0.07, 0.2, 6]} />
      </mesh>
      <mesh material={m.body} position={[0, 0.06, -0.55]} rotation-x={-Math.PI / 2 - 0.25} scale={[1.5, 1, 0.35]}>
        <coneGeometry args={[0.16, 0.42, 6]} />
      </mesh>
      <group name="wl" position={[0.22, 0.1, 0.05]}>
        <mesh geometry={wingGeo} material={m.wing} />
      </group>
      <group name="wr" position={[-0.22, 0.1, 0.05]} scale={[-1, 1, 1]}>
        <mesh geometry={wingGeo} material={m.wing} />
      </group>
    </>
  );
}

/** A flock of songbirds circling high over the island. Tap one and they all scatter, chirping. */
export function Birds() {
  const group = useRef<THREE.Group>(null);
  const scatter = useRef(0);
  const birds = useMemo(() => {
    const r = rand(23);
    return Array.from({ length: 7 }, (_, i) => ({ off: i * 0.35 + r() * 0.2, h: 15 + r() * 3, rad: 22 + r() * 6, dy: r(), colors: BIRD_COLORS[i % BIRD_COLORS.length] }));
  }, []);
  useFrame(({ clock }, dt) => {
    if (scatter.current > 0) scatter.current = Math.max(0, scatter.current - dt * 0.35);
    const t = clock.elapsedTime * (0.12 + scatter.current * 0.25);
    group.current?.children.forEach((b, i) => {
      const bd = birds[i];
      const a = t + bd.off;
      const spread = 1 + scatter.current * (1.5 + bd.dy * 2);
      b.position.set(Math.cos(a) * bd.rad * spread, bd.h + Math.sin(clock.elapsedTime * 0.8 + i) * 0.6 + scatter.current * 6 * bd.dy, Math.sin(a) * bd.rad * spread - 6);
      b.rotation.set(0, -a, 0.25);
      // a few quick flaps, then a glide with wings held out
      const ct = clock.elapsedTime + i * 1.3;
      const flapping = scatter.current > 0.05 || ct % 3 < 1.4;
      const flap = flapping ? Math.sin(ct * (14 + scatter.current * 8)) * 0.8 : 0.12;
      const wl = b.getObjectByName('wl');
      const wr = b.getObjectByName('wr');
      if (wl) wl.rotation.z = flap;
      if (wr) wr.rotation.z = -flap;
    });
  });
  return (
    <group
      ref={group}
      onClick={(e) => {
        if (e.delta > 10) return;
        e.stopPropagation();
        scatter.current = 1;
        sfx.chirp();
      }}
    >
      {birds.map((bd, i) => (
        <group key={i} scale={1.7}>
          <Bird colors={bd.colors} />
          {/* a bigger, invisible target so small birds are easy to tap */}
          <mesh visible={false}>
            <sphereGeometry args={[1.4, 6, 4]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const WING_COLORS = ['#ff7ab8', '#ffd23f', '#7ad7ff', '#b38bff', '#ff9a4a'];

function Butterfly({ seed }: { seed: number }) {
  const g = useRef<THREE.Group>(null);
  const flee = useRef(0);
  const r = useMemo(() => rand(seed * 97 + 3), [seed]);
  const home = useMemo(() => {
    for (let i = 0; i < 40; i++) {
      const x = (r() - 0.5) * 50;
      const z = (r() - 0.5) * 50;
      if (pathDistance(x, z) < 5) return [x, z];
    }
    return [0, 8];
  }, [r]);
  const color = WING_COLORS[seed % WING_COLORS.length];
  const wingM = useMemo(
    () => new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.25, flatShading: true }),
    [color],
  );
  useFrame(({ clock }, dt) => {
    if (flee.current > 0) flee.current = Math.max(0, flee.current - dt * 0.6);
    const t = clock.elapsedTime * 0.5 + seed * 10;
    const rad = 2.2 + flee.current * 5;
    const x = home[0] + Math.sin(t * 1.3) * rad + Math.sin(t * 2.9) * 0.6;
    const z = home[1] + Math.cos(t * 0.9) * rad;
    if (!g.current) return;
    g.current.position.set(x, heightAt(x, z) + 1.1 + Math.sin(t * 3.7) * 0.35 + flee.current * 2, z);
    g.current.rotation.y = Math.atan2(Math.cos(t * 1.3), -Math.sin(t * 0.9));
    const flap = Math.sin(clock.elapsedTime * (18 + flee.current * 12)) * 1.1;
    g.current.children[0].rotation.z = flap;
    g.current.children[1].rotation.z = -flap;
  });
  return (
    <group
      ref={g}
      scale={0.55}
      onClick={(e) => {
        if (e.delta > 10) return;
        e.stopPropagation();
        flee.current = 1;
        sfx.sparkle();
      }}
    >
      {[1, -1].map((s) => (
        <group key={s} scale={[s, 1, 1]}>
          <mesh position={[0.4, 0, 0.12]} rotation-x={-Math.PI / 2} material={wingM}>
            <circleGeometry args={[0.42, 6]} />
          </mesh>
          <mesh position={[0.3, 0, -0.3]} rotation-x={-Math.PI / 2} material={wingM}>
            <circleGeometry args={[0.28, 6]} />
          </mesh>
        </group>
      ))}
      <mesh rotation-x={Math.PI / 2}>
        <capsuleGeometry args={[0.05, 0.4, 3, 6]} />
        <meshStandardMaterial color="#3b2a1a" />
      </mesh>
      <mesh visible={false}>
        <sphereGeometry args={[1.4, 6, 4]} />
      </mesh>
    </group>
  );
}

export function Butterflies() {
  const tier = useTier();
  const n = byTier(tier, 9, 6, 3);
  return (
    <group>
      {Array.from({ length: n }, (_, i) => (
        <Butterfly key={i} seed={i + 1} />
      ))}
    </group>
  );
}

/** Golden dust drifting in the sunlight. */
export function Dust() {
  const tier = useTier();
  if (tier === 'low') return null;
  return <Sparkles count={byTier(tier, 140, 70, 0)} scale={[70, 10, 70]} position={[0, 5, -4]} size={3.5} speed={0.25} opacity={0.55} color="#fff1c4" />;
}

/** Fireflies dancing around a spot (the campfire). */
export function Fireflies({ position }: { position: [number, number, number] }) {
  const tier = useTier();
  return <Sparkles count={byTier(tier, 40, 24, 10)} scale={[7, 3.5, 7]} position={position} size={6} speed={0.6} color="#ffd27a" />;
}

/** Soft puffs of smoke rising from a point (a chimney, the fire). */
export function Smoke({ position, color = '#f4ebe0', size = 0.45, rate = 0.35 }: { position: [number, number, number]; color?: string; size?: number; rate?: number }) {
  const g = useRef<THREE.Group>(null);
  const mats = useMemo(() => Array.from({ length: 6 }, () => new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.6, flatShading: true, depthWrite: false })), [color]);
  useFrame(({ clock }) => {
    g.current?.children.forEach((c, i) => {
      const t = (clock.elapsedTime * rate + i / 6) % 1;
      c.position.set(Math.sin(t * 4 + i) * 0.3 * t, t * 3.2, Math.cos(t * 3 + i) * 0.2 * t);
      c.scale.setScalar(size * (0.4 + t * 1.6));
      mats[i].opacity = 0.55 * (1 - t) * Math.min(1, t * 6);
    });
  });
  return (
    <group ref={g} position={position}>
      {mats.map((m, i) => (
        <mesh key={i} material={m}>
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
      ))}
    </group>
  );
}
