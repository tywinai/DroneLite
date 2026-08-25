import { describe, expect, it } from 'vitest';
import { applyDeposition } from './deposition';
import { createDoseGrid } from './field';
import {
  CV_ADVICE_RATIO,
  accumulateDeposition,
  buildAdvice,
  createAccumulators,
  gradeForDose,
  isCovered,
  summarise,
  type CropAccumulators,
} from './metrics';
import { flyWholeRoute, summariseGrid } from './testFlight';
import {
  DOSE_OK_RATIO,
  DOSE_OVER_RATIO,
  FIELD_AREA_ACRES,
  GRID_CELL_COUNT,
  SIMULATION_STEP_SECONDS,
  TARGET_DOSE_ML_PER_SQUARE_METER as TARGET,
  defaultCropParams,
  driftFactor,
  effectiveSwath,
  flowMlPerSecond,
  groundSpeed,
  litersPerAcre,
} from './params';

describe('dose grading', () => {
  it('places each dose band on the threshold defined in params', () => {
    expect(gradeForDose(0)).toBe('untreated');
    expect(gradeForDose(0.01 * TARGET)).toBe('untreated');
    expect(gradeForDose(0.3 * TARGET)).toBe('missed');
    expect(gradeForDose(0.7 * TARGET)).toBe('under');
    expect(gradeForDose(DOSE_OK_RATIO * TARGET)).toBe('ok');
    expect(gradeForDose(1.2 * TARGET)).toBe('ok');
    expect(gradeForDose((DOSE_OVER_RATIO + Number.EPSILON) * TARGET)).toBe('over');
    expect(gradeForDose(3 * TARGET)).toBe('over');
  });

  it('counts over-sprayed cells as covered, because coverage is per cell not per pass', () => {
    expect(isCovered('ok')).toBe(true);
    expect(isCovered('over')).toBe(true);
    expect(isCovered('under')).toBe(false);
    expect(isCovered('missed')).toBe(false);
    expect(isCovered('untreated')).toBe(false);
  });
});

describe('incremental grade counting', () => {
  const bump = (
    accumulators: CropAccumulators,
    grid: Float32Array,
    index: number,
    delta: number
  ) => {
    const previousDose = grid[index];
    grid[index] = previousDose + delta;
    accumulateDeposition(accumulators, grid, [
      { index, previousDose, delta: grid[index] - previousDose },
    ]);
  };

  it('starts with every cell untreated', () => {
    const accumulators = createAccumulators();
    expect(accumulators.gradeCounts.untreated).toBe(GRID_CELL_COUNT);
    const total = Object.values(accumulators.gradeCounts).reduce((sum, n) => sum + n, 0);
    expect(total).toBe(GRID_CELL_COUNT);
  });

  it('moves a cell across grades without ever losing the total cell count', () => {
    const accumulators = createAccumulators();
    const grid = createDoseGrid();
    const totals = () => Object.values(accumulators.gradeCounts).reduce((sum, n) => sum + n, 0);

    bump(accumulators, grid, 0, 0.3 * TARGET);
    expect(accumulators.gradeCounts.missed).toBe(1);
    expect(accumulators.gradeCounts.untreated).toBe(GRID_CELL_COUNT - 1);
    expect(totals()).toBe(GRID_CELL_COUNT);

    bump(accumulators, grid, 0, 0.61 * TARGET);
    expect(accumulators.gradeCounts.missed).toBe(0);
    expect(accumulators.gradeCounts.under).toBe(0);
    expect(accumulators.gradeCounts.ok).toBe(1);
    expect(totals()).toBe(GRID_CELL_COUNT);

    bump(accumulators, grid, 0, 0.6 * TARGET);
    expect(accumulators.gradeCounts.ok).toBe(0);
    expect(accumulators.gradeCounts.over).toBe(1);
    expect(totals()).toBe(GRID_CELL_COUNT);
  });

  it('does not double count coverage when the same cell is sprayed again', () => {
    const accumulators = createAccumulators();
    const grid = createDoseGrid();
    bump(accumulators, grid, 5, DOSE_OK_RATIO * TARGET);
    const first = summarise(accumulators, defaultCropParams);
    bump(accumulators, grid, 5, 0.05 * TARGET);
    const second = summarise(accumulators, defaultCropParams);
    expect(second.coverageRatio).toBe(first.coverageRatio);
    expect(second.compliantCells).toBe(1);
  });

  it('keeps coverage flat but keeps burning chemical once a cell tips into over-spray', () => {
    const accumulators = createAccumulators();
    const grid = createDoseGrid();
    bump(accumulators, grid, 7, 1.0 * TARGET);
    accumulators.sprayedVolumeMl = 100;
    const before = summarise(accumulators, defaultCropParams);
    bump(accumulators, grid, 7, 1.0 * TARGET);
    accumulators.sprayedVolumeMl = 200;
    const after = summarise(accumulators, defaultCropParams);
    expect(after.coverageRatio).toBe(before.coverageRatio);
    expect(after.overSprayRatio).toBeGreaterThan(before.overSprayRatio);
    expect(after.totalSprayedLiters).toBeGreaterThan(before.totalSprayedLiters);
  });

  it('tracks the sprayed cell count only on the first hit', () => {
    const accumulators = createAccumulators();
    const grid = createDoseGrid();
    bump(accumulators, grid, 9, 0.1 * TARGET);
    bump(accumulators, grid, 9, 0.1 * TARGET);
    bump(accumulators, grid, 10, 0.1 * TARGET);
    expect(accumulators.sprayedCellCount).toBe(2);
  });
});

