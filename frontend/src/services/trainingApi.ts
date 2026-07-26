import { apiRequest } from './api';
import type { AssignmentMode, TrainingModuleKey } from './assignmentApi';

export type TrainingAttemptStatus = 'in_progress' | 'submitted' | 'abandoned';

export interface TrainingEventInput {
  clientEventId: string;
  kind:
    | 'started'
    | 'resumed'
    | 'paused'
    | 'stage_completed'
    | 'action'
    | 'error'
    | 'hint'
    | 'measurement'
    | 'inspection_changed'
    | 'protection_triggered'
    | 'submitted'
    | 'retried';
  payload: Record<string, unknown>;
  occurredAt: string;
}

export interface TrainingAttempt {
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
  startedAt: string;
  lastSavedAt: string;
  submittedAt: string | null;
  course: unknown;
}

export interface PublishedEvaluation {
  id: string;
  version: number;
  automaticScoreSnapshot: number;
  finalScore: number;
  reason: string | null;
  comment: string | null;
  publishedAt: string;
}

export interface TrainingResult {
  attemptId: string;
  assignmentId: string | null;
  source: 'assignment' | 'self_practice';
  moduleKey: TrainingModuleKey;
  mode: AssignmentMode;
  attemptNumber: number;
  checkpointVersion: number;
  elapsedSeconds: number;
  submittedAt: string;
  automaticScore: number;
  finalScore: number;
  passed: boolean;
  scoreBreakdown: Record<string, unknown>;
  metrics: Record<string, unknown>;
  feedback: unknown;
  publishedEvaluation: PublishedEvaluation | null;
}

export interface SaveCheckpointInput {
  expectedVersion: number;
  clientRequestId: string;
  elapsedSeconds: number;
  checkpoint: unknown;
  events: TrainingEventInput[];
}

export interface SaveCheckpointResult {
  attemptId: string;
  checkpointVersion: number;
  lastSavedAt: string;
}

export interface TeacherEvaluation extends Omit<PublishedEvaluation, 'publishedAt'> {
  assignmentId: string;
  studentId: string;
  status: 'draft' | 'published';
  previousFinalScore: number | null;
  createdBy: string;
  supersedesId: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TrainingApiOperations {
  startAssignment(assignmentId: string, idempotencyKey: string): Promise<TrainingAttempt>;
  startPractice(moduleKey: TrainingModuleKey, idempotencyKey: string): Promise<TrainingAttempt>;
  getAttempt(attemptId: string): Promise<TrainingAttempt>;
  saveCheckpoint(attemptId: string, input: SaveCheckpointInput): Promise<SaveCheckpointResult>;
  submitAttempt(
    attemptId: string,
    idempotencyKey: string,
    checkpointVersion: number
  ): Promise<TrainingResult>;
  getResult(attemptId: string): Promise<TrainingResult>;
}

export function startAssignmentAttempt(
  assignmentId: string,
  idempotencyKey: string
): Promise<TrainingAttempt> {
  return apiRequest(`/api/student/assignments/${assignmentId}/attempts`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}

export function startPracticeAttempt(
  moduleKey: TrainingModuleKey,
  idempotencyKey: string
): Promise<TrainingAttempt> {
  return apiRequest(`/api/student/practice/${moduleKey}/attempts`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}

export function getTrainingAttempt(attemptId: string): Promise<TrainingAttempt> {
  return apiRequest(`/api/student/attempts/${attemptId}`);
}

export function saveTrainingCheckpoint(
  attemptId: string,
  input: SaveCheckpointInput
): Promise<SaveCheckpointResult> {
  return apiRequest(`/api/student/attempts/${attemptId}/checkpoint`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function submitTrainingAttempt(
  attemptId: string,
  idempotencyKey: string,
  checkpointVersion: number
): Promise<TrainingResult> {
  return apiRequest(`/api/student/attempts/${attemptId}/submit`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify({ checkpointVersion }),
  });
}

export function getTrainingResult(attemptId: string): Promise<TrainingResult> {
  return apiRequest(`/api/student/attempts/${attemptId}/result`);
}

export const trainingApi: TrainingApiOperations = {
  startAssignment: startAssignmentAttempt,
  startPractice: startPracticeAttempt,
  getAttempt: getTrainingAttempt,
  saveCheckpoint: saveTrainingCheckpoint,
  submitAttempt: submitTrainingAttempt,
  getResult: getTrainingResult,
};

export function saveEvaluationDraft(
  assignmentId: string,
  studentId: string,
  input: { finalScore?: number; reason?: string | null; comment?: string | null }
): Promise<TeacherEvaluation> {
  return apiRequest(
    `/api/teacher/assignments/${assignmentId}/students/${studentId}/evaluation-draft`,
    { method: 'PUT', body: JSON.stringify(input) }
  );
}

export function publishEvaluation(
  assignmentId: string,
  studentId: string
): Promise<TeacherEvaluation> {
  return apiRequest(
    `/api/teacher/assignments/${assignmentId}/students/${studentId}/evaluation-publish`,
    { method: 'POST', body: JSON.stringify({}) }
  );
}

export function listEvaluations(
  assignmentId: string,
  studentId: string
): Promise<TeacherEvaluation[]> {
  return apiRequest(`/api/teacher/assignments/${assignmentId}/students/${studentId}/evaluations`);
}
