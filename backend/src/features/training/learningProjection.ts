import type { PoolClient } from 'pg';
import { evaluationRepository, type EvaluationRepository } from '../evaluations/repository.js';
import { toPublishedEvaluationView } from '../evaluations/types.js';
import {
  trainingModuleKeys,
  trainingModuleLabels,
  type AssignmentAvailability,
  type TrainingModuleKey,
} from '../assignments/types.js';
import { trainingRepository, type TrainingRepository } from './repository.js';
import type {
  AssignmentLearningProjection,
  AttemptLearningInput,
  PublishedEvaluationView,
  SelfPracticeLearningProjection,
  StudentLearningSummary,
} from './types.js';

interface ProjectionInput {
  assignmentId: string;
  studentId: string;
  passScore: number;
  attempts: AttemptLearningInput[];
  publishedEvaluations: PublishedEvaluationView[];
  availability?: AssignmentAvailability | null;
}

function compareBest(left: AttemptLearningInput, right: AttemptLearningInput): number {
  const scoreDifference = (right.automaticScore ?? -1) - (left.automaticScore ?? -1);
  if (scoreDifference !== 0) return scoreDifference;
  const submittedDifference =
    (left.submittedAt?.getTime() ?? Number.MAX_SAFE_INTEGER) -
    (right.submittedAt?.getTime() ?? Number.MAX_SAFE_INTEGER);
  if (submittedDifference !== 0) return submittedDifference;
  return left.id.localeCompare(right.id);
}

export function projectAssignmentLearning(input: ProjectionInput): AssignmentLearningProjection {
  const scopedAttempts = input.attempts.filter(
    (attempt) =>
      attempt.assignmentId === input.assignmentId && attempt.studentId === input.studentId
  );
  const submitted = scopedAttempts
    .filter(
      (attempt) =>
        attempt.status === 'submitted' &&
        attempt.automaticScore !== null &&
        attempt.submittedAt !== null
    )
    .sort(compareBest);
  const best = submitted[0] ?? null;
  const latestEvaluation =
    [...input.publishedEvaluations].sort((left, right) => {
      const publishedDifference = right.publishedAt.getTime() - left.publishedAt.getTime();
      return publishedDifference !== 0 ? publishedDifference : right.version - left.version;
    })[0] ?? null;
  const finalScore = latestEvaluation?.finalScore ?? best?.automaticScore ?? null;

  return {
    assignmentId: input.assignmentId,
    studentId: input.studentId,
    attemptCount: scopedAttempts.length,
    submittedCount: submitted.length,
    inProgressAttemptId:
      scopedAttempts.find((attempt) => attempt.status === 'in_progress')?.id ?? null,
    bestAttemptId: best?.id ?? null,
    bestAutomaticScore: best?.automaticScore ?? null,
    finalScore,
    passed: finalScore !== null && finalScore >= input.passScore,
    durationSeconds: submitted.reduce((total, attempt) => total + attempt.elapsedSeconds, 0),
    availability: input.availability ?? null,
    latestPublishedEvaluation: latestEvaluation,
  };
}

export function projectSelfPracticeLearning(
  attempts: AttemptLearningInput[]
): SelfPracticeLearningProjection[] {
  const byModule = new Map<TrainingModuleKey, AttemptLearningInput[]>();
  for (const attempt of attempts) {
    if (attempt.assignmentId !== null) continue;
    const current = byModule.get(attempt.moduleKey) ?? [];
    current.push(attempt);
    byModule.set(attempt.moduleKey, current);
  }

  return [...byModule.entries()].map(([moduleKey, scoped]) => {
    const submitted = scoped.filter(
      (attempt) => attempt.status === 'submitted' && attempt.automaticScore !== null
    );
    return {
      source: 'self_practice' as const,
      moduleKey,
      attemptCount: scoped.length,
      submittedCount: submitted.length,
      bestAutomaticScore:
        submitted.length === 0
          ? null
          : Math.max(...submitted.map((attempt) => attempt.automaticScore ?? 0)),
      durationSeconds: submitted.reduce((total, attempt) => total + attempt.elapsedSeconds, 0),
    };
  });
}

