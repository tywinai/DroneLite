import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { deriveAvailability } from '../assignments/availability.js';
import type { TrainingModuleKey } from '../assignments/types.js';
import { ConflictError, NotFoundError, UnauthorizedError } from '../../types/errors.js';
import { withTransaction } from '../../utils/transaction.js';
import {
  productionTrainingAdapterRegistry,
  type AttemptContext,
  type FeedbackProjectionContext,
  type TrainingAdapterRegistry,
  type TrainingModuleAdapter,
} from './adapter.js';
import { registerProductionTrainingAdapters } from './adapters/index.js';
import { requestHash } from './hash.js';
import { learningProjectionService } from './learningProjection.js';
import { trainingRepository, type TrainingRepository } from './repository.js';
import type { CheckpointRequestInput, SubmitAttemptInput } from './schemas.js';
import type {
  FormalAttemptContext,
  OwnedAttempt,
  PublishedEvaluationView,
  TrainingAttemptRecord,
  TrainingAttemptView,
  TrainingEventInput,
  TrainingIdempotencyRecord,
  TrainingResultView,
  TrainingScoreResult,
} from './types.js';

interface ProjectionReader {
  getAssignmentProjection(
    assignmentId: string,
    studentId: string,
    passScore: number
  ): Promise<{
    finalScore: number | null;
    passed: boolean;
    latestPublishedEvaluation: PublishedEvaluationView | null;
  }>;
  getAssignmentProjectionWithClient(
    client: PoolClient,
    assignmentId: string,
    studentId: string,
    passScore: number
  ): Promise<{
    finalScore: number | null;
    passed: boolean;
    latestPublishedEvaluation: PublishedEvaluationView | null;
  }>;
}

interface AttemptLearningResult {
  finalScore: number | null;
  passed: boolean;
  latestPublishedEvaluation: PublishedEvaluationView | null;
}

