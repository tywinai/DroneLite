import { Router } from 'express';
import { AuthRequest, authorize } from '@/middleware/auth.js';
import { userRepository } from '@/repositories/userRepository.js';
import { NotFoundError, BadRequestError } from '@/types/errors.js';

export const userRouter = Router();

// 获取当前用户信息
userRouter.get('/me', async (req: AuthRequest, res, next) => {
  try {
    const user = await userRepository.findById(req.user!.userId);

    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    res.json({
      success: true,
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        classId: user.class_id,
        createdAt: user.created_at,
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

// 更新当前用户信息
userRouter.put('/me', async (req: AuthRequest, res, next) => {
  try {
    const { name, email } = req.body;

    if (!name && !email) {
      throw new BadRequestError('至少提供一个要更新的字段');
    }

    const updatedUser = await userRepository.update(req.user!.userId, {
      ...(name && { name }),
      ...(email && { email }),
    });

    res.json({
      success: true,
      data: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        updatedAt: updatedUser.updated_at,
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

// 教师端：获取班级学生列表
userRouter.get('/students', authorize('teacher', 'admin'), async (req: AuthRequest, res, next) => {
  try {
    const students = await userRepository.getStudentsByClass(req.user!.userId);

    res.json({
      success: true,
      data: students.map((student) => ({
        id: student.id,
        name: student.name,
        email: student.email,
        studentNumber: student.student_number,
        createdAt: student.created_at,
      })),
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    });
  } catch (error) {
    next(error);
  }
});

// 管理员：获取所有用户
userRouter.get('/', authorize('admin'), async (req: AuthRequest, res, next) => {
  try {
    const users = await userRepository.findAll();

    res.json({
      success: true,
      data: users.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.created_at,
      })),
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    });
  } catch (error) {
    next(error);
  }
});
