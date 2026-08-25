import { describe, expect, it } from 'vitest';
import {
  FIELD_AREA_ACRES,
  FIELD_AREA_SQUARE_METERS,
  FLOW_LEVELS,
  GRID_CELL_COUNT,
  GRID_COLUMNS,
  GRID_ROWS,
  PAIRED_SPEED_FOR_FLOW,
  TANK_CAPACITY_LITERS,
  TARGET_DOSE_LITERS_PER_ACRE,
  defaultCropParams,
  depositedLitersPerAcre,
  driftFactor,
  effectiveSwath,
  fieldDemandLiters,
  lineSpacing,
  litersPerAcre,
  plannedPassCount,
  plannedRefillCount,
  tankCoverageAcres,
  type CropParams,
  type FlowLevel,
} from './params';

describe('crop params geometry', () => {
  it('resolves the 800 square metre teaching plot onto a 160x80 grid', () => {
    expect(FIELD_AREA_SQUARE_METERS).toBe(800);
    expect(FIELD_AREA_ACRES).toBeCloseTo(1.2, 2);
    expect(GRID_COLUMNS).toBe(160);
    expect(GRID_ROWS).toBe(80);
    expect(GRID_CELL_COUNT).toBe(12800);
  });
});

describe('line spacing basis for the per-acre dose', () => {
  it('derives spacing from swath and overlap', () => {
    expect(lineSpacing({ ...defaultCropParams, overlap: 0.2 })).toBeCloseTo(2, 6);
    expect(lineSpacing({ ...defaultCropParams, overlap: 0.1 })).toBeCloseTo(2.25, 6);
  });

  it('divides by spacing rather than swath, so 20% overlap sprays 12.5% more than 10%', () => {
    const wide = litersPerAcre({ ...defaultCropParams, overlap: 0.1 });
    const tight = litersPerAcre({ ...defaultCropParams, overlap: 0.2 });
    expect(tight / wide).toBeCloseTo(1.125, 3);
  });

  it('never collapses to the swath basis, which would under-report by the overlap fraction', () => {
    const params: CropParams = { ...defaultCropParams, overlap: 0.2 };
    const swathBasis = litersPerAcre(params) * (1 - params.overlap);
    expect(litersPerAcre(params)).toBeGreaterThan(swathBasis);
    expect(swathBasis / litersPerAcre(params)).toBeCloseTo(0.8, 6);
  });

  it('matches total sprayed volume divided by field area', () => {
    const params = defaultCropParams;
    // 全场按间距铺满所需航带数 × 每航带长度 → 总航程 → 总喷出量
    const passes = plannedPassCount(params);
    const distance = passes * 40;
    const seconds = distance / 4;
    const sprayedLiters = (FLOW_LEVELS[params.flowLevel].litersPerMinute * seconds) / 60;
    const measured = sprayedLiters / FIELD_AREA_ACRES;
    expect(measured).toBeCloseTo(litersPerAcre(params), 1);
    expect(Math.abs(measured / litersPerAcre(params) - 1)).toBeLessThan(0.02);
  });
});

describe('flow tier calibration', () => {
  it('hits the target deposited dose when each tier runs at its paired speed', () => {
    (Object.keys(FLOW_LEVELS) as FlowLevel[]).forEach((flowLevel) => {
      const params: CropParams = {
        ...defaultCropParams,
        flowLevel,
        speedLevel: PAIRED_SPEED_FOR_FLOW[flowLevel],
      };
      expect(depositedLitersPerAcre(params)).toBeCloseTo(TARGET_DOSE_LITERS_PER_ACRE, 1);
      expect(
        Math.abs(depositedLitersPerAcre(params) / TARGET_DOSE_LITERS_PER_ACRE - 1)
      ).toBeLessThan(0.02);
    });
  });

  it('keeps the target dose at 1.5 litres per acre', () => {
    expect(TARGET_DOSE_LITERS_PER_ACRE).toBeCloseTo(1.5, 3);
  });
});

describe('altitude coupling', () => {
  it('widens the swath and increases drift as altitude rises', () => {
    const low = { ...defaultCropParams, altitude: 1.5 } as CropParams;
    const mid = { ...defaultCropParams, altitude: 2 } as CropParams;
    const high = { ...defaultCropParams, altitude: 2.5 } as CropParams;
    expect(effectiveSwath(mid)).toBeCloseTo(defaultCropParams.swath, 6);
    expect(effectiveSwath(low)).toBeLessThan(effectiveSwath(mid));
    expect(effectiveSwath(high)).toBeGreaterThan(effectiveSwath(mid));
    expect(driftFactor(low)).toBeCloseTo(0.04, 6);
    expect(driftFactor(mid)).toBeCloseTo(0.07, 6);
    expect(driftFactor(high)).toBeCloseTo(0.1, 6);
  });
});

describe('tank planning', () => {
  it('needs more chemical than one tank so refilling is mandatory', () => {
    expect(fieldDemandLiters(defaultCropParams)).toBeGreaterThan(TANK_CAPACITY_LITERS);
    expect(fieldDemandLiters(defaultCropParams)).toBeCloseTo(1.93, 1);
  });

  it('plans two refills for every flow tier at its paired speed', () => {
    (Object.keys(FLOW_LEVELS) as FlowLevel[]).forEach((flowLevel) => {
      const params: CropParams = {
        ...defaultCropParams,
        flowLevel,
        speedLevel: PAIRED_SPEED_FOR_FLOW[flowLevel],
      };
      expect(plannedRefillCount(params)).toBe(2);
    });
  });

  it('reports a tank coverage smaller than the field', () => {
    expect(tankCoverageAcres(defaultCropParams)).toBeLessThan(FIELD_AREA_ACRES);
  });

  it('plans 10 passes at the default 2 metre spacing', () => {
    expect(plannedPassCount(defaultCropParams)).toBe(10);
  });
});
