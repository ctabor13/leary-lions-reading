// Confetti and sparkle bursts on one full-screen canvas that only runs while something is flying.

const COLORS = ['#ffb627', '#ff7a59', '#ff4f8b', '#8f6bff', '#2ec4b6', '#4cc9f0', '#7bd84a', '#ffd93d'];

interface P {
  x: number; y: number; vx: number; vy: number; r: number; rot: number; vr: number;
  color: string; shape: 0 | 1 | 2; life: number; max: number; gravity: number;
}

let canvas: HTMLCanvasElement | null = null;
let c2: CanvasRenderingContext2D | null = null;
let parts: P[] = [];
let raf = 0;

function ensure() {
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.className = 'fx-canvas';
  document.body.appendChild(canvas);
  c2 = canvas.getContext('2d');
  const size = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas!.width = innerWidth * dpr;
    canvas!.height = innerHeight * dpr;
    c2!.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size();
  addEventListener('resize', size);
}

function star(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function loop() {
  if (!c2 || !canvas) return;
  c2.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter((p) => p.life < p.max && p.y < innerHeight + 40);
  for (const p of parts) {
    p.life++;
    p.vy += p.gravity;
    p.vx *= 0.99;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;
    const fade = Math.min(1, (p.max - p.life) / 20);
    c2.save();
    c2.globalAlpha = fade;
    c2.translate(p.x, p.y);
    c2.rotate(p.rot);
    c2.fillStyle = p.color;
    if (p.shape === 0) c2.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
    else if (p.shape === 1) {
      c2.beginPath();
      c2.arc(0, 0, p.r * 0.7, 0, Math.PI * 2);
      c2.fill();
    } else star(c2, p.r * 1.1);
    c2.restore();
  }
  if (parts.length) raf = requestAnimationFrame(loop);
  else {
    c2.clearRect(0, 0, innerWidth, innerHeight);
    raf = 0;
  }
}

function start() {
  if (!raf) raf = requestAnimationFrame(loop);
}

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A burst of confetti from a point (defaults to the middle of the screen). */
export function burst(x = innerWidth / 2, y = innerHeight / 2, count = 70) {
  if (reduced()) count = Math.min(count, 12);
  ensure();
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 4 + Math.random() * 9;
    parts.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 5, r: 4 + Math.random() * 5,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      color: COLORS[(Math.random() * COLORS.length) | 0], shape: Math.floor(Math.random() * 3) as 0 | 1 | 2,
      life: 0, max: 70 + Math.random() * 50, gravity: 0.32,
    });
  }
  start();
}

/** Golden stars that float up from a point: smaller, for a single right answer. */
export function sparkles(x: number, y: number, count = 18) {
  if (reduced()) count = 5;
  ensure();
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const s = 3 + Math.random() * 6;
    parts.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 5 + Math.random() * 6, rot: 0, vr: (Math.random() - 0.5) * 0.2,
      color: Math.random() < 0.7 ? '#ffcf33' : '#fff6c2', shape: 2, life: 0, max: 45 + Math.random() * 25, gravity: 0.15,
    });
  }
  start();
}

/** Confetti raining from the top: the big end-of-round celebration. */
export function rain(count = 160) {
  if (reduced()) count = 20;
  ensure();
  for (let i = 0; i < count; i++) {
    parts.push({
      x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * 0.6, vx: (Math.random() - 0.5) * 3,
      vy: 2 + Math.random() * 3, r: 4 + Math.random() * 5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
      color: COLORS[(Math.random() * COLORS.length) | 0], shape: (Math.floor(Math.random() * 3) as 0 | 1 | 2),
      life: 0, max: 260, gravity: 0.05,
    });
  }
  start();
}

/** Center of an element, for aiming bursts. */
export function centerOf(el: Element | null | undefined): [number, number] {
  if (!el) return [innerWidth / 2, innerHeight / 2];
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}
