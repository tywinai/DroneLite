import type { Vector2 } from '../model';
import { nearestObstacle } from './field';
import { FIELD, OBSTACLES, lineSpacing, type CropParams } from './params';

export type WaypointKind = 'entry' | 'exit' | 'turn';

export interface CropWaypoint {
  index: number;
  position: Vector2;
  kind: WaypointKind;
  passIndex: number;
  /** 从上一航点飞向本航点的过程中是否喷洒。转弯与入场段不喷。 */
  sprayOnApproach: boolean;
  /** 该航段是否穿过障碍安全圈，控制器据此降速并提示。 */
  hazard: boolean;
}

export interface CropRoute {
  waypoints: CropWaypoint[];
  passCount: number;
  spacing: number;
  /** 喷洒航段总长度，用于校核理论用药量。 */
  sprayDistanceMeters: number;
}

const distanceToSegment = (point: Vector2, from: Vector2, to: Vector2) => {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const lengthSquared = dx * dx + dz * dz;
  if (lengthSquared === 0) return Math.hypot(point.x - from.x, point.z - from.z);
  const t = Math.max(
    0,
    Math.min(1, ((point.x - from.x) * dx + (point.z - from.z) * dz) / lengthSquared)
  );
  return Math.hypot(from.x + t * dx - point.x, from.z + t * dz - point.z);
};

const segmentCrossesObstacle = (from: Vector2, to: Vector2) =>
  OBSTACLES.some((obstacle) => distanceToSegment(obstacle, from, to) <= obstacle.radius);

/**
 * 蛇形往复航带：沿 X 长边飞行，航带间距 = 喷幅 ×（1 − 重叠率）。
 * 每条航带由 entry / exit 两点构成，航带之间插入 turn 过渡点（关喷）。
 */
export function createRoute(params: CropParams): CropRoute {
  const spacing = lineSpacing(params);
  const depth = FIELD.maxZ - FIELD.minZ;
  const passCount = Math.ceil(depth / spacing);
  const waypoints: CropWaypoint[] = [];
  let sprayDistanceMeters = 0;

  const push = (
    position: Vector2,
    kind: WaypointKind,
    passIndex: number,
    sprayOnApproach: boolean
  ) => {
    const previous = waypoints[waypoints.length - 1];
    const hazard = previous ? segmentCrossesObstacle(previous.position, position) : false;
    if (sprayOnApproach && previous) {
      sprayDistanceMeters += Math.hypot(
        position.x - previous.position.x,
        position.z - previous.position.z
      );
    }
    waypoints.push({
      index: waypoints.length,
      position,
      kind,
      passIndex,
      sprayOnApproach,
      hazard,
    });
  };

  for (let pass = 0; pass < passCount; pass += 1) {
    const z = Math.min(FIELD.minZ + spacing / 2 + pass * spacing, FIELD.maxZ - spacing / 2);
    const leftToRight = pass % 2 === 0;
    const startX = leftToRight ? FIELD.minX : FIELD.maxX;
    const endX = leftToRight ? FIELD.maxX : FIELD.minX;
    push({ x: startX, z }, 'entry', pass, false);
    push({ x: endX, z }, 'exit', pass, true);
    if (pass < passCount - 1) {
      const nextZ = Math.min(
        FIELD.minZ + spacing / 2 + (pass + 1) * spacing,
        FIELD.maxZ - spacing / 2
      );
      push({ x: endX, z: nextZ }, 'turn', pass, false);
    }
  }

  return { waypoints, passCount, spacing, sprayDistanceMeters };
}

export const hazardWaypointCount = (route: CropRoute) =>
  route.waypoints.filter((waypoint) => waypoint.hazard).length;

export const isNearHazard = (position: Vector2) => {
  const nearest = nearestObstacle(position);
  return Boolean(nearest && nearest.distance <= (OBSTACLES[nearest.index]?.radius ?? 0) + 1.5);
};
