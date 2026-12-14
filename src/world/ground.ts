// The shape of Leo's floating island: where the places are, how high the ground is, the stream and the paths.
import * as THREE from 'three';
import { SURPRISES } from './surpriseData';

export type PlaceId = 'sounds' | 'words' | 'stories' | 'den' | 'tent';

export interface Place {
  id: PlaceId;
  name: string;
  /** Center of the place. */
  at: [number, number];
  /** Where Leo stands to go in. */
  door: [number, number];
  icon: string;
  color: string;
}

const S = Math.SQRT1_2;
/**
 * The camera usually looks at the island from the south-east (+x, +z). uv(u, v) gives the world spot that is
 * u to the right and v further away, as seen from there, which makes the layout easy to picture.
 */
export const uv = (u: number, v: number): [number, number] => [(u - v) * S, (-u - v) * S];

/** Leo's reading rock in the middle: its top radius and height. */
export const PLAT_R = 4.4;
export const PLAT_H = 1.3;
/** Where Leo sits and reads. */
export const HOME: [number, number] = uv(0, 0.5);
/** The stream that circles the middle: its radius and half its width. */
export const RING = 8.6;
export const STREAM = 1.35;

function spoke(u: number, v: number, back = 4.2) {
  const at = uv(u, v);
  const d = Math.hypot(...at);
  const door: [number, number] = [(at[0] / d) * (d - back), (at[1] / d) * (d - back)];
  return { at, door };
}

export const PLACES: Place[] = [
  { id: 'stories', name: 'Story Builder', ...spoke(5, 14.5, 4.6), icon: '📖', color: '#2ec4b6' },
  { id: 'words', name: 'Word Builder', ...spoke(-9.5, 12), icon: '🧱', color: '#8f6bff' },
  { id: 'sounds', name: 'Sound Builder', ...spoke(-15.5, 0.5), icon: '👂', color: '#ff7a59' },
  { id: 'den', name: "Leo's Den", ...spoke(14, -5), icon: '🏡', color: '#ffb627' },
  { id: 'tent', name: 'Sticker Tent', ...spoke(-8.5, -12.5), icon: '⭐', color: '#ff5d8f' },
];

export const placeById = (id: PlaceId) => PLACES.find((p) => p.id === id)!;

/** The island's edge, by angle. */
export function islandR(theta: number) {
  return 26.2 + 1.4 * Math.sin(3 * theta + 0.7) + 0.9 * Math.sin(5 * theta + 2.1) + 0.5 * Math.sin(7 * theta);
}

/** How far inside the edge a point is (negative off the island). */
export function shoreDistance(x: number, z: number) {
  return islandR(Math.atan2(z, x)) - Math.hypot(x, z);
}

/** The jungle corner (right), the savanna watchtower (left), and the other little buildings. */
export const JUNGLE = uv(16, 9.5);
export const WATCHTOWER = uv(-17.5, 8);
export const MUSIC_HUT = uv(-17, -7);
export const CRANE = uv(-14, 15);
/** The story campfire, beside the treehouse. */
export const CAMPFIRE = uv(0.5, 14.8);
/** Where Leo's neighbors live: x, z, and which way the door faces (toward the middle). */
export const HUTS: [number, number, number][] = [uv(-2.5, 19.5), uv(7.5, -17)].map(([x, z]) => [x, z, Math.atan2(-x, -z)]);
const BUILT: [number, number, number][] = [
  ...HUTS.map(([x, z]) => [x, z, 3] as [number, number, number]),
  [...MUSIC_HUT, 3],
  [...CRANE, 2.2],
  [...WATCHTOWER, 2.4],
  [...CAMPFIRE, 3.4],
];

/** The stream leaves the ring here and runs off the edge of the island as a waterfall. */
const BR_DIR = (() => {
  const [x, z] = uv(1, 0.28);
  const d = Math.hypot(x, z);
  return [x / d, z / d] as [number, number];
})();
export const BRANCH: [[number, number], [number, number]] = [
  [BR_DIR[0] * RING, BR_DIR[1] * RING],
  [BR_DIR[0] * 34, BR_DIR[1] * 34],
];
/** Where the stream goes over the edge. */
export const OUTFALL = (() => {
  const t = Math.atan2(BR_DIR[1], BR_DIR[0]);
  return { x: BR_DIR[0] * islandR(t), z: BR_DIR[1] * islandR(t), dir: BR_DIR };
})();

/** Little springs at the edge that pour off the island too (just for looks). */
export const SPRINGS: [number, number][] = [uv(-0.72, 0.7), uv(-0.98, -0.28)].map(([x, z]) => {
  const t = Math.atan2(z, x);
  const r = islandR(t) - 1.2;
  return [Math.cos(t) * r, Math.sin(t) * r];
});

