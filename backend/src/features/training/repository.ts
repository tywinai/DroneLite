import type { PoolClient } from 'pg';
import { database } from '../../config/database.js';
import type { AssignmentMode, TrainingModuleKey } from '../assignments/types.js';
import type {
  AttemptLearningInput,
  FormalAttemptContext,
  OwnedAttempt,
  TrainingAttemptRecord,
  TrainingAttemptStatus,
  TrainingEventInput,
  TrainingIdempotencyOperation,
  TrainingIdempotencyRecord,
  TrainingScoreResult,
} from './types.js';

interface AttemptRow {
  id: string;
  assignment_id: string | null;
  student_id: string;
  class_id_snapshot: string | null;
  module_key: TrainingModuleKey;
  mode: AssignmentMode;
  attempt_number: number;
  status: TrainingAttemptStatus;
  course_version: string;
  scoring_version: string;
  course_snapshot: Record<string, unknown> | null;
  checkpoint_version: number;
  checkpoint: unknown;
  elapsed_seconds: number;
  started_at: Date;
  last_saved_at: Date;
  submitted_at: Date | null;
  automatic_score: string | number | null;
  passed: boolean | null;
  score_breakdown: Record<string, unknown> | null;
  metrics: Record<string, unknown> | null;
  feedback: Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

interface OwnedAttemptRow extends AttemptRow {
  assignment_status: 'published' | 'closed' | null;
  pass_score: number | null;
  max_attempts: number | null;
  extra_attempts: number | null;
  opens_at: Date | null;
  due_at: Date | null;
  due_at_override: Date | null;
  resolved_course_snapshot: Record<string, unknown>;
}

interface FormalContextRow {
  assignment_id: string;
  student_id: string;
  class_id_snapshot: string;
  student_status: 'active' | 'inactive';
  module_key: TrainingModuleKey;
  mode: AssignmentMode;
  assignment_status: 'published' | 'closed';
  pass_score: number;
  max_attempts: number | null;
  extra_attempts: number;
  opens_at: Date;
  due_at: Date;
  due_at_override: Date | null;
  course_version: string;
  scoring_version: string;
  course_snapshot: Record<string, unknown>;
}

interface IdempotencyRow {
  student_id: string;
  operation: TrainingIdempotencyOperation;
  idempotency_key: string;
  request_hash: string;
  attempt_id: string;
  result_version: number;
  created_at: Date;
}

interface LearningAttemptRow {
  id: string;
  assignment_id: string | null;
  student_id: string;
  module_key: TrainingModuleKey;
  attempt_number: number;
  status: TrainingAttemptStatus;
  automatic_score: string | number | null;
  elapsed_seconds: number;
  submitted_at: Date | null;
}

export interface CreateAttemptInput {
  assignmentId: string | null;
  studentId: string;
  classIdSnapshot: string | null;
  moduleKey: TrainingModuleKey;
  mode: AssignmentMode;
  attemptNumber: number;
  courseVersion: string;
  scoringVersion: string;
  courseSnapshot: Record<string, unknown> | null;
  checkpoint: unknown;
}

function mapAttempt(row: AttemptRow): TrainingAttemptRecord {
  return {
    id: row.id,
    assignmentId: row.assignment_id,
    studentId: row.student_id,
    classIdSnapshot: row.class_id_snapshot,
    moduleKey: row.module_key,
    mode: row.mode,
    attemptNumber: row.attempt_number,
    status: row.status,
    courseVersion: row.course_version,
    scoringVersion: row.scoring_version,
    courseSnapshot: row.course_snapshot,
    checkpointVersion: row.checkpoint_version,
    checkpoint: row.checkpoint,
    elapsedSeconds: row.elapsed_seconds,
    startedAt: row.started_at,
    lastSavedAt: row.last_saved_at,
    submittedAt: row.submitted_at,
    automaticScore: row.automatic_score === null ? null : Number(row.automatic_score),
    passed: row.passed,
    scoreBreakdown: row.score_breakdown,
    metrics: row.metrics,
    feedback: row.feedback,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapOwnedAttempt(row: OwnedAttemptRow): OwnedAttempt {
  return {
    ...mapAttempt(row),
    assignmentStatus: row.assignment_status,
    passScore: row.pass_score,
    maxAttempts: row.max_attempts,
    extraAttempts: row.extra_attempts ?? 0,
    opensAt: row.opens_at,
    dueAt: row.due_at,
    dueAtOverride: row.due_at_override,
    resolvedCourseSnapshot: row.resolved_course_snapshot,
  };
}

function mapIdempotency(row: IdempotencyRow): TrainingIdempotencyRecord {
  return {
    studentId: row.student_id,
    operation: row.operation,
    idempotencyKey: row.idempotency_key,
    requestHash: row.request_hash,
    attemptId: row.attempt_id,
    resultVersion: row.result_version,
    createdAt: row.created_at,
  };
}

function mapLearningAttempt(row: LearningAttemptRow): AttemptLearningInput {
  return {
    id: row.id,
    assignmentId: row.assignment_id,
    studentId: row.student_id,
    moduleKey: row.module_key,
    attemptNumber: row.attempt_number,
    status: row.status,
    automaticScore: row.automatic_score === null ? null : Number(row.automatic_score),
    elapsedSeconds: row.elapsed_seconds,
    submittedAt: row.submitted_at,
  };
}

const ownedAttemptSelect = `
  SELECT ta.*,
    a.status AS assignment_status, a.pass_score, a.max_attempts,
    a.opens_at, a.due_at, ar.due_at_override, ar.extra_attempts,
    COALESCE(ta.course_snapshot, a.course_snapshot) AS resolved_course_snapshot
  FROM training_attempts ta
  LEFT JOIN assignments a ON a.id = ta.assignment_id
  LEFT JOIN assignment_recipients ar
    ON ar.assignment_id = ta.assignment_id AND ar.student_id = ta.student_id
`;

async function findOwnedWithClient(
  client: PoolClient,
  attemptId: string,
  studentId: string,
  forUpdate: boolean
): Promise<OwnedAttempt | null> {
  const result = await client.query<OwnedAttemptRow>(
    `${ownedAttemptSelect}
     WHERE ta.id = $1 AND ta.student_id = $2
     ${forUpdate ? 'FOR UPDATE OF ta' : ''}`,
    [attemptId, studentId]
  );
  return result.rows[0] ? mapOwnedAttempt(result.rows[0]) : null;
}

export const trainingRepository = {
  async findFormalContextForUpdate(
    client: PoolClient,
    assignmentId: string,
    studentId: string
  ): Promise<FormalAttemptContext | null> {
    const result = await client.query<FormalContextRow>(
      `SELECT a.id AS assignment_id, ar.student_id, ar.class_id_snapshot,
        u.status AS student_status, a.module_key, a.mode,
        a.status AS assignment_status, a.pass_score, a.max_attempts,
        ar.extra_attempts, a.opens_at, a.due_at, ar.due_at_override,
        a.course_version, a.scoring_version, a.course_snapshot
       FROM assignment_recipients ar
       JOIN assignments a ON a.id = ar.assignment_id
       JOIN users u ON u.id = ar.student_id
       WHERE ar.assignment_id = $1 AND ar.student_id = $2
         AND a.status IN ('published', 'closed')
       FOR UPDATE OF a, ar`,
      [assignmentId, studentId]
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      assignmentId: row.assignment_id,
      studentId: row.student_id,
      classIdSnapshot: row.class_id_snapshot,
      studentStatus: row.student_status,
      moduleKey: row.module_key,
      mode: row.mode,
      assignmentStatus: row.assignment_status,
      passScore: row.pass_score,
      maxAttempts: row.max_attempts,
      extraAttempts: row.extra_attempts,
      opensAt: row.opens_at,
      dueAt: row.due_at,
      dueAtOverride: row.due_at_override,
      courseVersion: row.course_version,
      scoringVersion: row.scoring_version,
      courseSnapshot: row.course_snapshot,
    };
  },

  async lockActiveStudentForPractice(
    client: PoolClient,
    studentId: string
  ): Promise<{ classId: string | null } | null> {
    const result = await client.query<{ class_id: string | null }>(
      `SELECT class_id FROM users
       WHERE id = $1 AND role = 'student' AND status = 'active'
       FOR UPDATE`,
      [studentId]
    );
    return result.rows[0] ? { classId: result.rows[0].class_id } : null;
  },

  async findIdempotencyForUpdate(
    client: PoolClient,
    studentId: string,
    operation: TrainingIdempotencyOperation,
    idempotencyKey: string
  ): Promise<TrainingIdempotencyRecord | null> {
    const result = await client.query<IdempotencyRow>(
      `SELECT student_id, operation, idempotency_key, request_hash,
        attempt_id, result_version, created_at
       FROM training_idempotency_keys
       WHERE student_id = $1 AND operation = $2 AND idempotency_key = $3
       FOR UPDATE`,
      [studentId, operation, idempotencyKey]
    );
    return result.rows[0] ? mapIdempotency(result.rows[0]) : null;
  },

  async insertIdempotency(
    client: PoolClient,
    input: Omit<TrainingIdempotencyRecord, 'createdAt'>
  ): Promise<void> {
    await client.query(
      `INSERT INTO training_idempotency_keys (
        student_id, operation, idempotency_key, request_hash, attempt_id, result_version
       ) VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        input.studentId,
        input.operation,
        input.idempotencyKey,
        input.requestHash,
        input.attemptId,
        input.resultVersion,
      ]
    );
  },

  async findInProgressFormal(
    client: PoolClient,
    assignmentId: string,
    studentId: string
  ): Promise<TrainingAttemptRecord | null> {
    const result = await client.query<AttemptRow>(
      `SELECT * FROM training_attempts
       WHERE assignment_id = $1 AND student_id = $2 AND status = 'in_progress'
       FOR UPDATE`,
      [assignmentId, studentId]
    );
    return result.rows[0] ? mapAttempt(result.rows[0]) : null;
  },

  async findInProgressPractice(
    client: PoolClient,
    studentId: string,
    moduleKey: TrainingModuleKey
  ): Promise<TrainingAttemptRecord | null> {
    const result = await client.query<AttemptRow>(
      `SELECT * FROM training_attempts
       WHERE assignment_id IS NULL AND student_id = $1 AND module_key = $2
         AND status = 'in_progress'
       FOR UPDATE`,
      [studentId, moduleKey]
    );
    return result.rows[0] ? mapAttempt(result.rows[0]) : null;
  },

  async nextFormalAttemptNumber(
    client: PoolClient,
    assignmentId: string,
    studentId: string
  ): Promise<number> {
    const result = await client.query<{ next_number: number }>(
      `SELECT COALESCE(MAX(attempt_number), 0)::int + 1 AS next_number
       FROM training_attempts WHERE assignment_id = $1 AND student_id = $2`,
      [assignmentId, studentId]
    );
    return result.rows[0].next_number;
  },

  async nextPracticeAttemptNumber(
    client: PoolClient,
    studentId: string,
    moduleKey: TrainingModuleKey
  ): Promise<number> {
    const result = await client.query<{ next_number: number }>(
      `SELECT COALESCE(MAX(attempt_number), 0)::int + 1 AS next_number
       FROM training_attempts
       WHERE assignment_id IS NULL AND student_id = $1 AND module_key = $2`,
      [studentId, moduleKey]
    );
    return result.rows[0].next_number;
  },

  async createAttempt(
    client: PoolClient,
    input: CreateAttemptInput
  ): Promise<TrainingAttemptRecord> {
    const result = await client.query<AttemptRow>(
      `INSERT INTO training_attempts (
        assignment_id, student_id, class_id_snapshot, module_key, mode,
        attempt_number, course_version, scoring_version, course_snapshot, checkpoint
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb)
       RETURNING *`,
      [
        input.assignmentId,
        input.studentId,
        input.classIdSnapshot,
        input.moduleKey,
        input.mode,
        input.attemptNumber,
        input.courseVersion,
        input.scoringVersion,
        input.courseSnapshot ? JSON.stringify(input.courseSnapshot) : null,
        JSON.stringify(input.checkpoint),
      ]
    );
    return mapAttempt(result.rows[0]);
  },

  findOwnedWithClient,

  async findOwnedForUpdate(
    client: PoolClient,
    attemptId: string,
    studentId: string
  ): Promise<OwnedAttempt | null> {
    return findOwnedWithClient(client, attemptId, studentId, true);
  },

  async findOwned(attemptId: string, studentId: string): Promise<OwnedAttempt | null> {
    const result = await database
      .getPool()
      .query<OwnedAttemptRow>(`${ownedAttemptSelect} WHERE ta.id = $1 AND ta.student_id = $2`, [
        attemptId,
        studentId,
      ]);
    return result.rows[0] ? mapOwnedAttempt(result.rows[0]) : null;
  },

  async listExistingEventIds(
    client: PoolClient,
    attemptId: string,
    clientEventIds: string[]
  ): Promise<Set<string>> {
    if (clientEventIds.length === 0) return new Set();
    const result = await client.query<{ client_event_id: string }>(
      `SELECT client_event_id FROM training_events
       WHERE attempt_id = $1 AND client_event_id = ANY($2::uuid[])`,
      [attemptId, clientEventIds]
    );
    return new Set(result.rows.map((row) => row.client_event_id));
  },

  async nextEventSequence(client: PoolClient, attemptId: string): Promise<number> {
    const result = await client.query<{ next_sequence: number }>(
      `SELECT COALESCE(MAX(sequence), 0)::int + 1 AS next_sequence
       FROM training_events WHERE attempt_id = $1`,
      [attemptId]
    );
    return result.rows[0].next_sequence;
  },

  async insertEvents(
    client: PoolClient,
    attemptId: string,
    firstSequence: number,
    events: TrainingEventInput[]
  ): Promise<void> {
    for (const [index, event] of events.entries()) {
      await client.query(
        `INSERT INTO training_events (
          attempt_id, sequence, client_event_id, kind, payload, occurred_at
         ) VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
        [
          attemptId,
          firstSequence + index,
          event.clientEventId,
          event.kind,
          JSON.stringify(event.payload),
          event.occurredAt,
        ]
      );
    }
  },

  async updateCheckpoint(
    client: PoolClient,
    attemptId: string,
    checkpoint: unknown,
    elapsedSeconds: number
  ): Promise<{ checkpointVersion: number; lastSavedAt: Date }> {
    const result = await client.query<{
      checkpoint_version: number;
      last_saved_at: Date;
    }>(
      `UPDATE training_attempts SET
        checkpoint = $2::jsonb,
        checkpoint_version = checkpoint_version + 1,
        elapsed_seconds = GREATEST(elapsed_seconds, $3),
        last_saved_at = NOW(),
        updated_at = NOW()
       WHERE id = $1 AND status = 'in_progress'
       RETURNING checkpoint_version, last_saved_at`,
      [attemptId, JSON.stringify(checkpoint), elapsedSeconds]
    );
    return {
      checkpointVersion: result.rows[0].checkpoint_version,
      lastSavedAt: result.rows[0].last_saved_at,
    };
  },

  async submitAttempt(
    client: PoolClient,
    attemptId: string,
    result: TrainingScoreResult
  ): Promise<void> {
    await client.query(
      `UPDATE training_attempts SET
        status = 'submitted', submitted_at = NOW(), last_saved_at = NOW(),
        automatic_score = $2, passed = $3,
        score_breakdown = $4::jsonb, metrics = $5::jsonb, feedback = $6::jsonb,
        updated_at = NOW()
       WHERE id = $1 AND status = 'in_progress'`,
      [
        attemptId,
        result.automaticScore,
        result.passed,
        JSON.stringify(result.scoreBreakdown),
        JSON.stringify(result.metrics),
        JSON.stringify(result.feedback),
      ]
    );
  },

  async listAttemptsForProjectionWithClient(
    client: PoolClient,
    assignmentId: string,
    studentId: string
  ): Promise<AttemptLearningInput[]> {
    const result = await client.query<LearningAttemptRow>(
      `SELECT id, assignment_id, student_id, module_key, attempt_number, status,
        automatic_score, elapsed_seconds, submitted_at
       FROM training_attempts
       WHERE assignment_id = $1 AND student_id = $2
       ORDER BY attempt_number`,
      [assignmentId, studentId]
    );
    return result.rows.map(mapLearningAttempt);
  },

  async listAttemptsForProjection(
    assignmentId: string,
    studentId: string
  ): Promise<AttemptLearningInput[]> {
    const result = await database.getPool().query<LearningAttemptRow>(
      `SELECT id, assignment_id, student_id, module_key, attempt_number, status,
        automatic_score, elapsed_seconds, submitted_at
       FROM training_attempts
       WHERE assignment_id = $1 AND student_id = $2
       ORDER BY attempt_number`,
      [assignmentId, studentId]
    );
    return result.rows.map(mapLearningAttempt);
  },

  async listSelfPracticeForProjection(studentId: string): Promise<AttemptLearningInput[]> {
    const result = await database.getPool().query<LearningAttemptRow>(
      `SELECT id, assignment_id, student_id, module_key, attempt_number, status,
        automatic_score, elapsed_seconds, submitted_at
       FROM training_attempts
       WHERE assignment_id IS NULL AND student_id = $1
       ORDER BY module_key, attempt_number`,
      [studentId]
    );
    return result.rows.map(mapLearningAttempt);
  },
};

export type TrainingRepository = typeof trainingRepository;
