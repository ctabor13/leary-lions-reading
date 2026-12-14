// Leo's neighbors: little 3D animal villagers who go about their day, and say hello (and their letter) when tapped.
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { sfx } from '../lib/sound';
import { worldSay } from './events';
import { CAMPFIRE, HUTS, heightAt, MUSIC_HUT, placeById, rand, route, uv, WATCHTOWER } from './ground';
import { toonGradient } from './Leo3D';
import { NEIGHBORS, neighborLine, type Neighbor } from './neighbors';

type Act = 'sit' | 'dance' | 'splash' | 'build' | 'rest' | 'look';
interface Spot {
  x: number;
  z: number;
  act: Act;
  /** Which way to face while there. */
  face: number;
}

/** Where villagers go and what they do there. */
function spots(): Spot[] {
  const out: Spot[] = [];
  const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4 + Math.PI / 4;
    const x = CAMPFIRE[0] + Math.sin(a) * 2.6;
    const z = CAMPFIRE[1] + Math.cos(a) * 2.6;
    out.push({ x, z, act: 'sit', face: face(x, z, ...CAMPFIRE) });
  }
  // splashing by the stream, between the bridges
  for (const [du, dv] of [[0.25, -0.97], [-0.9, 0.44], [0.72, 0.69]] as const) {
    const [x, z] = uv(du * 11.6, dv * 11.6);
    out.push({ x, z, act: 'splash', face: face(x, z, 0, 0) });
  }
  out.push({ x: MUSIC_HUT[0] + 2.4, z: MUSIC_HUT[1] + 2, act: 'dance', face: 0.8 });
  out.push({ x: MUSIC_HUT[0] - 0.6, z: MUSIC_HUT[1] + 3, act: 'dance', face: 0.4 });
  const [wu, wv] = [-9.5, 12];
  for (const [du, dv] of [[3.6, -1.8], [-3.8, -1.2]]) {
    const [x, z] = uv(wu + du, wv + dv);
    out.push({ x, z, act: 'build', face: face(x, z, ...placeById('words').at) });
  }
  for (const [hx, hz, turn] of HUTS) out.push({ x: hx + Math.sin(turn) * 2.6, z: hz + Math.cos(turn) * 2.6, act: 'rest', face: turn });
  const [tx, tz] = WATCHTOWER;
  out.push({ x: tx + 2, z: tz + 2, act: 'look', face: 0.8 });
  for (const [u, v] of [[-6, -19], [18, -11]]) {
    const [x, z] = uv(u, v);
    out.push({ x, z, act: 'look', face: Math.atan2(x, z) });
  }
  return out;
}

function toon(color: string) {
  return new THREE.MeshToonMaterial({ color, gradientMap: toonGradient() });
}

