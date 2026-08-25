/**
 * 测试专用：把一条完整航线在沉积栅格上跑一遍。
 * 仅供 *.test.ts 使用，不参与运行时代码路径。
 */
import { applyDeposition } from './deposition';
import { createDoseGrid } from './field';
import { createRoute, type CropRoute } from './route';
import {
  DOSE_MISSED_RATIO,
  DOSE_OK_RATIO,
  DOSE_OVER_RATIO,
  DOSE_UNTREATED_RATIO,
  GRID_CELL_COUNT,
  SIMULATION_STEP_SECONDS,
  TARGET_DOSE_ML_PER_SQUARE_METER,
  driftFactor,
  effectiveSwath,
  flowMlPerSecond,
  groundSpeed,
  type CropParams,
} from './params';

export interface FlightOutcome {
  grid: Float32Array;
  route: CropRoute;
  pumpedMl: number;
  depositedMl: number;
  lostMl: number;
}

export function flyWholeRoute(params: CropParams): FlightOutcome {
  const grid = createDoseGrid();
  const route = createRoute(params);
  const speed = groundSpeed(params);
  const swath = effectiveSwath(params);
  const drift = driftFactor(params);
  const flow = flowMlPerSecond(params);
  let pumpedMl = 0;
  let depositedMl = 0;
  let lostMl = 0;

  for (let i = 1; i < route.waypoints.length; i += 1) {
    if (!route.waypoints[i].sprayOnApproach) continue;
    const from = route.waypoints[i - 1].position;
    const to = route.waypoints[i].position;
    const distance = Math.hypot(to.x - from.x, to.z - from.z);
    const heading = Math.atan2(to.x - from.x, -(to.z - from.z));
    const steps = Math.ceil(distance / (speed * SIMULATION_STEP_SECONDS));
    const stepSeconds = distance / steps / speed;
    for (let step = 0; step < steps; step += 1) {
      const t0 = step / steps;
      const t1 = (step + 1) / steps;
      const result = applyDeposition(grid, {
        from: { x: from.x + (to.x - from.x) * t0, z: from.z + (to.z - from.z) * t0 },
        to: { x: from.x + (to.x - from.x) * t1, z: from.z + (to.z - from.z) * t1 },
        heading,
        effectiveSwath: swath,
        flowMlPerSecond: flow,
        drift,
        deltaSeconds: stepSeconds,
      });
      pumpedMl += result.pumpedMl;
      depositedMl += result.depositedMl;
      lostMl += result.lostMl;
    }
  }

  return { grid, route, pumpedMl, depositedMl, lostMl };
}

export interface GridStats {
  untreatedRatio: number;
  missedRatio: number;
  underRatio: number;
  okRatio: number;
  overRatio: number;
  coefficientOfVariation: number;
  meanDoseRatio: number;
}

export function summariseGrid(grid: Float32Array): GridStats {
  const target = TARGET_DOSE_ML_PER_SQUARE_METER;
  let untreated = 0;
  let missed = 0;
  let under = 0;
  let ok = 0;
  let over = 0;
  let sum = 0;
  let squareSum = 0;
  let sprayedCells = 0;

  for (let index = 0; index < GRID_CELL_COUNT; index += 1) {
    const ratio = grid[index] / target;
    if (ratio < DOSE_UNTREATED_RATIO) untreated += 1;
    else if (ratio < DOSE_MISSED_RATIO) missed += 1;
    else if (ratio < DOSE_OK_RATIO) under += 1;
    else if (ratio < DOSE_OVER_RATIO) ok += 1;
    else over += 1;
    if (grid[index] > 0) {
      sum += grid[index];
      squareSum += grid[index] * grid[index];
      sprayedCells += 1;
    }
  }

  const mean = sprayedCells > 0 ? sum / sprayedCells : 0;
  const variance = sprayedCells > 0 ? squareSum / sprayedCells - mean * mean : 0;
  return {
    untreatedRatio: untreated / GRID_CELL_COUNT,
    missedRatio: missed / GRID_CELL_COUNT,
    underRatio: under / GRID_CELL_COUNT,
    okRatio: ok / GRID_CELL_COUNT,
    overRatio: over / GRID_CELL_COUNT,
    coefficientOfVariation: mean > 0 ? Math.sqrt(Math.max(0, variance)) / mean : 0,
    meanDoseRatio: mean / target,
  };
}
