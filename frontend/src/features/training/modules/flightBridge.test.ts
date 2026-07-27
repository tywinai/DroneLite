import { describe, expect, it } from 'vitest';
import { toFlightCheckpoint, fromFlightCheckpoint, flightStageEvent } from './flightBridge';

const metrics = {
  altitudeErrorIntegral: 12.5,
  airborneSeconds: 30,
  maxHorizontalDrift: 1.2,
  controlVariation: 18,
  boundaryViolations: 1,
  landingError: 0.4,
  landingSpeed: 0.8,
};

describe('flightBridge', () => {
  it('projects reached stages and summarized metrics, copying containers', () => {
    const reachedStages = new Set(['preflight', 'takeoff']);
    const checkpoint = toFlightCheckpoint({ reachedStages, metrics, completed: false });
    expect(checkpoint.reachedStages).toEqual(['preflight', 'takeoff']);
    expect(checkpoint.metrics).toEqual(metrics);
    expect(checkpoint.metrics).not.toBe(metrics);
    expect(checkpoint.completed).toBe(false);
  });

  it('restores stages, metrics and completion from a server checkpoint', () => {
    const restored = fromFlightCheckpoint({
      reachedStages: ['preflight', 'hover', 'completed'],
      metrics,
      completed: true,
    });
    expect(restored.reachedStages).toEqual(['preflight', 'hover', 'completed']);
    expect(restored.metrics).toEqual(metrics);
    expect(restored.completed).toBe(true);
  });

  it('degrades malformed input to preflight with zeroed metrics', () => {
    expect(fromFlightCheckpoint(null)).toEqual({
      reachedStages: [],
      metrics: {
        altitudeErrorIntegral: 0,
        airborneSeconds: 0,
        maxHorizontalDrift: 0,
        controlVariation: 0,
        boundaryViolations: 0,
        landingError: 0,
        landingSpeed: 0,
      },
      completed: false,
    });
  });

  it('replaces non-finite metric values with zero', () => {
    const restored = fromFlightCheckpoint({
      reachedStages: [],
      metrics: { altitudeErrorIntegral: Number.NaN, airborneSeconds: 'bad' },
      completed: false,
    });
    expect(restored.metrics.altitudeErrorIntegral).toBe(0);
    expect(restored.metrics.airborneSeconds).toBe(0);
  });

  it('builds a stable stage event', () => {
    const event = flightStageEvent('hover');
    expect(event.kind).toBe('stage_completed');
    expect(event.payload).toEqual({ stageId: 'hover' });
    expect(typeof event.clientEventId).toBe('string');
  });
});
