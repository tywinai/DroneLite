import type { FlightControlInput } from './simulation';

export interface JoystickVector {
  x: number;
  y: number;
}

export interface JoystickBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const JOYSTICK_TRAVEL_RATIO = 0.38;

export function clampJoystickAxis(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-1, Math.min(1, value));
}

export function pointerToJoystickVector(
  clientX: number,
  clientY: number,
  bounds: JoystickBounds
): JoystickVector {
  const travel = Math.min(bounds.width, bounds.height) * JOYSTICK_TRAVEL_RATIO;
  if (travel <= 0) return { x: 0, y: 0 };
  const centerX = bounds.left + bounds.width / 2;
  const centerY = bounds.top + bounds.height / 2;
  return {
    x: clampJoystickAxis((clientX - centerX) / travel),
    y: clampJoystickAxis((clientY - centerY) / travel),
  };
}

export function leftStickPatch(
  vector: JoystickVector
): Pick<FlightControlInput, 'throttle' | 'yaw'> {
  return {
    throttle: (1 - clampJoystickAxis(vector.y)) / 2,
    yaw: clampJoystickAxis(vector.x),
  };
}

export function rightStickPatch(
  vector: JoystickVector
): Pick<FlightControlInput, 'roll' | 'pitch'> {
  return {
    roll: clampJoystickAxis(vector.x),
    pitch: clampJoystickAxis(vector.y),
  };
}

export function leftStickPosition(input: FlightControlInput): JoystickVector {
  return {
    x: clampJoystickAxis(input.yaw),
    y: clampJoystickAxis(1 - input.throttle * 2),
  };
}

export function rightStickPosition(input: FlightControlInput): JoystickVector {
  return {
    x: clampJoystickAxis(input.roll),
    y: clampJoystickAxis(input.pitch),
  };
}