interface TrainingServiceDependencies {
  repository: TrainingRepository;
  registry: TrainingAdapterRegistry;
  transaction: typeof withTransaction;
  projection: ProjectionReader;
  now: () => Date;
  uuid: () => string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function assertScoreResult(result: TrainingScoreResult): TrainingScoreResult {
  if (
    !Number.isFinite(result.automaticScore) ||
    result.automaticScore < 0 ||
    result.automaticScore > 100 ||
    typeof result.passed !== 'boolean' ||
    !isRecord(result.scoreBreakdown) ||
    !isRecord(result.metrics) ||
    !isRecord(result.feedback)
  ) {
    throw new ConflictError('评分器返回了无效结果。', 'SCORING_RESULT_INVALID');
  }
  return result;
}

function effectiveDueAt(value: { dueAt: Date; dueAtOverride: Date | null }): Date {
  return value.dueAtOverride ?? value.dueAt;
}

function assertFormalStartOpen(context: FormalAttemptContext, now: Date): void {
  const availability = deriveAvailability(
    context.assignmentStatus,
    context.opensAt,
    effectiveDueAt(context),
    now
  );
  if (availability !== 'open') {
    throw new ConflictError('当前任务不在可训练时间内。', 'ASSIGNMENT_NOT_OPEN');
  }
}

function assertAttemptWritable(attempt: OwnedAttempt, now: Date): void {
  if (attempt.status !== 'in_progress') {
    throw new ConflictError('该训练记录已锁定，不能继续修改。', 'ATTEMPT_LOCKED');
  }
  if (attempt.assignmentId === null) return;
  if (!attempt.assignmentStatus || !attempt.opensAt || !attempt.dueAt) {
    throw new ConflictError('任务状态不完整，无法继续训练。', 'ATTEMPT_LOCKED');
  }
  const availability = deriveAvailability(
    attempt.assignmentStatus,
    attempt.opensAt,
    attempt.dueAtOverride ?? attempt.dueAt,
    now
  );
  if (availability !== 'open') {
    throw new ConflictError('任务已关闭或超过有效时间。', 'ATTEMPT_LOCKED');
  }
}

function assertIdempotency(
  record: TrainingIdempotencyRecord | null,
  expectedHash: string
): TrainingIdempotencyRecord | null {
  if (record && record.requestHash !== expectedHash) {
    throw new ConflictError('同一个幂等键不能用于不同请求。', 'IDEMPOTENCY_KEY_REUSED');
  }
  return record;
}

function contextForAttempt(
  attempt: TrainingAttemptRecord,
  courseSnapshot: Record<string, unknown>,
  passScore: number
): AttemptContext {
  return {
    assignmentId: attempt.assignmentId,
    studentId: attempt.studentId,
    moduleKey: attempt.moduleKey,
    mode: attempt.mode,
    courseVersion: attempt.courseVersion,
    scoringVersion: attempt.scoringVersion,
    courseSnapshot,
    passScore,
  };
}

function projectAttempt(
  attempt: TrainingAttemptRecord,
  courseSnapshot: Record<string, unknown>,
  passScore: number,
  adapter: TrainingModuleAdapter
): TrainingAttemptView {
  const context = contextForAttempt(attempt, courseSnapshot, passScore);
  return {
    id: attempt.id,
    assignmentId: attempt.assignmentId,
    source: attempt.assignmentId ? 'assignment' : 'self_practice',
    moduleKey: attempt.moduleKey,
    mode: attempt.mode,
    attemptNumber: attempt.attemptNumber,
    status: attempt.status,
    courseVersion: attempt.courseVersion,
    scoringVersion: attempt.scoringVersion,
    checkpointVersion: attempt.checkpointVersion,
    checkpoint: adapter.parseCheckpoint(attempt.checkpoint),
    elapsedSeconds: attempt.elapsedSeconds,
    startedAt: attempt.startedAt,
    lastSavedAt: attempt.lastSavedAt,
    submittedAt: attempt.submittedAt,
    course: adapter.projectCourse(courseSnapshot, context),
  };
}

function dedupeEvents(events: TrainingEventInput[]): TrainingEventInput[] {
  const seen = new Set<string>();
  return events.filter((event) => {
    if (seen.has(event.clientEventId)) return false;
    seen.add(event.clientEventId);
    return true;
  });
}

function remainingAttempts(attempt: OwnedAttempt): number | null {
  if (attempt.assignmentId === null || attempt.mode === 'practice') return null;
  const allowed = (attempt.maxAttempts ?? 0) + attempt.extraAttempts;
  return Math.max(0, allowed - attempt.attemptNumber);
}

function feedbackContext(attempt: OwnedAttempt): FeedbackProjectionContext {
  return {
    ...contextForAttempt(attempt, attempt.resolvedCourseSnapshot, attempt.passScore ?? 0),
    attemptNumber: attempt.attemptNumber,
    elapsedSeconds: attempt.elapsedSeconds,
    assignmentStatus: attempt.assignmentStatus,
    remainingAttempts: remainingAttempts(attempt),
  };
}

function internalResult(attempt: OwnedAttempt): TrainingScoreResult {
  if (
    attempt.status !== 'submitted' ||
    attempt.submittedAt === null ||
    attempt.automaticScore === null ||
    attempt.passed === null ||
    !attempt.scoreBreakdown ||
    !attempt.metrics ||
    !attempt.feedback
  ) {
    throw new ConflictError('训练尚未提交。', 'ATTEMPT_NOT_SUBMITTED');
  }
  return {
    automaticScore: attempt.automaticScore,
    passed: attempt.passed,
    scoreBreakdown: attempt.scoreBreakdown,
    metrics: attempt.metrics,
    feedback: attempt.feedback,
  };
}

function projectResult(
  attempt: OwnedAttempt,
  adapter: TrainingModuleAdapter,
  learning: AttemptLearningResult | null
): TrainingResultView {
  const result = internalResult(attempt);
  return {
    attemptId: attempt.id,
    assignmentId: attempt.assignmentId,
    source: attempt.assignmentId ? 'assignment' : 'self_practice',
    moduleKey: attempt.moduleKey,
    mode: attempt.mode,
    attemptNumber: attempt.attemptNumber,
    checkpointVersion: attempt.checkpointVersion,
    elapsedSeconds: attempt.elapsedSeconds,
    submittedAt: attempt.submittedAt!,
    automaticScore: result.automaticScore,
    finalScore: learning?.finalScore ?? result.automaticScore,
    passed: learning?.passed ?? result.passed,
    scoreBreakdown: result.scoreBreakdown,
    metrics: result.metrics,
    feedback: adapter.projectFeedback(result, feedbackContext(attempt)),
    publishedEvaluation: learning?.latestPublishedEvaluation ?? null,
  };
}

export function createTrainingService(overrides: Partial<TrainingServiceDependencies> = {}) {
  const dependencies: TrainingServiceDependencies = {
    repository: overrides.repository ?? trainingRepository,
    registry: overrides.registry ?? productionTrainingAdapterRegistry,
    transaction: overrides.transaction ?? withTransaction,
    projection: overrides.projection ?? learningProjectionService,
    now: overrides.now ?? (() => new Date()),
    uuid: overrides.uuid ?? randomUUID,
  };

  async function learningForAttempt(
    attempt: OwnedAttempt,
    client?: PoolClient
  ): Promise<AttemptLearningResult | null> {
    if (attempt.assignmentId === null || attempt.passScore === null) return null;
    return client
      ? await dependencies.projection.getAssignmentProjectionWithClient(
          client,
          attempt.assignmentId,
          attempt.studentId,
          attempt.passScore
        )
      : await dependencies.projection.getAssignmentProjection(
          attempt.assignmentId,
          attempt.studentId,
          attempt.passScore
        );
  }

  return {
    async startFormal(
      studentId: string,
      assignmentId: string,
      idempotencyKey: string
    ): Promise<TrainingAttemptView> {
      const hash = requestHash({ kind: 'formal-start', assignmentId });
      return dependencies.transaction(async (client) => {
        const formal = await dependencies.repository.findFormalContextForUpdate(
          client,
          assignmentId,
          studentId
        );
        if (!formal) throw new NotFoundError('未找到该任务。');
        if (formal.studentStatus !== 'active') {
          throw new UnauthorizedError('当前学生账号已停用。');
        }
        assertFormalStartOpen(formal, dependencies.now());
        const adapter = dependencies.registry.require(formal.moduleKey, formal.scoringVersion);
        const existingKey = assertIdempotency(
          await dependencies.repository.findIdempotencyForUpdate(
            client,
            studentId,
            'start',
            idempotencyKey
          ),
          hash
        );
        if (existingKey) {
          const replay = await dependencies.repository.findOwnedWithClient(
            client,
            existingKey.attemptId,
            studentId,
            false
          );
          if (!replay) throw new NotFoundError('未找到训练记录。');
          return projectAttempt(replay, formal.courseSnapshot, formal.passScore, adapter);
        }

        let attempt = await dependencies.repository.findInProgressFormal(
          client,
          assignmentId,
          studentId
        );
        if (!attempt) {
          const attemptNumber = await dependencies.repository.nextFormalAttemptNumber(
            client,
            assignmentId,
            studentId
          );
          if (
            formal.mode === 'exam' &&
            attemptNumber > (formal.maxAttempts ?? 0) + formal.extraAttempts
          ) {
            throw new ConflictError('考核次数已用完。', 'ATTEMPT_LIMIT_REACHED');
          }
          const context: AttemptContext = {
            assignmentId,
            studentId,
            moduleKey: formal.moduleKey,
            mode: formal.mode,
            courseVersion: formal.courseVersion,
            scoringVersion: formal.scoringVersion,
            courseSnapshot: formal.courseSnapshot,
            passScore: formal.passScore,
          };
          const checkpoint = adapter.parseCheckpoint(adapter.initialCheckpoint(context));
          attempt = await dependencies.repository.createAttempt(client, {
            assignmentId,
            studentId,
            classIdSnapshot: formal.classIdSnapshot,
            moduleKey: formal.moduleKey,
            mode: formal.mode,
            attemptNumber,
            courseVersion: formal.courseVersion,
            scoringVersion: formal.scoringVersion,
            courseSnapshot: null,
            checkpoint,
          });
        }
        await dependencies.repository.insertIdempotency(client, {
          studentId,
          operation: 'start',
          idempotencyKey,
          requestHash: hash,
          attemptId: attempt.id,
          resultVersion: attempt.checkpointVersion,
        });
        return projectAttempt(attempt, formal.courseSnapshot, formal.passScore, adapter);
      });
    },

    async startPractice(
      studentId: string,
      moduleKey: TrainingModuleKey,
      idempotencyKey: string
    ): Promise<TrainingAttemptView> {
      const currentAdapter = dependencies.registry.requireCurrent(moduleKey);
      const currentCourse = currentAdapter.currentCourse();
      if (
        currentCourse.moduleKey !== moduleKey ||
        currentCourse.scoringVersion !== currentAdapter.scoringVersion
      ) {
        throw new ConflictError('训练课程与评分版本不匹配。', 'SCORING_VERSION_MISMATCH');
      }
      const hash = requestHash({ kind: 'practice-start', moduleKey });
      return dependencies.transaction(async (client) => {
        const student = await dependencies.repository.lockActiveStudentForPractice(
          client,
          studentId
        );
        if (!student) throw new UnauthorizedError('当前学生账号已停用。');
        const existingKey = assertIdempotency(
          await dependencies.repository.findIdempotencyForUpdate(
            client,
            studentId,
            'start',
            idempotencyKey
          ),
          hash
        );
        if (existingKey) {
          const replay = await dependencies.repository.findOwnedWithClient(
            client,
            existingKey.attemptId,
            studentId,
            false
          );
          if (!replay) throw new NotFoundError('未找到训练记录。');
          const replayAdapter = dependencies.registry.require(
            replay.moduleKey,
            replay.scoringVersion
          );
          return projectAttempt(
            replay,
            replay.resolvedCourseSnapshot,
            replay.passScore ?? 0,
            replayAdapter
          );
        }

        let attempt = await dependencies.repository.findInProgressPractice(
          client,
          studentId,
          moduleKey
        );
        let adapter = currentAdapter;
        if (attempt) {
          adapter = dependencies.registry.require(attempt.moduleKey, attempt.scoringVersion);
        } else {
          const attemptNumber = await dependencies.repository.nextPracticeAttemptNumber(
            client,
            studentId,
            moduleKey
          );
          const context: AttemptContext = {
            assignmentId: null,
            studentId,
            moduleKey,
            mode: 'practice',
            courseVersion: currentCourse.courseVersion,
            scoringVersion: currentCourse.scoringVersion,
            courseSnapshot: currentCourse.snapshot,
            passScore: 0,
          };
          const checkpoint = adapter.parseCheckpoint(adapter.initialCheckpoint(context));
          attempt = await dependencies.repository.createAttempt(client, {
            assignmentId: null,
            studentId,
            classIdSnapshot: student.classId,
            moduleKey,
            mode: 'practice',
            attemptNumber,
            courseVersion: currentCourse.courseVersion,
            scoringVersion: currentCourse.scoringVersion,
            courseSnapshot: currentCourse.snapshot,
            checkpoint,
          });
        }
        await dependencies.repository.insertIdempotency(client, {
          studentId,
          operation: 'start',
          idempotencyKey,
          requestHash: hash,
          attemptId: attempt.id,
          resultVersion: attempt.checkpointVersion,
        });
        return projectAttempt(
          attempt,
          attempt.courseSnapshot ?? currentCourse.snapshot,
          0,
          adapter
        );
      });
    },

    async getAttempt(studentId: string, attemptId: string): Promise<TrainingAttemptView> {
      const attempt = await dependencies.repository.findOwned(attemptId, studentId);
      if (!attempt) throw new NotFoundError('未找到训练记录。');
      const adapter = dependencies.registry.require(attempt.moduleKey, attempt.scoringVersion);
      return projectAttempt(
        attempt,
        attempt.resolvedCourseSnapshot,
        attempt.passScore ?? 0,
        adapter
      );
    },

    async saveCheckpoint(
      studentId: string,
      attemptId: string,
      input: CheckpointRequestInput
    ): Promise<{ attemptId: string; checkpointVersion: number; lastSavedAt: Date }> {
      const hash = requestHash({ attemptId, ...input });
      return dependencies.transaction(async (client) => {
        const attempt = await dependencies.repository.findOwnedForUpdate(
          client,
          attemptId,
          studentId
        );
        if (!attempt) throw new NotFoundError('未找到训练记录。');
        const existingKey = assertIdempotency(
          await dependencies.repository.findIdempotencyForUpdate(
            client,
            studentId,
            'checkpoint',
            input.clientRequestId
          ),
          hash
        );
        if (existingKey) {
          return {
            attemptId,
            checkpointVersion: existingKey.resultVersion,
            lastSavedAt: attempt.lastSavedAt,
          };
        }
        assertAttemptWritable(attempt, dependencies.now());
        if (attempt.checkpointVersion !== input.expectedVersion) {
          throw new ConflictError('训练状态已在其他位置更新。', 'CHECKPOINT_CONFLICT', {
            currentVersion: attempt.checkpointVersion,
          });
        }
        const adapter = dependencies.registry.require(attempt.moduleKey, attempt.scoringVersion);
        const previous = adapter.parseCheckpoint(attempt.checkpoint);
        const candidate = adapter.parseCheckpoint(input.checkpoint);
        const parsedEvents = dedupeEvents(adapter.parseEvents(input.events));
        const normalized = adapter.validateTransition(previous, candidate, parsedEvents);
        const existingEventIds = await dependencies.repository.listExistingEventIds(
          client,
          attemptId,
          parsedEvents.map((event) => event.clientEventId)
        );
        const newEvents = parsedEvents.filter(
          (event) => !existingEventIds.has(event.clientEventId)
        );
        if (newEvents.length > 0) {
          const nextSequence = await dependencies.repository.nextEventSequence(client, attemptId);
          await dependencies.repository.insertEvents(client, attemptId, nextSequence, newEvents);
        }
        const saved = await dependencies.repository.updateCheckpoint(
          client,
          attemptId,
          normalized,
          input.elapsedSeconds
        );
        await dependencies.repository.insertIdempotency(client, {
          studentId,
          operation: 'checkpoint',
          idempotencyKey: input.clientRequestId,
          requestHash: hash,
          attemptId,
          resultVersion: saved.checkpointVersion,
        });
        return { attemptId, ...saved };
      });
    },

    async submit(
      studentId: string,
      attemptId: string,
      idempotencyKey: string,
      input: SubmitAttemptInput
    ): Promise<TrainingResultView> {
      const hash = requestHash({ attemptId, checkpointVersion: input.checkpointVersion });
      return dependencies.transaction(async (client) => {
        let attempt = await dependencies.repository.findOwnedForUpdate(
          client,
          attemptId,
          studentId
        );
        if (!attempt) throw new NotFoundError('未找到训练记录。');
        const adapter = dependencies.registry.require(attempt.moduleKey, attempt.scoringVersion);
        const existingKey = assertIdempotency(
          await dependencies.repository.findIdempotencyForUpdate(
            client,
            studentId,
            'submit',
            idempotencyKey
          ),
          hash
        );
        if (existingKey) {
          return projectResult(attempt, adapter, await learningForAttempt(attempt, client));
        }
        if (attempt.status === 'submitted') {
          await dependencies.repository.insertIdempotency(client, {
            studentId,
            operation: 'submit',
            idempotencyKey,
            requestHash: hash,
            attemptId,
            resultVersion: attempt.checkpointVersion,
          });
          return projectResult(attempt, adapter, await learningForAttempt(attempt, client));
        }
        assertAttemptWritable(attempt, dependencies.now());
        if (attempt.checkpointVersion !== input.checkpointVersion) {
          throw new ConflictError('提交前请先同步最新训练状态。', 'CHECKPOINT_CONFLICT', {
            currentVersion: attempt.checkpointVersion,
          });
        }
        const checkpoint = adapter.parseCheckpoint(attempt.checkpoint);
        const submitContext = {
          ...contextForAttempt(attempt, attempt.resolvedCourseSnapshot, attempt.passScore ?? 0),
          attemptNumber: attempt.attemptNumber,
          elapsedSeconds: attempt.elapsedSeconds,
        };
        const gate = adapter.canSubmit(checkpoint, submitContext);
        if (!gate.allowed) {
          throw new ConflictError(gate.message ?? '训练尚未满足提交条件。', 'SUBMIT_GATE_FAILED');
        }
        const score = assertScoreResult(adapter.score(checkpoint, submitContext));
        const nextSequence = await dependencies.repository.nextEventSequence(client, attemptId);
        await dependencies.repository.insertEvents(client, attemptId, nextSequence, [
          {
            clientEventId: dependencies.uuid(),
            kind: 'submitted',
            payload: {
              checkpointVersion: attempt.checkpointVersion,
              automaticScore: score.automaticScore,
            },
            occurredAt: dependencies.now(),
          },
        ]);
        await dependencies.repository.submitAttempt(client, attemptId, score);
        await dependencies.repository.insertIdempotency(client, {
          studentId,
          operation: 'submit',
          idempotencyKey,
          requestHash: hash,
          attemptId,
          resultVersion: attempt.checkpointVersion,
        });
        const updated = await dependencies.repository.findOwnedWithClient(
          client,
          attemptId,
          studentId,
          false
        );
        if (!updated) throw new NotFoundError('未找到训练记录。');
        attempt = updated;
        return projectResult(attempt, adapter, await learningForAttempt(attempt, client));
      });
    },

    async getResult(studentId: string, attemptId: string): Promise<TrainingResultView> {
      const attempt = await dependencies.repository.findOwned(attemptId, studentId);
      if (!attempt) throw new NotFoundError('未找到训练记录。');
      const adapter = dependencies.registry.require(attempt.moduleKey, attempt.scoringVersion);
      return projectResult(attempt, adapter, await learningForAttempt(attempt));
    },
  };
}

registerProductionTrainingAdapters();

export const trainingService = createTrainingService();
