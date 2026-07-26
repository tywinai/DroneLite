import type { PoolClient } from 'pg';
import { evaluationRepository, type EvaluationRepository } from '../evaluations/repository.js';
import { toPublishedEvaluationView } from '../evaluations/types.js';
import type { AssignmentAvailability, TrainingModuleKey } from '../assignments/types.js';
import { trainingRepository, type TrainingRepository } from './repository.js';
import type {
  AssignmentLearningProjection,
  AttemptLearningInput,
  PublishedEvaluationView,
  SelfPracticeLearningProjection,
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

export function createLearningProjectionService(dependencies: {
  training: Pick<
    TrainingRepository,
    'listAttemptsForProjection' | 'listAttemptsForProjectionWithClient'
  >;
  evaluations: Pick<EvaluationRepository, 'listPublished' | 'listPublishedWithClient'>;
}) {
  return {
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
