import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../types/errors.js';
import { logger } from '../utils/logger.js';

interface HttpError extends Error {
  status?: number;
  type?: string;
}

function isMalformedJsonError(error: unknown): error is HttpError {
  return (
    error instanceof SyntaxError &&
    (error as HttpError).status === 400 &&
    (error as HttpError).type === 'entity.parse.failed'
  );
}

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (isMalformedJsonError(error)) {
    res.status(400).json({
      success: false,
      error: 'BAD_REQUEST',
      message: '请求 JSON 格式无效。',
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: 'BAD_REQUEST',
      message: '请求参数无效。',
    });
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      success: false,
      error: error.code,
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
    });
    return;
  }

  logger.error('Unhandled request error', {
    message: error instanceof Error ? error.message : String(error),
    method: req.method,
    path: req.originalUrl,
  });
  res.status(500).json({
    success: false,
    error: 'INTERNAL_ERROR',
    message: '服务器内部错误。',
  });
};
