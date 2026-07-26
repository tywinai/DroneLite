import { describe, expect, it } from 'vitest';
import { AppError } from '../../../types/errors.js';
import { moduleSnapshots } from '../../../content/catalog.js';
import { structureAdapter } from './structure.js';
import { feedbackContextFor, submitContextFor } from './testContext.test-support.js';

const snapshot = moduleSnapshots.structure.content as {
  stages: Array<{ id: string }>;
  assessment: Array<{ id: string; correctOptionId: string }>;
};
const allStageIds = snapshot.stages.map((stage) => stage.id);
const questions = snapshot.assessment;

function fullyCorrectAnswers(): Record<string, string> {
  return Object.fromEntries(questions.map((q) => [q.id, q.correctOptionId]));
}

describe('structureAdapter', () => {
  it('scores a fully correct submission at 100 and passes', () => {
    const result = structureAdapter.score(
      { completedStageIds: allStageIds, answers: fullyCorrectAnswers() },
      submitContextFor('structure')
    );
    expect(result.automaticScore).toBe(100);
    expect(result.passed).toBe(true);
    expect(result.scoreBreakdown).toMatchObject({ correct: questions.length, total: questions.length });
  });

  it('recomputes the score from answers and ignores any client total', () => {
    const answers = fullyCorrectAnswers();
    // Break exactly one answer.
    answers[questions[0].id] = '__wrong__';
    const result = structureAdapter.score(
      { completedStageIds: allStageIds, answers },
      submitContextFor('structure')
    );
    const expected = Math.round(((questions.length - 1) / questions.length) * 100);
    expect(result.automaticScore).toBe(expected);
    expect(result.passed).toBe(expected >= 80);
  });

  it('is deterministic for identical input', () => {
    const input = { completedStageIds: allStageIds, answers: fullyCorrectAnswers() };
    const a = structureAdapter.score(input, submitContextFor('structure'));
    const b = structureAdapter.score(input, submitContextFor('structure'));
    expect(a).toEqual(b);
  });

  it('gates submit until every stage and question is done', () => {
    const partial = structureAdapter.canSubmit(
      { completedStageIds: [allStageIds[0]], answers: {} },
      submitContextFor('structure')
    );
    expect(partial.allowed).toBe(false);

    const full = structureAdapter.canSubmit(
      { completedStageIds: allStageIds, answers: fullyCorrectAnswers() },
      submitContextFor('structure')
    );
    expect(full.allowed).toBe(true);
  });

  it('rejects a checkpoint that regresses completed stages', () => {
    expect(() =>
      structureAdapter.validateTransition(
        { completedStageIds: [allStageIds[0], allStageIds[1]], answers: {} },
        { completedStageIds: [allStageIds[0]], answers: {} },
        []
      )
    ).toThrow(AppError);
  });

  it('rejects unknown stage or question ids at the scored path', () => {
    expect(() =>
      structureAdapter.canSubmit(
        { completedStageIds: ['__ghost__'], answers: {} },
        submitContextFor('structure')
      )
    ).toThrow();
    expect(() =>
      structureAdapter.score(
        { completedStageIds: allStageIds, answers: { __ghost__: 'x' } },
        submitContextFor('structure')
      )
    ).toThrow();
  });

  it('withholds detail for an open exam with attempts remaining but keeps public summary', () => {
    const result = structureAdapter.score(
      { completedStageIds: allStageIds, answers: fullyCorrectAnswers() },
      submitContextFor('structure')
    );
    const projected = structureAdapter.projectFeedback(
      result,
      feedbackContextFor('structure', { mode: 'exam', assignmentStatus: 'published', remainingAttempts: 1 })
    );
    expect(projected).toHaveProperty('summary');
    expect(projected).not.toHaveProperty('incorrectQuestionIds');
    expect(projected).not.toHaveProperty('reviewStageIds');
  });

  it('reveals full detail for practice and for a closed exam', () => {
    const answers = fullyCorrectAnswers();
    answers[questions[0].id] = '__wrong__';
    const result = structureAdapter.score(
      { completedStageIds: allStageIds, answers },
      submitContextFor('structure', { mode: 'practice' })
    );
    const practice = structureAdapter.projectFeedback(
      result,
      feedbackContextFor('structure', { mode: 'practice', assignmentStatus: null, remainingAttempts: null })
    );
    expect(practice).toHaveProperty('detail');

    const closed = structureAdapter.projectFeedback(
      result,
      feedbackContextFor('structure', { mode: 'exam', assignmentStatus: 'closed', remainingAttempts: 0 })
    );
    expect(closed).toHaveProperty('detail');
  });
});
