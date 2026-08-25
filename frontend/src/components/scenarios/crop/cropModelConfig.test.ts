import { describe, expect, it } from 'vitest';
import {
  CROP_DRONE_MODEL,
  CROP_MOTOR_POSITIONS,
  CROP_ROTOR_DIAGONAL_METERS,
} from './cropModelConfig';

describe('crop drone geometry', () => {
  it('keeps the rotor diagonal near the real 1.5 metre class', () => {
    expect(CROP_ROTOR_DIAGONAL_METERS).toBeGreaterThanOrEqual(1.45);
    expect(CROP_ROTOR_DIAGONAL_METERS).toBeLessThanOrEqual(1.65);
  });

  it('places four motors symmetrically around the body', () => {
    expect(CROP_MOTOR_POSITIONS).toHaveLength(4);
    expect(new Set(CROP_MOTOR_POSITIONS.map(({ x }) => x))).toEqual(
      new Set([-CROP_MOTOR_POSITIONS[0].x, CROP_MOTOR_POSITIONS[0].x])
    );
    expect(new Set(CROP_MOTOR_POSITIONS.map(({ z }) => z))).toEqual(
      new Set([-CROP_MOTOR_POSITIONS[0].z, CROP_MOTOR_POSITIONS[0].z])
    );
  });

  it('keeps the spray boom wider than the rotor span', () => {
    expect(CROP_DRONE_MODEL.boomWidth).toBeGreaterThan(CROP_ROTOR_DIAGONAL_METERS);
  });
});
