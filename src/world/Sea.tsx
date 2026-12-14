import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';

/** The sea around Lion Village: turquoise shallows and white foam at the beach, deep blue further out, with moving glints. */
export function Sea() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        uniforms: { time: { value: 0 } },
        vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `
          uniform float time; varying vec3 vW;
          float islandR(float t){ return 24.5 + 2.0*sin(3.0*t+0.7) + 1.3*sin(5.0*t+2.1) + 0.8*sin(7.0*t); }
          float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
          void main(){
            float r = length(vW.xz);
            float sd = r - islandR(atan(vW.z, vW.x));   // distance out from the coastline
            vec3 shallow = vec3(0.36, 0.86, 0.88);
            vec3 mid = vec3(0.13, 0.62, 0.86);
            vec3 deep = vec3(0.07, 0.38, 0.72);
            vec3 col = mix(shallow, mid, smoothstep(0.0, 7.0, sd));
            col = mix(col, deep, smoothstep(7.0, 40.0, sd));
            // gentle waves of light
            float w = sin(vW.x * 0.35 + time * 0.8) * sin(vW.z * 0.42 - time * 0.6);
            col += vec3(0.08, 0.12, 0.14) * smoothstep(0.55, 1.0, w);
            // foam lines rolling in toward the beach
            float wave = sin(sd * 2.6 - time * 2.2);
            float foam = smoothstep(0.82, 1.0, wave) * (1.0 - smoothstep(0.0, 3.5, sd));
            foam += 1.0 - smoothstep(0.0, 0.7, sd);
            col = mix(col, vec3(1.0), clamp(foam, 0.0, 1.0) * 0.85);
            // sun sparkles
            vec2 cell = floor(vW.xz * 1.6);
            float g = step(0.994, hash(cell + floor(time * 2.0)));
            col += vec3(1.0, 0.95, 0.8) * g * smoothstep(1.0, 4.0, sd);
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    [],
  );
  useFrame(({ clock }) => {
    mat.uniforms.time.value = clock.elapsedTime;
  });
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.12} material={mat}>
      <circleGeometry args={[260, 96]} />
    </mesh>
  );
}
