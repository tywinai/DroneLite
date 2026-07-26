import { z } from 'zod';
import { trainingModuleKeys } from '../assignments/types.js';

const checkpointMaxBytes = 256 * 1024;
const eventsMaxBytes = 256 * 1024;

function jsonByteLength(value: unknown): number {
  try {
    return Buffer.byteLength(JSON.stringify(value), 'utf8');
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

export const idempotencyKeySchema = z.string().uuid('Idempotency-Key 必须是 UUID。');
export const attemptIdSchema = z.string().uuid('训练记录 ID 不正确。');
export const trainingAssignmentIdSchema = z.string().uuid('任务 ID 不正确。');
export const practiceModuleKeySchema = z.enum(trainingModuleKeys);

export const checkpointRequestSchema = z
  .object({
    expectedVersion: z.number().int().min(0),
    clientRequestId: z.string().uuid('clientRequestId 必须是 UUID。'),
    elapsedSeconds: z
      .number()
      .int()
      .min(0)
      .max(7 * 24 * 60 * 60),
    checkpoint: z.unknown(),
    events: z.array(z.unknown()).max(64, '单次最多保存 64 个关键事件。').default([]),
  })
  .strict()
  .superRefine((value, context) => {
    if (jsonByteLength(value.checkpoint) > checkpointMaxBytes) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['checkpoint'],
        message: '训练检查点数据过大。',
      });
    }
    if (jsonByteLength(value.events) > eventsMaxBytes) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['events'],
        message: '训练事件数据过大。',
      });
    }
  });

export const submitAttemptSchema = z
  .object({ checkpointVersion: z.number().int().min(0) })
  .strict();

export type CheckpointRequestInput = z.infer<typeof checkpointRequestSchema>;
export type SubmitAttemptInput = z.infer<typeof submitAttemptSchema>;
