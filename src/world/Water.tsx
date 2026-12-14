import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

/** Shimmering cartoon water for a round pond: deeper in the middle, foam at the edge, moving glints. */
export function Water({ radius = 4.4, scaleX = 1.25 }: { radius?: number; scaleX?: number }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        uniforms: {
          time: { value: 0 },
          deep: { value: new THREE.Color('#1d8fbf') },
          shallow: { value: new THREE.Color('#5fd6e8') },
          foam: { value: new THREE.Color('#ffffff') },
        },
        vertexShader: `
          varying vec2 vUv; varying vec3 vWorld;
          void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `
          uniform float time; uniform vec3 deep; uniform vec3 shallow; uniform vec3 foam;
          varying vec2 vUv; varying vec3 vWorld;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
          void main(){
            vec2 c = vUv - 0.5; float r = length(c) * 2.0; float a = atan(c.y, c.x);
            vec3 col = mix(deep, shallow, smoothstep(0.15, 0.95, r));
            // soft moving light bands, like sun through ripples
            float w1 = sin(vWorld.x * 1.7 + time * 1.2 + sin(vWorld.z * 1.3 + time * 0.7) * 1.5);
            float w2 = sin(vWorld.z * 2.1 - time * 1.0 + sin(vWorld.x * 0.9 - time * 0.5) * 1.2);
            float caustic = pow(max(0.0, w1 * w2), 3.0);
            col += vec3(0.55, 0.85, 0.95) * caustic * 0.35;
            // foam ring at the shore, breathing in and out
            float edge = smoothstep(0.80 + 0.03 * sin(a * 9.0 + time * 1.5), 0.97, r);
            col = mix(col, foam, edge * 0.85);
            // little sparkles of sun
            vec2 cell = floor(vWorld.xz * 6.0);
            float g = step(0.992, hash(cell + floor(time * 2.5)));
            col += vec3(1.0, 0.97, 0.85) * g * (1.0 - edge) * 1.4;
            gl_FragColor = vec4(col, 0.94 * (1.0 - smoothstep(0.985, 1.0, r)));
          }`,
      }),
    [],
  );
  useFrame(({ clock }) => {
    mat.uniforms.time.value = clock.elapsedTime;
  });
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.06} scale={[scaleX, 1, 1]} material={mat}>
      <circleGeometry args={[radius, 64]} />
    </mesh>
  );
}

/** A small waterfall: a stream of water down a rock face, with a foamy splash. */
export function Waterfall({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        uniforms: { time: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          uniform float time; varying vec2 vUv;
          void main(){
            float s = sin((vUv.y + time * 1.6) * 30.0 + sin(vUv.x * 12.0) * 2.0);
            vec3 col = mix(vec3(0.35, 0.8, 0.95), vec3(1.0), smoothstep(0.55, 1.0, s));
            float sideFade = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
            gl_FragColor = vec4(col, 0.9 * sideFade);
          }`,
      }),
    [],
  );
  const splash = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    mat.uniforms.time.value = clock.elapsedTime;
    splash.current?.children.forEach((c, i) => {
      const t = (clock.elapsedTime * 0.9 + i / 5) % 1;
      c.scale.setScalar(0.2 + t * 0.9);
      ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - t);
    });
  });
  return (
    <group position={position} rotation-y={rotation}>
      <mesh position={[0, 1.1, 0]} material={mat}>
        <planeGeometry args={[0.9, 2.2]} />
      </mesh>
      <group ref={splash} position={[0, 0.12, 0.25]}>
        {Array.from({ length: 5 }, (_, i) => (
          <mesh key={i} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[0.35, 0.55, 20]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.6} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Lily pads floating on a pond, one with a flower. */
export function LilyPads({ pads }: { pads: [number, number, number][] }) {
  const pad = useMemo(() => new THREE.MeshStandardMaterial({ color: '#4fa64a', flatShading: true }), []);
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    g.current?.children.forEach((c, i) => {
      c.position.y = 0.09 + Math.sin(clock.elapsedTime * 1.3 + i) * 0.02;
      c.rotation.y = Math.sin(clock.elapsedTime * 0.3 + i) * 0.3 + i;
    });
  });
  return (
    <group ref={g}>
      {pads.map(([x, z, s], i) => (
        <group key={i} position={[x, 0.09, z]} scale={s}>
          <mesh rotation-x={-Math.PI / 2} material={pad}>
            <circleGeometry args={[0.55, 14, 0.3, Math.PI * 2 - 0.6]} />
          </mesh>
          {i === 0 && (
            <mesh position={[0.1, 0.12, 0]}>
              <icosahedronGeometry args={[0.16, 0]} />
              <meshStandardMaterial color="#ff8fc0" flatShading emissive="#ff6aa8" emissiveIntensity={0.25} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}
