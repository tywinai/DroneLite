import {
  projectAssignmentLearning,
  projectSelfPracticeLearning,
} from '../training/learningProjection.js';
import type {
  AttemptLearningInput,
  PublishedEvaluationView,
} from '../training/types.js';
import { NotFoundError } from '../../types/errors.js';
import {
  analyticsRepository,
  type AnalyticsRepository,
  type PublishedEvaluationRow,
  type RecipientIdentity,
} from './repository.js';

/**
 * Teacher-facing analytics. Every figure is derived from the same pure
 * `projectAssignmentLearning` the student side uses, so attempt counts, best
 * automatic score, final score, pass state and duration are identical across
 * the teacher dashboard, the assignment result view, and the student's own
 * learning centre. All queries are teacher-scoped in the repository.
 */

export interface StudentResultRow {
  studentId: string;
  name: string;
  email: string;
  studentNumber: string | null;
  status: 'active' | 'inactive';
  attemptCount: number;
  submittedCount: number;
  bestAutomaticScore: number | null;
  finalScore: number | null;
  passed: boolean;
  durationSeconds: number;
  hasPublishedEvaluation: boolean;
}

export interface AssignmentResultDistribution {
  assignmentId: string;
  recipientCount: number;
  notStarted: number;
  inProgress: number;
  submitted: number;
  passed: number;
  failed: number;
  evaluated: number;
  averageFinalScore: number | null;
  passRate: number | null;
  students: StudentResultRow[];
}

export interface StudentAssignmentResultRow {
  assignmentId: string;
  title: string;
  moduleKey: string;
  mode: 'practice' | 'exam';
  status: 'draft' | 'published' | 'closed';
  attemptCount: number;
  submittedCount: number;
  bestAutomaticScore: number | null;
  finalScore: number | null;
  passed: boolean;
  durationSeconds: number;
  hasPublishedEvaluation: boolean;
}

export interface StudentSelfPracticeRow {
  moduleKey: string;
  attemptCount: number;
  submittedCount: number;
  bestAutomaticScore: number | null;
  durationSeconds: number;
}

export interface StudentEvaluationVersion {
  assignmentId: string;
  version: number;
  automaticScoreSnapshot: number;
  finalScore: number;
  reason: string | null;
  comment: string | null;
  publishedAt: string;
}

export interface StudentProfile {
  student: {
    studentId: string;
    name: string;
    email: string;
    studentNumber: string | null;
    status: 'active' | 'inactive';
    className: string;
  };
  formalHistory: StudentAssignmentResultRow[];
  selfPractice: StudentSelfPracticeRow[];
  evaluations: StudentEvaluationVersion[];
}

function toEvaluationView(row: PublishedEvaluationRow): PublishedEvaluationView {
  return {
    id: `${row.assignmentId}:${row.studentId}:${row.version}`,
    version: row.version,
    automaticScoreSnapshot: row.automaticScoreSnapshot,
    finalScore: row.finalScore,
    reason: row.reason,
    comment: row.comment,
    publishedAt: row.publishedAt,
  };
}

/** Group rows by studentId, preserving order of first appearance. */
function groupByStudent<T extends { studentId: string }>(rows: T[]): Map<string, T[]> {
  const byStudent = new Map<string, T[]>();
  for (const row of rows) {
    const existing = byStudent.get(row.studentId);
    if (existing) existing.push(row);
    else byStudent.set(row.studentId, [row]);
  }
  return byStudent;
}

