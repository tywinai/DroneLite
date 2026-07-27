import { database } from '../../config/database.js';
import type { TrainingModuleKey } from '../assignments/types.js';
import type { AttemptLearningInput } from '../training/types.js';

/**
 * Read-only aggregation queries for teacher dashboards, assignment result
 * distribution, and student learning profiles. These load raw attempts and
 * published evaluations in batch; the pure `projectAssignmentLearning` in the
 * learning projection turns them into the same per-student figures the student
 * side sees, so both sides stay consistent.
 *
 * Every query is scoped by the owning teacher; a teacher can never read another
 * teacher's assignment, recipient, or result.
 */

export interface RecipientIdentity {
  studentId: string;
  name: string;
  email: string;
  studentNumber: string | null;
  classIdSnapshot: string | null;
  status: 'active' | 'inactive';
}

export interface PublishedEvaluationRow {
  assignmentId: string;
  studentId: string;
  version: number;
  automaticScoreSnapshot: number;
  finalScore: number;
  reason: string | null;
  comment: string | null;
  publishedAt: Date;
}

interface RecipientRow {
  student_id: string;
  name: string;
  email: string;
  student_number: string | null;
  class_id_snapshot: string | null;
  status: 'active' | 'inactive';
}

export interface StudentIdentity {
  studentId: string;
  name: string;
  email: string;
  studentNumber: string | null;
  status: 'active' | 'inactive';
  className: string;
}

interface StudentIdentityRow {
  id: string;
  name: string;
  email: string;
  student_number: string | null;
  status: 'active' | 'inactive';
  class_name: string;
}

export interface StudentAssignmentRow {
  assignmentId: string;
  title: string;
  moduleKey: TrainingModuleKey;
  mode: 'practice' | 'exam';
  status: 'draft' | 'published' | 'closed';
  passScore: number;
  dueAt: Date;
}

interface AssignmentRow {
  id: string;
  title: string;
  module_key: TrainingModuleKey;
  mode: 'practice' | 'exam';
  status: 'draft' | 'published' | 'closed';
  pass_score: string | number;
  due_at: Date;
}

interface AttemptRow {
  id: string;
  assignment_id: string | null;
  student_id: string;
  module_key: TrainingModuleKey;
  attempt_number: number;
  status: 'in_progress' | 'submitted' | 'abandoned';
  automatic_score: string | number | null;
  elapsed_seconds: number;
  submitted_at: Date | null;
}

interface EvaluationRow {
  assignment_id: string;
  student_id: string;
  version: number;
  automatic_score_snapshot: string | number;
  final_score: string | number;
  reason: string | null;
  comment: string | null;
  published_at: Date;
}

