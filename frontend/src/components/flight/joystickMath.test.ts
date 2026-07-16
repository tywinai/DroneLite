import { describe, expect, it } from 'vitest';
import {
  clampJoystickAxis,
  leftStickPatch,
  leftStickPosition,
  pointerToJoystickVector,
  rightStickPatch,
  rightStickPosition,
} from './joystickMath';

describe('joystick math', () => {
  it('normalizes pointer coordinates against the shortest track dimension', () => {
    const bounds = { left: 10, top: 20, width: 200, height: 100 };
    expect(pointerToJoystickVector(110, 70, bounds)).toEqual({ x: 0, y: 0 });
    expect(pointerToJoystickVector(148, 32, bounds)).toEqual({ x: 1, y: -1 });
    expect(pointerToJoystickVector(-100, 300, bounds)).toEqual({ x: -1, y: 1 });
    expect(pointerToJoystickVector(10, 20, { ...bounds, width: 0 })).toEqual({ x: 0, y: 0 });
  });

  it('maps the left stick to held throttle and centered yaw', () => {
    expect(leftStickPatch({ x: 0.5, y: -1 })).toEqual({ throttle: 1, yaw: 0.5 });
    expect(leftStickPatch({ x: -2, y: 2 })).toEqual({ throttle: 0, yaw: -1 });
    expect(leftStickPosition({ throttle: 0.25, yaw: -0.4, roll: 0, pitch: 0 })).toEqual({
      x: -0.4,
      y: 0.5,
    });
  });

  it('maps the right stick directly to roll and pitch', () => {
    expect(rightStickPatch({ x: 0.75, y: -0.5 })).toEqual({ roll: 0.75, pitch: -0.5 });
    expect(rightStickPosition({ throttle: 0, yaw: 0, roll: -0.25, pitch: 0.8 })).toEqual({
      x: -0.25,
      y: 0.8,
    });
    expect(clampJoystickAxis(Number.NaN)).toBe(0);
  });
});
