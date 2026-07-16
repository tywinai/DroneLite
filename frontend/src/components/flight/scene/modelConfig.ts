import type { Vector3Tuple } from '../model';

export const flightModelCalibration = {
  sourceBounds: {
    min: [-51.751686, -42.885548, -0.067178] as Vector3Tuple,
    max: [51.751686, 55.885548, 18.620148] as Vector3Tuple,
  },
  sourceUnitScale: 0.01,
  sourceRotation: [-Math.PI / 2, 0, 0] as Vector3Tuple,
  sourceOffset: [0, -6.5, 0.067178] as Vector3Tuple,
  rotorStations: [
    [0.36, 0.205, -0.34],
    [-0.36, 0.205, 0.34],
    [-0.36, 0.205, -0.34],
    [0.36, 0.205, 0.34],
  ] as Vector3Tuple[],
  bodyColor: '#dfe6e8',
  rotorColor: '#20262b',
  noseColor: '#d9423a',
} as const;

export function getFlightModelWorldSize(): Vector3Tuple {
  const { min, max } = flightModelCalibration.sourceBounds;
  const scale = flightModelCalibration.sourceUnitScale;
  return [
    (max[0] - min[0]) * scale,
    (max[2] - min[2]) * scale,
    (max[1] - min[1]) * scale,
  ];
}

export function rotorAngularSpeed(output: number, armed: boolean): number {
  if (!armed) return 0;
  return 18 + Math.max(0, Math.min(1, output)) * 42;
}

export function rotorDiscOpacity(output: number, armed: boolean): number {
  if (!armed) return 0;
  return 0.08 + Math.max(0, Math.min(1, output)) * 0.16;
}