function mapAttempt(row: AttemptRow): AttemptLearningInput {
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

export const analyticsRepository = {
  /** Verify the assignment belongs to the teacher; returns pass score or null. */
  async findOwnedAssignment(
    assignmentId: string,
    teacherId: string
  ): Promise<{ assignmentId: string; passScore: number } | null> {
    const result = await database.getPool().query<{ id: string; pass_score: number }>(
      `SELECT id, pass_score FROM assignments
       WHERE id = $1 AND teacher_id = $2 AND status IN ('published', 'closed')`,
      [assignmentId, teacherId]
    );
    const row = result.rows[0];
    return row ? { assignmentId: row.id, passScore: Number(row.pass_score) } : null;
  },

  async listRecipientIdentities(
    assignmentId: string,
    teacherId: string
  ): Promise<RecipientIdentity[]> {
    const result = await database.getPool().query<RecipientRow>(
      `SELECT ar.student_id, u.name, u.email, u.student_number,
        ar.class_id_snapshot, u.status
       FROM assignment_recipients ar
       JOIN assignments a ON a.id = ar.assignment_id
       JOIN users u ON u.id = ar.student_id
       WHERE ar.assignment_id = $1 AND a.teacher_id = $2
       ORDER BY (u.status = 'active') DESC, u.name, u.email`,
      [assignmentId, teacherId]
    );
    return result.rows.map((row) => ({
      studentId: row.student_id,
      name: row.name,
      email: row.email,
      studentNumber: row.student_number,
      classIdSnapshot: row.class_id_snapshot,
      status: row.status,
    }));
  },

  /** All formal attempts across every recipient of one owned assignment. */
  async listAssignmentAttempts(
    assignmentId: string,
    teacherId: string
  ): Promise<AttemptLearningInput[]> {
    const result = await database.getPool().query<AttemptRow>(
      `SELECT t.id, t.assignment_id, t.student_id, t.module_key, t.attempt_number,
        t.status, t.automatic_score, t.elapsed_seconds, t.submitted_at
       FROM training_attempts t
       JOIN assignments a ON a.id = t.assignment_id
       WHERE t.assignment_id = $1 AND a.teacher_id = $2
       ORDER BY t.student_id, t.attempt_number`,
      [assignmentId, teacherId]
    );
    return result.rows.map(mapAttempt);
  },

  /** All published evaluations across every recipient of one owned assignment. */
  async listAssignmentPublishedEvaluations(
    assignmentId: string,
    teacherId: string
  ): Promise<PublishedEvaluationRow[]> {
    const result = await database.getPool().query<EvaluationRow>(
      `SELECT e.assignment_id, e.student_id, e.version,
        e.automatic_score_snapshot, e.final_score, e.reason, e.comment, e.published_at
       FROM teacher_evaluations e
       JOIN assignments a ON a.id = e.assignment_id
       WHERE e.assignment_id = $1 AND a.teacher_id = $2 AND e.status = 'published'
       ORDER BY e.student_id, e.published_at DESC, e.version DESC`,
      [assignmentId, teacherId]
    );
    return result.rows.map((row) => ({
      assignmentId: row.assignment_id,
      studentId: row.student_id,
      version: row.version,
      automaticScoreSnapshot: Number(row.automatic_score_snapshot),
      finalScore: Number(row.final_score),
      reason: row.reason,
      comment: row.comment,
      publishedAt: row.published_at,
    }));
  },

  /**
   * Verify a student belongs to one of the teacher's classes; returns identity
   * or null. A teacher can only ever read a student in their own class.
   */
  async findOwnedStudent(
    studentId: string,
    teacherId: string
  ): Promise<StudentIdentity | null> {
    const result = await database.getPool().query<StudentIdentityRow>(
      `SELECT u.id, u.name, u.email, u.student_number, u.status, c.name AS class_name
       FROM users u
       JOIN classes c ON c.id = u.class_id
       WHERE u.id = $1 AND c.teacher_id = $2 AND u.role = 'student'`,
      [studentId, teacherId]
    );
    const row = result.rows[0];
    return row
      ? {
          studentId: row.id,
          name: row.name,
          email: row.email,
          studentNumber: row.student_number,
          status: row.status,
          className: row.class_name,
        }
      : null;
  },

  /** Assignments (teacher-owned) the student is a recipient of, newest first. */
  async listStudentAssignments(
    studentId: string,
    teacherId: string
  ): Promise<StudentAssignmentRow[]> {
    const result = await database.getPool().query<AssignmentRow>(
      `SELECT a.id, a.title, a.module_key, a.mode, a.status, a.pass_score, a.due_at
       FROM assignment_recipients ar
       JOIN assignments a ON a.id = ar.assignment_id
       WHERE ar.student_id = $1 AND a.teacher_id = $2
       ORDER BY a.due_at DESC, a.created_at DESC`,
      [studentId, teacherId]
    );
    return result.rows.map((row) => ({
      assignmentId: row.id,
      title: row.title,
      moduleKey: row.module_key,
      mode: row.mode,
      status: row.status,
      passScore: Number(row.pass_score),
      dueAt: row.due_at,
    }));
  },

  /** All formal attempts by this student across the teacher's assignments. */
  async listStudentFormalAttempts(
    studentId: string,
    teacherId: string
  ): Promise<AttemptLearningInput[]> {
    const result = await database.getPool().query<AttemptRow>(
      `SELECT t.id, t.assignment_id, t.student_id, t.module_key, t.attempt_number,
        t.status, t.automatic_score, t.elapsed_seconds, t.submitted_at
       FROM training_attempts t
       JOIN assignments a ON a.id = t.assignment_id
       WHERE t.student_id = $1 AND a.teacher_id = $2
       ORDER BY t.assignment_id, t.attempt_number`,
      [studentId, teacherId]
    );
    return result.rows.map(mapAttempt);
  },

  /** All self-practice attempts by this student (no assignment). */
  async listStudentSelfPractice(studentId: string): Promise<AttemptLearningInput[]> {
    const result = await database.getPool().query<AttemptRow>(
      `SELECT t.id, t.assignment_id, t.student_id, t.module_key, t.attempt_number,
        t.status, t.automatic_score, t.elapsed_seconds, t.submitted_at
       FROM training_attempts t
       WHERE t.student_id = $1 AND t.assignment_id IS NULL
       ORDER BY t.module_key, t.attempt_number`,
      [studentId]
    );
    return result.rows.map(mapAttempt);
  },

  /** All published evaluation versions for this student across teacher assignments. */
  async listStudentPublishedEvaluations(
    studentId: string,
    teacherId: string
  ): Promise<PublishedEvaluationRow[]> {
    const result = await database.getPool().query<EvaluationRow>(
      `SELECT e.assignment_id, e.student_id, e.version,
        e.automatic_score_snapshot, e.final_score, e.reason, e.comment, e.published_at
       FROM teacher_evaluations e
       JOIN assignments a ON a.id = e.assignment_id
       WHERE e.student_id = $1 AND a.teacher_id = $2 AND e.status = 'published'
       ORDER BY e.published_at DESC, e.version DESC`,
      [studentId, teacherId]
    );
    return result.rows.map((row) => ({
      assignmentId: row.assignment_id,
      studentId: row.student_id,
      version: row.version,
      automaticScoreSnapshot: Number(row.automatic_score_snapshot),
      finalScore: Number(row.final_score),
      reason: row.reason,
      comment: row.comment,
      publishedAt: row.published_at,
    }));
  },

  /** Teacher-scoped counts for the dashboard overview. */
  async teacherOverview(teacherId: string): Promise<{
    classCount: number;
    studentCount: number;
    publishedAssignments: number;
    closedAssignments: number;
  }> {
    const result = await database.getPool().query<{
      class_count: string;
      student_count: string;
      published_assignments: string;
      closed_assignments: string;
    }>(
      `SELECT
        (SELECT COUNT(*) FROM classes WHERE teacher_id = $1 AND status = 'active') AS class_count,
        (SELECT COUNT(*) FROM users u JOIN classes c ON c.id = u.class_id
          WHERE c.teacher_id = $1 AND u.role = 'student' AND u.status = 'active') AS student_count,
        (SELECT COUNT(*) FROM assignments WHERE teacher_id = $1 AND status = 'published') AS published_assignments,
        (SELECT COUNT(*) FROM assignments WHERE teacher_id = $1 AND status = 'closed') AS closed_assignments`,
      [teacherId]
    );
    const row = result.rows[0];
    return {
      classCount: Number(row.class_count),
      studentCount: Number(row.student_count),
      publishedAssignments: Number(row.published_assignments),
      closedAssignments: Number(row.closed_assignments),
    };
  },
};

export type AnalyticsRepository = typeof analyticsRepository;
