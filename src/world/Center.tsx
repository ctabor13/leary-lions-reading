// The middle of the island: Leo's reading rock, the big Leary Lions sign, the rope bridges over the stream, the
// purple paw-print paths, lanterns, and the critters in the stream.
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { sfx } from '../lib/sound';
import { worldSay } from './events';
import { heightAt, PATHS, PLAT_H, PLAT_R, rand, RING, STREAM, uv, WATCHTOWER } from './ground';
import { Critter, Hippo } from './Places';
import { FacingCamera, Sign } from './Sign';
import { Flag } from './Village';
import { LilyPads } from './Water';
import { useTier } from './quality';

const flat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.92, ...extra });
const M = {
  stone: flat('#c2ad8e'),
  stone2: flat('#a8937a'),
  stoneTop: flat('#e0cea8'),
  moss: flat('#78b04a'),
  plank: flat('#b47a46'),
  plank2: flat('#9c6638'),
  post: flat('#7a4a25'),
  rope: flat('#d9b47c'),
  paw: flat('#9a7fe6', { emissive: '#5a3fb0', emissiveIntensity: 0.12 }),
  glow: new THREE.MeshStandardMaterial({ color: '#ffe08a', emissive: '#ffad2e', emissiveIntensity: 2.2 }),
  metal: flat('#5a4636'),
};

/** A lantern on a hooked post, glowing warm. */
export function Lantern({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position-y={0.9} material={M.post} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 1.8, 6]} />
      </mesh>
      <mesh position={[0.22, 1.78, 0]} rotation-z={Math.PI / 2} material={M.post}>
        <cylinderGeometry args={[0.04, 0.04, 0.5, 5]} />
      </mesh>
      <group position={[0.42, 1.45, 0]}>
        <mesh material={M.glow}>
          <boxGeometry args={[0.26, 0.32, 0.26]} />
        </mesh>
        <mesh position-y={0.22} material={M.metal}>
          <coneGeometry args={[0.24, 0.16, 4]} />
        </mesh>
      </group>
    </group>
  );
}

/** Angles (in the world) of the five paths that leave the middle. */
const SPOKES = PATHS.map((p) => Math.atan2(p[1][1], p[1][0]));

/** Leo's rock: a raised round of stone with steps down to each path, moss, and lanterns. */
export function Plateau() {
  const tier = useTier();
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(PLAT_R + 0.15, PLAT_R + 0.95, PLAT_H + 0.6, 22, 3);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const y = p.getY(i);
      const a = Math.atan2(z, x);
      if (Math.abs(y) < (PLAT_H + 0.6) / 2 - 0.01) {
        const k = 1 + Math.sin(a * 7 + y * 3) * 0.04 + Math.sin(a * 13) * 0.025;
        p.setXYZ(i, x * k, y + Math.sin(a * 5) * 0.08, z * k);
      }
    }
    g.computeVertexNormals();
    return g.toNonIndexed();
  }, []);
  const boulders = useMemo(() => {
    const r = rand(61);
    const out: { a: number; s: number; d: number }[] = [];
    for (let i = 0; i < 16; i++) {
      const a = r() * Math.PI * 2;
      if (SPOKES.some((s) => Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s))) < 0.32)) continue;
      out.push({ a, s: 0.45 + r() * 0.5, d: PLAT_R + 0.9 + r() * 0.6 });
    }
    return out;
  }, []);
  return (
    <group>
      <mesh geometry={geo} position-y={(PLAT_H + 0.6) / 2 - 0.66} material={M.stone} castShadow receiveShadow />
      <mesh position-y={PLAT_H - 0.05} material={M.stoneTop} receiveShadow>
        <cylinderGeometry args={[PLAT_R + 0.05, PLAT_R + 0.15, 0.12, 22]} />
      </mesh>
      {/* a ring of paving stones on top, with a paw print in the middle */}
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 3.4, PLAT_H + 0.05, Math.sin(a) * 3.4]} rotation={[-Math.PI / 2, 0, a]} material={M.stone2}>
            <circleGeometry args={[0.55, 6]} />
          </mesh>
        );
      })}
      {/* steps down to each path */}
      {SPOKES.map((a, i) => (
        <group key={i} rotation-y={-a + Math.PI / 2}>
          {[0, 1, 2].map((k) => (
            <mesh key={k} position={[0, (PLAT_H * (3 - k)) / 4 - 0.2, PLAT_R + 0.35 + k * 0.55]} material={k % 2 ? M.stone2 : M.stone} castShadow receiveShadow>
              <boxGeometry args={[1.9 - k * 0.05, 0.42, 0.6]} />
            </mesh>
          ))}
        </group>
      ))}
      {boulders.map((b, i) => (
        <mesh key={i} position={[Math.cos(b.a) * b.d, b.s * 0.4, Math.sin(b.a) * b.d]} rotation={[b.a, b.a * 2, 0]} scale={[b.s * 1.3, b.s, b.s]} material={i % 3 ? M.stone : M.stone2} castShadow>
          <dodecahedronGeometry args={[1, 0]} />
        </mesh>
      ))}
      {/* moss on the rim */}
      {Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2 + 0.3;
        if (SPOKES.some((s) => Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s))) < 0.35)) return null;
        return (
          <mesh key={i} position={[Math.cos(a) * (PLAT_R - 0.1), PLAT_H, Math.sin(a) * (PLAT_R - 0.1)]} scale={[0.7, 0.28, 0.5]} rotation-y={-a} material={M.moss}>
            <icosahedronGeometry args={[1, 1]} />
          </mesh>
        );
      })}
      {/* lanterns between the steps */}
      {SPOKES.map((a, i) => {
        const b = a + 0.62;
        return <Lantern key={i} position={[Math.cos(b) * (PLAT_R - 0.35), PLAT_H, Math.sin(b) * (PLAT_R - 0.35)]} />;
      })}
      {tier === 'high' && <pointLight position={[0, PLAT_H + 2.6, 0]} color="#ffc670" intensity={6} distance={10} decay={1.6} />}
    </group>
  );
}

