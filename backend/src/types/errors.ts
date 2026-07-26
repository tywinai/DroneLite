export type AppErrorDetailValue = string | number | boolean | null;
export type AppErrorDetails = Readonly<Record<string, AppErrorDetailValue>>;

export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode = 500,
    public readonly code = 'INTERNAL_ERROR',
    public readonly details?: AppErrorDetails
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class BadRequestError extends AppError {
  constructor(message: string) {
    super(message, 400, 'BAD_REQUEST');
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = '未授权访问。') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

export class ForbiddenError extends AppError {
  constructor(message = '权限不足。') {
    super(message, 403, 'FORBIDDEN');
  }
}

export class NotFoundError extends AppError {
  constructor(message = '资源不存在。') {
    super(message, 404, 'NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  constructor(
    message = '数据状态冲突，请刷新后重试。',
    code = 'CONFLICT',
    details?: AppErrorDetails
  ) {
    super(message, 409, code, details);
  }
}
