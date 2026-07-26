import type { PoolClient } from 'pg';
import { database } from '../../config/database.js';
import type { EvaluationScope, TeacherEvaluationRecord, TeacherEvaluationStatus } from './types.js';

interface EvaluationRow {
  id: string;
  assignment_id: string;
  student_id: string;
  version: number;
  status: TeacherEvaluationStatus;
  automatic_score_snapshot: string | number;
  previous_final_score: string | number | null;
  final_score: string | number;
  reason: string | null;
  comment: string | null;
  created_by: string;
  supersedes_id: string | null;
  published_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

interface ScopeRow {
  assignment_id: string;
  student_id: string;
  teacher_id: string;
  pass_score: number;
}

export interface SaveEvaluationRecordInput {
  assignmentId: string;
  studentId: string;
  version: number;
  automaticScoreSnapshot: number;
  previousFinalScore: number | null;
  finalScore: number;
  reason: string | null;
  comment: string | null;
  createdBy: string;
  supersedesId: string | null;
}

function mapEvaluation(row: EvaluationRow): TeacherEvaluationRecord {
  return {
    id: row.id,
    assignmentId: row.assignment_id,
    studentId: row.student_id,
    version: row.version,
    status: row.status,
    automaticScoreSnapshot: Number(row.automatic_score_snapshot),
    previousFinalScore: row.previous_final_score === null ? null : Number(row.previous_final_score),
    finalScore: Number(row.final_score),
    reason: row.reason,
    comment: row.comment,
    createdBy: row.created_by,
    supersedesId: row.supersedes_id,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const evaluationSelect = `
  SELECT id, assignment_id, student_id, version, status,
    automatic_score_snapshot, previous_final_score, final_score,
    reason, comment, created_by, supersedes_id, published_at, created_at, updated_at
  FROM teacher_evaluations
`;

export const evaluationRepository = {
  async findScope(
    assignmentId: string,
    studentId: string,
    teacherId: string
  ): Promise<EvaluationScope | null> {
    const result = await database.getPool().query<ScopeRow>(
      `SELECT a.id AS assignment_id, ar.student_id, a.teacher_id, a.pass_score
       FROM assignments a
       JOIN assignment_recipients ar ON ar.assignment_id = a.id
       WHERE a.id = $1 AND ar.student_id = $2 AND a.teacher_id = $3
         AND a.status IN ('published', 'closed')`,
      [assignmentId, studentId, teacherId]
    );
    const row = result.rows[0];
    return row
      ? {
          assignmentId: row.assignment_id,
          studentId: row.student_id,
          teacherId: row.teacher_id,
          passScore: row.pass_score,
        }
      : null;
  },

  async findScopeForUpdate(
    client: PoolClient,
    assignmentId: string,
    studentId: string,
    teacherId: string
  ): Promise<EvaluationScope | null> {
    const result = await client.query<ScopeRow>(
      `SELECT a.id AS assignment_id, ar.student_id, a.teacher_id, a.pass_score
       FROM assignments a
       JOIN assignment_recipients ar ON ar.assignment_id = a.id
       WHERE a.id = $1 AND ar.student_id = $2 AND a.teacher_id = $3
         AND a.status IN ('published', 'closed')
       FOR UPDATE OF a, ar`,
      [assignmentId, studentId, teacherId]
    );
    const row = result.rows[0];
    return row
      ? {
          assignmentId: row.assignment_id,
          studentId: row.student_id,
          teacherId: row.teacher_id,
          passScore: row.pass_score,
        }
      : null;
  },

  async listTeacher(assignmentId: string, studentId: string): Promise<TeacherEvaluationRecord[]> {
    const result = await database.getPool().query<EvaluationRow>(
      `${evaluationSelect}
       WHERE assignment_id = $1 AND student_id = $2
       ORDER BY version DESC`,
      [assignmentId, studentId]
    );
    return result.rows.map(mapEvaluation);
  },

  async findDraftForUpdate(
    client: PoolClient,
    assignmentId: string,
    studentId: string
  ): Promise<TeacherEvaluationRecord | null> {
    const result = await client.query<EvaluationRow>(
      `${evaluationSelect}
       WHERE assignment_id = $1 AND student_id = $2 AND status = 'draft'
       FOR UPDATE`,
      [assignmentId, studentId]
    );
    return result.rows[0] ? mapEvaluation(result.rows[0]) : null;
  },

  async listPublishedWithClient(
    client: PoolClient,
    assignmentId: string,
    studentId: string
  ): Promise<TeacherEvaluationRecord[]> {
    const result = await client.query<EvaluationRow>(
      `${evaluationSelect}
       WHERE assignment_id = $1 AND student_id = $2 AND status = 'published'
       ORDER BY published_at DESC, version DESC`,
      [assignmentId, studentId]
    );
    return result.rows.map(mapEvaluation);
  },

  async listPublished(assignmentId: string, studentId: string): Promise<TeacherEvaluationRecord[]> {
    const result = await database.getPool().query<EvaluationRow>(
      `${evaluationSelect}
       WHERE assignment_id = $1 AND student_id = $2 AND status = 'published'
       ORDER BY published_at DESC, version DESC`,
      [assignmentId, studentId]
    );
    return result.rows.map(mapEvaluation);
  },

  async nextVersion(client: PoolClient, assignmentId: string, studentId: string): Promise<number> {
    const result = await client.query<{ next_version: number }>(
      `SELECT COALESCE(MAX(version), 0)::int + 1 AS next_version
       FROM teacher_evaluations WHERE assignment_id = $1 AND student_id = $2`,
      [assignmentId, studentId]
    );
    return result.rows[0].next_version;
  },

  async createDraft(
    client: PoolClient,
    input: SaveEvaluationRecordInput
  ): Promise<TeacherEvaluationRecord> {
    const result = await client.query<EvaluationRow>(
      `INSERT INTO teacher_evaluations (
        assignment_id, student_id, version, automatic_score_snapshot,
        previous_final_score, final_score, reason, comment, created_by,
        supersedes_id
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        input.assignmentId,
        input.studentId,
        input.version,
        input.automaticScoreSnapshot,
        input.previousFinalScore,
        input.finalScore,
        input.reason,
        input.comment,
        input.createdBy,
        input.supersedesId,
      ]
    );
    return mapEvaluation(result.rows[0]);
  },

  async updateDraft(
    client: PoolClient,
    evaluationId: string,
    input: Pick<
      SaveEvaluationRecordInput,
      'automaticScoreSnapshot' | 'finalScore' | 'reason' | 'comment'
    >
  ): Promise<TeacherEvaluationRecord> {
    const result = await client.query<EvaluationRow>(
      `UPDATE teacher_evaluations SET
        automatic_score_snapshot = $2, final_score = $3,
        reason = $4, comment = $5, updated_at = NOW()
       WHERE id = $1 AND status = 'draft'
       RETURNING *`,
      [evaluationId, input.automaticScoreSnapshot, input.finalScore, input.reason, input.comment]
    );
    return mapEvaluation(result.rows[0]);
  },

  async publishDraft(
    client: PoolClient,
    evaluationId: string,
    automaticScoreSnapshot: number,
    finalScore: number,
    reason: string | null
  ): Promise<TeacherEvaluationRecord> {
    const result = await client.query<EvaluationRow>(
      `UPDATE teacher_evaluations SET
        status = 'published', automatic_score_snapshot = $2,
        final_score = $3, reason = $4, published_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND status = 'draft'
       RETURNING *`,
      [evaluationId, automaticScoreSnapshot, finalScore, reason]
    );
    return mapEvaluation(result.rows[0]);
  },
};

export type EvaluationRepository = typeof evaluationRepository;
