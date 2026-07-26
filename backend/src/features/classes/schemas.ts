import { z } from 'zod';

const normalizedEmail = z
  .string()
  .trim()
  .email('邮箱格式不正确。')
  .transform((email) => email.toLowerCase());

const createStudentNumber = z
  .string()
  .trim()
  .max(40, '学号不能超过 40 个字符。')
  .optional()
  .transform((value) => value || null);

const updateStudentNumber = z
  .union([z.string().trim().max(40, '学号不能超过 40 个字符。'), z.null()])
  .optional()
  .transform((value) => (value === undefined ? undefined : value || null));

export const classIdSchema = z.string().uuid('班级 ID 格式不正确。');
export const studentIdSchema = z.string().uuid('学生 ID 格式不正确。');

export const createClassSchema = z.object({
  name: z.string().trim().min(2, '班级名称至少 2 个字符。').max(80, '班级名称不能超过 80 个字符。'),
});

export const updateClassSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    status: z.enum(['active', 'archived']).optional(),
    reason: z.string().trim().min(2).max(240).optional(),
  })
  .refine((value) => value.name !== undefined || value.status !== undefined, {
    message: '至少提供一个需要修改的字段。',
  })
  .refine((value) => value.status === undefined || Boolean(value.reason), {
    message: '归档或恢复班级时必须填写原因。',
  });

export const createStudentSchema = z.object({
  name: z.string().trim().min(2, '学生姓名至少 2 个字符。').max(80),
  email: normalizedEmail,
  studentNumber: createStudentNumber,
  temporaryPassword: z.string().min(8, '临时密码至少 8 个字符。').max(128),
});

export const updateStudentSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    email: normalizedEmail.optional(),
    studentNumber: updateStudentNumber,
    classId: classIdSchema.optional(),
    status: z.enum(['active', 'inactive']).optional(),
    reason: z.string().trim().min(2).max(240).optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.email !== undefined ||
      value.studentNumber !== undefined ||
      value.classId !== undefined ||
      value.status !== undefined,
    { message: '至少提供一个需要修改的字段。' }
  )
  .refine(
    (value) =>
      (value.classId === undefined && value.status === undefined) || Boolean(value.reason),
    { message: '移班或变更账号状态时必须填写原因。' }
  );

export const resetPasswordSchema = z.object({
  temporaryPassword: z.string().min(8, '临时密码至少 8 个字符。').max(128),
  reason: z.string().trim().min(2, '请填写重置原因。').max(240),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8, '新密码至少 8 个字符。').max(128),
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: '新密码不能与当前密码相同。',
    path: ['newPassword'],
  });

export const importStudentsSchema = z.object({
  csv: z
    .string()
    .min(1, 'CSV 内容不能为空。')
    .refine((value) => Buffer.byteLength(value, 'utf8') <= 262_144, 'CSV 文件不能超过 256 KB。'),
});

export type CreateClassInput = z.infer<typeof createClassSchema>;
export type UpdateClassInput = z.infer<typeof updateClassSchema>;
export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
