import { Router, Request, Response } from 'express';
import { apiRouter } from './api/index.js';

export function setupRoutes(app: Express): void {
  // API路由
  app.use('/api', apiRouter);

  // 404处理
  app.use((req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: '请求的资源不存在',
      },
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    });
  });
}