/** The big carved LEARY LIONS sign in front of Leo's rock. Tap it for a roar. */
export function BigSign() {
  const [x, z] = uv(0, -6.1);
  const g = useRef<THREE.Group>(null);
  const wob = useRef(0);
  useFrame((_, dt) => {
    wob.current = Math.max(0, wob.current - dt * 1.6);
    if (g.current) g.current.rotation.z = Math.sin(wob.current * 14) * 0.05 * wob.current;
  });
  return (
    <group position-y={heightAt(0, 0)}>
      <FacingCamera center={[0, 0]} offset={[x, z]}>
        <group ref={g}>
          <Sign
            text="LEARY LIONS"
            icon="🦁"
            width={6.2}
            lift={0.35}
            tall
            wood="#e2b06e"
            color="#7a3a12"
            onTap={() => {
              wob.current = 1;
              sfx.whoosh2();
              worldSay('We are the Leary Lions! Roar!', ['We are the Leary Lions! Roar!']);
            }}
          />
        </group>
      </FacingCamera>
    </group>
  );
}

/** The arch of a bridge deck, from one bank to the other (t from -1 to 1). */
const deckY = (t: number) => 0.2 + 0.4 * Math.cos((t * Math.PI) / 2);

/** A wooden bridge with rope rails over the stream. */
function Bridge({ angle }: { angle: number }) {
  const half = STREAM + 0.9;
  const ropes = useMemo(
    () =>
      [-1, 1].map((side) => {
        const pts = Array.from({ length: 9 }, (_, i) => {
          const t = -1 + (i / 8) * 2;
          const sag = 0.18 * Math.cos((t * Math.PI) / 2) * Math.abs(Math.sin(t * Math.PI * 2));
          return new THREE.Vector3(side * 1.02, deckY(t) + 0.95 - sag, t * (half - 0.12));
        });
        return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.045, 5, false);
      }),
    [half],
  );
  const planks = 11;
  return (
    <group position={[Math.cos(angle) * RING, 0, Math.sin(angle) * RING]} rotation-y={Math.PI / 2 - angle}>
      {Array.from({ length: planks }, (_, i) => {
        const t = -1 + (i / (planks - 1)) * 2;
        const slope = (-0.4 * Math.PI) / 2 / half * Math.sin((t * Math.PI) / 2);
        return (
          <mesh key={i} position={[0, deckY(t) - 0.06, t * (half - 0.15)]} rotation={[-Math.atan(slope), 0, (i % 3) * 0.02 - 0.02]} material={i % 2 ? M.plank : M.plank2} castShadow receiveShadow>
            <boxGeometry args={[2, 0.12, 0.36]} />
          </mesh>
        );
      })}
      {[-1, 1].map((side) =>
        [-1, 0, 1].map((t) => (
          <mesh key={side + ':' + t} position={[side * 1.02, deckY(t) + 0.45, t * (half - 0.12)]} material={M.post} castShadow>
            <cylinderGeometry args={[0.07, 0.08, 1.05, 6]} />
          </mesh>
        )),
      )}
      {ropes.map((g, i) => (
        <mesh key={i} geometry={g} material={M.rope} />
      ))}
    </group>
  );
}

export function Bridges() {
  return (
    <>
      {SPOKES.map((a, i) => (
        <Bridge key={i} angle={a} />
      ))}
    </>
  );
}

