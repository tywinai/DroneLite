import { describe, expect, it } from 'vitest';
import { alongOverlap, applyDeposition, lateralWeight } from './deposition';
import { createDoseGrid } from './field';
import { flyWholeRoute, summariseGrid } from './testFlight';
import {
  CELL_SIZE,
  FIELD_AREA_ACRES,
  SIMULATION_STEP_SECONDS,
  TARGET_DOSE_ML_PER_SQUARE_METER,
  defaultCropParams,
  driftFactor,
  effectiveSwath,
  flowMlPerSecond,
  groundSpeed,
  litersPerAcre,
  type CropParams,
} from './params';

describe('lateral profile', () => {
  it('averages exactly 1.0 across the normalised swath', () => {
    const samples = 20001;
    let total = 0;
    for (let i = 0; i < samples; i += 1) {
      total += lateralWeight(-1 + (2 * i) / (samples - 1));
    }
    expect(total / samples).toBeCloseTo(1, 3);
  });

  it('is flat in the middle, tapers on the shoulders and vanishes outside', () => {
    expect(lateralWeight(0)).toBeCloseTo(1.25, 6);
    expect(lateralWeight(0.6)).toBeCloseTo(1.25, 6);
    expect(lateralWeight(0.8)).toBeCloseTo(0.625, 6);
    expect(lateralWeight(1)).toBeCloseTo(0, 6);
    expect(lateralWeight(1.2)).toBe(0);
    expect(lateralWeight(-0.8)).toBeCloseTo(lateralWeight(0.8), 6);
  });
});

describe('along-track kernel', () => {
  it('forms a partition of unity so deposition does not alias with ground speed', () => {
    const footprint = 0.37;
    for (let phase = 0; phase < 1; phase += 0.1) {
      let total = 0;
      for (let k = -6; k <= 6; k += 1) {
        total += alongOverlap((k + phase) * CELL_SIZE, footprint);
      }
      expect(total).toBeCloseTo(footprint / CELL_SIZE, 6);
    }
  });
});

describe('single tick deposition', () => {
  const baseInput = () => ({
    from: { x: -1, z: 0 },
    to: { x: -1 + groundSpeed(defaultCropParams) * SIMULATION_STEP_SECONDS, z: 0 },
    heading: Math.PI / 2,
    effectiveSwath: effectiveSwath(defaultCropParams),
    flowMlPerSecond: flowMlPerSecond(defaultCropParams),
    drift: driftFactor(defaultCropParams),
    deltaSeconds: SIMULATION_STEP_SECONDS,
  });

  it('conserves mass: pumped equals deposited plus lost', () => {
    const grid = createDoseGrid();
    const result = applyDeposition(grid, baseInput());
    expect(result.pumpedMl).toBeCloseTo(result.depositedMl + result.lostMl, 9);
    expect(result.depositedMl).toBeGreaterThan(0);
  });

  it('loses exactly the drift fraction while fully inside the field', () => {
    const grid = createDoseGrid();
    const result = applyDeposition(grid, baseInput());
    const drift = driftFactor(defaultCropParams);
    expect(result.lostMl / result.pumpedMl).toBeCloseTo(drift, 6);
  });

  it('reports every touched cell with the dose it added', () => {
    const grid = createDoseGrid();
    const result = applyDeposition(grid, baseInput());
    expect(result.touched.length).toBeGreaterThan(0);
    result.touched.forEach(({ index, delta }) => {
      expect(grid[index]).toBeCloseTo(delta, 6);
    });
  });

  it('keeps the hover footprint from shrinking, so hovering over-sprays', () => {
    const grid = createDoseGrid();
    const hover = { ...baseInput(), to: { x: -1, z: 0 } };
    let peak = 0;
    for (let tick = 0; tick < 200; tick += 1) {
      applyDeposition(grid, hover);
    }
    grid.forEach((dose) => {
      peak = Math.max(peak, dose);
    });
    expect(peak).toBeGreaterThan(1.8 * TARGET_DOSE_ML_PER_SQUARE_METER);
  });

  it('does nothing when there is no flow or no time', () => {
    const grid = createDoseGrid();
    expect(applyDeposition(grid, { ...baseInput(), flowMlPerSecond: 0 }).depositedMl).toBe(0);
    expect(applyDeposition(grid, { ...baseInput(), deltaSeconds: 0 }).depositedMl).toBe(0);
    expect(grid.every((dose) => dose === 0)).toBe(true);
  });

  it('counts chemical that leaves the field boundary as loss', () => {
    const grid = createDoseGrid();
    const edge = applyDeposition(grid, {
      ...baseInput(),
      from: { x: -1, z: -9.9 },
      to: { x: -1, z: -9.9 },
      heading: Math.PI / 2,
    });
    expect(edge.lostMl / edge.pumpedMl).toBeGreaterThan(driftFactor(defaultCropParams));
  });
});

