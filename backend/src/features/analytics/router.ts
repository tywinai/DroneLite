import { Router } from 'express';
import { z } from 'zod';
import type { AuthRequest } from '../../middleware/auth.js';
import { parseWithSchema } from '../../utils/validation.js';
import { analyticsService } from './service.js';

const analyticsAssignmentIdSchema = z.string().uuid('任务 ID 不正确。');
const analyticsStudentIdSchema = z.string().uuid('学生 ID 不正确。');

function teacherId(req: AuthRequest): string {
  return req.user!.userId;
}

export const teacherAnalyticsRouter = Router();

teacherAnalyticsRouter.get('/overview', async (req: AuthRequest, res, next) => {
  try {
    res.json({
      success: true,
      data: await analyticsService.teacherOverview(teacherId(req)),
    });
  } catch (error) {
    next(error);
  }
});

teacherAnalyticsRouter.get(
  '/assignments/:assignmentId/results',
  async (req: AuthRequest, res, next) => {
    try {
      const assignmentId = parseWithSchema(analyticsAssignmentIdSchema, req.params.assignmentId);
      const result = await analyticsService.assignmentResults(teacherId(req), assignmentId);
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
);

teacherAnalyticsRouter.get(
  '/students/:studentId/profile',
  async (req: AuthRequest, res, next) => {
    try {
      const studentId = parseWithSchema(analyticsStudentIdSchema, req.params.studentId);
      const profile = await analyticsService.studentProfile(teacherId(req), studentId);
      res.json({ success: true, data: profile });
    } catch (error) {
      next(error);
    }
  }
);
