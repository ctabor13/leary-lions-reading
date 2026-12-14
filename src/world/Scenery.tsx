import { Billboard, useTexture } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { artUrl } from '../ui/common';
import { heightAt, isOpen, makeGround, rand, WORLD_RADIUS } from './ground';

const flat = (color: string) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.95 });

/** A warm gradient sky dome with a glowing sun. */
export function Sky() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new THREE.Color('#7cc6ff') },
          mid: { value: new THREE.Color('#bfe3ff') },
          bottom: { value: new THREE.Color('#ffe2b0') },
          sunDir: { value: new THREE.Vector3(0.45, 0.35, -0.82).normalize() },
        },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform vec3 sunDir; varying vec3 vDir;
          void main(){
            float h = vDir.y;
            vec3 c = mix(bottom, mid, smoothstep(-0.05, 0.25, h));
            c = mix(c, top, smoothstep(0.25, 0.8, h));
            float s = max(dot(normalize(vDir), sunDir), 0.0);
            c += vec3(1.0,0.9,0.6) * pow(s, 300.0) * 1.2 + vec3(1.0,0.8,0.5) * pow(s, 12.0) * 0.35;
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    [],
  );
  return (
    <mesh material={mat}>
      <sphereGeometry args={[180, 32, 16]} />
    </mesh>
  );
}

export function Ground({ onTap }: { onTap: (p: THREE.Vector3) => void }) {
  const geo = useMemo(() => makeGround(), []);
  return (
    <mesh
      geometry={geo}
      receiveShadow
      onPointerDown={(e) => {
        e.stopPropagation();
        onTap(e.point);
      }}
    >
      <meshStandardMaterial vertexColors flatShading roughness={1} />
    </mesh>
  );
}

/** A ring of soft, far-off mountains. */
export function Mountains() {
  const items = useMemo(() => {
    const r = rand(7);
    return Array.from({ length: 22 }, (_, i) => {
      const a = (i / 22) * Math.PI * 2 + r() * 0.2;
      const d = 70 + r() * 18;
      return { x: Math.cos(a) * d, z: Math.sin(a) * d, h: 12 + r() * 16, w: 10 + r() * 10, c: r() < 0.5 ? '#e9b98c' : '#d9a7a0' };
    });
  }, []);
  return (
    <group>
      {items.map((m, i) => (
        <mesh key={i} position={[m.x, m.h / 2 - 2, m.z]} material={flat(m.c)}>
          <coneGeometry args={[m.w, m.h, 5]} />
        </mesh>
      ))}
    </group>
  );
}

function Acacia({ x, z, s, r }: { x: number; z: number; s: number; r: number }) {
  const y = heightAt(x, z);
  return (
    <group position={[x, y, z]} scale={s} rotation-y={r}>
      <mesh position={[0, 1.4, 0]} rotation-z={0.12} material={trunkMat} castShadow>
        <cylinderGeometry args={[0.12, 0.22, 2.8, 6]} />
      </mesh>
      <mesh position={[0.5, 2.6, 0]} rotation-z={-0.6} material={trunkMat}>
        <cylinderGeometry args={[0.06, 0.1, 1.3, 5]} />
      </mesh>
      <mesh position={[0.1, 3.1, 0]} scale={[2.6, 0.55, 2.2]} material={leafMat} castShadow>
        <icosahedronGeometry args={[1, 1]} />
      </mesh>
      <mesh position={[1.2, 2.95, 0.3]} scale={[1.5, 0.45, 1.4]} material={leafMat2} castShadow>
        <icosahedronGeometry args={[1, 1]} />
      </mesh>
    </group>
  );
}
const trunkMat = flat('#8a5a2b');
const leafMat = flat('#7fa23a');
const leafMat2 = flat('#93b347');
const rockMat = flat('#b8a48c');
const rockMat2 = flat('#a08c76');

export function Trees() {
  const trees = useMemo(() => {
    const r = rand(42);
    const out: { x: number; z: number; s: number; r: number }[] = [];
    let guard = 0;
    while (out.length < 26 && guard++ < 800) {
      const a = r() * Math.PI * 2;
      const d = 9 + r() * (WORLD_RADIUS - 6);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (!isOpen(x, z, 3) || out.some((t) => Math.hypot(t.x - x, t.z - z) < 5)) continue;
      out.push({ x, z, s: 0.8 + r() * 0.6, r: r() * 6 });
    }
    return out;
  }, []);
  return (
    <group>
      {trees.map((t, i) => (
        <Acacia key={i} {...t} />
      ))}
    </group>
  );
}