/** Things villagers walk around rather than through: the whole middle (rock and stream) and the buildings. */
export const OBSTACLES: [number, number, number][] = [[0, 0, RING + STREAM + 1.2], ...PLACES.map((p) => [p.at[0], p.at[1], 3.4] as [number, number, number]), ...BUILT];

/** The paw-print paths: from the reading rock out over a bridge to each place's door. */
export const PATHS: [number, number][][] = PLACES.map((p) => {
  const d = Math.hypot(...p.door);
  return [[(p.door[0] / d) * PLAT_R, (p.door[1] / d) * PLAT_R], p.door];
});

/** Roughly how far the island's grassy top reaches (used to scatter things; isOpen checks exactly). */
export const WORLD_RADIUS = 25;

/** How far a point is from the middle of the stream (the ring or the branch running to the edge). */
export function streamDistance(x: number, z: number) {
  const ring = Math.abs(Math.hypot(x, z) - RING);
  return Math.min(ring, segDist(x, z, BRANCH[0][0], BRANCH[0][1], BRANCH[1][0], BRANCH[1][1]));
}

function smooth(t: number) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}

const flatSpots: [number, number, number][] = PLACES.map((p) => [p.at[0], p.at[1], 6.5] as [number, number, number]);

/** Gentle rolls of grass, a channel for the stream, and a rounded lip at the edge. */
export function heightAt(x: number, z: number): number {
  let h = (Math.sin(x * 0.21) * Math.cos(z * 0.17) * 0.5 + Math.sin(x * 0.11 + z * 0.15) * 0.4 + 0.45) * 0.75;
  let flat = 0;
  for (const [fx, fz, r] of flatSpots) flat = Math.max(flat, 1 - smooth((Math.hypot(x - fx, z - fz) - r * 0.5) / (r * 0.6)));
  flat = Math.max(flat, 1 - smooth((Math.hypot(x, z) - RING - 2) / 3));
  h = h * (1 - flat * 0.8) + 0.2 * flat;
  const sd = streamDistance(x, z);
  if (sd < STREAM + 0.6) h = h + (-0.75 - h) * smooth((STREAM + 0.6 - sd) / 1.1);
  const edge = shoreDistance(x, z);
  if (edge < 1.4) h -= (1.4 - Math.max(0, edge)) ** 2 * 0.3;
  return h;
}

/** Leo's height as he walks: up onto his rock, and over the bridges. */
export function walkHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  let h = heightAt(x, z);
  if (r < PLAT_R + 1.7) h = Math.max(h, PLAT_H * (1 - smooth((r - PLAT_R + 0.2) / 1.8)));
  if (Math.abs(r - RING) < STREAM + 0.9) {
    const k = Math.cos(((r - RING) / (STREAM + 0.9)) * (Math.PI / 2));
    h = Math.max(h, 0.2 + 0.4 * k);
  }
  return h;
}

/** Distance from (x, z) to the nearest path. */
export function pathDistance(x: number, z: number) {
  let best = Infinity;
  for (const path of PATHS) for (let i = 1; i < path.length; i++) best = Math.min(best, segDist(x, z, path[i - 1][0], path[i - 1][1], path[i][0], path[i][1]));
  return best;
}

/** Points for a villager to walk through to get from a to b without walking through the middle or a building. */
export function route(ax: number, az: number, bx: number, bz: number): [number, number][] {
  const out: [number, number][] = [];
  let cx = ax;
  let cz = az;
  for (let guard = 0; guard < 4; guard++) {
    let hit: [number, number, number] | null = null;
    let hitT = Infinity;
    for (const o of OBSTACLES) {
      if (Math.hypot(bx - o[0], bz - o[1]) < o[2] || Math.hypot(cx - o[0], cz - o[1]) < o[2]) continue;
      const dx = bx - cx;
      const dz = bz - cz;
      const len2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((o[0] - cx) * dx + (o[1] - cz) * dz) / len2));
      if (Math.hypot(cx + t * dx - o[0], cz + t * dz - o[1]) < o[2] && t < hitT) {
        hit = o;
        hitT = t;
      }
    }
    if (!hit) break;
    const dx = bx - cx;
    const dz = bz - cz;
    const len = Math.hypot(dx, dz);
    let nx = -dz / len;
    let nz = dx / len;
    const side = (hit[0] - cx) * nx + (hit[1] - cz) * nz > 0 ? -1 : 1;
    nx *= side;
    nz *= side;
    const wx = hit[0] + nx * (hit[2] + 1.6);
    const wz = hit[1] + nz * (hit[2] + 1.6);
    out.push([wx, wz]);
    cx = wx;
    cz = wz;
  }
  out.push([bx, bz]);
  return out;
}

