import type { ScenarioInput, Vector2 } from '../model';
import { neutralScenarioInput } from '../model';
import { worldDirectionToInput } from '../shared/kinematics';
import { clamp } from '../shared/vector';
import type { CropRoute, CropWaypoint } from './route';
import { isNearHazard } from './route';
import type { CropState } from './state';

export const WAYPOINT_ARRIVAL_RADIUS_METERS = 1;
export const HAZARD_SPEED_SCALE = 0.4;
export const TURN_SPEED_SCALE = 0.65;
export const HEADING_PROPORTIONAL_GAIN = 1.35;

export interface AutopilotCommand {
  input: ScenarioInput;
  waypointIndex: number;
  segmentProgress: number;
  speedScale: number;
  sprayOn: boolean;
  complete: boolean;
  target?: CropWaypoint;
}

const distance = (from: Vector2, to: Vector2) => Math.hypot(to.x - from.x, to.z - from.z);

const wrapAngle = (angle: number) => {
  let wrapped = angle;
  while (wrapped > Math.PI) wrapped -= Math.PI * 2;
  while (wrapped < -Math.PI) wrapped += Math.PI * 2;
  return wrapped;
};

export const headingToTarget = (from: Vector2, target: Vector2) =>
  Math.atan2(target.x - from.x, -(target.z - from.z));

export function segmentProgress(
  route: CropRoute,
  waypointIndex: number,
  position: Vector2
): number {
  const target = route.waypoints[waypointIndex];
  const start = route.waypoints[waypointIndex - 1];
  if (!target || !start) return 0;
  const dx = target.position.x - start.position.x;
  const dz = target.position.z - start.position.z;
  const lengthSquared = dx * dx + dz * dz;
  if (lengthSquared === 0) return 1;
  const projected =
    ((position.x - start.position.x) * dx + (position.z - start.position.z) * dz) / lengthSquared;
  return clamp(projected, 0, 1);
}

function resolveCoincidentWaypoints(
  route: CropRoute,
  requestedIndex: number,
  position: Vector2
): number {
  let index = requestedIndex;
  while (
    index < route.waypoints.length &&
    distance(position, route.waypoints[index].position) < 1e-6
  ) {
    index += 1;
  }
  return index;
}

/**
 * 纯自动驾驶控制器。只输出与手动操纵同构的 ScenarioInput，
 * 航点推进由引擎在积分后调用 advanceWaypoint，避免 1 m 到达半径截短喷洒航段。
 */
export function createAutopilotCommand(
  state: CropState,
  route: CropRoute,
  _deltaSeconds: number
): AutopilotCommand {
  if (state.phase !== 'working' || state.working.mode !== 'auto') {
    return {
      input: neutralScenarioInput,
      waypointIndex: state.working.waypointIndex,
      segmentProgress: state.working.segmentProgress,
      speedScale: 0,
      sprayOn: false,
      complete: false,
    };
  }

  const waypointIndex = resolveCoincidentWaypoints(
    route,
    state.working.waypointIndex,
    state.drone.position
  );
  const target = route.waypoints[waypointIndex];
  if (!target) {
    return {
      input: neutralScenarioInput,
      waypointIndex,
      segmentProgress: 1,
      speedScale: 0,
      sprayOn: false,
      complete: true,
    };
  }

  const dx = target.position.x - state.drone.position.x;
  const dz = target.position.z - state.drone.position.z;
  const remaining = Math.hypot(dx, dz);
  const direction = remaining > 0 ? { x: dx / remaining, z: dz / remaining } : { x: 0, z: 0 };
  const movement = worldDirectionToInput(state.drone.heading, direction);
  const headingError = wrapAngle(
    headingToTarget(state.drone.position, target.position) - state.drone.heading
  );
  const hazard = target.hazard || isNearHazard(state.drone.position);
  const turn = !target.sprayOnApproach;

  return {
    input: {
      ...movement,
      yaw: clamp(headingError * HEADING_PROPORTIONAL_GAIN, -1, 1),
    },
    waypointIndex,
    segmentProgress: segmentProgress(route, waypointIndex, state.drone.position),
    speedScale: hazard ? HAZARD_SPEED_SCALE : turn ? TURN_SPEED_SCALE : 1,
    sprayOn: target.sprayOnApproach,
    complete: false,
    target,
  };
}

export interface WaypointAdvance {
  position: Vector2;
  waypointIndex: number;
  segmentProgress: number;
  reached: boolean;
  complete: boolean;
}

/** 航点到达半径固定 1 m；抵达时吸附到精确航点，避免喷洒航段被半径截短。 */
export function advanceWaypoint(
  route: CropRoute,
  waypointIndex: number,
  position: Vector2,
  arrivalRadius = WAYPOINT_ARRIVAL_RADIUS_METERS
): WaypointAdvance {
  const target = route.waypoints[waypointIndex];
  if (!target || distance(position, target.position) > arrivalRadius) {
    return {
      position,
      waypointIndex,
      segmentProgress: segmentProgress(route, waypointIndex, position),
      reached: false,
      complete: !target,
    };
  }

  const nextIndex = waypointIndex + 1;
  return {
    position: { ...target.position },
    waypointIndex: nextIndex,
    segmentProgress: nextIndex >= route.waypoints.length ? 1 : 0,
    reached: true,
    complete: nextIndex >= route.waypoints.length,
  };
}
