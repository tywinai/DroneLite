import { Router } from 'express';
import { authenticate } from '@/middleware/auth.js';
import { authRouter } from './auth.js';
import { userRouter } from './users.js';
import { experimentRouter } from './experiments.js';

export const apiRouter = Router();

// 公开路由
apiRouter.use('/auth', authRouter);

// 需要认证的路由
apiRouter.use('/users', authenticate, userRouter);
apiRouter.use('/experiments', authenticate, experimentRouter);

// API信息
apiRouter.get('/', (req, res) => {
  res.json({
    success: true,
    data: {
      name: 'DroneLite API',
      version: '1.0.0',
      description: '教育级无人机轻量级仿真系统 API',
    },
    meta: {
      timestamp: new Date().toISOString(),
    },
  });
});
