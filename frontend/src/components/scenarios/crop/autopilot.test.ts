import { describe, expect, it } from 'vitest';
import { createCropState } from './machine';
import { createRoute } from './route';
import {
  HAZARD_SPEED_SCALE,
  TURN_SPEED_SCALE,
  WAYPOINT_ARRIVAL_RADIUS_METERS,
  advanceWaypoint,
  createAutopilotCommand,
} from './autopilot';

const workingState = () => {
  const state = createCropState();
  state.phase = 'working';
  state.working.mode = 'auto';
  return state;
};

describe('crop autopilot', () => {
  it('tracks route points with proportional heading control', () => {
    const state = workingState();
    const route = createRoute(state.params);
    state.drone.position = { x: -20, z: -12 };
    state.drone.heading = 0;
    const command = createAutopilotCommand(state, route, 1 / 50);
    expect(command.input.forward).not.toBe(0);
    expect(command.input.yaw).not.toBe(0);
    expect(Math.abs(command.input.yaw)).toBeLessThanOrEqual(1);
  });

  it('turns spray off and slows on non-spraying transition legs', () => {
    const state = workingState();
    const route = createRoute(state.params);
    state.drone.position = { x: -21, z: route.waypoints[0].position.z };
    const command = createAutopilotCommand(state, route, 1 / 50);
    expect(command.target?.sprayOnApproach).toBe(false);
    expect(command.sprayOn).toBe(false);
    expect(command.speedScale).toBe(TURN_SPEED_SCALE);
  });

  it('slows to 40% near an obstacle safety circle', () => {
    const state = workingState();
    const route = createRoute(state.params);
    const hazardIndex = route.waypoints.findIndex((point) => point.hazard);
    expect(hazardIndex).toBeGreaterThan(0);
    state.working.waypointIndex = hazardIndex;
    state.drone.position = { x: -8, z: -3 };
    const command = createAutopilotCommand(state, route, 1 / 50);
    expect(command.speedScale).toBe(HAZARD_SPEED_SCALE);
  });

  it('advances inside the exact 1 m arrival radius and snaps to the waypoint', () => {
    const state = workingState();
    const route = createRoute(state.params);
    const target = route.waypoints[0].position;
    const position = { x: target.x + WAYPOINT_ARRIVAL_RADIUS_METERS, z: target.z };
    const result = advanceWaypoint(route, 0, position);
    expect(result.reached).toBe(true);
    expect(result.position).toEqual(target);
    expect(result.waypointIndex).toBe(1);
  });

  it('reports completion after the final waypoint', () => {
    const state = workingState();
    const route = createRoute(state.params);
    const lastIndex = route.waypoints.length - 1;
    const result = advanceWaypoint(route, lastIndex, route.waypoints[lastIndex].position);
    expect(result.complete).toBe(true);
    expect(result.segmentProgress).toBe(1);
  });
});
