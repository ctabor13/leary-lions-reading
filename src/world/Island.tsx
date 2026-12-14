// The floating island: layered rock cliffs under the grass, a sea of clouds far below, waterfalls pouring off the
// edge, and the stream that circles Leo's rock.
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BRANCH, heightAt, islandR, OUTFALL, rand, RING, sideOf, SPRINGS, STREAM } from './ground';
import { byTier, useTier } from './quality';

/** Each ring of the cliff: how far down it is, and how wide (as a share of the island's edge). */
const LEVELS: [number, number][] = [
  [0, 1],
  [-1.1, 1.0],
  [-2.5, 0.995],
  [-4.2, 0.96],
  [-6.3, 0.9],
  [-8.8, 0.8],
  [-11.8, 0.67],
  [-15.2, 0.51],
  [-18.8, 0.35],
  [-22.4, 0.19],
  [-25.6, 0.06],
];
/** Where water pours off the edge (angles around the island). */
const FALL_ANGLES = [Math.atan2(OUTFALL.z, OUTFALL.x), ...SPRINGS.map(([x, z]) => Math.atan2(z, x))];
/** Bands of rock, top to bottom: soil, then warm sandstone layers, cooler stone further down. */
const BANDS = ['#7d5130', '#c98a52', '#a9693c', '#dba066', '#b9773f', '#93603a', '#a97c5a', '#8b6c5a', '#7c6259', '#6e5a56'];

