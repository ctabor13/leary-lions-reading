import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { sfx } from '../lib/sound';
import { denItem, YARD } from './den';
import { heightAt } from './ground';
import { Sprite } from './Scenery';

const SIZE: Record<string, number> = { tent: 2.6, castle: 3, slide: 2.4, palm: 2.6, unicorn: 2, sunflower: 1.6, cactus: 1.7 };

function YardThing({ id, at, fresh }: { id: string; at: [number, number]; fresh: boolean }) {
  const item = denItem(id)!;
  const g = useRef<THREE.Group>(null);
  const st = useRef({ grow: fresh ? 0 : 1, hop: 0, seed: Math.random() * 10 });
  const size = SIZE[id] ?? 1.5;
  useFrame(({ clock }, dt) => {
    const s = st.current;
    s.grow = Math.min(1, s.grow + dt * 1.5);
    if (s.hop > 0) s.hop = Math.max(0, s.hop - dt * 1.8);
    const t = clock.elapsedTime + s.seed;
    // A springy pop when it first arrives.
    const k = s.grow < 1 ? 1 + Math.sin(s.grow * Math.PI * 2.5) * (1 - s.grow) * 0.5 : 1;
    let y = 0;
    if (item.kind === 'friend') y = Math.abs(Math.sin(t * 2.2)) * 0.25;
    if (id === 'balloon' || id === 'kite') y = 1.2 + Math.sin(t * 1.3) * 0.3;
    if (g.current) {
      g.current.scale.setScalar(Math.max(0.01, s.grow * k));
      g.current.position.y = heightAt(at[0], at[1]) + y + Math.sin(s.hop * Math.PI) * 1.2;
      g.current.rotation.z = item.kind === 'plant' ? Math.sin(t * 1.4) * 0.04 : 0;
    }
  });
  return (
    <group ref={g} position={[at[0], 0, at[1]]}>
      <Sprite
        e={item.e}
        size={size}
        position={[0, size / 2, 0]}
        onTap={() => {
          st.current.hop = 1;
          sfx.boing();
        }}
      />
      <mesh rotation-x={-Math.PI / 2} position-y={0.03}>
        <circleGeometry args={[size * 0.32, 16]} />
        <meshBasicMaterial color="#7a4a10" transparent opacity={0.18} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Everything the child has bought, set out in the den's yard. */
export function DenYard({ items, freshFrom }: { items: string[]; freshFrom: number }) {
  return (
    <group>
      {items.slice(0, YARD.length).map((id, i) => (
        <YardThing key={i + id} id={id} at={YARD[i]} fresh={i >= freshFrom} />
      ))}
    </group>
  );
}
