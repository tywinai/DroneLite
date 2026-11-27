import { useEffect, useMemo } from 'react';
import { BufferGeometry, Float32BufferAttribute } from 'three';

interface AirfoilBladeOptions {
  length: number;
  maxChord: number;
  rootOffset: number;
  clockwise: boolean;
  radialSegments?: number;
  profileSegments?: number;
  tipRatio?: number;
}

/**
 * Generates a true 3D lofted propeller blade with cambered airfoil cross-section,
 * progressive root-to-tip aerodynamic pitch twist, chord taper, and sealed rounded tip.
 */
export function createAirfoilBladeGeometry({
  length,
  maxChord,
  rootOffset,
  clockwise,
  radialSegments = 16,
  profileSegments = 12,
  tipRatio = 0.28,
}: AirfoilBladeOptions): BufferGeometry {
  const dir = clockwise ? 1 : -1;
  const ringStride = profileSegments;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= radialSegments; i += 1) {
    const t = i / radialSegments;
    const x = rootOffset + t * (length - rootOffset);

    // Smooth aerodynamic planform: narrow root neck -> wide mid-span -> elliptical tip
    const rootBlend = Math.min(1, t / 0.22);
    const tipBlend = t > 0.72 ? Math.cos(((t - 0.72) / 0.28) * (Math.PI / 2)) : 1;
    const chord = maxChord * (0.34 + 0.66 * Math.sin(rootBlend * (Math.PI / 2))) * Math.max(tipRatio, tipBlend);
    const thickness = chord * (0.24 - 0.14 * t);

    // Realistic helical washout: steeper pitch near hub (~26 deg), flatter at tip (~9 deg)
    const pitch = dir * ((0.46 * (1 - t) + 0.16 * t));
    const sweepZ = dir * Math.sin(t * Math.PI) * maxChord * 0.16;
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    for (let j = 0; j < profileSegments; j += 1) {
      const theta = (j / profileSegments) * Math.PI * 2;
      // NACA-inspired cambered airfoil profile around unit circle
      const localC = Math.cos(theta) * (chord * 0.5);
      const camber = (1 - Math.cos(theta) * Math.cos(theta)) * thickness * 0.34;
      const localT = Math.sin(theta) * (thickness * 0.5) + camber;

      // Rotate profile by pitch angle around spanwise X axis
      const y = localT * cosP - localC * sinP;
      const z = localC * cosP + localT * sinP + sweepZ;

      positions.push(x, y, z);
      uvs.push(t, j / profileSegments);
    }
  }

  for (let i = 0; i < radialSegments; i += 1) {
    for (let j = 0; j < profileSegments; j += 1) {
      const nextJ = (j + 1) % profileSegments;
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + nextJ;
      const d = i * ringStride + nextJ;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Seal root and tip caps
  const rootCenterIndex = positions.length / 3;
  positions.push(rootOffset, 0, 0);
  uvs.push(0, 0.5);
  for (let j = 0; j < profileSegments; j += 1) {
    const nextJ = (j + 1) % profileSegments;
    indices.push(rootCenterIndex, nextJ, j);
  }

  const tipCenterIndex = positions.length / 3;
  const tipRingStart = radialSegments * ringStride;
  positions.push(length + maxChord * 0.04, 0, 0);
  uvs.push(1, 0.5);
  for (let j = 0; j < profileSegments; j += 1) {
    const nextJ = (j + 1) % profileSegments;
    indices.push(tipCenterIndex, tipRingStart + j, tipRingStart + nextJ);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function useAirfoilBladeGeometry(options: AirfoilBladeOptions): BufferGeometry {
  const {
    length,
    maxChord,
    rootOffset,
    clockwise,
    radialSegments = 16,
    profileSegments = 12,
    tipRatio = 0.28,
  } = options;

  const geometry = useMemo(
    () =>
      createAirfoilBladeGeometry({
        length,
        maxChord,
        rootOffset,
        clockwise,
        radialSegments,
        profileSegments,
        tipRatio,
      }),
    [clockwise, length, maxChord, profileSegments, radialSegments, rootOffset, tipRatio]
  );

  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}
