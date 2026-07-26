import { z } from 'zod';
import type { AttemptContext, SubmitContext, TrainingModuleAdapter } from '../adapter.js';
import type { TrainingScoreResult } from '../types.js';
import {
  allowlistedStringArray,
  assertMonotonicSuperset,
  currentCourseFor,
  isDetailWithheld,
  parseEventInputs,
  parseSnapshot,
} from './shared.js';

/**
 * Structure module: the student walks six review stages and answers an
 * assessment quiz. Score = stage-gate completion + quiz accuracy, recomputed
 * server-side from the stored answers.
 */

const optionSchema = z.object({ id: z.string(), label: z.string() });

const questionSchema = z.object({
  id: z.string(),
  correctOptionId: z.string(),
  reviewStageId: z.string(),
  options: z.array(optionSchema),
});

const snapshotSchema = z.object({
  version: z.string(),
  stages: z.array(z.object({ id: z.string() })).min(1),
  assessment: z.array(questionSchema).min(1),
});

type StructureSnapshot = z.infer<typeof snapshotSchema>;

interface StructureCheckpoint {
  completedStageIds: string[];
  answers: Record<string, string>;
}

function checkpointSchemaFor(snapshot: StructureSnapshot) {
  const stageIds = new Set(snapshot.stages.map((stage) => stage.id));
  const questionIds = new Set(snapshot.assessment.map((question) => question.id));
  return z
    .object({
      completedStageIds: allowlistedStringArray(stageIds),
      answers: z.record(z.string()),
    })
    .strict()
    .superRefine((value, ctx) => {
      for (const questionId of Object.keys(value.answers)) {
        if (!questionIds.has(questionId)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: `未知的题目：${questionId}` });
        }
      }
    });
}

function snapshotOf(context: AttemptContext | SubmitContext): StructureSnapshot {
  return parseSnapshot(snapshotSchema, context.courseSnapshot);
}

export const structureAdapter: TrainingModuleAdapter<StructureCheckpoint> = {
  moduleKey: 'structure',
  scoringVersion: 'structure-assignment-v1',
  currentCourse: currentCourseFor('structure'),
  initialCheckpoint: () => ({ completedStageIds: [], answers: {} }),
  parseCheckpoint(value) {
    // parseCheckpoint runs outside a scored call too (start/detail projection),
    // so it must be schema-driven but snapshot-agnostic for shape, then the
    // scored paths re-validate against the snapshot via validateTransition.
    return z
      .object({
        completedStageIds: z.array(z.string()),
        answers: z.record(z.string()),
      })
      .strict()
      .parse(value);
  },
  parseEvents: (value) => parseEventInputs(value),
  validateTransition(previous, next) {
    assertMonotonicSuperset(previous.completedStageIds, next.completedStageIds, '结构认知阶段');
    return next;
  },
  canSubmit(checkpoint, context) {
    const snapshot = snapshotOf(context);
    const strict = checkpointSchemaFor(snapshot).parse(checkpoint);
    const allStagesDone = snapshot.stages.every((stage) =>
      strict.completedStageIds.includes(stage.id)
    );
    const allAnswered = snapshot.assessment.every((question) =>
      Boolean(strict.answers[question.id])
    );
    if (!allStagesDone) return { allowed: false, message: '请先完成全部认知阶段。' };
    if (!allAnswered) return { allowed: false, message: '请先完成全部测验题目。' };
    return { allowed: true };
  },
  score(checkpoint, context): TrainingScoreResult {
    const snapshot = snapshotOf(context);
    const strict = checkpointSchemaFor(snapshot).parse(checkpoint);
    const incorrectQuestionIds: string[] = [];
    const reviewStageIds = new Set<string>();
    let correct = 0;
    for (const question of snapshot.assessment) {
      if (strict.answers[question.id] === question.correctOptionId) {
        correct += 1;
      } else {
        incorrectQuestionIds.push(question.id);
        reviewStageIds.add(question.reviewStageId);
      }
    }
    const total = snapshot.assessment.length;
    const automaticScore = total > 0 ? Math.round((correct / total) * 100) : 0;
    const passed = automaticScore >= context.passScore;
    return {
      automaticScore,
      passed,
      scoreBreakdown: {
        assessment: automaticScore,
        correct,
        total,
        stagesCompleted: strict.completedStageIds.length,
      },
      metrics: {
        answered: total,
        correct,
        stagesCompleted: strict.completedStageIds.length,
        elapsedSeconds: context.elapsedSeconds,
      },
      feedback: {
        public: {
          summary: passed ? '测验通过，结构认知达标。' : '仍有薄弱阶段，建议复习后再测。',
          correct,
          total,
        },
        detail: {
          incorrectQuestionIds,
          reviewStageIds: Array.from(reviewStageIds),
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
    const detail = (result.feedback as { detail?: { reviewStageIds?: string[] } }).detail;
    const stages = detail?.reviewStageIds ?? [];
    return stages.map((key) => ({ key, label: `复习阶段 ${key}`, severity: 60 }));
  },
};
