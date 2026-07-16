import type { Vector3Tuple } from '../model';

export const flightModelCalibration = {
  rotorStations: [
    [0.82, 0.28, -0.78],
    [-0.82, 0.28, 0.78],
    [-0.82, 0.28, -0.78],
    [0.82, 0.28, 0.78],
  ] as Vector3Tuple[],
  bodyColor: '#e8edf0',
  rotorColor: '#20262b',
  motorColor: '#7a858d',
  noseColor: '#d9423a',
} as const;

export function rotorAngularSpeed(output: number, armed: boolean): number {
  if (!armed) return 0;
  return 18 + Math.max(0, Math.min(1, output)) * 42;
}

export function rotorDiscOpacity(output: number, armed: boolean): number {
  if (!armed) return 0;
  return 0.08 + Math.max(0, Math.min(1, output)) * 0.16;
}
