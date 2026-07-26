import { z } from 'zod';
import { trainingModuleKeys } from './types.js';

const isoDate = z.string().datetime({ offset: true }).transform((value) => new Date(value));
const reason = z.string().trim().min(2, '请填写至少 2 个字的原因。').max(240);
const assignmentModeSchema = z.enum(['practice', 'exam']);

const draftFields = {
  title: z.string().trim().min(2, '任务标题至少需要 2 个字。').max(120),
  classId: z.string().uuid('班级 ID 不正确。'),
  moduleKey: z.enum(trainingModuleKeys),
  mode: assignmentModeSchema,
  passScore: z.number().int().min(0).max(100),
  maxAttempts: z.number().int().positive().nullable(),
  opensAt: isoDate,
  dueAt: isoDate,
};

function validateDraft(
  value: {
    mode?: 'practice' | 'exam';
    maxAttempts?: number | null;
    opensAt?: Date;
    dueAt?: Date;
  },
  context: z.RefinementCtx
) {
  if (value.opensAt && value.dueAt && value.dueAt.getTime() <= value.opensAt.getTime()) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['dueAt'], message: '截止时间必须晚于开放时间。' });
  }
  if (value.mode === 'practice' && value.maxAttempts !== null) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['maxAttempts'], message: '练习任务不限制训练次数。' });
  }
  if (value.mode === 'exam' && (!value.maxAttempts || value.maxAttempts < 1)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['maxAttempts'], message: '考核任务必须配置正整数次数。' });
  }
}

export const createAssignmentSchema = z.object(draftFields).superRefine(validateDraft);

export const updateAssignmentSchema = z
  .object(draftFields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, '请至少修改一项任务信息。');

export const assignmentIdSchema = z.string().uuid('任务 ID 不正确。');
export const assignmentStudentIdSchema = z.string().uuid('学生 ID 不正确。');

export const assignmentListQuerySchema = z.object({
  status: z.enum(['draft', 'published', 'closed']).optional(),
  moduleKey: z.enum(trainingModuleKeys).optional(),
  classId: z.string().uuid('班级 ID 不正确。').optional(),
});

export const closeAssignmentSchema = z.object({ reason });

export const reopenAssignmentSchema = z.object({
  reason,
  dueAt: isoDate.optional(),
});

export const extendAssignmentSchema = z.object({
  reason,
  dueAt: isoDate,
});

export const syncAssignmentRecipientsSchema = z.object({
  reason,
  studentIds: z.array(z.string().uuid('学生 ID 不正确。')).min(1).max(500),
});

export const overrideAssignmentRecipientSchema = z
  .object({
    reason,
    dueAtOverride: isoDate.nullable().optional(),
    extraAttempts: z.number().int().positive().optional(),
  })
  .refine(
    (value) => value.dueAtOverride !== undefined || value.extraAttempts !== undefined,
    '请至少设置个人截止时间或追加次数。'
  );

export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;
export type UpdateAssignmentInput = z.infer<typeof updateAssignmentSchema>;
export type AssignmentListQuery = z.infer<typeof assignmentListQuerySchema>;
export type ReopenAssignmentInput = z.infer<typeof reopenAssignmentSchema>;
export type ExtendAssignmentInput = z.infer<typeof extendAssignmentSchema>;
export type SyncAssignmentRecipientsInput = z.infer<typeof syncAssignmentRecipientsSchema>;
export type OverrideAssignmentRecipientInput = z.infer<
  typeof overrideAssignmentRecipientSchema
>;
