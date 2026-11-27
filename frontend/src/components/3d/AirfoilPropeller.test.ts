import { describe, expect, it } from 'vitest';
import { createAirfoilBladeGeometry } from './AirfoilPropeller';

describe('AirfoilPropeller procedural geometry', () => {
  it('builds a valid 3D lofted airfoil blade with finite positions and normals', () => {
    const geometry = createAirfoilBladeGeometry({
      length: 1.0,
      maxChord: 0.22,
      rootOffset: 0.1,
      clockwise: true,
    });

    const positions = geometry.getAttribute('position');
    const normals = geometry.getAttribute('normal');
    const uvs = geometry.getAttribute('uv');

    expect(positions.count).toBeGreaterThan(100);
    expect(normals.count).toBe(positions.count);
    expect(uvs.count).toBe(positions.count);

    for (let i = 0; i < positions.array.length; i += 1) {
      expect(Number.isFinite(positions.array[i])).toBe(true);
      expect(Number.isFinite(normals.array[i])).toBe(true);
    }

    geometry.computeBoundingBox();
    expect(geometry.boundingBox?.min.x).toBeCloseTo(0.1, 2);
    expect(geometry.boundingBox?.max.x).toBeGreaterThan(1.0);
    geometry.dispose();
  });

  it('generates opposite aerodynamic twist for CW and CCW blades', () => {
    const cw = createAirfoilBladeGeometry({
      length: 1.0,
      maxChord: 0.22,
      rootOffset: 0.1,
      clockwise: true,
    });
    const ccw = createAirfoilBladeGeometry({
      length: 1.0,
      maxChord: 0.22,
      rootOffset: 0.1,
      clockwise: false,
    });

    // At mid-span leading edge (ring 8, theta = 0 -> index 8 * 12 = 96), vertical pitch y flips sign.
    const cwY = cw.getAttribute('position').getY(96);
    const ccwY = ccw.getAttribute('position').getY(96);
    expect(Math.sign(cwY)).toBe(-Math.sign(ccwY));
    expect(Math.abs(cwY)).toBeGreaterThan(0.01);

    cw.dispose();
    ccw.dispose();
  });
});