/** Keep a spot on the island (not off the edge). */
export function clampToIsland(x: number, z: number): [number, number] {
  const sd = shoreDistance(x, z);
  if (sd >= 2.5) return [x, z];
  const r = Math.hypot(x, z) || 1;
  const k = (r + sd - 2.5) / r;
  return [x * k, z * k];
}

export function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

/** The island's grassy top: a round mesh out to the edge, colored grass (golden on the savanna side, deep green
 * on the jungle side), sandy stream banks and a darker lip where the cliffs begin. */
export function makeGround() {
  const rings = 64;
  const segs = 200;
  const pos: number[] = [];
  const col: number[] = [];
  const grass = new THREE.Color('#8fc451');
  const grass2 = new THREE.Color('#b5cf55');
  const savanna = new THREE.Color('#d8c060');
  const jungle = new THREE.Color('#5fa844');
  const path = new THREE.Color('#d9cf8a');
  const sand = new THREE.Color('#f0d9a0');
  const wet = new THREE.Color('#b99a68');
  const lip = new THREE.Color('#6d9a3a');
  const c = new THREE.Color();
  const vert = (ri: number, si: number) => {
    const th = (si / segs) * Math.PI * 2;
    const frac = ri / rings;
    const r = islandR(th) * frac;
    const x = Math.cos(th) * r;
    const z = Math.sin(th) * r;
    const y = heightAt(x, z);
    const n = Math.sin(x * 0.45) * Math.cos(z * 0.38) + Math.sin(x * 1.1 + z * 0.6) * 0.4;
    c.copy(grass).lerp(grass2, Math.max(0, n) * 0.6);
    // u > 0 is the jungle side (right), u < 0 the savanna side (left)
    const u = sideOf(x, z);
    if (u < -4) c.lerp(savanna, Math.min(0.75, (-4 - u) / 9) * (0.7 + 0.3 * Math.sin(x * 0.3 + z * 0.2)));
    if (u > 5) c.lerp(jungle, Math.min(0.7, (u - 5) / 8));
    const pd = pathDistance(x, z);
    if (pd < 1.3) c.lerp(path, (1 - pd / 1.3) * 0.55);
    const sd = streamDistance(x, z);
    if (sd < STREAM + 1.1) c.lerp(sand, Math.min(1, (STREAM + 1.1 - sd) / 0.8));
    if (sd < STREAM) c.lerp(wet, 0.8);
    const edge = shoreDistance(x, z);
    if (edge < 1.2) c.lerp(lip, (1.2 - edge) / 1.2);
    return [x, y, z, c.r, c.g, c.b];
  };
  for (let ri = 0; ri < rings; ri++) {
    for (let si = 0; si < segs; si++) {
      const a = vert(ri, si);
      const b = vert(ri + 1, si);
      const cc = vert(ri + 1, si + 1);
      const d = vert(ri, si + 1);
      for (const v of ri === 0 ? [a, cc, b] : [a, cc, b, a, d, cc]) {
        pos.push(v[0], v[1], v[2]);
        col.push(v[3], v[4], v[5]);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** A small, fixed pseudo-random sequence, so the trees and rocks land in the same places every time. */
export function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** True if a spot is clear of places, paths, the stream and the edge (for scattering trees, rocks and grass). */
export function isOpen(x: number, z: number, margin = 2.2) {
  if (shoreDistance(x, z) < 1.4 + margin * 0.5) return false;
  if (Math.hypot(x, z) < RING + STREAM + 0.6 + margin * 0.4) return false;
  if (streamDistance(x, z) < STREAM + 0.5 + margin * 0.4) return false;
  if (pathDistance(x, z) < margin) return false;
  for (const s of SURPRISES) if (Math.hypot(x - s.at[0], z - s.at[1]) < 3 + margin * 0.5) return false;
  for (const p of PLACES) if (Math.hypot(x - p.at[0], z - p.at[1]) < (p.id === 'den' ? 8.5 : 5.5) + margin) return false;
  if (Math.hypot(x - JUNGLE[0], z - JUNGLE[1]) < 6.5) return false; // the jungle corner has its own trees
  for (const [sx, sz] of SPRINGS) if (Math.hypot(x - sx, z - sz) < 4) return false;
  for (const [bx, bz, r] of BUILT) if (Math.hypot(x - bx, z - bz) < r + margin) return false;
  return true;
}

/** Which side of the island a spot is on, as seen from the usual view: < 0 savanna (left), > 0 jungle (right). */
export function sideOf(x: number, z: number) {
  return (x - z) * S;
}
