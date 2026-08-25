import { describe, expect, it } from 'vitest';
import { createRoute, hazardWaypointCount, isNearHazard } from './route';
import { FIELD, defaultCropParams, lineSpacing, plannedPassCount } from './params';

describe('crop route generation', () => {
  it('creates one pass per planned line spacing', () => {
    const route = createRoute(defaultCropParams);
    expect(route.passCount).toBe(plannedPassCount(defaultCropParams));
    expect(route.spacing).toBeCloseTo(2, 6);
  });

  it('produces fewer passes when the overlap drops', () => {
    const tight = createRoute({ ...defaultCropParams, overlap: 0.2 });
    const wide = createRoute({ ...defaultCropParams, overlap: 0.1 });
    expect(wide.passCount).toBeLessThan(tight.passCount);
    expect(wide.spacing).toBeGreaterThan(tight.spacing);
  });

  it('alternates the serpentine direction on every pass', () => {
    const route = createRoute(defaultCropParams);
    const exits = route.waypoints.filter((waypoint) => waypoint.kind === 'exit');
    exits.forEach((waypoint, pass) => {
      expect(waypoint.position.x).toBeCloseTo(pass % 2 === 0 ? FIELD.maxX : FIELD.minX, 6);
    });
  });

  it('keeps every pass centre inside the field', () => {
    const route = createRoute(defaultCropParams);
    const spacing = lineSpacing(defaultCropParams);
    route.waypoints.forEach((waypoint) => {
      expect(waypoint.position.z).toBeGreaterThanOrEqual(FIELD.minZ + spacing / 2 - 1e-6);
      expect(waypoint.position.z).toBeLessThanOrEqual(FIELD.maxZ - spacing / 2 + 1e-6);
    });
  });

  it('sprays only on the pass legs, never on entry or turn legs', () => {
    const route = createRoute(defaultCropParams);
    route.waypoints.forEach((waypoint) => {
      expect(waypoint.sprayOnApproach).toBe(waypoint.kind === 'exit');
    });
  });

  it('covers the full field length on each spraying leg', () => {
    const route = createRoute(defaultCropParams);
    const fieldWidth = FIELD.maxX - FIELD.minX;
    expect(route.sprayDistanceMeters).toBeCloseTo(route.passCount * fieldWidth, 6);
  });

  it('flags legs that cross an obstacle safety circle', () => {
    const route = createRoute(defaultCropParams);
    expect(hazardWaypointCount(route)).toBeGreaterThan(0);
    expect(isNearHazard({ x: -8, z: -3 })).toBe(true);
    expect(isNearHazard({ x: 0, z: 0 })).toBe(false);
  });
});