describe('whole-field deposition with default parameters', () => {
  const outcome = flyWholeRoute(defaultCropParams);
  const stats = summariseGrid(outcome.grid);

  it('lands the mean dose on the target, matching the spacing-based formula', () => {
    expect(stats.meanDoseRatio).toBeCloseTo(1, 1);
    const measuredPerAcre = outcome.pumpedMl / 1000 / FIELD_AREA_ACRES;
    expect(Math.abs(measuredPerAcre / litersPerAcre(defaultCropParams) - 1)).toBeLessThan(0.02);
  });

  it('reaches at least 95% compliant cells with no over-spray', () => {
    expect(stats.okRatio).toBeGreaterThanOrEqual(0.95);
    expect(stats.overRatio).toBe(0);
    expect(stats.untreatedRatio).toBe(0);
  });

  it('keeps the distribution uniform at 20% overlap', () => {
    expect(stats.coefficientOfVariation).toBeLessThan(0.05);
  });

  it('could never reach full coverage if the threshold were 1.0x instead of 0.9x', () => {
    // 剖面均值标定为 1.0，阈值取 1.0 就压在均值上：一半栅格必然落在下方，
    // 「覆盖率 100% 自动返航」永不触发，主线流程死锁。0.9x 是可达性前提。
    const target = TARGET_DOSE_ML_PER_SQUARE_METER;
    const compliantAtOne = outcome.grid.reduce(
      (count, dose) => (dose >= target ? count + 1 : count),
      0
    );
    expect(compliantAtOne / outcome.grid.length).toBeLessThan(0.5);
    expect(stats.okRatio).toBeGreaterThan(compliantAtOne / outcome.grid.length + 0.5);
  });
});

describe('overlap ratio is a meaningful teaching parameter', () => {
  const byOverlap = ([0.1, 0.15, 0.2] as const).map((overlap) => ({
    overlap,
    stats: summariseGrid(flyWholeRoute({ ...defaultCropParams, overlap }).grid),
  }));

  it('produces striped under-dosing below 20% overlap', () => {
    const [ten, fifteen, twenty] = byOverlap;
    expect(ten.stats.coefficientOfVariation).toBeGreaterThan(0.2);
    expect(fifteen.stats.coefficientOfVariation).toBeGreaterThan(0.2);
    expect(twenty.stats.coefficientOfVariation).toBeLessThan(0.05);
  });

  it('only reaches the compliance target at 20% overlap', () => {
    const [ten, fifteen, twenty] = byOverlap;
    expect(ten.stats.okRatio).toBeLessThan(0.95);
    expect(fifteen.stats.okRatio).toBeLessThan(0.95);
    expect(twenty.stats.okRatio).toBeGreaterThanOrEqual(0.95);
  });
});

describe('flow and speed mismatch is observable', () => {
  const run = (partial: Partial<CropParams>) =>
    summariseGrid(flyWholeRoute({ ...defaultCropParams, ...partial }).grid);

  it('over-sprays whenever the flow tier outruns the ground speed', () => {
    expect(run({ flowLevel: 'high', speedLevel: 'slow' }).overRatio).toBeGreaterThanOrEqual(0.9);
    expect(run({ flowLevel: 'high', speedLevel: 'standard' }).overRatio).toBeGreaterThanOrEqual(
      0.9
    );
    expect(run({ flowLevel: 'medium', speedLevel: 'slow' }).overRatio).toBeGreaterThanOrEqual(0.9);
  });

  it('under-doses whenever the ground speed outruns the flow tier', () => {
    const lowStandard = run({ flowLevel: 'low', speedLevel: 'standard' });
    expect(lowStandard.underRatio + lowStandard.missedRatio).toBeGreaterThanOrEqual(0.9);
    expect(lowStandard.okRatio).toBe(0);
    const mediumFast = run({ flowLevel: 'medium', speedLevel: 'fast' });
    expect(mediumFast.underRatio + mediumFast.missedRatio).toBeGreaterThanOrEqual(0.9);
    const lowFast = run({ flowLevel: 'low', speedLevel: 'fast' });
    expect(lowFast.missedRatio).toBeGreaterThanOrEqual(0.9);
  });

  it('stays compliant only along the correctly paired diagonal', () => {
    expect(run({ flowLevel: 'low', speedLevel: 'slow' }).okRatio).toBeGreaterThanOrEqual(0.95);
    expect(run({ flowLevel: 'medium', speedLevel: 'standard' }).okRatio).toBeGreaterThanOrEqual(
      0.95
    );
    expect(run({ flowLevel: 'high', speedLevel: 'fast' }).okRatio).toBeGreaterThanOrEqual(0.95);
  });
});

describe('altitude trade-off', () => {
  it('degrades uniformity both too low and too high', () => {
    const low = summariseGrid(flyWholeRoute({ ...defaultCropParams, altitude: 1.5 }).grid);
    const mid = summariseGrid(flyWholeRoute({ ...defaultCropParams, altitude: 2 }).grid);
    const high = summariseGrid(flyWholeRoute({ ...defaultCropParams, altitude: 2.5 }).grid);
    expect(mid.coefficientOfVariation).toBeLessThan(low.coefficientOfVariation);
    expect(mid.coefficientOfVariation).toBeLessThan(high.coefficientOfVariation);
    expect(high.meanDoseRatio).toBeLessThan(mid.meanDoseRatio);
  });
});
