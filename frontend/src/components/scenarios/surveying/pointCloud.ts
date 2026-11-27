import { SURVEY_BOUNDS, surfaceElevation, terrainElevation, type SurveyPayloadMode } from './params';
import { GRID_COLS, GRID_ROWS } from './simulation';

export interface FacadePointSample {
  x: number;
  y: number;
  z: number;
  hits: number;
}

export const MAX_FACADE_POINT_SAMPLES = 1600;

const BUILDING_FACADES = [
  { minX: 5.2, maxX: 13.8, minZ: -1.4, maxZ: 4.4 },
  { minX: -9.0, maxX: -2.6, minZ: -2.9, maxZ: 5.3 },
] as const;

const FACADE_STATION_SPACING = 0.45;
const FACADE_HEIGHT_SPACING = 0.48;
const COVERAGE_OFFSETS = [0.45, 0.9, 1.35] as const;

function coverageAt(coverageHits: Uint8Array, x: number, z: number): number {
  const col = Math.floor(
    ((x - SURVEY_BOUNDS.minX) / (SURVEY_BOUNDS.maxX - SURVEY_BOUNDS.minX)) * GRID_COLS
  );
  const row = Math.floor(
    ((z - SURVEY_BOUNDS.minZ) / (SURVEY_BOUNDS.maxZ - SURVEY_BOUNDS.minZ)) * GRID_ROWS
  );
  if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return 0;
  return coverageHits[row * GRID_COLS + col] ?? 0;
}

function deterministicJitter(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

export function buildFacadePointSamples(
  coverageHits: Uint8Array,
  payload: SurveyPayloadMode
): FacadePointSample[] {
  if (payload === 'ortho') return [];

  const samples: FacadePointSample[] = [];
  let seed = 0;

  for (const building of BUILDING_FACADES) {
    const sides = [
      {
        length: building.maxZ - building.minZ,
        pointAt: (t: number, offset: number) => ({
          x: building.minX - offset,
          z: building.minZ + t * (building.maxZ - building.minZ),
          edgeX: building.minX,
          edgeZ: building.minZ + t * (building.maxZ - building.minZ),
        }),
      },
      {
        length: building.maxZ - building.minZ,
        pointAt: (t: number, offset: number) => ({
          x: building.maxX + offset,
          z: building.minZ + t * (building.maxZ - building.minZ),
          edgeX: building.maxX,
          edgeZ: building.minZ + t * (building.maxZ - building.minZ),
        }),
      },
      {
        length: building.maxX - building.minX,
        pointAt: (t: number, offset: number) => ({
          x: building.minX + t * (building.maxX - building.minX),
          z: building.minZ - offset,
          edgeX: building.minX + t * (building.maxX - building.minX),
          edgeZ: building.minZ,
        }),
      },
      {
        length: building.maxX - building.minX,
        pointAt: (t: number, offset: number) => ({
          x: building.minX + t * (building.maxX - building.minX),
          z: building.maxZ + offset,
          edgeX: building.minX + t * (building.maxX - building.minX),
          edgeZ: building.maxZ,
        }),
      },
    ];

    for (const side of sides) {
      const stationCount = Math.ceil(side.length / FACADE_STATION_SPACING);
      for (let station = 0; station <= stationCount; station++) {
        const along = station / stationCount;
        const edge = side.pointAt(along, 0);
        const wall = side.pointAt(along, 0.06);
        let hits = 0;
        for (const offset of COVERAGE_OFFSETS) {
          const scanPoint = side.pointAt(along, offset);
          hits = Math.max(hits, coverageAt(coverageHits, scanPoint.x, scanPoint.z));
        }
        if (hits === 0) continue;

        const base = terrainElevation(edge.edgeX, edge.edgeZ);
        const top = surfaceElevation(edge.edgeX, edge.edgeZ);
        const verticalCount = Math.ceil((top - base) / FACADE_HEIGHT_SPACING);
        for (let level = 1; level < verticalCount; level++) {
          seed += 1;
          const heightFraction =
            (level + 0.25 + deterministicJitter(seed) * 0.5) / verticalCount;
          samples.push({
            x: wall.x,
            y: base + (top - base) * heightFraction,
            z: wall.z,
            hits,
          });
        }
      }
    }
  }

  return samples.slice(0, MAX_FACADE_POINT_SAMPLES);
}
