import { describe, expect, it } from 'vitest';
import { flightAdapter } from './flight.js';
import { submitContextFor, feedbackContextFor } from './testContext.test-support.js';

/**
 * Flight scoring recomputes `calculateTrainingScore` server-side from the
 * summarized metrics. A perfect run (zero error integral, zero drift, zero
 * control variation, clean landing, no boundary violations, completed) scores
 * 100; incomplete runs are scaled to 60% and boundary violations deduct 3 each.
 */

function perfectMetrics() {
  return {
    altitudeErrorIntegral: 0,
    airborneSeconds: 10,
    maxHorizontalDrift: 0,
    controlVariation: 0,
    boundaryViolations: 0,
    landingError: 0,
    landingSpeed: 0,
  };
}

function completedCheckpoint(overrides = {}) {
  return {
    reachedStages: ['preflight', 'armed', 'takeoff', 'hover', 'yaw', 'landing', 'completed'],
    metrics: perfectMetrics(),
    completed: true,
    ...overrides,
  };
}

describe('flightAdapter', () => {
  it('scores a clean completed flight at 100 and passes', () => {
    const result = flightAdapter.score(completedCheckpoint(), submitContextFor('flight'));
    expect(result.automaticScore).toBe(100);
    expect(result.passed).toBe(true);
  });

  it('scales an incomplete flight to 60 percent of the base score', () => {
    const result = flightAdapter.score(
      completedCheckpoint({ completed: false }),
      submitContextFor('flight', { passScore: 80 })
    );
    // base 100 * 0.6 = 60
    expect(result.automaticScore).toBe(60);
    expect(result.passed).toBe(false);
  });

  it('deducts three points per boundary violation', () => {
    const result = flightAdapter.score(
      completedCheckpoint({ metrics: { ...perfectMetrics(), boundaryViolations: 2 } }),
      submitContextFor('flight')
    );
    expect(result.automaticScore).toBe(94);
  });

  it('blocks submit until the flight is completed', () => {
    expect(
      flightAdapter.canSubmit(completedCheckpoint({ completed: false }), submitContextFor('flight'))
        .allowed
    ).toBe(false);
    expect(flightAdapter.canSubmit(completedCheckpoint(), submitContextFor('flight')).allowed).toBe(
      true
    );
  });

  it('rejects metric regression and un-completing', () => {
    expect(() =>
      flightAdapter.validateTransition(
        completedCheckpoint({ metrics: { ...perfectMetrics(), airborneSeconds: 10 } }),
        completedCheckpoint({ metrics: { ...perfectMetrics(), airborneSeconds: 5 } }),
        []
      )
    ).toThrow();
    expect(() =>
      flightAdapter.validateTransition(
        completedCheckpoint(),
        completedCheckpoint({ completed: false }),
        []
      )
    ).toThrow();
  });

  it('rejects out-of-range metrics at parse time', () => {
    expect(() =>
      flightAdapter.parseCheckpoint({
        reachedStages: ['preflight'],
        metrics: { ...perfectMetrics(), maxHorizontalDrift: -1 },
        completed: false,
      })
    ).toThrow();
  });

  it('withholds detail for an open exam and releases it once closed', () => {
    const result = flightAdapter.score(
      completedCheckpoint({ metrics: { ...perfectMetrics(), boundaryViolations: 5 } }),
      submitContextFor('flight', { mode: 'exam' })
    );
    const withheld = flightAdapter.projectFeedback(
      result,
      feedbackContextFor('flight', { mode: 'exam', assignmentStatus: 'published', remainingAttempts: 1 })
    ) as { detail?: unknown; summary?: unknown };
    expect(withheld.detail).toBeUndefined();
    expect(withheld.summary).toBeDefined();

    const released = flightAdapter.projectFeedback(
      result,
      feedbackContextFor('flight', { mode: 'exam', assignmentStatus: 'closed', remainingAttempts: 0 })
    ) as { detail?: unknown };
    expect(released.detail).toBeDefined();
  });
});
