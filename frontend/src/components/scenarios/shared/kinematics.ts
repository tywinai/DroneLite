import type { ScenarioDroneState, ScenarioInput, Vector2 } from '../model';
import { clamp } from './vector';

export interface PlanarBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export const YAW_RATE_RADIANS_PER_SECOND = 2.2;

export function normalizeInput(input: ScenarioInput): ScenarioInput {
  const magnitude = Math.hypot(input.forward, input.strafe);
  const scale = magnitude > 1 ? 1 / magnitude : 1;
  return {
    forward: clamp(input.forward * scale, -1, 1),
    strafe: clamp(input.strafe * scale, -1, 1),
    yaw: clamp(input.yaw, -1, 1),
  };
}

export function moveDrone(
  drone: ScenarioDroneState,
  input: ScenarioInput,
  deltaSeconds: number,
  speed: number,
  bounds: PlanarBounds
): ScenarioDroneState {
  const normalized = normalizeInput(input);
  const sin = Math.sin(drone.heading);
  const cos = Math.cos(drone.heading);
  const worldX = normalized.strafe * cos + normalized.forward * sin;
  const worldZ = normalized.strafe * sin - normalized.forward * cos;
  const velocity = { x: worldX * speed, z: worldZ * speed };
  return {
    position: {
      x: clamp(drone.position.x + velocity.x * deltaSeconds, bounds.minX, bounds.maxX),
      z: clamp(drone.position.z + velocity.z * deltaSeconds, bounds.minZ, bounds.maxZ),
    },
    heading: drone.heading + normalized.yaw * YAW_RATE_RADIANS_PER_SECOND * deltaSeconds,
    velocity,
  };
}

export function initialDrone(position: Vector2, heading = 0): ScenarioDroneState {
  return { position, heading, velocity: { x: 0, z: 0 } };
}

export function worldDirectionToInput(heading: number, direction: Vector2): ScenarioInput {
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  return {
    forward: direction.x * sin - direction.z * cos,
    strafe: direction.x * cos + direction.z * sin,
    yaw: 0,
  };
}
