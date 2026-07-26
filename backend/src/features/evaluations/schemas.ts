import { z } from 'zod';

const trimmedOptional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value.length > 0 ? value : null))
    .nullable()
    .optional();

export const evaluationAssignmentIdSchema = z.string().uuid('任务 ID 不正确。');
export const evaluationStudentIdSchema = z.string().uuid('学生 ID 不正确。');

export const saveEvaluationDraftSchema = z
  .object({
    finalScore: z.number().min(0).max(100).optional(),
    reason: trimmedOptional(500),
    comment: trimmedOptional(2000),
  })
  .strict();

export const publishEvaluationSchema = z.object({}).strict();

export type SaveEvaluationDraftInput = z.infer<typeof saveEvaluationDraftSchema>;
