import express from 'express';
import rateLimit from 'express-rate-limit';
import { errorHandler } from '@/middleware/errorHandler.js';
import { logger, requestLogger } from '@/utils/logger.js';

export function createApp(): express.Application {
  const app = express();

  // 请求日志
  app.use(requestLogger);

  // 速率限制
  const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15分钟
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: '请求过于频繁，请稍后再试',
      },
    },
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use('/api', limiter);

  // 错误处理中间件（必须在最后）
  app.use(errorHandler);

  return app;
}
