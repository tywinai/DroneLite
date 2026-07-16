import { describe, expect, it } from 'vitest';
import type { FlightTrainingContent } from './model';
import { calculateTrainingScore, createInitialFlightState, mixMotorOutputs, stepFlight } from './simulation';

const content: FlightTrainingContent = {
  version: '2026.07.1',
  profile: { id: 'basic-quad-x-hover', title: '基础训练', estimatedMinutes: 12, recommendedMode: 'altitude-hold' },
  initialState: { battery: 92, position: [0, 0, 0], yawDegrees: 0 },
  physics: { gravity: 9.81, hoverThrottle: 0.5, maxVerticalAcceleration: 7.5, maxHorizontalAcceleration: 5.2, linearDrag: 0.72, maxTiltDegrees: 28, maxYawRateDegrees: 100 },
  training: { targetAltitude: 2, altitudeTolerance: 0.3, hoverDurationSeconds: 8, hoverRadius: 1.2, targetYawDegrees: 90, landingRadius: 0.75, maxLandingSpeed: 1.2 },
};

describe('flight simulation core', () => {
  it('uses continuous acceleration instead of writing altitude directly', () => {
    let state = { ...createInitialFlightState(content), armed: true };
    state = stepFlight(state, { throttle: 0.75, roll: 0, pitch: 0, yaw: 0 }, content, 'attitude', 1 / 60);
    expect(state.velocity[1]).toBeGreaterThan(0);
    expect(state.position[1]).toBeGreaterThan(0);
    expect(state.position[1]).toBeLessThan(0.1);
  });

  it('produces deterministic fixed-step flight and horizontal response', () => {
    const run = () => {
      let state = { ...createInitialFlightState(content), armed: true };
      for (let index = 0; index < 180; index += 1) {
        state = stepFlight(state, { throttle: 0.62, roll: 0.3, pitch: -0.2, yaw: 0.1 }, content, 'attitude', 1 / 60);
      }
      return state;
    };
    expect(run()).toEqual(run());
    expect(Math.hypot(run().position[0], run().position[2])).toBeGreaterThan(0.2);
  });

  it('mixes Quad X motor outputs and keeps them bounded', () => {
    const motors = mixMotorOutputs({ throttle: 0.5, roll: 1, pitch: 0, yaw: 0 });
    expect(motors).toHaveLength(4);
    expect(Math.max(...motors)).toBeGreaterThan(Math.min(...motors));
    expect(motors.every((value) => value >= 0 && value <= 1)).toBe(true);
  });

  it('does not create a score for an unfinished session', () => {
    expect(calculateTrainingScore({ altitudeErrorIntegral: 0, airborneSeconds: 0, maxHorizontalDrift: 0, maxTiltDegrees: 0, controlVariation: 0, boundaryViolations: 0, outsideBoundary: false, landingError: 0, landingSpeed: 0, completedSeconds: 0, lastInput: { throttle: 0, roll: 0, pitch: 0, yaw: 0 } }, content, false)).toBe(0);
  });
});