/** The villager's body, by kind of animal. Arms and legs are separate so they can move. */
function Body({ n, parts }: { n: Neighbor; parts: { legs: React.RefObject<THREE.Group>[]; armL: React.RefObject<THREE.Group>; armR: React.RefObject<THREE.Group>; head: React.RefObject<THREE.Group> } }) {
  const m = useMemo(() => ({ body: toon(n.body), belly: toon(n.belly), dark: toon(n.dark), eye: new THREE.MeshBasicMaterial({ color: '#1d1209' }), white: new THREE.MeshBasicMaterial({ color: '#ffffff' }), pink: toon('#f7a3a0') }), [n]);
  const tall = n.shape === 'giraffe';
  const neck = tall ? 0.9 : 0;
  const wide = n.shape === 'hippo' || n.shape === 'elephant';
  return (
    <group>
      {/* legs */}
      {[-0.2, 0.2].map((x, i) => (
        <group key={i} ref={parts.legs[i]} position={[x * (wide ? 1.3 : 1), 0.5, 0]}>
          <mesh position-y={-0.24} material={m.dark} castShadow>
            <capsuleGeometry args={[0.12, 0.28, 4, 8]} />
          </mesh>
        </group>
      ))}
      {/* body */}
      <mesh position-y={0.85} scale={[wide ? 1.25 : 1, 1, 0.95]} material={m.body} castShadow>
        <capsuleGeometry args={[0.36, 0.42, 6, 14]} />
      </mesh>
      <mesh position={[0, 0.8, 0.2]} scale={[wide ? 1.1 : 0.85, 0.85, 0.6]} material={m.belly}>
        <sphereGeometry args={[0.36, 14, 10]} />
      </mesh>
      {n.shape === 'zebra' &&
        [0.6, 0.85, 1.1].map((y) => (
          <mesh key={y} position-y={y} rotation-x={0.15} material={m.dark}>
            <torusGeometry args={[0.37, 0.035, 6, 20]} />
          </mesh>
        ))}
      {n.shape === 'giraffe' &&
        [
          [0.25, 0.95, 0.25],
          [-0.28, 0.75, 0.2],
          [0.1, 0.6, -0.33],
          [-0.15, 1.1, -0.28],
        ].map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]} material={m.dark}>
            <sphereGeometry args={[0.1, 8, 6]} />
          </mesh>
        ))}
      {n.shape === 'monkey' && (
        <mesh position={[0, 0.7, -0.42]} rotation-x={-0.6} material={m.dark}>
          <torusGeometry args={[0.25, 0.05, 6, 16, Math.PI * 1.3]} />
        </mesh>
      )}
      {/* arms */}
      {[
        [parts.armL, -1],
        [parts.armR, 1],
      ].map(([ref, sx]) => (
        <group key={sx as number} ref={ref as React.RefObject<THREE.Group>} position={[(sx as number) * (wide ? 0.48 : 0.4), 1.05, 0.05]}>
          <mesh position-y={-0.22} material={m.body}>
            <capsuleGeometry args={[0.09, 0.3, 4, 8]} />
          </mesh>
        </group>
      ))}
      {/* neck (giraffe) and head */}
      {tall && (
        <mesh position={[0, 1.55, 0.1]} material={m.body}>
          <capsuleGeometry args={[0.14, 0.9, 4, 10]} />
        </mesh>
      )}
      <group ref={parts.head} position={[0, 1.5 + neck, 0.08]}>
        <mesh material={m.body} castShadow>
          <sphereGeometry args={[0.34, 18, 14]} />
        </mesh>
        {/* face */}
        {[-0.12, 0.12].map((x) => (
          <group key={x} position={[x, 0.06, 0.29]}>
            <mesh scale={[1, 1.25, 0.7]} material={m.eye}>
              <sphereGeometry args={[0.055, 10, 8]} />
            </mesh>
            <mesh position={[0.018, 0.03, 0.035]} material={m.white}>
              <sphereGeometry args={[0.018, 6, 4]} />
            </mesh>
          </group>
        ))}
        {(n.shape === 'hippo' || n.shape === 'monkey' || n.shape === 'zebra' || n.shape === 'giraffe') && (
          <mesh position={[0, -0.12, 0.26]} scale={[1.2, 0.8, 0.8]} material={m.belly}>
            <sphereGeometry args={[0.16, 12, 10]} />
          </mesh>
        )}
        {n.shape === 'elephant' && (
          <>
            {[-1, 1].map((sx) => (
              <mesh key={sx} position={[sx * 0.38, 0.04, -0.05]} rotation-y={sx * 0.5} scale={[0.25, 1, 0.9]} material={m.dark}>
                <sphereGeometry args={[0.3, 12, 10]} />
              </mesh>
            ))}
            <mesh position={[0, -0.18, 0.34]} rotation-x={0.5} material={m.body}>
              <capsuleGeometry args={[0.07, 0.3, 4, 8]} />
            </mesh>
          </>
        )}
        {n.shape === 'zebra' && (
          <mesh position={[0, 0.3, -0.05]} rotation-z={Math.PI / 2} material={m.dark}>
            <capsuleGeometry args={[0.05, 0.4, 3, 6]} />
          </mesh>
        )}
        {n.shape === 'giraffe' &&
          [-0.12, 0.12].map((x) => (
            <group key={x} position={[x, 0.36, 0]}>
              <mesh material={m.dark}>
                <cylinderGeometry args={[0.025, 0.03, 0.18, 5]} />
              </mesh>
              <mesh position-y={0.1} material={m.dark}>
                <sphereGeometry args={[0.05, 6, 4]} />
              </mesh>
            </group>
          ))}
        {(n.shape === 'monkey' || n.shape === 'hippo' || n.shape === 'zebra') &&
          [-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * (n.shape === 'monkey' ? 0.36 : 0.22), n.shape === 'monkey' ? 0.04 : 0.28, 0]} material={n.shape === 'monkey' ? m.belly : m.body}>
              <sphereGeometry args={[n.shape === 'monkey' ? 0.11 : 0.08, 8, 6]} />
            </mesh>
          ))}
        {[-1, 1].map((sx) => (
          <mesh key={'c' + sx} position={[sx * 0.2, -0.06, 0.26]} material={m.pink}>
            <sphereGeometry args={[0.045, 6, 4]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Villager({ n, seed, all }: { n: Neighbor; seed: number; all: Spot[] }) {
  const g = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const parts = {
    legs: [useRef<THREE.Group>(null), useRef<THREE.Group>(null)],
    armL: useRef<THREE.Group>(null),
    armR: useRef<THREE.Group>(null),
    head: useRef<THREE.Group>(null),
  };
  const r = useMemo(() => rand(seed * 131 + 9), [seed]);
  const st = useRef({
    x: all[seed % all.length].x,
    z: all[seed % all.length].z,
    heading: 0,
    path: [] as [number, number][],
    spot: all[seed % all.length],
    doing: 3 + seed * 2,
    wave: 0,
  });
  const [tag, setTag] = useState(false);

  useFrame(({ clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const s = st.current;
    const t = clock.elapsedTime + seed * 3;
    let walking = false;
    if (s.path.length) {
      const [tx, tz] = s.path[0];
      const dx = tx - s.x;
      const dz = tz - s.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.12) s.path.shift();
      else {
        walking = true;
        const step = Math.min(d, dt * 2.2);
        s.x += (dx / d) * step;
        s.z += (dz / d) * step;
        const want = Math.atan2(dx, dz);
        s.heading += Math.atan2(Math.sin(want - s.heading), Math.cos(want - s.heading)) * Math.min(1, dt * 8);
      }
    } else {
      // At a spot: face the right way and do the thing, then pick somewhere new.
      s.heading += Math.atan2(Math.sin(s.spot.face - s.heading), Math.cos(s.spot.face - s.heading)) * Math.min(1, dt * 3);
      s.doing -= dt;
      if (s.doing <= 0 && s.wave <= 0) {
        let next = all[Math.floor(r() * all.length)];
        if (next === s.spot) next = all[(all.indexOf(next) + 3) % all.length];
        s.spot = next;
        s.path = route(s.x, s.z, next.x, next.z);
        s.doing = 7 + r() * 9;
      }
    }
    if (s.wave > 0) s.wave = Math.max(0, s.wave - dt);
    const act = walking ? 'walk' : s.spot.act;
    let y = heightAt(s.x, s.z);
    let bob = 0;
    let spin = 0;
    const legSwing = walking ? Math.sin(t * 10) * 0.7 : 0;
    let armL = walking ? -legSwing * 0.6 : 0;
    let armR = walking ? legSwing * 0.6 : 0;
    let headTilt = 0;
    if (!walking) {
      if (act === 'sit') {
        y += 0.15;
        bob = Math.sin(t * 1.5) * 0.02;
        headTilt = Math.sin(t * 0.7) * 0.15;
      } else if (act === 'dance') {
        bob = Math.abs(Math.sin(t * 5)) * 0.35;
        spin = Math.sin(t * 1.3) * 0.8;
        armL = -2.4 + Math.sin(t * 5) * 0.4;
        armR = -2.4 - Math.sin(t * 5) * 0.4;
      } else if (act === 'splash') {
        bob = Math.abs(Math.sin(t * 3)) * 0.12;
        armL = -1.2 + Math.sin(t * 6) * 0.6;
        armR = -1.2 - Math.sin(t * 6) * 0.6;
      } else if (act === 'build') {
        armR = -1.8 + Math.abs(Math.sin(t * 6)) * 1.4;
        bob = Math.abs(Math.sin(t * 6)) * 0.04;
      } else if (act === 'look') {
        headTilt = Math.sin(t * 0.9) * 0.4;
      } else {
        bob = Math.sin(t * 2) * 0.03;
      }
    }
    if (s.wave > 0) {
      armR = -2.6 + Math.sin(t * 14) * 0.5;
      bob = Math.sin(s.wave * Math.PI) * 0.5;
    }
    if (g.current) {
      g.current.position.set(s.x, y, s.z);
      g.current.rotation.y = s.heading + spin;
    }
    if (inner.current) inner.current.position.y = bob + (walking ? Math.abs(Math.sin(t * 10)) * 0.08 : 0);
    parts.legs[0].current && (parts.legs[0].current.rotation.x = act === 'sit' && !walking ? -1.3 : legSwing);
    parts.legs[1].current && (parts.legs[1].current.rotation.x = act === 'sit' && !walking ? -1.3 : -legSwing);
    parts.armL.current && (parts.armL.current.rotation.x = armL);
    parts.armR.current && (parts.armR.current.rotation.x = armR);
    if (parts.head.current) parts.head.current.rotation.y = headTilt;
  });

  return (
    <group
      ref={g}
      onClick={(e) => {
        if (e.delta > 10) return;
        e.stopPropagation();
        st.current.wave = 1.6;
        sfx.boing();
        setTag(true);
        setTimeout(() => setTag(false), 3500);
        worldSay(`Hi! I'm ${n.name} ${n.animal[0].toUpperCase() + n.animal.slice(1)}. ${n.letter} is for ${n.animal}!`, neighborLine(n));
      }}
    >
      <group scale={1.45}>
        <group ref={inner}>
          <Body n={n} parts={parts} />
        </group>
        {/* a bigger, invisible target so small fingers can tap them */}
        <mesh position-y={1} visible={false}>
          <sphereGeometry args={[1.1, 6, 4]} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
          <circleGeometry args={[0.45, 16]} />
          <meshBasicMaterial color="#5a3a10" transparent opacity={0.2} depthWrite={false} />
        </mesh>
      </group>
      {tag && (
        <Html position={[0, 3.6, 0]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
          <div className="name-tag">
            <b>{n.letter}</b> {n.name} {n.animal[0].toUpperCase() + n.animal.slice(1)}
          </div>
        </Html>
      )}
    </group>
  );
}

export function Villagers() {
  const all = useMemo(spots, []);
  return (
    <group>
      {NEIGHBORS.map((n, i) => (
        <Villager key={n.id} n={n} seed={i * 3 + 1} all={all} />
      ))}
    </group>
  );
}
