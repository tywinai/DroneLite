import { describe, expect, it } from 'vitest';
import {
  CELLS_PER_PLOT,
  PLOT_DEPTH_METERS,
  PLOT_WIDTH_METERS,
  cellCenter,
  cellIndexAt,
  cellIndicesForPlot,
  createDoseGrid,
  isInsideField,
  isInsideObstacle,
  nearestObstacle,
  plotIndexForCell,
} from './field';
import { GRID_CELL_COUNT, PLOT_COUNT } from './params';

describe('crop field grid', () => {
  it('allocates one float per cell', () => {
    expect(createDoseGrid()).toHaveLength(GRID_CELL_COUNT);
  });

  it('maps each PRD plot to 4 x 2.5 metres and 160 cells', () => {
    expect(PLOT_WIDTH_METERS).toBeCloseTo(4, 6);
    expect(PLOT_DEPTH_METERS).toBeCloseTo(2.5, 6);
    expect(CELLS_PER_PLOT).toBe(160);
    expect(cellIndicesForPlot(0)).toHaveLength(160);
  });

  it('round-trips world position to cell index and back to the cell centre', () => {
    const index = cellIndexAt({ x: 0.1, z: -0.1 });
    expect(index).toBeGreaterThanOrEqual(0);
    const centre = cellCenter(index);
    expect(Math.abs(centre.x - 0.1)).toBeLessThanOrEqual(0.125);
    expect(Math.abs(centre.z + 0.1)).toBeLessThanOrEqual(0.125);
  });

  it('rejects positions outside the field', () => {
    expect(isInsideField({ x: 0, z: 0 })).toBe(true);
    expect(isInsideField({ x: 0, z: 12 })).toBe(false);
    expect(cellIndexAt({ x: 0, z: 12 })).toBe(-1);
    expect(cellIndexAt({ x: -21, z: 0 })).toBe(-1);
  });

  it('covers every plot exactly once across all cells', () => {
    const counts = new Array<number>(PLOT_COUNT).fill(0);
    for (let index = 0; index < GRID_CELL_COUNT; index += 1) {
      const plot = plotIndexForCell(index);
      expect(plot).toBeGreaterThanOrEqual(0);
      expect(plot).toBeLessThan(PLOT_COUNT);
      counts[plot] += 1;
    }
    expect(new Set(counts)).toEqual(new Set([CELLS_PER_PLOT]));
  });

  it('detects the obstacle safety radius', () => {
    expect(isInsideObstacle({ x: -8, z: -3 })).toBe(true);
    expect(isInsideObstacle({ x: 11, z: 4 })).toBe(true);
    expect(isInsideObstacle({ x: 0, z: 0 })).toBe(false);
    expect(nearestObstacle({ x: -8, z: -3 })?.index).toBe(0);
    expect(nearestObstacle({ x: 11, z: 4 })?.index).toBe(1);
  });
});
