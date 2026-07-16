import { describe, expect, it } from 'vitest';
import { flightModelCalibration, rotorAngularSpeed, rotorDiscOpacity } from './modelConfig';

describe('flight model configuration', () => {
  it('keeps four symmetric teaching rotor stations', () => {
    expect(flightModelCalibration.rotorStations).toHaveLength(4);
    expect(new Set(flightModelCalibration.rotorStations.map(([x]) => Math.sign(x)))).toEqual(new Set([-1, 1]));
    expect(new Set(flightModelCalibration.rotorStations.map(([, , z]) => Math.sign(z)))).toEqual(new Set([-1, 1]));
  });

  it('clamps visual rotor feedback without spinning while disarmed', () => {
    expect(rotorAngularSpeed(1, false)).toBe(0);
    expect(rotorAngularSpeed(2, true)).toBe(60);
    expect(rotorDiscOpacity(-1, true)).toBeCloseTo(0.08);
  });
});