export function Rocks() {
  const rocks = useMemo(() => {
    const r = rand(99);
    const out: { x: number; z: number; s: number; r: number; m: THREE.Material }[] = [];
    let guard = 0;
    while (out.length < 22 && guard++ < 600) {
      const x = (r() - 0.5) * 70;
      const z = (r() - 0.5) * 70;
      if (!isOpen(x, z, 1.5)) continue;
      out.push({ x, z, s: 0.3 + r() * 0.8, r: r() * 6, m: r() < 0.5 ? rockMat : rockMat2 });
    }
    return out;
  }, []);
  return (
    <group>
      {rocks.map((k, i) => (
        <mesh key={i} position={[k.x, heightAt(k.x, k.z) + k.s * 0.3, k.z]} rotation={[k.r, k.r * 2, 0]} scale={[k.s * 1.3, k.s, k.s]} material={k.m} castShadow receiveShadow>
          <dodecahedronGeometry args={[1, 0]} />
        </mesh>
      ))}
    </group>
  );
}

/** Hundreds of grass tufts in one draw call, swaying in the wind. */
export function Grass({ count = 900 }: { count?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    const g = new THREE.ConeGeometry(0.13, 0.55, 4);
    g.translate(0, 0.27, 0);
    return g;
  }, []);
  const mat = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.time = { value: 0 };
      m.userData.shader = shader;
      shader.vertexShader = 'uniform float time;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float sway = sin(time * 1.6 + instanceMatrix[3].x * 0.4 + instanceMatrix[3].z * 0.3) * 0.12 * position.y;
         transformed.x += sway; transformed.z += sway * 0.5;`,
      );
    };
    return m;
  }, []);
  useLayoutEffect(() => {
    const r = rand(5);
    const m = new THREE.Object3D();
    const col = new THREE.Color();
    let i = 0;
    let guard = 0;
    while (i < count && guard++ < count * 6) {
      const x = (r() - 0.5) * 2 * WORLD_RADIUS;
      const z = (r() - 0.5) * 2 * WORLD_RADIUS;
      if (!isOpen(x, z, 0.8)) continue;
      const cx = x + (r() - 0.5) * 0.3;
      m.position.set(cx, heightAt(cx, z) - 0.05, z);
      m.rotation.set((r() - 0.5) * 0.4, r() * 6, (r() - 0.5) * 0.4);
      m.scale.setScalar(0.6 + r() * 0.9);
      m.updateMatrix();
      ref.current!.setMatrixAt(i, m.matrix);
      ref.current!.setColorAt(i, col.set(r() < 0.35 ? '#b9c35a' : r() < 0.7 ? '#e6c160' : '#d8a849'));
      i++;
    }
    ref.current!.count = i;
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [count]);
  useFrame(({ clock }) => {
    const sh = mat.userData.shader;
    if (sh) sh.uniforms.time.value = clock.elapsedTime;
  });
  return <instancedMesh ref={ref} args={[geo, mat, count]} />;
}

/** Puffy low-poly clouds drifting slowly across the sky. */
export function Clouds() {
  const group = useRef<THREE.Group>(null);
  const clouds = useMemo(() => {
    const r = rand(11);
    return Array.from({ length: 7 }, () => ({ x: (r() - 0.5) * 120, y: 22 + r() * 10, z: -40 - r() * 40, s: 2 + r() * 2.5 }));
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, emissive: '#fff4e0', emissiveIntensity: 0.4 }), []);
  useFrame((_, dt) => {
    group.current?.children.forEach((c) => {
      c.position.x += dt * 0.6;
      if (c.position.x > 70) c.position.x = -70;
    });
  });
  return (
    <group ref={group}>
      {clouds.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} scale={c.s}>
          <mesh material={mat}><icosahedronGeometry args={[1.2, 1]} /></mesh>
          <mesh position={[1.3, -0.2, 0]} material={mat}><icosahedronGeometry args={[0.9, 1]} /></mesh>
          <mesh position={[-1.2, -0.3, 0.2]} material={mat}><icosahedronGeometry args={[0.8, 1]} /></mesh>
        </group>
      ))}
    </group>
  );
}

/** A Fluent 3D emoji standing in the world as a flat picture that always faces the camera. */
export function Sprite({ e, size = 1.6, position, onTap }: { e: string; size?: number; position: [number, number, number]; onTap?: () => void }) {
  const tex = useTexture(artUrl(e));
  tex.colorSpace = THREE.SRGBColorSpace;
  return (
    <Billboard position={position}>
      <mesh
        onPointerDown={
          onTap &&
          ((ev) => {
            ev.stopPropagation();
            onTap();
          })
        }
      >
        <planeGeometry args={[size, size]} />
        <meshBasicMaterial map={tex} transparent alphaTest={0.05} toneMapped={false} />
      </mesh>
    </Billboard>
  );
}
