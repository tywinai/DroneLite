import type { AssignmentAvailability } from '../assignments/types.js';
import type { AssignmentMode, TrainingModuleKey } from '../assignments/types.js';

export const trainingEventKinds = [
  'started',
  'resumed',
  'paused',
  'stage_completed',
  'action',
  'error',
  'hint',
  'measurement',
  'inspection_changed',
  'protection_triggered',
  'submitted',
  'retried',
] as const;

export type TrainingEventKind = (typeof trainingEventKinds)[number];
export type TrainingAttemptStatus = 'in_progress' | 'submitted' | 'abandoned';
export type TrainingIdempotencyOperation = 'start' | 'checkpoint' | 'submit';

export interface TrainingEventInput {
  clientEventId: string;
  kind: TrainingEventKind;
  payload: Record<string, unknown>;
  occurredAt: Date;
}

export interface TrainingEventRecord extends TrainingEventInput {
  attemptId: string;
  sequence: number;
  receivedAt: Date;
}

export interface TrainingAttemptRecord {
  id: string;
  assignmentId: string | null;
  studentId: string;
  classIdSnapshot: string | null;
  moduleKey: TrainingModuleKey;
  mode: AssignmentMode;
  attemptNumber: number;
  status: TrainingAttemptStatus;
  courseVersion: string;
  scoringVersion: string;
  courseSnapshot: Record<string, unknown> | null;
  checkpointVersion: number;
  checkpoint: unknown;
  elapsedSeconds: number;
  startedAt: Date;
  lastSavedAt: Date;
  submittedAt: Date | null;
  automaticScore: number | null;
  passed: boolean | null;
  scoreBreakdown: Record<string, unknown> | null;
  metrics: Record<string, unknown> | null;
  feedback: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface FormalAttemptContext {
  assignmentId: string;
  studentId: string;
  classIdSnapshot: string;
  studentStatus: 'active' | 'inactive';
  moduleKey: TrainingModuleKey;
  mode: AssignmentMode;
  assignmentStatus: 'published' | 'closed';
  passScore: number;
  maxAttempts: number | null;
  extraAttempts: number;
  opensAt: Date;
  dueAt: Date;
  dueAtOverride: Date | null;
  courseVersion: string;
  scoringVersion: string;
  courseSnapshot: Record<string, unknown>;
}

export interface OwnedAttempt extends TrainingAttemptRecord {
  assignmentStatus: 'published' | 'closed' | null;
  passScore: number | null;
  maxAttempts: number | null;
  extraAttempts: number;
  opensAt: Date | null;
  dueAt: Date | null;
  dueAtOverride: Date | null;
  resolvedCourseSnapshot: Record<string, unknown>;
}

export interface TrainingIdempotencyRecord {
  studentId: string;
  operation: TrainingIdempotencyOperation;
  idempotencyKey: string;
  requestHash: string;
  attemptId: string;
  resultVersion: number;
  createdAt: Date;
}

export interface TrainingAttemptView {
  id: string;
  assignmentId: string | null;
  source: 'assignment' | 'self_practice';
  moduleKey: TrainingModuleKey;
  mode: AssignmentMode;
  attemptNumber: number;
  status: TrainingAttemptStatus;
  courseVersion: string;
  scoringVersion: string;
  checkpointVersion: number;
  checkpoint: unknown;
  elapsedSeconds: number;
  startedAt: Date;
  lastSavedAt: Date;
  submittedAt: Date | null;
  course: unknown;
}

export interface TrainingScoreResult {
  automaticScore: number;
  passed: boolean;
  scoreBreakdown: Record<string, unknown>;
  metrics: Record<string, unknown>;
  feedback: Record<string, unknown>;
}

export interface PublishedEvaluationView {
  id: string;
  version: number;
  automaticScoreSnapshot: number;
  finalScore: number;
  reason: string | null;
  comment: string | null;
  publishedAt: Date;
}

export interface TrainingResultView {
  attemptId: string;
  assignmentId: string | null;
  source: 'assignment' | 'self_practice';
  moduleKey: TrainingModuleKey;
  mode: AssignmentMode;
  attemptNumber: number;
  checkpointVersion: number;
  elapsedSeconds: number;
  submittedAt: Date;
  automaticScore: number;
  finalScore: number;
  passed: boolean;
  scoreBreakdown: Record<string, unknown>;
  metrics: Record<string, unknown>;
  feedback: unknown;
  publishedEvaluation: PublishedEvaluationView | null;
}

export interface AttemptLearningInput {
  id: string;
  assignmentId: string | null;
  studentId: string;
  moduleKey: TrainingModuleKey;
  attemptNumber: number;
  status: TrainingAttemptStatus;
  automaticScore: number | null;
  elapsedSeconds: number;
  submittedAt: Date | null;
}

export interface AssignmentLearningProjection {
  assignmentId: string;
  studentId: string;
  attemptCount: number;
  submittedCount: number;
  inProgressAttemptId: string | null;
  bestAttemptId: string | null;
  bestAutomaticScore: number | null;
  finalScore: number | null;
  passed: boolean;
  durationSeconds: number;
  availability: AssignmentAvailability | null;
  latestPublishedEvaluation: PublishedEvaluationView | null;
}

export interface SelfPracticeLearningProjection {
  source: 'self_practice';
  moduleKey: TrainingModuleKey;
  attemptCount: number;
  submittedCount: number;
  bestAutomaticScore: number | null;
  durationSeconds: number;
}

export interface StudentLearningModuleRow {
  moduleKey: TrainingModuleKey;
  label: string;
  attemptCount: number;
  submittedCount: number;
  bestAutomaticScore: number | null;
  durationSeconds: number;
}

export interface StudentLearningRecord {
  attemptId: string;
  moduleKey: TrainingModuleKey;
  label: string;
  automaticScore: number;
  submittedAt: string;
}

/**
 * Honest self-practice learning summary: every field is derived from the
 * student's own self-practice attempts. No prose notes or coaching suggestions
 * are synthesised — those had no real source, so the DTO omits them rather than
 * fabricating them.
 */
export interface StudentLearningSummary {
  summary: {
    practicedModules: number;
    totalModules: number;
    averageBestScore: number | null;
    totalDurationSeconds: number;
  };
  modules: StudentLearningModuleRow[];
  recentRecords: StudentLearningRecord[];
}
