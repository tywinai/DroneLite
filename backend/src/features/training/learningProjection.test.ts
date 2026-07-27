import { describe, expect, it } from 'vitest';
import {
  projectAssignmentLearning,
  projectSelfPracticeLearning,
  projectStudentLearning,
} from './learningProjection.js';
import type { AttemptLearningInput, PublishedEvaluationView } from './types.js';

const assignmentId = '09bca8d7-35a1-49d4-b84d-42eebc7157c3';
const studentId = 'c999ef7c-98ba-43e9-a0ef-3264d9930110';

function attempt(
  id: string,
  score: number,
  submittedAt: string,
  elapsedSeconds: number
): AttemptLearningInput {
  return {
    id,
    assignmentId,
    studentId,
    moduleKey: 'structure',
    attemptNumber: Number(id.at(-1)),
    status: 'submitted',
    automaticScore: score,
    elapsedSeconds,
    submittedAt: new Date(submittedAt),
  };
}

describe('learning projections', () => {
  it('uses highest score, then earlier submission, and published final score', () => {
    const evaluation: PublishedEvaluationView = {
      id: 'evaluation-1',
      version: 1,
      automaticScoreSnapshot: 90,
      finalScore: 88,
      reason: '综合过程表现调整',
      comment: '操作规范。',
      publishedAt: new Date('2026-07-26T12:00:00.000Z'),
    };
    const result = projectAssignmentLearning({
      assignmentId,
      studentId,
      passScore: 80,
      attempts: [
        attempt('attempt-1', 90, '2026-07-26T10:00:00.000Z', 100),
        attempt('attempt-2', 90, '2026-07-26T11:00:00.000Z', 120),
        {
          ...attempt('attempt-3', 70, '2026-07-26T09:00:00.000Z', 20),
          status: 'in_progress',
          automaticScore: null,
          submittedAt: null,
        },
      ],
      publishedEvaluations: [evaluation],
    });

    expect(result).toMatchObject({
      attemptCount: 3,
      submittedCount: 2,
      bestAttemptId: 'attempt-1',
      bestAutomaticScore: 90,
      finalScore: 88,
      passed: true,
      durationSeconds: 220,
      inProgressAttemptId: 'attempt-3',
    });
  });

  it('keeps self-practice attempts out of formal assignment totals', () => {
    const formal = attempt('attempt-1', 85, '2026-07-26T10:00:00.000Z', 100);
    const selfPractice: AttemptLearningInput = {
      ...formal,
      id: 'practice-1',
      assignmentId: null,
      attemptNumber: 1,
      automaticScore: 100,
      elapsedSeconds: 500,
    };

    const formalProjection = projectAssignmentLearning({
      assignmentId,
      studentId,
      passScore: 80,
      attempts: [formal, selfPractice],
      publishedEvaluations: [],
    });
    const practiceProjection = projectSelfPracticeLearning([formal, selfPractice]);

    expect(formalProjection).toMatchObject({
      attemptCount: 1,
      bestAutomaticScore: 85,
      durationSeconds: 100,
    });
    expect(practiceProjection).toEqual([
      expect.objectContaining({
        source: 'self_practice',
        bestAutomaticScore: 100,
        durationSeconds: 500,
      }),
    ]);
  });

  it('projects an honest student learning summary from self-practice attempts', () => {
    const practice = (
      overrides: Partial<AttemptLearningInput> & { id: string; moduleKey: AttemptLearningInput['moduleKey'] }
    ): AttemptLearningInput => ({
      assignmentId: null,
      studentId,
      attemptNumber: 1,
      status: 'submitted',
      automaticScore: 80,
      elapsedSeconds: 120,
      submittedAt: new Date('2026-07-20T10:00:00.000Z'),
      ...overrides,
    });

    const summary = projectStudentLearning([
      practice({ id: 'a1', moduleKey: 'structure', automaticScore: 70, elapsedSeconds: 100, submittedAt: new Date('2026-07-20T10:00:00.000Z') }),
      practice({ id: 'a2', moduleKey: 'structure', automaticScore: 90, elapsedSeconds: 150, submittedAt: new Date('2026-07-22T10:00:00.000Z') }),
      practice({ id: 'a3', moduleKey: 'flight', automaticScore: 60, elapsedSeconds: 200, submittedAt: new Date('2026-07-25T10:00:00.000Z') }),
      // in-progress attempt contributes to attemptCount but not to score/duration.
      practice({ id: 'a4', moduleKey: 'flight', status: 'in_progress', automaticScore: null, submittedAt: null }),
    ]);

    // Two modules practiced out of five; average of per-module best scores: (90 + 60) / 2 = 75.
    expect(summary.summary).toEqual({
      practicedModules: 2,
      totalModules: 5,
      averageBestScore: 75,
      totalDurationSeconds: 250 + 200,
    });
    const structure = summary.modules.find((module) => module.moduleKey === 'structure');
    expect(structure).toMatchObject({
      label: '结构认知',
      attemptCount: 2,
      submittedCount: 2,
      bestAutomaticScore: 90,
      durationSeconds: 250,
    });
    // recentRecords: submitted only, newest first; the in-progress attempt is excluded.
    expect(summary.recentRecords.map((record) => record.attemptId)).toEqual(['a3', 'a2', 'a1']);
    expect(summary.recentRecords[0]).toMatchObject({ moduleKey: 'flight', label: '飞行仿真', automaticScore: 60 });
  });

  it('returns null average and empty records when no self-practice exists', () => {
    const summary = projectStudentLearning([]);
    expect(summary.summary).toEqual({
      practicedModules: 0,
      totalModules: 5,
      averageBestScore: null,
      totalDurationSeconds: 0,
    });
    expect(summary.modules).toEqual([]);
    expect(summary.recentRecords).toEqual([]);
  });
});
