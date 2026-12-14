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

export const PLACES: Place[] = [
  { id: 'sounds', name: 'Watering Hole', at: [-18, 4], door: [-12.4, 6.2], icon: '👂', color: '#ff7a59' },
  { id: 'words', name: 'Jungle Workshop', at: [18, 3], door: [12.6, 6], icon: '🧱', color: '#8f6bff' },
  { id: 'stories', name: 'Campfire', at: [0, -22], door: [0, -17.4], icon: '📖', color: '#2ec4b6' },
  { id: 'den', name: "Leo's Den", at: [0, -3], door: [0, 2.2], icon: '🏡', color: '#ffb627' },
];

/** Where Leo starts, in front of his den. */
export const START: [number, number] = [0, 6];

/** Things Leo walks around rather than through. */
export const OBSTACLES: [number, number, number][] = [
  [0, -3.6, 4.4], // the den
  [-18, 4, 5.6], // the pond
  [18.6, 2.4, 3.6], // the workshop
  [0, -22, 2.2], // the fire
];

/** The sandy paths, as lines through these points. */
export const PATHS: [number, number][][] = [
  [START, [-12.4, 6.2]],
  [START, [12.6, 6]],
  [START, [6.2, 1], [6.2, -9], [0, -17.4]],
];

export const placeById = (id: PlaceId) => PLACES.find((p) => p.id === id)!;

export const WORLD_RADIUS = 36;

const flatSpots: [number, number, number][] = PLACES.map((p) => [p.at[0], p.at[1], 8]);

function smooth(t: number) {
  return t * t * (3 - 2 * t);
}

/** Gentle rolling hills, flattened around each place and near the middle where Leo walks. */
export function heightAt(x: number, z: number): number {
  let h = Math.sin(x * 0.17) * Math.cos(z * 0.13) * 0.9 + Math.sin(x * 0.07 + z * 0.11) * 0.8 + Math.cos(z * 0.21 - x * 0.05) * 0.35;
  let flat = 0;
  for (const [fx, fz, r] of flatSpots) {
    const d = Math.hypot(x - fx, z - fz);
    flat = Math.max(flat, 1 - smooth(Math.min(1, Math.max(0, (d - r * 0.55) / (r * 0.6)))));
  }
  const dc = Math.hypot(x, z);
  flat = Math.max(flat, 1 - smooth(Math.min(1, Math.max(0, (Math.hypot(x - START[0], z - START[1]) - 9) / 8))));
  h *= 1 - flat * 0.92;
  // The land rises toward the edge, like a bowl of hills.
  const edge = Math.max(0, dc - WORLD_RADIUS + 6);
  h += edge * edge * 0.06;
  return h;
}

/** Distance from (x, z) to the nearest path (the paths join the den to each place). */
export function pathDistance(x: number, z: number) {
  let best = Infinity;
  for (const path of PATHS) for (let i = 1; i < path.length; i++) best = Math.min(best, segDist(x, z, path[i - 1][0], path[i - 1][1], path[i][0], path[i][1]));
  return best;
}

/** Points for Leo to walk through to get from a to b without going through the den, pond, workshop or fire. */
export function route(ax: number, az: number, bx: number, bz: number): [number, number][] {
  const out: [number, number][] = [];
  let cx = ax;
  let cz = az;
  for (let guard = 0; guard < 4; guard++) {
    let hit: [number, number, number] | null = null;
    let hitT = Infinity;
    for (const o of OBSTACLES) {
      // Ignore an obstacle if the walk starts or ends inside it (going to the door of a place).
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
    // Step around the obstacle on the side nearer the straight line.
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

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

/** A low-poly ground mesh with colors: golden grass, darker patches, sandy paths. */
export function makeGround() {
  const size = 200;
  const seg = 120;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors: number[] = [];
  const grass = new THREE.Color('#e3b85a');
  const grass2 = new THREE.Color('#c9a043');
  const green = new THREE.Color('#a9b552');
  const sand = new THREE.Color('#f3d9a0');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, heightAt(x, z));
    const n = Math.sin(x * 0.5) * Math.cos(z * 0.43) + Math.sin(x * 1.3 + z * 0.7) * 0.4;
    c.copy(grass).lerp(grass2, Math.max(0, n) * 0.6);
    if (Math.sin(x * 0.11 - z * 0.09) > 0.55) c.lerp(green, 0.45);
    const pd = pathDistance(x, z);
    if (pd < 1.7) c.lerp(sand, 1 - pd / 1.7);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** A small, fixed pseudo-random sequence, so the trees and rocks land in the same places every time. */
export function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** True if a spot is clear of places and paths (for scattering trees and rocks). */
export function isOpen(x: number, z: number, margin = 2.2) {
  if (pathDistance(x, z) < margin) return false;
  // Keep the view clear: nothing tall between the camera and the start.
  if (Math.hypot(x - START[0], z - START[1]) < 8 || (z > START[1] && Math.abs(x) < 13)) return false;
  for (const s of SURPRISES) if (Math.hypot(x - s.at[0], z - s.at[1]) < 3 + margin * 0.5) return false;
  for (const p of PLACES) if (Math.hypot(x - p.at[0], z - p.at[1]) < 7 + margin) return false;
  return Math.hypot(x, z) < WORLD_RADIUS;
}
