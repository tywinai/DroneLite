import cors from 'cors';
import express, { Router } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { dashboard, experimentCatalog, moduleSnapshots } from './content/catalog.js';
import { env } from './config/env.js';
import { database } from './config/database.js';
import {
  authenticate,
  authorize,
  resolveAuthenticatedUser,
  type AuthRequest,
} from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { requestLogger } from './middleware/requestLogger.js';
import { userRepository, toPublicUser } from './repositories/userRepository.js';
import { BadRequestError, NotFoundError, UnauthorizedError } from './types/errors.js';
import { accountRouter, teacherClassesRouter } from './features/classes/router.js';
import {
  studentAssignmentsRouter,
  teacherAssignmentsRouter,
} from './features/assignments/router.js';
import { studentTrainingRouter } from './features/training/router.js';
import { learningProjectionService } from './features/training/learningProjection.js';
import { teacherEvaluationsRouter } from './features/evaluations/router.js';
import { teacherAnalyticsRouter } from './features/analytics/router.js';

const app = express();
const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .transform((email) => email.toLowerCase()),
  password: z.string().min(1),
});

app.disable('x-powered-by');
app.use(helmet());
app.use(
  cors({
    origin: [env.corsOrigin, 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(requestLogger);
app.use(
  '/api',
  rateLimit({
    windowMs: env.rateLimitWindowMs,
    max: env.rateLimitMaxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: 'RATE_LIMIT_EXCEEDED',
        message: '请求过于频繁，请稍后再试。',
      });
    },
  })
);

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'drone-lite-backend',
    timestamp: new Date().toISOString(),
  });
});

app.get('/ready', async (_req, res, next) => {
  try {
    await database.getPool().query('SELECT 1');
    res.json({ status: 'ready' });
  } catch (error) {
    next(error);
  }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new BadRequestError('请输入有效的邮箱和密码。');
    }

    const user = await userRepository.findByEmail(parsed.data.email);
    if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      throw new UnauthorizedError('邮箱或密码错误。');
    }
    if (user.status !== 'active') {
      throw new UnauthorizedError('账号已停用，请联系任课教师。');
    }

    const accessToken = jwt.sign({ userId: user.id, role: user.role }, env.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: env.jwtExpiresIn,
    });

    res.json({
      success: true,
      data: {
        accessToken,
        user: toPublicUser(user),
      },
    });
  } catch (error) {
    next(error);
  }
});

const protectedRouter = Router();

protectedRouter.get('/users/me', async (req: AuthRequest, res, next) => {
  try {
    if (!req.currentUser) {
      throw new UnauthorizedError('当前登录用户不存在。');
    }

    res.json({
      success: true,
      data: req.currentUser,
    });
  } catch (error) {
    next(error);
  }
});

protectedRouter.get('/dashboard', (_req, res) => {
  res.json({
    success: true,
    data: dashboard,
  });
});

protectedRouter.get('/experiments', (_req, res) => {
  res.json({
    success: true,
    data: experimentCatalog,
  });
});

protectedRouter.get('/modules/:key', (req, res, next) => {
  const snapshot = moduleSnapshots[req.params.key];
  if (!snapshot) {
    next(new NotFoundError('未找到对应模块。'));
    return;
  }

  res.json({
    success: true,
    data: snapshot,
  });
});

protectedRouter.get('/learning/summary', async (req: AuthRequest, res, next) => {
  try {
    res.json({
      success: true,
      data: await learningProjectionService.getStudentLearningSummary(req.user!.userId),
    });
  } catch (error) {
    next(error);
  }
});

protectedRouter.get('/grading/summary', (_req, res) => {
  const learning = moduleSnapshots.learning.content as {
    summary: { average: number; completed: number; total: number; duration: number };
  };

  res.json({
    success: true,
    data: {
      averageScore: learning.summary.average,
      completedModules: learning.summary.completed,
      totalModules: learning.summary.total,
      durationHours: learning.summary.duration,
    },
  });
});

protectedRouter.use('/teacher', authorize('teacher'), teacherClassesRouter);
protectedRouter.use('/teacher', authorize('teacher'), teacherAssignmentsRouter);
protectedRouter.use('/teacher', authorize('teacher'), teacherEvaluationsRouter);
protectedRouter.use('/teacher', authorize('teacher'), teacherAnalyticsRouter);
protectedRouter.use('/student', authorize('student'), studentAssignmentsRouter);
protectedRouter.use('/student', authorize('student'), studentTrainingRouter);
protectedRouter.use('/account', accountRouter);

app.use('/api', authenticate, resolveAuthenticatedUser, protectedRouter);

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: 'NOT_FOUND',
    message: '请求的资源不存在。',
  });
});

app.use(errorHandler);

export default app;
