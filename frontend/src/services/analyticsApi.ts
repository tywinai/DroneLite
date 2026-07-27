import { apiRequest } from './api';
import type { TrainingModuleKey } from './assignmentApi';

/**
 * Teacher analytics client. Mirrors the backend `analytics` feature DTOs
 * (`AssignmentResultDistribution` / `StudentResultRow` and the overview). Every
 * figure comes from the shared learning projection, so these numbers match the
 * student side; the client only shapes the request and types the response.
 */
export interface TeacherOverview {
  classCount: number;
  studentCount: number;
  publishedAssignments: number;
  closedAssignments: number;
}

export interface AssignmentStudentResult {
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
  students: AssignmentStudentResult[];
}

export function getTeacherOverview(): Promise<TeacherOverview> {
  return apiRequest('/api/teacher/overview');
}

export function getAssignmentResults(
  assignmentId: string
): Promise<AssignmentResultDistribution> {
  return apiRequest(`/api/teacher/assignments/${assignmentId}/results`);
}

export type { TrainingModuleKey };