export function createAnalyticsService(
  repository: AnalyticsRepository = analyticsRepository
) {
  return {
    async teacherOverview(teacherId: string) {
      return repository.teacherOverview(teacherId);
    },

    /**
     * Result distribution for one owned assignment: per-student projection plus
     * aggregate counts and averages. Throws 404 if the assignment is not the
     * teacher's, so existence of another teacher's task is never revealed.
     */
    async assignmentResults(
      teacherId: string,
      assignmentId: string
    ): Promise<AssignmentResultDistribution> {
      const owned = await repository.findOwnedAssignment(assignmentId, teacherId);
      if (!owned) throw new NotFoundError('未找到该教学任务。');

      const [recipients, attempts, evaluations] = await Promise.all([
        repository.listRecipientIdentities(assignmentId, teacherId),
        repository.listAssignmentAttempts(assignmentId, teacherId),
        repository.listAssignmentPublishedEvaluations(assignmentId, teacherId),
      ]);

      const attemptsByStudent = groupByStudent(attempts);
      const evaluationsByStudent = groupByStudent(evaluations);

      const students: StudentResultRow[] = recipients.map((recipient: RecipientIdentity) => {
        const studentAttempts = attemptsByStudent.get(recipient.studentId) ?? [];
        const studentEvaluations = evaluationsByStudent.get(recipient.studentId) ?? [];
        const projection = projectAssignmentLearning({
          assignmentId,
          studentId: recipient.studentId,
          passScore: owned.passScore,
          attempts: studentAttempts as AttemptLearningInput[],
          publishedEvaluations: studentEvaluations.map(toEvaluationView),
          availability: null,
        });
        return {
          studentId: recipient.studentId,
          name: recipient.name,
          email: recipient.email,
          studentNumber: recipient.studentNumber,
          status: recipient.status,
          attemptCount: projection.attemptCount,
          submittedCount: projection.submittedCount,
          bestAutomaticScore: projection.bestAutomaticScore,
          finalScore: projection.finalScore,
          passed: projection.passed,
          durationSeconds: projection.durationSeconds,
          hasPublishedEvaluation: projection.latestPublishedEvaluation !== null,
        };
      });

      const submittedStudents = students.filter((student) => student.submittedCount > 0);
      const finalScores = submittedStudents
        .map((student) => student.finalScore)
        .filter((score): score is number => score !== null);
      const averageFinalScore =
        finalScores.length > 0
          ? Math.round(
              (finalScores.reduce((total, score) => total + score, 0) / finalScores.length) * 10
            ) / 10
          : null;
      const passRate =
        submittedStudents.length > 0
          ? Math.round(
              (students.filter((student) => student.passed).length / submittedStudents.length) * 100
            )
          : null;

      return {
        assignmentId,
        recipientCount: students.length,
        notStarted: students.filter((student) => student.attemptCount === 0).length,
        inProgress: students.filter(
          (student) => student.attemptCount > 0 && student.submittedCount === 0
        ).length,
        submitted: submittedStudents.length,
        passed: students.filter((student) => student.passed).length,
        failed: submittedStudents.filter((student) => !student.passed).length,
        evaluated: students.filter((student) => student.hasPublishedEvaluation).length,
        averageFinalScore,
        passRate,
        students,
      };
    },

    /**
     * Full learning profile for one student the teacher owns: per-assignment
     * formal history (each via `projectAssignmentLearning`), self-practice
     * aggregates, and the published evaluation version trail. Throws 404 if the
     * student is not in one of the teacher's classes, so a foreign student is
     * never revealed. Never returns course snapshots, stored checkpoints, or
     * internal feedback — only the same figures the student sees.
     */
    async studentProfile(teacherId: string, studentId: string): Promise<StudentProfile> {
      const student = await repository.findOwnedStudent(studentId, teacherId);
      if (!student) throw new NotFoundError('未找到该学生。');

      const [assignments, formalAttempts, selfPractice, evaluations] = await Promise.all([
        repository.listStudentAssignments(studentId, teacherId),
        repository.listStudentFormalAttempts(studentId, teacherId),
        repository.listStudentSelfPractice(studentId),
        repository.listStudentPublishedEvaluations(studentId, teacherId),
      ]);

      const attemptsByAssignment = new Map<string, AttemptLearningInput[]>();
      for (const attempt of formalAttempts) {
        if (!attempt.assignmentId) continue;
        const list = attemptsByAssignment.get(attempt.assignmentId) ?? [];
        list.push(attempt);
        attemptsByAssignment.set(attempt.assignmentId, list);
      }
      const evaluationsByAssignment = new Map<string, PublishedEvaluationRow[]>();
      for (const evaluation of evaluations) {
        const list = evaluationsByAssignment.get(evaluation.assignmentId) ?? [];
        list.push(evaluation);
        evaluationsByAssignment.set(evaluation.assignmentId, list);
      }

      const formalHistory: StudentAssignmentResultRow[] = assignments.map((assignment) => {
        const attempts = attemptsByAssignment.get(assignment.assignmentId) ?? [];
        const assignmentEvaluations = evaluationsByAssignment.get(assignment.assignmentId) ?? [];
        const projection = projectAssignmentLearning({
          assignmentId: assignment.assignmentId,
          studentId,
          passScore: assignment.passScore,
          attempts,
          publishedEvaluations: assignmentEvaluations.map(toEvaluationView),
          availability: null,
        });
        return {
          assignmentId: assignment.assignmentId,
          title: assignment.title,
          moduleKey: assignment.moduleKey,
          mode: assignment.mode,
          status: assignment.status,
          passScore: assignment.passScore,
          dueAt: assignment.dueAt.toISOString(),
          attemptCount: projection.attemptCount,
          submittedCount: projection.submittedCount,
          bestAutomaticScore: projection.bestAutomaticScore,
          finalScore: projection.finalScore,
          passed: projection.passed,
          durationSeconds: projection.durationSeconds,
          hasPublishedEvaluation: projection.latestPublishedEvaluation !== null,
        };
      });

      const selfPracticeRows: StudentSelfPracticeRow[] = projectSelfPracticeLearning(selfPractice)
        .map((row) => ({
          moduleKey: row.moduleKey,
          attemptCount: row.attemptCount,
          submittedCount: row.submittedCount,
          bestAutomaticScore: row.bestAutomaticScore,
          durationSeconds: row.durationSeconds,
        }))
        .sort((left, right) => left.moduleKey.localeCompare(right.moduleKey));

      const evaluationRows: StudentEvaluationVersion[] = evaluations.map((evaluation) => ({
        assignmentId: evaluation.assignmentId,
        version: evaluation.version,
        automaticScoreSnapshot: evaluation.automaticScoreSnapshot,
        finalScore: evaluation.finalScore,
        reason: evaluation.reason,
        comment: evaluation.comment,
        publishedAt: evaluation.publishedAt.toISOString(),
      }));

      return {
        student,
        formalHistory,
        selfPractice: selfPracticeRows,
        evaluations: evaluationRows,
      };
    },
  };
}

export const analyticsService = createAnalyticsService();
export type AnalyticsService = ReturnType<typeof createAnalyticsService>;
