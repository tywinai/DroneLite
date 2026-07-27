import { projectAssignmentLearning } from '../training/learningProjection.js';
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
  };
}

export const analyticsService = createAnalyticsService();
export type AnalyticsService = ReturnType<typeof createAnalyticsService>;
