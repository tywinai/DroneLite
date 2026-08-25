import type { Vector2 } from '../model';
import {
  CELL_SIZE,
  FIELD,
  GRID_CELL_COUNT,
  GRID_COLUMNS,
  GRID_ROWS,
  OBSTACLES,
  PLOT_COLUMNS,
  PLOT_COUNT,
  PLOT_ROWS,
} from './params';

export const CELLS_PER_PLOT_X = GRID_COLUMNS / PLOT_COLUMNS;
export const CELLS_PER_PLOT_Z = GRID_ROWS / PLOT_ROWS;
export const CELLS_PER_PLOT = CELLS_PER_PLOT_X * CELLS_PER_PLOT_Z;

export const PLOT_WIDTH_METERS = (FIELD.maxX - FIELD.minX) / PLOT_COLUMNS;
export const PLOT_DEPTH_METERS = (FIELD.maxZ - FIELD.minZ) / PLOT_ROWS;

export const createDoseGrid = () => new Float32Array(GRID_CELL_COUNT);

export const isInsideField = (point: Vector2) =>
  point.x >= FIELD.minX && point.x <= FIELD.maxX && point.z >= FIELD.minZ && point.z <= FIELD.maxZ;

/** 世界坐标 → 栅格列/行。越界返回 -1。 */
export const columnAt = (x: number) => {
  if (x < FIELD.minX || x > FIELD.maxX) return -1;
  return Math.min(GRID_COLUMNS - 1, Math.floor((x - FIELD.minX) / CELL_SIZE));
};

export const rowAt = (z: number) => {
  if (z < FIELD.minZ || z > FIELD.maxZ) return -1;
  return Math.min(GRID_ROWS - 1, Math.floor((z - FIELD.minZ) / CELL_SIZE));
};

export const cellIndex = (column: number, row: number) => {
  if (column < 0 || row < 0 || column >= GRID_COLUMNS || row >= GRID_ROWS) return -1;
  return row * GRID_COLUMNS + column;
};

export const cellIndexAt = (point: Vector2) => cellIndex(columnAt(point.x), rowAt(point.z));

export const cellCenter = (index: number): Vector2 => ({
  x: FIELD.minX + ((index % GRID_COLUMNS) + 0.5) * CELL_SIZE,
  z: FIELD.minZ + (Math.floor(index / GRID_COLUMNS) + 0.5) * CELL_SIZE,
});

/** 栅格索引 → PRD 地块编号（10 列 × 8 行）。 */
export const plotIndexForCell = (index: number) => {
  if (index < 0 || index >= GRID_CELL_COUNT) return -1;
  const column = index % GRID_COLUMNS;
  const row = Math.floor(index / GRID_COLUMNS);
  const plotColumn = Math.floor(column / CELLS_PER_PLOT_X);
  const plotRow = Math.floor(row / CELLS_PER_PLOT_Z);
  return plotRow * PLOT_COLUMNS + plotColumn;
};

export const plotCenter = (plotIndex: number): Vector2 => ({
  x: FIELD.minX + ((plotIndex % PLOT_COLUMNS) + 0.5) * PLOT_WIDTH_METERS,
  z: FIELD.minZ + (Math.floor(plotIndex / PLOT_COLUMNS) + 0.5) * PLOT_DEPTH_METERS,
});

export const cellIndicesForPlot = (plotIndex: number) => {
  const indices: number[] = [];
  if (plotIndex < 0 || plotIndex >= PLOT_COUNT) return indices;
  const startColumn = (plotIndex % PLOT_COLUMNS) * CELLS_PER_PLOT_X;
  const startRow = Math.floor(plotIndex / PLOT_COLUMNS) * CELLS_PER_PLOT_Z;
  for (let row = startRow; row < startRow + CELLS_PER_PLOT_Z; row += 1) {
    for (let column = startColumn; column < startColumn + CELLS_PER_PLOT_X; column += 1) {
      indices.push(cellIndex(column, row));
    }
  }
  return indices;
};

export interface ObstacleProximity {
  index: number;
  distance: number;
  inside: boolean;
}

/** 最近障碍物及是否处于安全半径内，供控制器降速与提示使用。 */
export const nearestObstacle = (point: Vector2): ObstacleProximity | undefined => {
  let nearest: ObstacleProximity | undefined;
  OBSTACLES.forEach((obstacle, index) => {
    const distance = Math.hypot(point.x - obstacle.x, point.z - obstacle.z);
    if (!nearest || distance < nearest.distance) {
      nearest = { index, distance, inside: distance <= obstacle.radius };
    }
  });
  return nearest;
};

export const isInsideObstacle = (point: Vector2) => nearestObstacle(point)?.inside === true;
