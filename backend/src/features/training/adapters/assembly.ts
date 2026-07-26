import { z } from 'zod';
import type { AttemptContext, SubmitContext, TrainingModuleAdapter } from '../adapter.js';
import { AppError } from '../../../types/errors.js';
import type { TrainingScoreResult } from '../types.js';
import {
  assertMonotonicScalar,
  clamp,
  currentCourseFor,
  isDetailWithheld,
  parseEventInputs,
  parseSnapshot,
} from './shared.js';

/**
 * Assembly module: eight ordered steps, some with multiple station targets
 * (M1-M4 motors, four ESCs). Score = station-completion quality minus
 * wrong-part / wrong-order / wrong-station error penalties. Submitting requires
 * every station of every step complete (hard completion gate, R6).
 *
 * The backend course snapshot carries the eight `steps` but not the per-step
 * station layout, which is a scoring concern owned by this adapter version.
 * The canonical slot map below is validated against the snapshot step ids so a
 * course/version drift fails loudly rather than silently mis-scoring.
 */

const STEP_SLOTS: Record<string, string[]> = {
  frame: ['frame'],
  pdb: ['pdb'],
  motors: ['motors-front-right', 'motors-rear-left', 'motors-front-left', 'motors-rear-right'],
  esc: ['esc-front-right', 'esc-rear-left', 'esc-front-left', 'esc-rear-right'],
  controller: ['controller'],
  power: ['power'],
  receiver: ['receiver'],
  gps: ['gps'],
};

const ERROR_KINDS = ['wrong_part', 'wrong_order', 'wrong_station'] as const;
type AssemblyErrorKind = (typeof ERROR_KINDS)[number];

const ERROR_PENALTY: Record<AssemblyErrorKind, number> = {
  wrong_part: 6,
  wrong_order: 4,
  wrong_station: 4,
};

const snapshotSchema = z.object({
  version: z.string(),
  steps: z.array(z.object({ id: z.string() })).min(1),
});

type AssemblySnapshot = z.infer<typeof snapshotSchema>;

interface AssemblyCheckpoint {
  completedSlotsByStep: Record<string, string[]>;
  errors: Array<{ kind: AssemblyErrorKind; stepId: string }>;
}

const checkpointSchema = z
  .object({
    completedSlotsByStep: z.record(z.array(z.string())),
    errors: z
      .array(z.object({ kind: z.enum(ERROR_KINDS), stepId: z.string() }))
      .max(500)
      .default([]),
  })
  .strict();

function snapshotOf(context: AttemptContext | SubmitContext): AssemblySnapshot {
  return parseSnapshot(snapshotSchema, context.courseSnapshot);
}

/** Resolve the slot layout for exactly the steps present in the snapshot. */
function slotLayout(snapshot: AssemblySnapshot): Map<string, string[]> {
  const layout = new Map<string, string[]>();
  for (const step of snapshot.steps) {
    const slots = STEP_SLOTS[step.id];
    if (!slots) {
      throw new AppError('装配课程步骤与评分版本不匹配。', 500, 'COURSE_SNAPSHOT_INVALID');
    }
    layout.set(step.id, slots);
  }
  return layout;
}

/** Validate the checkpoint's step/slot ids against the snapshot layout. */
function strictCheckpoint(
  checkpoint: AssemblyCheckpoint,
  layout: Map<string, string[]>
): AssemblyCheckpoint {
  for (const [stepId, slots] of Object.entries(checkpoint.completedSlotsByStep)) {
    const allowed = layout.get(stepId);
    if (!allowed) {
      throw new AppError(`未知的装配步骤：${stepId}`, 400, 'CHECKPOINT_INVALID');
    }
    const seen = new Set<string>();
    for (const slot of slots) {
      if (!allowed.includes(slot)) {
        throw new AppError(`步骤 ${stepId} 含未知工位：${slot}`, 400, 'CHECKPOINT_INVALID');
      }
      if (seen.has(slot)) {
        throw new AppError(`步骤 ${stepId} 工位重复：${slot}`, 400, 'CHECKPOINT_INVALID');
      }
      seen.add(slot);
    }
  }
  for (const error of checkpoint.errors) {
    if (!layout.has(error.stepId)) {
      throw new AppError(`错误日志引用未知步骤：${error.stepId}`, 400, 'CHECKPOINT_INVALID');
    }
  }
  return checkpoint;
}

