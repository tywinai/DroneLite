import { describe, expect, it } from 'vitest';
import { neutralScenarioInput } from '../model';
import { createCropEngine, integrateCropMotion } from './engine';
import { LOW_BATTERY_RTL_PERCENT, SIMULATION_STEP_SECONDS } from './params';

const startWorking = () => {
  const engine = createCropEngine();
  engine.confirmParameters();
  engine.completePreflight();
  while (engine.state.phase === 'takeoff') engine.tick();
  return engine;
};

const runUntil = (
  engine: ReturnType<typeof createCropEngine>,
  predicate: () => boolean,
  limit = 100000
) => {
  for (let index = 0; index < limit && !predicate(); index += 1) engine.tick();
  expect(predicate()).toBe(true);
};

describe('crop fixed-step engine', () => {
  it('advances time by exactly one 50 Hz fixed step', () => {
    const engine = startWorking();
    const before = engine.state.accumulators.elapsedSeconds;
    engine.tick();
    expect(engine.state.accumulators.elapsedSeconds - before).toBeCloseTo(
      SIMULATION_STEP_SECONDS,
      12
    );
  });

  it('does not integrate during briefing, preflight, or summary', () => {
    const engine = createCropEngine();
    const briefing = engine.snapshot();
    engine.tick();
    expect(engine.snapshot()).toEqual(briefing);

    engine.confirmParameters();
    const preflight = engine.snapshot();
    engine.tick();
    expect(engine.snapshot()).toEqual(preflight);

    engine.state.phase = 'summary';
    const summary = engine.snapshot();
    engine.tick();
    expect(engine.snapshot()).toEqual(summary);
  });

  it('freezes all simulation state while paused', () => {
    const engine = startWorking();
    for (let index = 0; index < 20; index += 1) engine.tick();
    engine.setPaused(true);
    const before = engine.snapshot();
    const grid = Array.from(engine.doseGrid);
    for (let index = 0; index < 100; index += 1) engine.tick({ forward: 1, strafe: 1, yaw: 1 });
    expect(engine.snapshot()).toEqual(before);
    expect(Array.from(engine.doseGrid)).toEqual(grid);
  });

  it('uses the same motion integrator for equivalent automatic and manual input', () => {
    const engine = startWorking();
    const input = { forward: 0.6, strafe: -0.25, yaw: 0.3 };
    const automatic = integrateCropMotion(engine.state, input, 1, SIMULATION_STEP_SECONDS);
    engine.setMode('manual');
    const manual = integrateCropMotion(engine.state, input, 1, SIMULATION_STEP_SECONDS);
    expect(manual).toEqual(automatic);
  });

  it('returns, refills, and restores the saved spray breakpoint', () => {
    const engine = startWorking();
    engine.state.tankLiters = 0.8 * 0.08;
    engine.tick();
    expect(engine.state.phase).toBe('returning');
    const resume = engine.state.resumePoint;
    expect(resume).toBeDefined();

    runUntil(engine, () => engine.state.phase === 'refilling');
    runUntil(engine, () => engine.state.phase === 'working');
    expect(engine.state.working.waypointIndex).toBe(resume?.waypointIndex);
    expect(engine.state.working.segmentProgress).toBeCloseTo(resume?.segmentProgress ?? 0, 12);
    expect(engine.state.drone.position).toEqual(resume?.position);
    expect(engine.state.accumulators.refillCount).toBe(1);
  });

  it('does not count already treated cells again after breakpoint resume', () => {
    const engine = startWorking();
    runUntil(engine, () => engine.state.accumulators.sprayedCellCount > 0);
    engine.state.tankLiters = 0.8 * 0.08;
    engine.tick();
    const coveredBeforeReturn = engine.state.accumulators.sprayedCellCount;
    runUntil(engine, () => engine.state.phase === 'working');
    expect(engine.state.accumulators.sprayedCellCount).toBe(coveredBeforeReturn);
  });

  it('lands when low battery triggers return-to-home', () => {
    const engine = startWorking();
    engine.state.battery = LOW_BATTERY_RTL_PERCENT;
    engine.tick();
    expect(engine.state.phase).toBe('returning');
    expect(engine.state.returnPurpose).toBe('land');
    runUntil(engine, () => engine.state.phase === 'summary');
    expect(engine.state.endReason).toBe('manual-finish');
  });

  it('ends exceptionally when the battery is exhausted', () => {
    const engine = startWorking();
    engine.state.battery = 0.001;
    engine.tick();
    expect(engine.state.phase).toBe('summary');
    expect(engine.state.endReason).toBe('battery-exhausted');
  });

  it('ends when the tank is exhausted and refilling is disabled', () => {
    const engine = createCropEngine(undefined, { refillEnabled: false });
    engine.confirmParameters();
    engine.completePreflight();
    runUntil(engine, () => engine.state.phase === 'working');
    engine.state.tankLiters = 0;
    engine.tick(neutralScenarioInput);
    expect(engine.state.phase).toBe('summary');
    expect(engine.state.endReason).toBe('tank-exhausted-no-refill');
  });

  it('completes the default mission with two refills and calibrated deposition quality', () => {
    const engine = startWorking();
    runUntil(engine, () => engine.state.phase === 'summary', 150000);
    const summary = engine.summary();
    expect(engine.state.endReason).toBe('coverage-complete');
    expect(summary.refillCount).toBe(2);
    expect(summary.coverageRatio).toBeGreaterThanOrEqual(0.95);
    expect(summary.overSprayRatio).toBe(0);
    expect(summary.coefficientOfVariation).toBeLessThan(0.05);
  });
});
