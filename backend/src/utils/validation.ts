import type { ZodTypeAny } from 'zod';
import { BadRequestError } from '../types/errors.js';

export function parseWithSchema<TSchema extends ZodTypeAny>(
  schema: TSchema,
  value: unknown
): TSchema['_output'] {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new BadRequestError(result.error.issues[0]?.message ?? '请求数据不正确。');
  }
  return result.data;
}
