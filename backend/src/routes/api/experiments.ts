import { Router } from 'express';
import { AuthRequest, authorize } from '@/middleware/auth.js';
import { experimentRepository } from '@/repositories/experimentRepository.js';
import { NotFoundError, BadRequestError, ForbiddenError } from '@/types/errors.js';

export const experimentRouter = Router();

// 获取实验列表
experimentRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const { classId, moduleType } = req.query;

    let experiments;

    if (req.user!.role === 'student') {
      // 学生只能看到已发布的实验
      experiments = await experimentRepository.findForUser(req.user!.userId);
    } else {
      // 教师/管理员可以看到所有实验
      experiments = await experimentRepository.findAll(
        classId as string | undefined,
        moduleType as string | undefined
      );
    }

    res.json({
      success: true,
      data: experiments,
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    });
  } catch (error) {
    next(error);
  }
});

// 获取实验详情
experimentRouter.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const experiment = await experimentRepository.findById(req.params.id);

    if (!experiment) {
      throw new NotFoundError('实验不存在');
    }

    // 学生只能访问已发布的实验
    if (req.user!.role === 'student' && !experiment.is_published) {
      throw new ForbiddenError('无权访问此实验');
    }

    res.json({
      success: true,
      data: experiment,
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    });
  } catch (error) {
    next(error);
  }
});

// 创建实验（教师/管理员）
experimentRouter.post('/', authorize('teacher', 'admin'), async (req: AuthRequest, res, next) => {
  try {
    const { title, description, moduleType, difficulty, scoringRules, initialState } = req.body;

    if (!title || !moduleType) {
      throw new BadRequestError('标题和模块类型是必需的');
    }

    const experiment = await experimentRepository.create({
      title,
      description,
      module_type: moduleType,
      difficulty,
      scoring_rules: scoringRules || [],
      initial_state: initialState || {},
      class_id: req.user!.role === 'teacher' ? req.body.classId : undefined,
      created_by: req.user!.userId,
      is_published: false, // 默认不发布
    });

    res.status(201).json({
      success: true,
      data: experiment,
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    });
  } catch (error) {
    next(error);
  }
});

// 更新实验（教师/管理员）
experimentRouter.put('/:id', authorize('teacher', 'admin'), async (req: AuthRequest, res, next) => {
  try {
    const experiment = await experimentRepository.findById(req.params.id);

    if (!experiment) {
      throw new NotFoundError('实验不存在');
    }

    // 检查权限
    if (req.user!.role === 'teacher' && experiment.created_by !== req.user!.userId) {
      throw new ForbiddenError('无权修改此实验');
    }

    const updated = await experimentRepository.update(req.params.id, req.body);

    res.json({
      success: true,
      data: updated,
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    });
  } catch (error) {
    next(error);
  }
});

// 删除实验（教师/管理员）
experimentRouter.delete('/:id', authorize('teacher', 'admin'), async (req: AuthRequest, res, next) => {
  try {
    const experiment = await experimentRepository.findById(req.params.id);

    if (!experiment) {
      throw new NotFoundError('实验不存在');
    }

    // 检查权限
    if (req.user!.role === 'teacher' && experiment.created_by !== req.user!.userId) {
      throw new ForbiddenError('无权删除此实验');
    }

    await experimentRepository.delete(req.params.id);

    res.json({
      success: true,
      message: '实验已删除',
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    });
  } catch (error) {
    next(error);
  }
});

// 发布实验（教师/管理员）
experimentRouter.post('/:id/publish', authorize('teacher', 'admin'), async (req: AuthRequest, res, next) => {
  try {
    const experiment = await experimentRepository.findById(req.params.id);

    if (!experiment) {
      throw new NotFoundError('实验不存在');
    }

    // 检查权限
    if (req.user!.role === 'teacher' && experiment.created_by !== req.user!.userId) {
      throw new ForbiddenError('无权发布此实验');
    }

    const updated = await experimentRepository.update(req.params.id, {
      is_published: true,
    });

    res.json({
      success: true,
      data: updated,
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    });
  } catch (error) {
    next(error);
  }
});
