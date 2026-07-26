import { Router } from 'express';
import type { AuthRequest } from '../../middleware/auth.js';
import { parseWithSchema } from '../../utils/validation.js';
import { evaluationService } from './service.js';
import {
  evaluationAssignmentIdSchema,
  evaluationStudentIdSchema,
  publishEvaluationSchema,
  saveEvaluationDraftSchema,
} from './schemas.js';

function teacherId(req: AuthRequest): string {
  return req.user!.userId;
}

function scopeParams(req: AuthRequest): { assignmentId: string; studentId: string } {
  return {
    assignmentId: parseWithSchema(evaluationAssignmentIdSchema, req.params.assignmentId),
    studentId: parseWithSchema(evaluationStudentIdSchema, req.params.studentId),
  };
}

export const teacherEvaluationsRouter = Router();

teacherEvaluationsRouter.get(
  '/assignments/:assignmentId/students/:studentId/evaluations',
  async (req: AuthRequest, res, next) => {
    try {
      const { assignmentId, studentId } = scopeParams(req);
      res.json({
        success: true,
        data: await evaluationService.list(teacherId(req), assignmentId, studentId),
      });
    } catch (error) {
      next(error);
    }
  }
);

teacherEvaluationsRouter.put(
  '/assignments/:assignmentId/students/:studentId/evaluation-draft',
  async (req: AuthRequest, res, next) => {
    try {
      const { assignmentId, studentId } = scopeParams(req);
      res.json({
        success: true,
        data: await evaluationService.saveDraft(
          teacherId(req),
          assignmentId,
          studentId,
          parseWithSchema(saveEvaluationDraftSchema, req.body)
        ),
      });
    } catch (error) {
      next(error);
    }
  }
);

teacherEvaluationsRouter.post(
  '/assignments/:assignmentId/students/:studentId/evaluation-publish',
  async (req: AuthRequest, res, next) => {
    try {
      const { assignmentId, studentId } = scopeParams(req);
      parseWithSchema(publishEvaluationSchema, req.body ?? {});
      res.json({
        success: true,
        data: await evaluationService.publish(teacherId(req), assignmentId, studentId),
      });
    } catch (error) {
      next(error);
    }
  }
);
