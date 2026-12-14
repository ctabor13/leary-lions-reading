import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { sfx } from '../lib/sound';
import { heightAt, isOpen, pathDistance, PLACES, PLAT_R, rand, shoreDistance, sideOf, STREAM, streamDistance, WORLD_RADIUS } from './ground';
import { byTier, useTier } from './quality';

const flat = (color: string) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9 });
const trunkM = flat('#7d4f26');
const canopyA = flat('#6f9a35');
const canopyB = flat('#86b142');
const canopyC = flat('#9cc451');
const baobabM = flat('#b08a68');

/** An acacia with three layers of leaves that sway; tap it and it shakes. */
function Acacia({ x, z, s, r }: { x: number; z: number; s: number; r: number }) {
  const top = useRef<THREE.Group>(null);
  const shake = useRef(0);
  const seed = useMemo(() => x * 0.37 + z * 0.21, [x, z]);
  useFrame(({ clock }, dt) => {
    if (shake.current > 0) shake.current = Math.max(0, shake.current - dt * 1.8);
    if (top.current) {
      const t = clock.elapsedTime + seed;
      top.current.rotation.z = Math.sin(t * 0.9) * 0.025 + Math.sin(shake.current * 30) * 0.12 * shake.current;
      top.current.rotation.x = Math.sin(t * 0.7) * 0.02;
    }
  });
  return (
    <group
      position={[x, heightAt(x, z), z]}
      scale={s}
      rotation-y={r}
      onClick={(e) => {
        if (e.delta > 10) return;
        e.stopPropagation();
        shake.current = 1;
        sfx.rattle();
      }}
    >
      <mesh position={[0, 1.2, 0]} rotation-z={0.1} material={trunkM} castShadow>
        <cylinderGeometry args={[0.13, 0.24, 2.4, 6]} />
      </mesh>
      <mesh position={[0.45, 2.4, 0]} rotation-z={-0.7} material={trunkM}>
        <cylinderGeometry args={[0.07, 0.11, 1.3, 5]} />
      </mesh>
      <mesh position={[-0.4, 2.5, 0.1]} rotation-z={0.8} material={trunkM}>
        <cylinderGeometry args={[0.06, 0.1, 1.2, 5]} />
      </mesh>
      <group ref={top} position={[0, 2.6, 0]}>
        <mesh position={[0.1, 0.55, 0]} scale={[2.8, 0.42, 2.4]} material={canopyA} castShadow>
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
        <mesh position={[1.1, 0.75, 0.2]} scale={[1.6, 0.38, 1.5]} material={canopyB} castShadow>
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
        <mesh position={[-0.9, 0.8, -0.3]} scale={[1.5, 0.36, 1.4]} material={canopyB} castShadow>
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
        <mesh position={[0.1, 1.0, 0.1]} scale={[1.6, 0.3, 1.4]} material={canopyC}>
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
      </group>
    </group>
  );
}

