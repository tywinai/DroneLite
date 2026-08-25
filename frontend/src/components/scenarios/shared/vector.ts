import type { Vector2 } from '../model';

export const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

export const length = (vector: Vector2) => Math.hypot(vector.x, vector.z);

export function addVectors(left: Vector2, right: Vector2): Vector2 {
  return { x: left.x + right.x, z: left.z + right.z };
}

export function scaleVector(vector: Vector2, scale: number): Vector2 {
  return { x: vector.x * scale, z: vector.z * scale };
}

export function toward(from: Vector2, target: Vector2): Vector2 {
  const delta = { x: target.x - from.x, z: target.z - from.z };
  const size = length(delta);
  return size === 0 ? { x: 0, z: 0 } : scaleVector(delta, 1 / size);
}
