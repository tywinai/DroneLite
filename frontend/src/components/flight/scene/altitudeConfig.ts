export const ALTITUDE_TICK_INTERVAL = 0.5;

export function getAltitudeScaleHeight(targetAltitude: number): number {
  const target = Number.isFinite(targetAltitude) ? Math.max(0, targetAltitude) : 0;
  return Math.ceil(Math.max(2.5, target + ALTITUDE_TICK_INTERVAL) / ALTITUDE_TICK_INTERVAL) * ALTITUDE_TICK_INTERVAL;
}

export function createAltitudeTicks(targetAltitude: number): number[] {
  const height = getAltitudeScaleHeight(targetAltitude);
  const count = Math.round(height / ALTITUDE_TICK_INTERVAL);
  return Array.from({ length: count + 1 }, (_, index) => index * ALTITUDE_TICK_INTERVAL);
}

export function normalizeVisualAltitude(altitude: number): number {
  return Number.isFinite(altitude) ? Math.max(0, altitude) : 0;
}
