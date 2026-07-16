import { describe, expect, it } from 'vitest';
import { createAltitudeTicks, getAltitudeScaleHeight, normalizeVisualAltitude } from './altitudeConfig';

describe('altitude reference configuration', () => {
  it('provides half-meter marks beyond the training target', () => {
    expect(createAltitudeTicks(2)).toEqual([0, 0.5, 1, 1.5, 2, 2.5]);
    expect(getAltitudeScaleHeight(3.2)).toBe(4);
  });

  it('keeps the visual projection above the ground', () => {
    expect(normalizeVisualAltitude(-0.2)).toBe(0);
    expect(normalizeVisualAltitude(Number.NaN)).toBe(0);
    expect(normalizeVisualAltitude(1.25)).toBe(1.25);
  });
});