/**
 * Pure projection of a student's self-practice history into the learning-centre
 * DTO. Every figure is derived from real submitted attempts — there are no
 * course-authored notes or coaching suggestions, because self-practice data
 * cannot support them. `recentRecords` are the most recently submitted attempts
 * (newest first), capped at `recentLimit`.
 */
export function projectStudentLearning(
  attempts: AttemptLearningInput[],
  recentLimit = 10
): StudentLearningSummary {
  const modules = projectSelfPracticeLearning(attempts)
    .map((projection) => ({
      moduleKey: projection.moduleKey,
      label: trainingModuleLabels[projection.moduleKey],
      attemptCount: projection.attemptCount,
      submittedCount: projection.submittedCount,
      bestAutomaticScore: projection.bestAutomaticScore,
      durationSeconds: projection.durationSeconds,
    }))
    .sort((left, right) => left.moduleKey.localeCompare(right.moduleKey));

  const scored = modules.filter((module) => module.bestAutomaticScore !== null);
  const averageBestScore =
    scored.length === 0
      ? null
      : Math.round(
          scored.reduce((total, module) => total + (module.bestAutomaticScore ?? 0), 0) /
            scored.length
        );

  const recentRecords = attempts
    .filter(
      (attempt): attempt is AttemptLearningInput & { submittedAt: Date; automaticScore: number } =>
        attempt.status === 'submitted' &&
        attempt.submittedAt !== null &&
        attempt.automaticScore !== null
    )
    .sort((left, right) => right.submittedAt.getTime() - left.submittedAt.getTime())
    .slice(0, recentLimit)
    .map((attempt) => ({
      attemptId: attempt.id,
      moduleKey: attempt.moduleKey,
      label: trainingModuleLabels[attempt.moduleKey],
      automaticScore: attempt.automaticScore,
      submittedAt: attempt.submittedAt.toISOString(),
    }));

  return {
    summary: {
      practicedModules: modules.length,
      totalModules: trainingModuleKeys.length,
      averageBestScore,
      totalDurationSeconds: modules.reduce((total, module) => total + module.durationSeconds, 0),
    },
    modules,
    recentRecords,
  };
}

export function createLearningProjectionService(dependencies: {
  training: Pick<
    TrainingRepository,
    | 'listAttemptsForProjection'
    | 'listAttemptsForProjectionWithClient'
    | 'listSelfPracticeForProjection'
  >;
  evaluations: Pick<EvaluationRepository, 'listPublished' | 'listPublishedWithClient'>;
}) {
  return {
    /** Honest self-practice learning summary for the student learning centre. */
    async getStudentLearningSummary(studentId: string): Promise<StudentLearningSummary> {
      const attempts = await dependencies.training.listSelfPracticeForProjection(studentId);
      return projectStudentLearning(attempts);
    },

    async getAssignmentProjection(
      assignmentId: string,
      studentId: string,
      passScore: number,
      availability: AssignmentAvailability | null = null
    ): Promise<AssignmentLearningProjection> {
      const [attempts, evaluations] = await Promise.all([
        dependencies.training.listAttemptsForProjection(assignmentId, studentId),
        dependencies.evaluations.listPublished(assignmentId, studentId),
      ]);
      return projectAssignmentLearning({
        assignmentId,
        studentId,
        passScore,
        attempts,
        publishedEvaluations: evaluations
          .map(toPublishedEvaluationView)
          .filter((value): value is PublishedEvaluationView => value !== null),
        availability,
      });
    },

    async getAssignmentProjectionWithClient(
      client: PoolClient,
      assignmentId: string,
      studentId: string,
      passScore: number,
      availability: AssignmentAvailability | null = null
    ): Promise<AssignmentLearningProjection> {
      const [attempts, evaluations] = await Promise.all([
        dependencies.training.listAttemptsForProjectionWithClient(client, assignmentId, studentId),
        dependencies.evaluations.listPublishedWithClient(client, assignmentId, studentId),
      ]);
      return projectAssignmentLearning({
        assignmentId,
        studentId,
        passScore,
        attempts,
        publishedEvaluations: evaluations
          .map(toPublishedEvaluationView)
          .filter((value): value is PublishedEvaluationView => value !== null),
        availability,
      });
    },
  };
}

export const learningProjectionService = createLearningProjectionService({
  training: trainingRepository,
  evaluations: evaluationRepository,
});