describe('accumulators fed by the deposition kernel', () => {
  const runTicks = (ticks: number) => {
    const grid = createDoseGrid();
    const accumulators = createAccumulators();
    const speed = groundSpeed(defaultCropParams);
    const step = speed * SIMULATION_STEP_SECONDS;
    for (let tick = 0; tick < ticks; tick += 1) {
      const from = { x: -20 + tick * step, z: 0 };
      const to = { x: -20 + (tick + 1) * step, z: 0 };
      const result = applyDeposition(grid, {
        from,
        to,
        heading: Math.PI / 2,
        effectiveSwath: effectiveSwath(defaultCropParams),
        flowMlPerSecond: flowMlPerSecond(defaultCropParams),
        drift: driftFactor(defaultCropParams),
        deltaSeconds: SIMULATION_STEP_SECONDS,
      });
      accumulators.sprayedVolumeMl += result.pumpedMl;
      accumulators.driftLossMl += result.lostMl;
      accumulators.elapsedSeconds += SIMULATION_STEP_SECONDS;
      accumulators.workingSeconds += SIMULATION_STEP_SECONDS;
      accumulators.sprayingSeconds += SIMULATION_STEP_SECONDS;
      accumulators.distanceMeters += step;
      accumulateDeposition(accumulators, grid, result.touched);
    }
    return { grid, accumulators };
  };

  it('reproduces the grade histogram a full grid scan would produce', () => {
    const { grid, accumulators } = runTicks(400);
    const scanned = { untreated: 0, missed: 0, under: 0, ok: 0, over: 0 };
    grid.forEach((dose) => {
      scanned[gradeForDose(dose)] += 1;
    });
    expect(accumulators.gradeCounts).toEqual(scanned);
  });

  it('reproduces the coefficient of variation a full grid scan would produce', () => {
    const { grid, accumulators } = runTicks(400);
    const doses = Array.from(grid).filter((dose) => dose > 0);
    const mean = doses.reduce((sum, dose) => sum + dose, 0) / doses.length;
    const variance =
      doses.reduce((sum, dose) => sum + (dose - mean) * (dose - mean), 0) / doses.length;
    const summary = summarise(accumulators, defaultCropParams);
    expect(summary.coefficientOfVariation).toBeCloseTo(Math.sqrt(variance) / mean, 6);
    expect(summary.meanDoseRatio).toBeCloseTo(mean / TARGET, 6);
  });

  it('reports the average speed and drift loss actually accumulated', () => {
    const { accumulators } = runTicks(200);
    const summary = summarise(accumulators, defaultCropParams);
    expect(summary.averageSpeed).toBeCloseTo(groundSpeed(defaultCropParams), 6);
    expect(summary.driftLossRatio).toBeGreaterThan(0);
    expect(summary.driftLossRatio).toBeLessThan(1);
  });
});

