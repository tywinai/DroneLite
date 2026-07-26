import { describe, expect, it } from 'vitest';
import { moduleSnapshots } from '../../../content/catalog.js';
import { AppError } from '../../../types/errors.js';
import { assemblyAdapter } from './assembly.js';
import { submitContextFor, feedbackContextFor } from './testContext.test-support.js';

const STEP_SLOTS: Record<string, string[]> = {
  frame: ['frame'],
  pdb: ['pdb'],
  motors: ['motors-front-right', 'motors-rear-left', 'motors-front-left', 'motors-rear-right'],
  esc: ['esc-front-right', 'esc-rear-left', 'esc-front-left', 'esc-rear-right'],
  controller: ['controller'],
  power: ['power'],
  receiver: ['receiver'],
  gps: ['gps'],
};

function fullyAssembled() {
  const completedSlotsByStep: Record<string, string[]> = {};
  const steps = (moduleSnapshots.assembly.content as { steps: Array<{ id: string }> }).steps;
  for (const step of steps) {
    completedSlotsByStep[step.id] = [...STEP_SLOTS[step.id]];
  }
  return { completedSlotsByStep, errors: [] as Array<{ kind: 'wrong_part' | 'wrong_order' | 'wrong_station'; stepId: string }> };
}

describe('assemblyAdapter', () => {
  it('scores a clean full assembly as 100 and passing', () => {
    const result = assemblyAdapter.score(fullyAssembled(), submitContextFor('assembly'));
    expect(result.automaticScore).toBe(100);
    expect(result.passed).toBe(true);
    expect(result.scoreBreakdown.penalty).toBe(0);
  });

  it('deducts per error kind and never drops below zero', () => {
    const checkpoint = fullyAssembled();
    checkpoint.errors = [
      { kind: 'wrong_part', stepId: 'frame' },
      { kind: 'wrong_order', stepId: 'motors' },
      { kind: 'wrong_station', stepId: 'esc' },
    ];
    const result = assemblyAdapter.score(checkpoint, submitContextFor('assembly'));
    // 100 - 6 - 4 - 4 = 86
    expect(result.automaticScore).toBe(86);
    expect(result.scoreBreakdown.wrongPart).toBe(1);
    expect(result.scoreBreakdown.wrongOrder).toBe(1);
    expect(result.scoreBreakdown.wrongStation).toBe(1);
  });

  it('scores partial completion by station ratio', () => {
    const checkpoint = fullyAssembled();
    // Drop all four motor stations: 15 of ~... slots remain.
    checkpoint.completedSlotsByStep.motors = [];
    const result = assemblyAdapter.score(checkpoint, submitContextFor('assembly'));
    expect(result.automaticScore).toBeLessThan(100);
    expect(result.passed).toBe(false);
  });

  it('blocks submit until every station of every step is complete', () => {
    const incomplete = fullyAssembled();
    incomplete.completedSlotsByStep.gps = [];
    expect(assemblyAdapter.canSubmit(incomplete, submitContextFor('assembly')).allowed).toBe(false);
    expect(assemblyAdapter.canSubmit(fullyAssembled(), submitContextFor('assembly')).allowed).toBe(true);
  });

  it('rejects unknown steps and slots in the checkpoint', () => {
    expect(() =>
      assemblyAdapter.canSubmit(
        { completedSlotsByStep: { bogus: ['x'] }, errors: [] },
        submitContextFor('assembly')
      )
    ).toThrow(AppError);
    expect(() =>
      assemblyAdapter.canSubmit(
        { completedSlotsByStep: { frame: ['not-a-slot'] }, errors: [] },
        submitContextFor('assembly')
      )
    ).toThrow(AppError);
  });

  it('rejects station regression but allows growth and error appends', () => {
    const prev = { completedSlotsByStep: { motors: ['motors-front-right'] }, errors: [] };
    const grown = {
      completedSlotsByStep: { motors: ['motors-front-right', 'motors-rear-left'] },
      errors: [{ kind: 'wrong_part' as const, stepId: 'motors' }],
    };
    expect(assemblyAdapter.validateTransition(prev, grown, [])).toEqual(grown);
    const regressed = { completedSlotsByStep: { motors: [] }, errors: [] };
    expect(() => assemblyAdapter.validateTransition(prev, regressed, [])).toThrow(AppError);
  });

  it('withholds error detail for an open exam and releases it once closed', () => {
    const result = assemblyAdapter.score(
      { completedSlotsByStep: { frame: ['frame'] }, errors: [{ kind: 'wrong_part', stepId: 'frame' }] },
      submitContextFor('assembly')
    );
    const withheld = assemblyAdapter.projectFeedback(
      result,
      feedbackContextFor('assembly', { mode: 'exam', assignmentStatus: 'published', remainingAttempts: 1 })
    ) as { detail?: unknown; summary?: unknown };
    expect(withheld.detail).toBeUndefined();
    expect(withheld.summary).toBeDefined();

    const released = assemblyAdapter.projectFeedback(
      result,
      feedbackContextFor('assembly', { mode: 'exam', assignmentStatus: 'closed', remainingAttempts: 0 })
    ) as { detail?: unknown };
    expect(released.detail).toBeDefined();
  });
});
