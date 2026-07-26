import type { PublishedEvaluationView } from '../training/types.js';

export type TeacherEvaluationStatus = 'draft' | 'published';

export interface TeacherEvaluationRecord {
  id: string;
  assignmentId: string;
  studentId: string;
  version: number;
  status: TeacherEvaluationStatus;
  automaticScoreSnapshot: number;
  previousFinalScore: number | null;
  finalScore: number;
  reason: string | null;
  comment: string | null;
  createdBy: string;
  supersedesId: string | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface EvaluationScope {
  assignmentId: string;
  studentId: string;
  teacherId: string;
  passScore: number;
}

export interface TeacherEvaluationView extends TeacherEvaluationRecord {}

export function toPublishedEvaluationView(
  value: TeacherEvaluationRecord | null
): PublishedEvaluationView | null {
  if (!value || value.status !== 'published' || !value.publishedAt) return null;
  return {
    id: value.id,
    version: value.version,
    automaticScoreSnapshot: value.automaticScoreSnapshot,
    finalScore: value.finalScore,
    reason: value.reason,
    comment: value.comment,
    publishedAt: value.publishedAt,
  };
}
