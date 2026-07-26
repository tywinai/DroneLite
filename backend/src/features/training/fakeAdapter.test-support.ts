import { z } from 'zod';
import type { TrainingModuleAdapter } from './adapter.js';
import { trainingEventKinds } from './types.js';

const checkpointSchema = z.object({
  progress: z.number().int().min(0).max(100),
  ready: z.boolean(),
});

const eventSchema = z.object({
  clientEventId: z.string().uuid(),
  kind: z.enum(trainingEventKinds),
  payload: z.record(z.unknown()),
  occurredAt: z.coerce.date(),
});

export function createFakeTrainingAdapter(): TrainingModuleAdapter<
  z.infer<typeof checkpointSchema>
> {
  return {
    moduleKey: 'structure',
    scoringVersion: 'fake-structure-v1',
    currentCourse: () => ({
      moduleKey: 'structure',
      courseVersion: 'fake-course-v1',
      scoringVersion: 'fake-structure-v1',
      snapshot: { version: 'fake-course-v1', title: '测试课程' },
    }),
    initialCheckpoint: () => ({ progress: 0, ready: false }),
    parseCheckpoint: (value) => checkpointSchema.parse(value),
    parseEvents: (value) => z.array(eventSchema).parse(value),
    validateTransition: (previous, next) => {
      if (next.progress < previous.progress) throw new Error('progress cannot move backwards');
      return next;
    },
    canSubmit: (checkpoint) => ({
      allowed: checkpoint.ready,
      message: checkpoint.ready ? undefined : '请先完成测试训练。',
    }),
    score: (checkpoint, context) => {
      const automaticScore = checkpoint.progress;
      return {
        automaticScore,
        passed: automaticScore >= context.passScore,
        scoreBreakdown: { completion: automaticScore },
        metrics: { progress: checkpoint.progress },
        feedback: {
          summary: automaticScore >= context.passScore ? '已通过' : '继续练习',
          answers: ['仅在允许时公开'],
        },
      };
    },
    projectCourse: (course) => ({ version: course.version, title: course.title }),
    projectFeedback: (result, context) => {
      if (
        context.mode === 'exam' &&
        context.assignmentStatus !== 'closed' &&
        (context.remainingAttempts ?? 0) > 0
      ) {
        return { summary: result.feedback.summary };
      }
      return result.feedback;
    },
    summarizeWeaknesses: (result) =>
      result.automaticScore < 80
        ? [{ key: 'completion', label: '完成度', severity: 80 - result.automaticScore }]
        : [],
  };
}
