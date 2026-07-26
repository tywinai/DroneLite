import { z } from 'zod';
import { AppError } from '../../../types/errors.js';
import { loadAssignmentCourse } from '../../assignments/courseRegistry.js';
import type { TrainingModuleKey } from '../../assignments/types.js';
import { trainingEventKinds, type TrainingEventInput } from '../types.js';

/**
 * Shared building blocks for the five production module adapters.
 *
 * Every adapter scores only from the server-stored checkpoint (plus events),
 * never from a client-submitted score. The checkpoint therefore carries the
 * minimal structured evidence needed to recompute the score deterministically.
 */

export const eventInputSchema = z.object({
  clientEventId: z.string().uuid(),
  kind: z.enum(trainingEventKinds),
  payload: z.record(z.unknown()),
  occurredAt: z.coerce.date(),
});

export function parseEventInputs(value: unknown[]): TrainingEventInput[] {
  return z.array(eventInputSchema).parse(value);
}

/** Parse the immutable course snapshot with a module schema, or fail loudly. */
export function parseSnapshot<T>(schema: z.ZodType<T>, snapshot: Record<string, unknown>): T {
  const result = schema.safeParse(snapshot);
  if (!result.success) {
    throw new AppError('课程内容快照无法解析，无法评分。', 500, 'COURSE_SNAPSHOT_INVALID');
  }
  return result.data;
}

/** A string[] that is unique and whose every member belongs to `allowed`. */
export function allowlistedStringArray(allowed: ReadonlySet<string>) {
  return z
    .array(z.string())
    .superRefine((ids, ctx) => {
      const seen = new Set<string>();
      for (const id of ids) {
        if (seen.has(id)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: `重复的编号：${id}` });
        }
        seen.add(id);
        if (!allowed.has(id)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: `未知的编号：${id}` });
        }
      }
    });
}

/**
 * A set-typed checkpoint field may only grow or hold between saves; it may
 * never drop a previously recorded id. Unknown ids are rejected at parse time.
 */
export function assertMonotonicSuperset(
  previous: readonly string[],
  next: readonly string[],
  label: string
): void {
  const nextSet = new Set(next);
  for (const id of previous) {
    if (!nextSet.has(id)) {
      throw new AppError(`${label}不能回退已完成的进度。`, 400, 'CHECKPOINT_REGRESSION');
    }
  }
}

/** A scalar checkpoint counter may only stay flat or increase. */
export function assertMonotonicScalar(previous: number, next: number, label: string): void {
  if (next < previous) {
    throw new AppError(`${label}不能回退。`, 400, 'CHECKPOINT_REGRESSION');
  }
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function currentCourseFor(moduleKey: TrainingModuleKey) {
  return () => loadAssignmentCourse(moduleKey);
}

/**
 * Exam feedback secrecy: while an exam task is still open and the student has
 * attempts left, strip everything except the allowlisted public summary. Once
 * the task is closed or attempts are exhausted, full detail is released.
 */
export function isDetailWithheld(context: {
  mode: 'practice' | 'exam';
  assignmentStatus: 'published' | 'closed' | null;
  remainingAttempts: number | null;
}): boolean {
  return (
    context.mode === 'exam' &&
    context.assignmentStatus !== 'closed' &&
    (context.remainingAttempts ?? 0) > 0
  );
}