function completedCount(checkpoint: AssemblyCheckpoint): number {
  return Object.values(checkpoint.completedSlotsByStep).reduce(
    (sum, slots) => sum + slots.length,
    0
  );
}

function totalSlots(layout: Map<string, string[]>): number {
  let total = 0;
  for (const slots of layout.values()) total += slots.length;
  return total;
}

export const assemblyAdapter: TrainingModuleAdapter<AssemblyCheckpoint> = {
  moduleKey: 'assembly',
  scoringVersion: 'assembly-assignment-v1',
  currentCourse: currentCourseFor('assembly'),
  initialCheckpoint: () => ({ completedSlotsByStep: {}, errors: [] }),
  parseCheckpoint: (value) => checkpointSchema.parse(value),
  parseEvents: (value) => parseEventInputs(value),
  validateTransition(previous, next) {
    // Completed stations may only grow per step; the error log may only append.
    for (const [stepId, prevSlots] of Object.entries(previous.completedSlotsByStep)) {
      const nextSlots = new Set(next.completedSlotsByStep[stepId] ?? []);
      for (const slot of prevSlots) {
        if (!nextSlots.has(slot)) {
          throw new AppError('装配工位不能回退已完成的进度。', 400, 'CHECKPOINT_REGRESSION');
        }
      }
    }
    assertMonotonicScalar(previous.errors.length, next.errors.length, '装配错误记录');
    return next;
  },
  canSubmit(checkpoint, context) {
    const layout = slotLayout(snapshotOf(context));
    const strict = strictCheckpoint(checkpoint, layout);
    for (const [stepId, slots] of layout.entries()) {
      const done = new Set(strict.completedSlotsByStep[stepId] ?? []);
      if (!slots.every((slot) => done.has(slot))) {
        return { allowed: false, message: '请先完成全部装配工序和工位再提交。' };
      }
    }
    return { allowed: true };
  },
  score(checkpoint, context): TrainingScoreResult {
    const layout = slotLayout(snapshotOf(context));
    const strict = strictCheckpoint(checkpoint, layout);
    const total = totalSlots(layout);
    const completed = completedCount(strict);
    const completionScore = total > 0 ? (completed / total) * 100 : 0;

    const penaltyByKind: Record<AssemblyErrorKind, number> = {
      wrong_part: 0,
      wrong_order: 0,
      wrong_station: 0,
    };
    let penalty = 0;
    for (const error of strict.errors) {
      penaltyByKind[error.kind] += 1;
      penalty += ERROR_PENALTY[error.kind];
    }

    const automaticScore = Math.round(clamp(completionScore - penalty, 0, 100));
    const passed = automaticScore >= context.passScore && completed === total;
    return {
      automaticScore,
      passed,
      scoreBreakdown: {
        completion: Math.round(completionScore),
        penalty,
        wrongPart: penaltyByKind.wrong_part,
        wrongOrder: penaltyByKind.wrong_order,
        wrongStation: penaltyByKind.wrong_station,
      },
      metrics: {
        completedSlots: completed,
        totalSlots: total,
        errorCount: strict.errors.length,
        elapsedSeconds: context.elapsedSeconds,
      },
      feedback: {
        public: {
          summary: passed ? '装配完成且工艺达标。' : '装配存在错误或未完成，建议复盘错误记录。',
          completion: Math.round(completionScore),
        },
        detail: {
          errors: strict.errors,
        },
      },
    };
  },
  projectCourse: (course) => ({ version: course.version }),
  projectFeedback(result, context) {
    if (isDetailWithheld(context)) {
      return (result.feedback as { public: unknown }).public;
    }
    return result.feedback;
  },
  summarizeWeaknesses(result) {
    const breakdown = result.scoreBreakdown as { penalty?: number };
    return (breakdown.penalty ?? 0) > 0
      ? [{ key: 'assembly-errors', label: '装配错误', severity: breakdown.penalty ?? 0 }]
      : [];
  },
};