describe('summary over a whole default flight', () => {
  const outcome = flyWholeRoute(defaultCropParams);
  const stats = summariseGrid(outcome.grid);
  const accumulators = createAccumulators();
  outcome.grid.forEach((dose) => {
    accumulators.gradeCounts.untreated -= 1;
    accumulators.gradeCounts[gradeForDose(dose)] += 1;
    if (dose > 0) {
      accumulators.sprayedCellCount += 1;
      accumulators.doseSum += dose;
      accumulators.doseSquareSum += dose * dose;
    }
  });
  accumulators.sprayedVolumeMl = outcome.pumpedMl;
  accumulators.driftLossMl = outcome.lostMl;
  accumulators.workingSeconds = 100;
  accumulators.elapsedSeconds = 148;
  accumulators.distanceMeters = 400;
  accumulators.refillCount = 2;
  const summary = summarise(accumulators, defaultCropParams);

  it('agrees with an independent grid scan', () => {
    expect(summary.coverageRatio).toBeCloseTo(stats.okRatio + stats.overRatio, 9);
    expect(summary.overSprayRatio).toBeCloseTo(stats.overRatio, 9);
    expect(summary.coefficientOfVariation).toBeCloseTo(stats.coefficientOfVariation, 6);
  });

  it('matches the planned per-acre dose within 2 percent', () => {
    expect(summary.actualLitersPerAcre).toBeCloseTo(outcome.pumpedMl / 1000 / FIELD_AREA_ACRES, 9);
    expect(
      Math.abs(summary.actualLitersPerAcre / litersPerAcre(defaultCropParams) - 1)
    ).toBeLessThan(0.02);
  });

  it('reports treated area from compliant cells and a positive work rate', () => {
    expect(summary.treatedSquareMeters).toBeCloseTo(summary.compliantCells * 0.0625, 9);
    expect(summary.workRateAcresPerHour).toBeGreaterThan(0);
    expect(summary.refillCount).toBe(2);
  });

  it('gives the default configuration a clean bill of health', () => {
    const advice = buildAdvice(summary, defaultCropParams);
    expect(advice).toHaveLength(1);
    expect(advice[0].id).toBe('good');
    expect(advice[0].severity).toBe('good');
  });
});

describe('advice rules', () => {
  const summaryFor = (partial: Partial<ReturnType<typeof summarise>>) => ({
    ...summarise(createAccumulators(), defaultCropParams),
    coverageRatio: 1,
    untreatedCells: 0,
    plannedLitersPerAcre: 1.6,
    actualLitersPerAcre: 1.6,
    ...partial,
  });

  it('calls out over-spray as a phytotoxicity risk', () => {
    const advice = buildAdvice(summaryFor({ overSprayRatio: 0.9 }), defaultCropParams);
    const over = advice.find((item) => item.id === 'over-spray');
    expect(over?.severity).toBe('bad');
    expect(over?.text).toContain('药害');
  });

  it('calls out under-dosing when under and missed cells add up', () => {
    const advice = buildAdvice(
      summaryFor({ underDoseRatio: 0.08, missedRatio: 0.08 }),
      defaultCropParams
    );
    expect(advice.some((item) => item.id === 'under-dose')).toBe(true);
  });

  it('blames the overlap ratio for a high CV only while overlap is below the maximum', () => {
    const high = summaryFor({ coefficientOfVariation: CV_ADVICE_RATIO + 0.1 });
    const lowOverlap = buildAdvice(high, { ...defaultCropParams, overlap: 0.1 });
    expect(lowOverlap.some((item) => item.id === 'overlap')).toBe(true);
    expect(lowOverlap.some((item) => item.id === 'altitude')).toBe(false);

    const maxOverlap = buildAdvice(high, { ...defaultCropParams, overlap: 0.2, altitude: 1.5 });
    expect(maxOverlap.some((item) => item.id === 'altitude')).toBe(true);
    expect(maxOverlap.some((item) => item.id === 'overlap')).toBe(false);
  });

  it('names the paired speed whenever flow and speed are mismatched', () => {
    const advice = buildAdvice(summaryFor({}), {
      ...defaultCropParams,
      flowLevel: 'high',
      speedLevel: 'slow',
    });
    const pairing = advice.find((item) => item.id === 'pairing');
    expect(pairing?.text).toContain('快');
    expect(
      buildAdvice(summaryFor({}), {
        ...defaultCropParams,
        flowLevel: 'high',
        speedLevel: 'fast',
      }).some((item) => item.id === 'pairing')
    ).toBe(false);
  });

  it('flags drift loss, per-acre deviation and untreated cells', () => {
    const advice = buildAdvice(
      summaryFor({ driftLossRatio: 0.2, actualLitersPerAcre: 1.0, untreatedCells: 42 }),
      defaultCropParams
    );
    expect(advice.map((item) => item.id)).toEqual(
      expect.arrayContaining(['drift', 'per-acre', 'untreated'])
    );
  });

  it('describes the mismatch matrix consistently with the deposition model', () => {
    const cases = [
      { flowLevel: 'high', speedLevel: 'slow' },
      { flowLevel: 'high', speedLevel: 'standard' },
      { flowLevel: 'medium', speedLevel: 'slow' },
    ] as const;
    cases.forEach((partial) => {
      const params = { ...defaultCropParams, ...partial };
      const stats = summariseGrid(flyWholeRoute(params).grid);
      const accumulators = createAccumulators();
      accumulators.gradeCounts.untreated = 0;
      accumulators.gradeCounts.over = Math.round(stats.overRatio * GRID_CELL_COUNT);
      accumulators.gradeCounts.ok = GRID_CELL_COUNT - accumulators.gradeCounts.over;
      const advice = buildAdvice(summarise(accumulators, params), params);
      expect(advice.some((item) => item.id === 'over-spray')).toBe(true);
    });
  });
});