/** Purple paw-print stepping stones along each path. */
export function PawPaths() {
  const prints = useMemo(() => {
    const out: { x: number; z: number; rot: number }[] = [];
    for (const path of PATHS) {
      const [ex, ez] = path[1];
      const len = Math.hypot(ex, ez);
      const dx = ex / len;
      const dz = ez / len;
      const spans: [number, number][] = [
        [PLAT_R + 2, RING - STREAM - 0.95],
        [RING + STREAM + 1.05, len + 0.6],
      ];
      let k = 0;
      for (const [a, b] of spans) {
        for (let d = a; d <= b; d += 1.05) {
          const side = k++ % 2 ? 0.3 : -0.3;
          out.push({ x: dx * d - dz * side, z: dz * d + dx * side, rot: Math.atan2(dx, dz) });
        }
      }
    }
    return out;
  }, []);
  const pads = useRef<THREE.InstancedMesh>(null);
  const toes = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    prints.forEach((p, i) => {
      const y = heightAt(p.x, p.z) + 0.03;
      q.setFromAxisAngle(up, p.rot);
      m.compose(new THREE.Vector3(p.x, y, p.z), q, new THREE.Vector3(0.36, 0.09, 0.3));
      pads.current?.setMatrixAt(i, m);
      const toesAt: [number, number][] = [
        [-0.27, 0.3],
        [-0.1, 0.44],
        [0.1, 0.44],
        [0.27, 0.3],
      ];
      toesAt.forEach(([tx, tz], j) => {
        const off = new THREE.Vector3(tx, 0, tz).applyQuaternion(q);
        m.compose(new THREE.Vector3(p.x + off.x, y, p.z + off.z), q, new THREE.Vector3(0.11, 0.08, 0.13));
        toes.current?.setMatrixAt(i * 4 + j, m);
      });
    });
    if (pads.current) pads.current.instanceMatrix.needsUpdate = true;
    if (toes.current) toes.current.instanceMatrix.needsUpdate = true;
  }, [prints]);
  return (
    <>
      <instancedMesh ref={pads} args={[undefined, M.paw, prints.length]} receiveShadow>
        <sphereGeometry args={[1, 12, 8]} />
      </instancedMesh>
      <instancedMesh ref={toes} args={[undefined, M.paw, prints.length * 4]} receiveShadow>
        <sphereGeometry args={[1, 10, 6]} />
      </instancedMesh>
    </>
  );
}

/** Critters in the stream: the hippo, a frog on a lily pad, and floating lily pads. */
export function StreamLife() {
  const [hx, hz] = uv(1.2, -RING);
  const [fx, fz] = uv(-RING * 0.866, RING * 0.5);
  return (
    <group position-y={-0.3}>
      <group position={[hx, 0, hz]}>
        <Hippo />
      </group>
      <LilyPads
        pads={[
          [fx, fz, 1.3],
          [fx + 1.2, fz + 0.5, 0.8],
          ...([
            [3.5, -7.9],
            [-2.5, 8.2],
            [7.2, 4.4],
            [-8.2, -2.6],
          ].map(([u, v]) => [...uv(u, v), 0.9] as [number, number, number])),
        ]}
      />
      <Critter e="🐸" size={1.2} position={[fx, 0.75, fz]} word="frog" letter="F" />
    </group>
  );
}

/** A lookout tower on the savanna side, with a flag on top. */
export function Watchtower() {
  const [x, z] = WATCHTOWER;
  const legs: [number, number][] = [
    [-0.9, -0.9],
    [0.9, -0.9],
    [-0.9, 0.9],
    [0.9, 0.9],
  ];
  return (
    <group position={[x, heightAt(x, z), z]} rotation-y={0.5}>
      {legs.map(([lx, lz], i) => (
        <mesh key={i} position={[lx * 0.85, 2.2, lz * 0.85]} rotation={[lz * 0.06, 0, -lx * 0.06]} material={M.post} castShadow>
          <cylinderGeometry args={[0.12, 0.15, 4.4, 6]} />
        </mesh>
      ))}
      {[1.2, 2.6].map((y) => (
        <mesh key={y} position-y={y} material={M.plank2}>
          <boxGeometry args={[1.8, 0.1, 0.1]} />
        </mesh>
      ))}
      <mesh position-y={4.45} material={M.plank} castShadow receiveShadow>
        <boxGeometry args={[2.4, 0.2, 2.4]} />
      </mesh>
      {legs.map(([lx, lz], i) => (
        <mesh key={'r' + i} position={[lx * 1.1, 4.9, lz * 1.1]} material={M.post}>
          <boxGeometry args={[0.1, 0.9, 0.1]} />
        </mesh>
      ))}
      <mesh position-y={6.1} material={flat('#e8b04e')} castShadow>
        <coneGeometry args={[1.9, 1.3, 4]} />
      </mesh>
      <group position-y={6.6}>
        <Flag color="#2ec4b6" />
      </group>
    </group>
  );
}
