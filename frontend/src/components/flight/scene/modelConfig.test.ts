import { describe, expect, it } from 'vitest';
import { flightModelCalibration, getFlightModelWorldSize, rotorAngularSpeed, rotorDiscOpacity } from './modelConfig';

describe('flight model configuration', () => {
  it('keeps four symmetric teaching rotor stations', () => {
    expect(flightModelCalibration.rotorStations).toHaveLength(4);
    expect(new Set(flightModelCalibration.rotorStations.map(([x]) => Math.sign(x)))).toEqual(new Set([-1, 1]));
    expect(new Set(flightModelCalibration.rotorStations.map(([, , z]) => Math.sign(z)))).toEqual(new Set([-1, 1]));
  });

  it('keeps animated rotors aligned with the authored motor centers', () => {
    expect(flightModelCalibration.rotorStations).toEqual([
      [0.314, 0.1365, -0.354],
      [-0.384, 0.1765, 0.354],
      [-0.314, 0.1365, -0.354],
      [0.384, 0.1765, 0.354],
    ]);
  });

  it('maps the centimeter-authored OBJ to a realistic meter-scale footprint', () => {
    const [width, height, depth] = getFlightModelWorldSize();
    expect(width).toBeCloseTo(1.035, 3);
    expect(depth).toBeCloseTo(0.988, 3);
    expect(height).toBeCloseTo(0.187, 3);
    expect(flightModelCalibration.sourceRotation[0]).toBeCloseTo(-Math.PI / 2);
  });

  it('clamps visual rotor feedback without spinning while disarmed', () => {
    expect(rotorAngularSpeed(1, false)).toBe(0);
    expect(rotorAngularSpeed(2, true)).toBe(60);
    expect(rotorDiscOpacity(-1, true)).toBeCloseTo(0.08);
  });
});