/** A big, round-trunked baobab: a landmark tree. */
export function Baobab({ x, z, s = 1 }: { x: number; z: number; s?: number }) {
  const trunk = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 10; i++) {
      const y = (i / 10) * 5;
      const r = 1.25 + Math.sin((i / 10) * Math.PI) * 0.45 - (i / 10) * 0.45;
      pts.push(new THREE.Vector2(r, y));
    }
    return new THREE.LatheGeometry(pts, 9);
  }, []);
  return (
    <group position={[x, heightAt(x, z) - 0.1, z]} scale={s}>
      <mesh geometry={trunk} material={baobabM} castShadow receiveShadow />
      {[0, 1.3, 2.6, 3.9, 5.2].map((a, i) => (
        <group key={i} position={[0, 5, 0]} rotation-y={a}>
          <mesh position={[0.9, 0.6, 0]} rotation-z={-0.8} material={baobabM}>
            <cylinderGeometry args={[0.12, 0.25, 1.8, 5]} />
          </mesh>
          <mesh position={[1.7, 1.35, 0]} scale={[0.9, 0.45, 0.9]} material={i % 2 ? canopyA : canopyB} castShadow>
            <icosahedronGeometry args={[1, 1]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const jt = { trunk: flat('#7a5432'), a: flat('#3f8f3f'), b: flat('#56a845'), c: flat('#6cbd4f') };

/** A round, layered rainforest tree for the jungle side. */
function JungleTree({ x, z, s, r }: { x: number; z: number; s: number; r: number }) {
  return (
    <group position={[x, heightAt(x, z), z]} scale={s} rotation-y={r}>
      <mesh position-y={1.6} material={jt.trunk} castShadow>
        <cylinderGeometry args={[0.22, 0.38, 3.2, 7]} />
      </mesh>
      <mesh position={[0, 3.5, 0]} scale={[1.6, 1.1, 1.6]} material={jt.a} castShadow>
        <icosahedronGeometry args={[1.2, 1]} />
      </mesh>
      <mesh position={[0.6, 4.3, 0.3]} scale={[1.2, 0.95, 1.2]} material={jt.b} castShadow>
        <icosahedronGeometry args={[1.1, 1]} />
      </mesh>
      <mesh position={[-0.5, 4.6, -0.3]} scale={[1, 0.8, 1]} material={jt.c} castShadow>
        <icosahedronGeometry args={[0.9, 1]} />
      </mesh>
    </group>
  );
}

export function Trees() {
  const tier = useTier();
  const trees = useMemo(() => {
    const r = rand(42);
    const out: { x: number; z: number; s: number; r: number }[] = [];
    let guard = 0;
    while (out.length < 30 && guard++ < 900) {
      const a = r() * Math.PI * 2;
      const d = 9 + r() * (WORLD_RADIUS - 5);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (!isOpen(x, z, 3) || out.some((t) => Math.hypot(t.x - x, t.z - z) < 4.6)) continue;
      // Keep the front edge (nearest the camera) low, so nothing hides the island.
      const v = -(x + z) * Math.SQRT1_2;
      const u = (x - z) * Math.SQRT1_2;
      if (v < -9 && Math.abs(u) < 15) continue;
      out.push({ x, z, s: 0.85 + r() * 0.6, r: r() * 6 });
    }
    return out;
  }, []);
  const n = byTier(tier, 30, 24, 16);
  return (
    <group>
      {trees.slice(0, n).map((t, i) => (sideOf(t.x, t.z) > 3 ? <JungleTree key={i} {...t} /> : <Acacia key={i} {...t} />))}
    </group>
  );
}

/** Thick, wind-blown grass: each tuft is three tapered blades, darker at the root. */
export function Grass() {
  const tier = useTier();
  const count = byTier(tier, 2600, 1500, 700);
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    const pos: number[] = [];
    const col: number[] = [];
    const root = new THREE.Color('#c9a44c');
    const tip = new THREE.Color('#fff2b0');
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI;
      const cx = Math.cos(a) * 0.1;
      const cz = Math.sin(a) * 0.1;
      const lean = (b - 1) * 0.12;
      // a blade: wide at the bottom, a point at the top
      pos.push(-cx, 0, -cz, cx, 0, cz, lean, 0.55 + b * 0.06, 0);
      col.push(root.r, root.g, root.b, root.r, root.g, root.b, tip.r, tip.g, tip.b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = useMemo(() => {
    // Unlit, so blades never turn dark from the back: soft golden grass.
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.time = { value: 0 };
      m.userData.shader = shader;
      shader.vertexShader = 'uniform float time;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float h = position.y;
         float wave = sin(time * 1.8 + instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.25) + 0.5 * sin(time * 3.1 + instanceMatrix[3].x);
         transformed.x += wave * 0.14 * h * h;
         transformed.z += wave * 0.07 * h * h;`,
      );
    };
    return m;
  }, []);
  useLayoutEffect(() => {
    const r = rand(5);
    const m = new THREE.Object3D();
    const c = new THREE.Color();
    let i = 0;
    let guard = 0;
    while (i < count && guard++ < count * 8) {
      const x = (r() - 0.5) * 2 * (WORLD_RADIUS + 4);
      const z = (r() - 0.5) * 2 * (WORLD_RADIUS + 4);
      if (pathDistance(x, z) < 1.1) continue;
      if (shoreDistance(x, z) < 0.6 || streamDistance(x, z) < STREAM + 0.5 || Math.hypot(x, z) < PLAT_R + 2.2) continue;
      if (PLACES.some((p) => Math.hypot(x - p.at[0], z - p.at[1]) < 5.5)) continue;
      m.position.set(x, heightAt(x, z) - 0.03, z);
      m.rotation.set(0, r() * 6, 0);
      const s = 0.7 + r() * 0.9;
      m.scale.set(s, s * (0.8 + r() * 0.6), s);
      m.updateMatrix();
      ref.current!.setMatrixAt(i, m.matrix);
      ref.current!.setColorAt(i, c.setHSL(0.12 + r() * 0.08, 0.5 + r() * 0.2, 0.62 + r() * 0.12));
      i++;
    }
    ref.current!.count = i;
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [count]);
  useFrame(({ clock }) => {
    const sh = mat.userData.shader;
    if (sh) sh.uniforms.time.value = clock.elapsedTime;
  });
  return <instancedMesh key={count} ref={ref} args={[geo, mat, count]} />;
}

/** Wildflowers along the paths and around the places. Tap a patch and the flowers bounce. */
export function Flowers() {
  const tier = useTier();
  const count = byTier(tier, 420, 260, 120);
  const ref = useRef<THREE.InstancedMesh>(null);
  const stems = useRef<THREE.InstancedMesh>(null);
  const bounce = useRef(0);
  const spots = useRef<{ x: number; y: number; z: number; s: number }[]>([]);
  const head = useMemo(() => new THREE.IcosahedronGeometry(0.13, 0), []);
  const stem = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.015, 0.02, 0.45, 3);
    g.translate(0, 0.22, 0);
    return g;
  }, []);
  useLayoutEffect(() => {
    const r = rand(77);
    const colors = ['#ff6fa3', '#ffd23f', '#ffffff', '#b38bff', '#ff8a5c', '#5ec8ff'];
    const c = new THREE.Color();
    spots.current = [];
    let guard = 0;
    while (spots.current.length < count && guard++ < count * 10) {
      const x = (r() - 0.5) * 2 * WORLD_RADIUS;
      const z = (r() - 0.5) * 2 * WORLD_RADIUS;
      const pd = pathDistance(x, z);
      if (pd < 1.3 || pd > 4.5 || !isOpen(x, z, 0.2)) continue;
      spots.current.push({ x, y: heightAt(x, z), z, s: 0.8 + r() * 0.6 });
      ref.current!.setColorAt(spots.current.length - 1, c.set(colors[Math.floor(r() * colors.length)]));
    }
    ref.current!.count = spots.current.length;
    stems.current!.count = spots.current.length;
  }, [count]);
  useFrame(({ clock }, dt) => {
    if (bounce.current > 0) bounce.current = Math.max(0, bounce.current - dt);
    const m = new THREE.Object3D();
    const t = clock.elapsedTime;
    spots.current.forEach((p, i) => {
      const sway = Math.sin(t * 1.6 + p.x * 0.5) * 0.06;
      const b = 1 + Math.sin(bounce.current * 18 + i) * 0.35 * bounce.current;
      m.position.set(p.x, p.y, p.z);
      m.rotation.set(sway, 0, sway);
      m.scale.set(p.s, p.s * b, p.s);
      m.updateMatrix();
      stems.current!.setMatrixAt(i, m.matrix);
      m.position.set(p.x + sway * 0.45 * p.s, p.y + 0.46 * p.s * b, p.z + sway * 0.45 * p.s);
      m.rotation.set(t * 0.5 + i, 0, 0);
      m.scale.setScalar(p.s * (1 + 0.25 * bounce.current));
      m.updateMatrix();
      ref.current!.setMatrixAt(i, m.matrix);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    stems.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <group
      onClick={(e) => {
        if (e.delta > 10) return;
        e.stopPropagation();
        bounce.current = 1;
        sfx.sparkle();
      }}
    >
      <instancedMesh key={'s' + count} ref={stems} args={[stem, undefined, count]}>
        <meshLambertMaterial color="#5f9a3a" />
      </instancedMesh>
      <instancedMesh key={'h' + count} ref={ref} args={[head, undefined, count]}>
        <meshStandardMaterial flatShading roughness={0.6} emissive="#331a00" emissiveIntensity={0.15} />
      </instancedMesh>
    </group>
  );
}

const bushA = flat('#5e9c3f');
const bushB = flat('#78b44c');

/** Round bushes scattered about. */
export function Bushes() {
  const bushes = useMemo(() => {
    const r = rand(314);
    const out: { x: number; z: number; s: number }[] = [];
    let guard = 0;
    while (out.length < 26 && guard++ < 800) {
      const x = (r() - 0.5) * 2 * WORLD_RADIUS;
      const z = (r() - 0.5) * 2 * WORLD_RADIUS;
      if (!isOpen(x, z, 1.6)) continue;
      out.push({ x, z, s: 0.5 + r() * 0.6 });
    }
    return out;
  }, []);
  return (
    <group>
      {bushes.map((b, i) => (
        <group key={i} position={[b.x, heightAt(b.x, b.z), b.z]} scale={b.s}>
          <mesh position-y={0.55} material={i % 2 ? bushA : bushB} castShadow>
            <icosahedronGeometry args={[0.85, 1]} />
          </mesh>
          <mesh position={[0.7, 0.4, 0.2]} material={bushB} castShadow>
            <icosahedronGeometry args={[0.55, 1]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
