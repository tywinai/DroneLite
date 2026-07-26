import { describe, expect, it } from 'vitest';
import { faultAdapter } from './fault.js';
import { submitContextFor, feedbackContextFor } from './testContext.test-support.js';

/**
 * Scenario power-module-5v-loss (from the backend fault course snapshot):
 *   requiredProbeIds: 4 probes (battery.main, power-module.input, .5v-out, fc.usb)
 *   correctCauseIds: ['power-module']
 *   correctRemedyIds: ['replace-power-module']
 *   exam.minRequiredProbes: 4 (== base, so exam does not raise the threshold)
 */
const REQUIRED_PROBES = [
  'probe.battery.main',
  'probe.power-module.input',
  'probe.power-module.5v-out',
  'probe.fc.usb',
];

function fullyCorrect() {
  return {
    scenarioId: 'power-module-5v-loss',
    measuredProbeIds: [...REQUIRED_PROBES],
    submittedCauseId: 'power-module',
    causeSubmitted: true,
    appliedRemedies: ['replace-power-module'],
    verified: true,
    hintsUsed: 0,
  };
}

describe('faultAdapter', () => {
  it('scores a fully correct practice attempt at 100 and passes', () => {
    const result = faultAdapter.score(
      fullyCorrect(),
      submitContextFor('fault', { mode: 'practice' })
    );
    // cause 40 + probes 25 + remedy 20 + verify 15 = 100
    expect(result.automaticScore).toBe(100);
    expect(result.passed).toBe(true);
    expect(result.scoreBreakdown).toMatchObject({ cause: 40, remedy: 20, verify: 15 });
  });

  it('scores exam probe coverage with the exam probe weight', () => {
    // exam probeWeight is 30, full 4/4 coverage → probes 30.
    const result = faultAdapter.score(
      fullyCorrect(),
      submitContextFor('fault', { mode: 'exam', passScore: 80 })
    );
    expect(result.scoreBreakdown).toMatchObject({ probes: 30 });
    // cause 40 + probes 30 + remedy 20 + verify 15 = 105 → clamped 100
    expect(result.automaticScore).toBe(100);
  });

  it('reduces the probe score for partial coverage', () => {
    const checkpoint = { ...fullyCorrect(), measuredProbeIds: REQUIRED_PROBES.slice(0, 2) };
    const result = faultAdapter.score(
      checkpoint,
      submitContextFor('fault', { mode: 'practice', passScore: 60 })
    );
    // practice probeWeight 25, covered 2/4 → probes round(0.5*25)=13 (rounded)
    expect(result.scoreBreakdown).toMatchObject({ probes: Math.round((2 / 4) * 25) });
  });

  it('applies an exam hint penalty', () => {
    const checkpoint = { ...fullyCorrect(), hintsUsed: 2 };
    const result = faultAdapter.score(
      checkpoint,
      submitContextFor('fault', { mode: 'exam', passScore: 80 })
    );
    // penalty = min(15, 2*3) = 6
    expect(result.scoreBreakdown).toMatchObject({ penalties: 6 });
  });

  it('fails when the root cause is wrong even if verified', () => {
    const checkpoint = { ...fullyCorrect(), submittedCauseId: 'controller' };
    const result = faultAdapter.score(
      checkpoint,
      submitContextFor('fault', { mode: 'practice', passScore: 60 })
    );
    expect(result.scoreBreakdown).toMatchObject({ cause: 0 });
    expect(result.passed).toBe(false);
  });

  it('blocks submit until cause and verification are present', () => {
    const noCause = faultAdapter.canSubmit(
      { ...fullyCorrect(), causeSubmitted: false, submittedCauseId: null },
      submitContextFor('fault')
    );
    expect(noCause.allowed).toBe(false);

    const noVerify = faultAdapter.canSubmit(
      { ...fullyCorrect(), verified: false },
      submitContextFor('fault')
    );
    expect(noVerify.allowed).toBe(false);

    expect(faultAdapter.canSubmit(fullyCorrect(), submitContextFor('fault')).allowed).toBe(true);
  });

  it('rejects switching scenario mid-attempt and probe regression', () => {
    expect(() =>
      faultAdapter.validateTransition(
        { ...fullyCorrect(), scenarioId: 'power-module-5v-loss' },
        { ...fullyCorrect(), scenarioId: 'battery-intermittent-drop' },
        []
      )
    ).toThrow();
    expect(() =>
      faultAdapter.validateTransition(
        { ...fullyCorrect(), measuredProbeIds: REQUIRED_PROBES.slice(0, 2) },
        { ...fullyCorrect(), measuredProbeIds: REQUIRED_PROBES.slice(0, 1) },
        []
      )
    ).toThrow();
  });

  it('withholds detail reasons for an open exam and releases them once closed', () => {
    const result = faultAdapter.score(
      { ...fullyCorrect(), submittedCauseId: 'controller' },
      submitContextFor('fault', { mode: 'exam' })
    );
    const withheld = faultAdapter.projectFeedback(
      result,
      feedbackContextFor('fault', {
        mode: 'exam',
        assignmentStatus: 'published',
        remainingAttempts: 1,
      })
    ) as { detail?: unknown; summary?: unknown };
    expect(withheld.detail).toBeUndefined();
    expect(withheld.summary).toBeDefined();

    const released = faultAdapter.projectFeedback(
      result,
      feedbackContextFor('fault', { mode: 'exam', assignmentStatus: 'closed', remainingAttempts: 0 })
    ) as { detail?: { details?: string[] } };
    expect(released.detail?.details).toBeDefined();
  });
});
