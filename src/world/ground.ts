// The shape of Leo's savanna: where the places are, how high the ground is, and the paths between them.
import * as THREE from 'three';
import { SURPRISES } from './surpriseData';

export type PlaceId = 'sounds' | 'words' | 'stories' | 'den';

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

// Lion Village sits on an island. The camera looks from the south-east (+x, +z), so "back" is toward -x, -z:
// tall things (the Story Tree, the jungle) go at the back, low things (the pond) at the front.
export const PLACES: Place[] = [
  { id: 'sounds', name: 'Sound Pond', at: [-6, 12], door: [-1.4, 8.4], icon: '👂', color: '#ff7a59' },
  { id: 'words', name: 'Word Workshop', at: [12, -6], door: [8.6, -1.6], icon: '🧱', color: '#8f6bff' },
  { id: 'stories', name: 'Story Tree', at: [-10, -10], door: [-5.6, -5.6], icon: '📖', color: '#2ec4b6' },
  { id: 'den', name: "Leo's Den", at: [0, 0], door: [3, 3], icon: '🏡', color: '#ffb627' },
];

/** The jungle corner, at the back right. */
export const JUNGLE: [number, number] = [8, -16];

/** Where Leo starts, in front of his den. */
export const START: [number, number] = [4.6, 4.6];

/** Where Leo's neighbors live: x, z, and which way the door faces (toward the village). */
export const HUTS: [number, number, number][] = [[-19, 6], [21, -3], [-6.5, -21]].map(([x, z]) => [x, z, Math.atan2(START[0] - x, START[1] - z)]);
/** The music hut by the pond and the workshop crane. */
export const MUSIC_HUT: [number, number] = [-10.2, 6.8];
export const CRANE: [number, number] = [15.6, -10.4];
const BUILT: [number, number, number][] = [...HUTS.map(([x, z]) => [x, z, 3] as [number, number, number]), [...MUSIC_HUT, 3], [...CRANE, 2]];

/** Things Leo walks around rather than through. */
export const OBSTACLES: [number, number, number][] = [
  [-0.4, -0.4, 3.8], // the den
  [-6.6, 12.6, 5.6], // the pond
  [12.8, -6.8, 3.4], // the workshop
  [-13.1, -13.1, 2.8], // the Story Tree's trunk
  [-10, -10, 2], // the campfire
];

/** The sandy paths, as lines through these points. */
export const PATHS: [number, number][][] = [
  [START, [-1.4, 8.4]],
  [START, [8.6, -1.6]],
  [START, [5, -4.4], [-1.5, -7.5], [-5.6, -5.6]],
  [[8.6, -1.6], [10, -9], [8, -15]],
];

export const placeById = (id: PlaceId) => PLACES.find((p) => p.id === id)!;

/** Roughly how far the island's grassy middle reaches (used to scatter things; isOpen checks exactly). */
export const WORLD_RADIUS = 23;

/** The island's edge, by angle: a wavy coastline. */
export function islandR(theta: number) {
  return 24.5 + 2 * Math.sin(3 * theta + 0.7) + 1.3 * Math.sin(5 * theta + 2.1) + 0.8 * Math.sin(7 * theta);
}

/** How far inside the coastline a point is (negative out at sea). */
export function shoreDistance(x: number, z: number) {
  return islandR(Math.atan2(z, x)) - Math.hypot(x, z);
}

const flatSpots: [number, number, number][] = [...PLACES.map((p) => [p.at[0], p.at[1], 7] as [number, number, number]), [START[0], START[1], 5]];

function smooth(t: number) {
  return t * t * (3 - 2 * t);
}