function cliffGeometry() {
  const segs = 128;
  const pos: number[] = [];
  const col: number[] = [];
  const r = rand(5);
  const c = new THREE.Color();
  const pt = (si: number, k: number): [number, number, number] => {
    const th = (si / segs) * Math.PI * 2;
    const [y0, f] = LEVELS[k];
    const R = islandR(th);
    if (k === 0) return [Math.cos(th) * R, heightAt(Math.cos(th) * R, Math.sin(th) * R) - 0.05, Math.sin(th) * R];
    let n = 1 + 0.04 * Math.sin(th * 13 + k * 2.1) + 0.028 * Math.sin(th * 29 + k * 5.3) + 0.016 * Math.sin(th * 53 + k);
    // a notch in the cliff where water pours over, so the falls stand clear of the rock
    for (const fa of FALL_ANGLES) {
      const d = Math.abs(Math.atan2(Math.sin(th - fa), Math.cos(th - fa)));
      if (d < 0.16) n = Math.min(n, 1 - 0.09 * (1 - d / 0.16));
    }
    const y = y0 + (k < LEVELS.length - 1 ? 0.35 * Math.sin(th * 17 + k * 1.3) : 0);
    return [Math.cos(th) * R * f * n, y, Math.sin(th) * R * f * n];
  };
  for (let k = 0; k < LEVELS.length - 1; k++) {
    for (let si = 0; si < segs; si++) {
      const a = pt(si, k);
      const b = pt(si + 1, k);
      const cc = pt(si + 1, k + 1);
      const d = pt(si, k + 1);
      for (const tri of [
        [a, d, cc],
        [a, cc, b],
      ]) {
        c.set(BANDS[k]).multiplyScalar(0.92 + r() * 0.16);
        for (const v of tri) {
          pos.push(...v);
          col.push(c.r, c.g, c.b);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** The rock under the island, with boulders around the rim and vines hanging over the edge. */
export function Cliffs() {
  const tier = useTier();
  const geo = useMemo(() => cliffGeometry(), []);
  const rocks = useRef<THREE.InstancedMesh>(null);
  const leaves = useRef<THREE.InstancedMesh>(null);
  const vines = useRef<THREE.InstancedMesh>(null);
  const nRocks = byTier(tier, 90, 70, 45);
  useLayoutEffect(() => {
    const r = rand(17);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const c = new THREE.Color();
    if (rocks.current) {
      for (let i = 0; i < nRocks; i++) {
        const th = r() * Math.PI * 2;
        const deep = r();
        const R = islandR(th) * (1.005 - deep * 0.06) + 0.2;
        const s = 0.6 + r() * 1.3;
        e.set(r() * 3, r() * 3, r() * 3);
        q.setFromEuler(e);
        m.compose(new THREE.Vector3(Math.cos(th) * R, -0.5 - deep * 4.5, Math.sin(th) * R), q, new THREE.Vector3(s * 1.3, s, s * 1.1));
        rocks.current.setMatrixAt(i, m);
        rocks.current.setColorAt(i, c.set(BANDS[1 + Math.floor(r() * 4)]).multiplyScalar(0.9 + r() * 0.2));
      }
      rocks.current.instanceMatrix.needsUpdate = true;
      if (rocks.current.instanceColor) rocks.current.instanceColor.needsUpdate = true;
    }
    // vines: mostly on the jungle side, a few elsewhere
    let li = 0;
    let vi = 0;
    for (let i = 0; i < 40; i++) {
      const th = r() * Math.PI * 2;
      const R = islandR(th) + 0.25;
      const x = Math.cos(th) * R;
      const z = Math.sin(th) * R;
      if (sideOf(x, z) < 4 && r() < 0.65) continue;
      const len = 1.5 + r() * 4;
      if (vines.current && vi < 40) {
        m.compose(new THREE.Vector3(x, -len / 2, z), q.identity(), new THREE.Vector3(1, len, 1));
        vines.current.setMatrixAt(vi++, m);
      }
      for (let j = 0; j < len / 0.55 && li < 300; j++) {
        e.set(r() * 3, th, r() * 3);
        q.setFromEuler(e);
        const s = 0.22 + r() * 0.16;
        m.compose(new THREE.Vector3(x + (r() - 0.5) * 0.3, -0.2 - j * 0.55, z + (r() - 0.5) * 0.3), q, new THREE.Vector3(s, s * 0.6, s * 1.4));
        leaves.current?.setMatrixAt(li++, m);
      }
    }
    if (vines.current) {
      vines.current.count = vi;
      vines.current.instanceMatrix.needsUpdate = true;
    }
    if (leaves.current) {
      leaves.current.count = li;
      leaves.current.instanceMatrix.needsUpdate = true;
    }
  }, [nRocks]);
  return (
    <group>
      <mesh geometry={geo} castShadow={false} receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={1} />
      </mesh>
      <instancedMesh key={nRocks} ref={rocks} args={[undefined, undefined, nRocks]} castShadow receiveShadow>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial flatShading roughness={1} />
      </instancedMesh>
      <instancedMesh ref={vines} args={[undefined, undefined, 40]}>
        <cylinderGeometry args={[0.05, 0.05, 1, 4]} />
        <meshStandardMaterial color="#4f7f2e" flatShading />
      </instancedMesh>
      <instancedMesh ref={leaves} args={[undefined, undefined, 300]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#5fae3c" flatShading />
      </instancedMesh>
    </group>
  );
}

/** A sea of soft clouds far below the island, drifting slowly. */
export function CloudSea() {
  const tier = useTier();
  const n = byTier(tier, 170, 120, 70);
  const ref = useRef<THREE.InstancedMesh>(null);
  const group = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const r = rand(23);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const d = 6 + Math.sqrt(r()) * 170;
      const s = 4 + r() * 8 + d * 0.04;
      q.setFromEuler(new THREE.Euler(0, r() * 6, 0));
      m.compose(new THREE.Vector3(Math.cos(a) * d, -21 + r() * 4, Math.sin(a) * d), q, new THREE.Vector3(s, s * (0.32 + r() * 0.2), s * (0.8 + r() * 0.4)));
      ref.current?.setMatrixAt(i, m);
    }
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, [n]);
  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.006;
  });
  return (
    <group ref={group}>
      <instancedMesh key={n} ref={ref} args={[undefined, undefined, n]}>
        <icosahedronGeometry args={[1, 2]} />
        <meshStandardMaterial color="#ffffff" emissive="#fff4e6" emissiveIntensity={0.62} roughness={1} />
      </instancedMesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-24}>
        <circleGeometry args={[480, 48]} />
        <meshBasicMaterial color="#9fd0ff" />
      </mesh>
    </group>
  );
}

/** Small rocks floating near the island, bobbing gently. */
export function FloatingRocks() {
  const items = useMemo(
    () =>
      [
        [-34, -6, 12, 2.2],
        [30, -9, -24, 1.6],
        [-18, -11, -36, 2.8],
        [38, -4, 10, 1.3],
        [-8, -14, 40, 1.8],
      ] as [number, number, number, number][],
    [],
  );
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    g.current?.children.forEach((c, i) => {
      c.position.y = items[i][1] + Math.sin(clock.elapsedTime * 0.5 + i * 1.7) * 0.6;
      c.rotation.y = clock.elapsedTime * 0.05 + i;
    });
  });
  return (
    <group ref={g}>
      {items.map(([x, y, z, s], i) => (
        <group key={i} position={[x, y, z]} scale={s}>
          <mesh position-y={-1} rotation-x={Math.PI}>
            <coneGeometry args={[1.5, 3, 7]} />
            <meshStandardMaterial color={BANDS[2 + (i % 3)]} flatShading roughness={1} />
          </mesh>
          <mesh position-y={0.12}>
            <cylinderGeometry args={[1.55, 1.5, 0.35, 7]} />
            <meshStandardMaterial color="#8fc451" flatShading />
          </mesh>
          {i % 2 === 0 && (
            <mesh position={[0.3, 0.8, 0]}>
              <icosahedronGeometry args={[0.6, 0]} />
              <meshStandardMaterial color="#5e9c3f" flatShading />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}

const fallVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const fallFrag = `uniform float time; varying vec2 vUv;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  void main(){
    float t = 1.0 - vUv.y;
    float streak = noise(vec2(vUv.x * 14.0, t * 5.0 - time * 1.8)) * 0.6 + noise(vec2(vUv.x * 30.0, t * 9.0 - time * 2.6)) * 0.4;
    vec3 col = mix(vec3(0.62, 0.9, 1.0), vec3(1.0), smoothstep(0.35, 0.75, streak));
    col = mix(col, vec3(1.0), smoothstep(0.08, 0.0, t) * 0.8);
    float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
    float a = edge * (1.0 - smoothstep(0.72, 1.0, t)) * (0.86 + streak * 0.14);
    gl_FragColor = vec4(col, a);
  }`;

/** Water pouring off the island's edge: a curved, streaming sheet with spray where it meets the clouds. */
export function EdgeFall({ x, z, dir, width = 2.6, height = 19, top = -0.3 }: { x: number; z: number; dir: [number, number]; width?: number; height?: number; top?: number }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1, 4, 32);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i);
      const t = 0.5 - p.getY(i);
      p.setXYZ(i, px * width * (1 + t * 0.7), -t * height, 0.2 + 3.6 * Math.pow(t, 0.4));
    }
    g.computeVertexNormals();
    return g;
  }, [width, height]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { time: { value: Math.random() * 10 } },
        vertexShader: fallVert,
        fragmentShader: fallFrag,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const mist = useRef<THREE.Group>(null);
  useFrame(({ clock }, dt) => {
    mat.uniforms.time.value += dt;
    mist.current?.children.forEach((c, i) => {
      const k = (clock.elapsedTime * 0.35 + i / 5) % 1;
      c.scale.setScalar(0.8 + k * 1.8);
      c.position.y = -height * 0.82 + k * 1.5;
      ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k);
    });
  });
  return (
    <group position={[x, top, z]} rotation-y={Math.atan2(dir[0], dir[1])}>
      <mesh geometry={geo} material={mat} renderOrder={2} />
      <group ref={mist} position={[0, 0, 3]}>
        {Array.from({ length: 5 }, (_, i) => (
          <mesh key={i} position-x={(i - 2) * width * 0.35}>
            <icosahedronGeometry args={[1.2, 1]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.4} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** A spring at the edge: a few mossy rocks, a little pool, and a waterfall pouring off the island. */
export function Spring({ at }: { at: [number, number] }) {
  const th = Math.atan2(at[1], at[0]);
  const R = islandR(th);
  const dir: [number, number] = [Math.cos(th), Math.sin(th)];
  const side: [number, number] = [-dir[1], dir[0]];
  const y = heightAt(at[0], at[1]);
  return (
    <group>
      <mesh position={[at[0], y + 0.08, at[1]]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[1.3, 20]} />
        <meshStandardMaterial color="#56c6dc" emissive="#1a8fb0" emissiveIntensity={0.25} roughness={0.2} />
      </mesh>
      {[-1.6, -0.9, 1.1, 1.7, 0.2].map((k, i) => (
        <mesh key={i} position={[at[0] + side[0] * k - dir[0] * (i === 4 ? 1.2 : 0.2), y + 0.4 + (i === 4 ? 0.5 : 0), at[1] + side[1] * k - dir[1] * (i === 4 ? 1.2 : 0.2)]} scale={[0.8, 0.7 + (i % 2) * 0.3, 0.8]}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={i % 2 ? '#9e8a72' : '#b9a48a'} flatShading />
        </mesh>
      ))}
      <EdgeFall x={Math.cos(th) * (R - 0.2)} z={Math.sin(th) * (R - 0.2)} dir={dir} width={2} height={17} top={y - 0.1} />
    </group>
  );
}

/** The stream around the middle and the branch that runs off the edge: flowing water with foamy banks. */
export function Stream() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        uniforms: {
          time: { value: 0 },
          ring: { value: RING },
          halfW: { value: STREAM },
          a: { value: new THREE.Vector2(...BRANCH[0]) },
          b: { value: new THREE.Vector2(...BRANCH[1]) },
        },
        vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `
          uniform float time; uniform float ring; uniform float halfW; uniform vec2 a; uniform vec2 b; varying vec3 vW;
          float islandR(float t){ return 26.2 + 1.4*sin(3.0*t+0.7) + 0.9*sin(5.0*t+2.1) + 0.5*sin(7.0*t); }
          float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
          void main(){
            vec2 p = vW.xz;
            float r = length(p);
            if (r > islandR(atan(p.y, p.x)) + 0.2) discard;
            float dRing = abs(r - ring);
            vec2 ab = b - a;
            float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
            float dBr = length(p - (a + ab * t));
            float d = min(dRing, dBr);
            if (d > halfW + 0.25) discard;
            float along = dRing < dBr ? atan(p.y, p.x) * ring : t * length(ab) * -1.0;
            float across = d / (halfW + 0.25);
            vec3 deep = vec3(0.12, 0.62, 0.78);
            vec3 shallow = vec3(0.42, 0.88, 0.88);
            vec3 col = mix(deep, shallow, smoothstep(0.2, 0.9, across));
            float flow = sin(along * 1.3 - time * 2.4 + sin(across * 6.0 + along * 0.4) * 1.2);
            col += vec3(0.12, 0.16, 0.16) * smoothstep(0.6, 1.0, flow) * (1.0 - across);
            col = mix(col, vec3(1.0), smoothstep(0.78, 0.98, across) * (0.7 + 0.3 * sin(along * 3.0 + time * 3.0)));
            vec2 cell = floor(p * 2.2);
            col += vec3(1.0, 0.95, 0.8) * step(0.993, hash(cell + floor(time * 2.5))) * (1.0 - across);
            gl_FragColor = vec4(col, 0.94);
          }`,
      }),
    [],
  );
  useFrame((_, dt) => {
    mat.uniforms.time.value += dt;
  });
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.3} material={mat} renderOrder={1}>
        <circleGeometry args={[30, 64]} />
      </mesh>
      <EdgeFall x={OUTFALL.x} z={OUTFALL.z} dir={OUTFALL.dir} width={2.8} height={21} top={-0.32} />
    </>
  );
}

export function Springs() {
  return (
    <>
      {SPRINGS.map((s, i) => (
        <Spring key={i} at={s} />
      ))}
    </>
  );
}
