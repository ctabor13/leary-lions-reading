// Carved wooden signs: a plank board on two posts, with the name burned in and a picture beside it.
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { artUrl } from '../ui/common';
import { heightAt } from './ground';

const W = 1024;

function drawBoard(ctx: CanvasRenderingContext2D, h: number, wood: string) {
  const r = 46;
  ctx.clearRect(0, 0, W, h);
  ctx.beginPath();
  ctx.roundRect(6, 6, W - 12, h - 12, r);
  ctx.fillStyle = '#5d3618';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(20, 20, W - 40, h - 40, r - 12);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, wood);
  g.addColorStop(1, shade(wood, -0.18));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // planks and wood grain
  const planks = h > 300 ? 3 : 2;
  ctx.strokeStyle = 'rgba(70,35,10,0.45)';
  ctx.lineWidth = 5;
  for (let i = 1; i < planks; i++) {
    ctx.beginPath();
    ctx.moveTo(0, (h * i) / planks);
    ctx.lineTo(W, (h * i) / planks);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(90,50,20,0.18)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const y = ((i * 37) % h) + 8;
    ctx.beginPath();
    ctx.moveTo(30, y);
    ctx.bezierCurveTo(300, y + 10, 600, y - 12, W - 30, y + 4);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,240,200,0.18)';
  ctx.fillRect(0, 20, W, 12);
  ctx.restore();
  // nails
  ctx.fillStyle = '#4a2a10';
  for (const [x, y] of [
    [48, 48],
    [W - 48, 48],
    [48, h - 48],
    [W - 48, h - 48],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
  }
}

function shade(hex: string, k: number) {
  const c = new THREE.Color(hex);
  return '#' + c.multiplyScalar(1 + k).getHexString();
}

function drawText(ctx: CanvasRenderingContext2D, text: string, h: number, left: number, color: string) {
  let size = h * 0.52;
  ctx.font = `700 ${size}px Fredoka, sans-serif`;
  const room = W - left - 70;
  while (ctx.measureText(text).width > room && size > 40) {
    size -= 4;
    ctx.font = `700 ${size}px Fredoka, sans-serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const x = left + room / 2 + 10;
  const y = h / 2 + size * 0.04;
  // carved: a dark groove, a light lower lip, then the letters
  ctx.fillStyle = 'rgba(40,18,4,0.85)';
  ctx.fillText(text, x - 3, y - 4);
  ctx.fillStyle = 'rgba(255,230,180,0.5)';
  ctx.fillText(text, x + 2, y + 4);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** A canvas texture for a sign, redrawn once the font and the picture have loaded. */
export function useSignTexture(text: string, icon: string | undefined, opts: { tall?: boolean; wood?: string; color?: string } = {}) {
  const h = opts.tall ? 380 : 300;
  const { tex, canvas } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = h;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return { tex, canvas };
  }, [h]);
  useEffect(() => {
    let live = true;
    const ctx = canvas.getContext('2d')!;
    let img: HTMLImageElement | null = null;
    const draw = () => {
      if (!live) return;
      drawBoard(ctx, h, opts.wood ?? '#c4884c');
      let left = 40;
      if (icon) {
        const s = h * 0.66;
        if (img?.complete && img.naturalWidth) ctx.drawImage(img, 60, (h - s) / 2, s, s);
        left = 60 + s;
      }
      drawText(ctx, text, h, left, opts.color ?? '#fff3d6');
      tex.needsUpdate = true;
    };
    draw();
    if (icon) {
      img = new Image();
      img.onload = draw;
      img.src = artUrl(icon);
    }
    void document.fonts?.load(`700 120px Fredoka`).then(draw, () => {});
    return () => {
      live = false;
    };
  }, [canvas, tex, text, icon, h, opts.wood, opts.color]);
  return { tex, aspect: W / h };
}

const woodMat = new THREE.MeshStandardMaterial({ color: '#8a5530', flatShading: true, roughness: 0.9 });
const postMat = new THREE.MeshStandardMaterial({ color: '#6e4224', flatShading: true, roughness: 0.95 });

/** A sign on two posts. `width` is the board's width; it stands `lift` above the ground. */
export function Sign({ text, icon, width = 4.6, lift = 1.4, tall, wood, color, onTap }: { text: string; icon?: string; width?: number; lift?: number; tall?: boolean; wood?: string; color?: string; onTap?: () => void }) {
  const { tex, aspect } = useSignTexture(text, icon, { tall, wood, color });
  const h = width / aspect;
  const mats = useMemo(() => {
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
    return [woodMat, woodMat, woodMat, woodMat, face, woodMat];
  }, [tex]);
  return (
    <group
      onClick={
        onTap &&
        ((e) => {
          if (e.delta > 10) return;
          e.stopPropagation();
          onTap();
        })
      }
    >
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * width * 0.36, (lift + h) / 2, -0.12]} material={postMat} castShadow>
          <cylinderGeometry args={[0.13, 0.16, lift + h, 6]} />
        </mesh>
      ))}
      <mesh position={[0, lift + h / 2, 0]} material={mats} castShadow>
        <boxGeometry args={[width, h, 0.2]} />
      </mesh>
    </group>
  );
}

const look = new THREE.Vector3();

/**
 * Keeps a sign in front of what it names and turned toward the camera, however the island is spun, so its name can
 * always be read. `center` is the parent's spot in the world; `offset` is where the sign stands at the usual view
 * (x, z from the center), which turns with the camera.
 */
export function FacingCamera({ center, offset, children }: { center: [number, number]; offset: [number, number]; children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const base = heightAt(...center);
  useFrame(() => {
    if (!g.current) return;
    camera.getWorldDirection(look);
    const yaw = Math.atan2(-look.x, -look.z);
    const d = yaw - Math.PI / 4;
    const c = Math.cos(d);
    const s = Math.sin(d);
    const x = offset[0] * c + offset[1] * s;
    const z = -offset[0] * s + offset[1] * c;
    g.current.position.set(x, heightAt(center[0] + x, center[1] + z) - base - 0.1, z);
    g.current.rotation.y = yaw;
  });
  return <group ref={g}>{children}</group>;
}