/** Gentle hills in the middle, a sandy beach sloping down to the sea at the edge. */
export function heightAt(x: number, z: number): number {
  let h = (Math.sin(x * 0.23) * Math.cos(z * 0.19) * 0.55 + Math.sin(x * 0.11 + z * 0.15) * 0.45 + 0.35) * 0.9;
  let flat = 0;
  for (const [fx, fz, r] of flatSpots) {
    const d = Math.hypot(x - fx, z - fz);
    flat = Math.max(flat, 1 - smooth(Math.min(1, Math.max(0, (d - r * 0.55) / (r * 0.6)))));
  }
  h = h * (1 - flat * 0.85) + 0.15 * flat;
  const sd = shoreDistance(x, z);
  if (sd < 3.2) {
    // the beach: slope from the grass down to just under the water
    const t = smooth(Math.max(0, Math.min(1, sd / 3.2)));
    h = h * t + -0.35 * (1 - t);
  }
  if (sd < 0) h = -0.35 + sd * 0.9; // the sea floor drops away
  return h;
}

/** Distance from (x, z) to the nearest path. */
export function pathDistance(x: number, z: number) {
  let best = Infinity;
  for (const path of PATHS) for (let i = 1; i < path.length; i++) best = Math.min(best, segDist(x, z, path[i - 1][0], path[i - 1][1], path[i][0], path[i][1]));
  return best;
}

/** Points for Leo to walk through to get from a to b without going through the den, pond, workshop or tree. */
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

/** Keep a walk target on the island (not out at sea). */
export function clampToIsland(x: number, z: number): [number, number] {
  const sd = shoreDistance(x, z);
  if (sd >= 2.5) return [x, z];
  const r = Math.hypot(x, z) || 1;
  const k = (r + sd - 2.5) / r;
  return [x * k, z * k];
}

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

/** The island's ground: a round mesh out to just past the coastline, colored grass, darker patches, paths and beach. */
export function makeGround() {
  const rings = 56;
  const segs = 180;
  const pos: number[] = [];
  const col: number[] = [];
  const grass = new THREE.Color('#9cc45a');
  const grass2 = new THREE.Color('#c8c25c');
  const dry = new THREE.Color('#e2c46a');
  const path = new THREE.Color('#f2dca6');
  const sand = new THREE.Color('#f7e3b0');
  const wet = new THREE.Color('#d9c08a');
  const c = new THREE.Color();
  const vert = (ri: number, si: number) => {
    const th = (si / segs) * Math.PI * 2;
    const frac = (ri / rings) * 1.12;
    const r = islandR(th) * frac;
    const x = Math.cos(th) * r;
    const z = Math.sin(th) * r;
    const y = heightAt(x, z);
    const sd = shoreDistance(x, z);
    const n = Math.sin(x * 0.45) * Math.cos(z * 0.38) + Math.sin(x * 1.1 + z * 0.6) * 0.4;
    c.copy(grass).lerp(grass2, Math.max(0, n) * 0.7);
    if (Math.sin(x * 0.13 - z * 0.1) > 0.45) c.lerp(dry, 0.55);
    const pd = pathDistance(x, z);
    if (pd < 1.5) c.lerp(path, 1 - pd / 1.5);
    if (sd < 3.4) c.lerp(sand, Math.min(1, (3.4 - sd) / 1.4));
    if (sd < 0.6) c.lerp(wet, Math.min(1, (0.6 - sd) / 1.2));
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

/** True if a spot is clear of places, paths and the beach (for scattering trees, rocks and grass). */
export function isOpen(x: number, z: number, margin = 2.2) {
  if (shoreDistance(x, z) < 3.6 + margin * 0.3) return false;
  if (pathDistance(x, z) < margin) return false;
  // Keep the front of the island clear, so nothing tall stands between the camera and the village.
  if (Math.hypot(x - START[0], z - START[1]) < 5) return false;
  for (const s of SURPRISES) if (Math.hypot(x - s.at[0], z - s.at[1]) < 3 + margin * 0.5) return false;
  for (const p of PLACES) if (Math.hypot(x - p.at[0], z - p.at[1]) < 6.5 + margin) return false;
  if (Math.hypot(x - JUNGLE[0], z - JUNGLE[1]) < 7) return false; // the jungle corner has its own trees
  for (const [bx, bz, r] of BUILT) if (Math.hypot(x - bx, z - bz) < r + margin) return false;
  return true;
}
