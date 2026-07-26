import { moduleSnapshots } from '../../../content/catalog.js';
import type { AssignmentMode, TrainingModuleKey } from '../../assignments/types.js';
import type { FeedbackProjectionContext, SubmitContext } from '../adapter.js';

/**
 * Builds a SubmitContext backed by the real production course snapshot for a
 * module, so adapter tests score against the same content the runtime uses.
 */
export function submitContextFor(
  moduleKey: TrainingModuleKey,
  overrides: Partial<SubmitContext> = {}
): SubmitContext {
  const snapshot = moduleSnapshots[moduleKey].content;
  return {
    assignmentId: '09bca8d7-35a1-49d4-b84d-42eebc7157c3',
    studentId: 'c999ef7c-98ba-43e9-a0ef-3264d9930110',
    moduleKey,
    mode: 'exam',
    courseVersion: String(snapshot.version),
    scoringVersion: `${moduleKey}-assignment-v1`,
    courseSnapshot: snapshot,
    passScore: 80,
    attemptNumber: 1,
    elapsedSeconds: 300,
    ...overrides,
  };
}

export function feedbackContextFor(
  moduleKey: TrainingModuleKey,
  overrides: Partial<FeedbackProjectionContext> = {}
): FeedbackProjectionContext {
  return {
    ...submitContextFor(moduleKey, overrides as Partial<SubmitContext>),
    assignmentStatus: 'published',
    remainingAttempts: 1,
    ...overrides,
  };
}

export function modeContext(
  moduleKey: TrainingModuleKey,
  mode: AssignmentMode
): SubmitContext {
  return submitContextFor(moduleKey, { mode });
}
