import { Router, Response } from 'express';
import { z } from 'zod';
import { userRepository } from '@/repositories/userRepository.js';
import { authService } from '@/services/authService.js';
import { InternalServerError, UnauthorizedError, BadRequestError } from '@/types/errors.js';

export const authRouter = Router();

// 注册请求验证
const registerSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  role: z.enum(['student', 'teacher']).optional(),
  classId: z.string().uuid().optional(),
});

// 登录请求验证
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// 用户注册
authRouter.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);

    // 检查邮箱是否已存在
    const existingUser = await userRepository.findByEmail(data.email);
    if (existingUser) {
      throw new BadRequestError('邮箱已被注册');
    }

    // 创建用户
    const user = await authService.register(data);

    res.status(201).json({
      success: true,
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      },
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    });
  } catch (error) {
    next(error);
  }
});

// 用户登录
authRouter.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);

    // 验证用户凭证
    const result = await authService.login(data.email, data.password);

    res.json({
      success: true,
      data: result,
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    });
  } catch (error) {
    next(error);
  }
});

// 用户登出
authRouter.post('/logout', async (req, res) => {
  res.json({
    success: true,
    message: '登出成功',
    meta: {
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    },
  });
});

// 刷新令牌
authRouter.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      throw new BadRequestError('刷新令牌不能为空');
    }

    const tokens = await authService.refreshToken(refreshToken);

    res.json({
      success: true,
      data: tokens,
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    });
  } catch (error) {
    next(error);
  }
});
