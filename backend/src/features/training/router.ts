import { Router } from 'express';
import type { AuthRequest } from '../../middleware/auth.js';
import { parseWithSchema } from '../../utils/validation.js';
import {
  attemptIdSchema,
  checkpointRequestSchema,
  idempotencyKeySchema,
  practiceModuleKeySchema,
  submitAttemptSchema,
  trainingAssignmentIdSchema,
} from './schemas.js';
import { trainingService } from './service.js';

function studentId(req: AuthRequest): string {
  return req.user!.userId;
}

function idempotencyKey(req: AuthRequest): string {
  return parseWithSchema(idempotencyKeySchema, req.header('Idempotency-Key'));
}

export const studentTrainingRouter = Router();

studentTrainingRouter.post(
  '/assignments/:assignmentId/attempts',
  async (req: AuthRequest, res, next) => {
    try {
      const assignmentId = parseWithSchema(trainingAssignmentIdSchema, req.params.assignmentId);
      res.json({
        success: true,
        data: await trainingService.startFormal(studentId(req), assignmentId, idempotencyKey(req)),
      });
    } catch (error) {
      next(error);
    }
  }
);

studentTrainingRouter.post('/practice/:moduleKey/attempts', async (req: AuthRequest, res, next) => {
  try {
    const moduleKey = parseWithSchema(practiceModuleKeySchema, req.params.moduleKey);
    res.json({
      success: true,
      data: await trainingService.startPractice(studentId(req), moduleKey, idempotencyKey(req)),
    });
  } catch (error) {
    next(error);
  }
});

studentTrainingRouter.get('/attempts/:attemptId', async (req: AuthRequest, res, next) => {
  try {
    const attemptId = parseWithSchema(attemptIdSchema, req.params.attemptId);
    res.json({
      success: true,
      data: await trainingService.getAttempt(studentId(req), attemptId),
    });
  } catch (error) {
    next(error);
  }
});

studentTrainingRouter.put(
  '/attempts/:attemptId/checkpoint',
  async (req: AuthRequest, res, next) => {
    try {
      const attemptId = parseWithSchema(attemptIdSchema, req.params.attemptId);
      res.json({
        success: true,
        data: await trainingService.saveCheckpoint(
          studentId(req),
          attemptId,
          parseWithSchema(checkpointRequestSchema, req.body)
        ),
      });
    } catch (error) {
      next(error);
    }
  }
);

studentTrainingRouter.post('/attempts/:attemptId/submit', async (req: AuthRequest, res, next) => {
  try {
    const attemptId = parseWithSchema(attemptIdSchema, req.params.attemptId);
    res.json({
      success: true,
      data: await trainingService.submit(
        studentId(req),
        attemptId,
        idempotencyKey(req),
        parseWithSchema(submitAttemptSchema, req.body)
      ),
    });
  } catch (error) {
    next(error);
  }
});

studentTrainingRouter.get('/attempts/:attemptId/result', async (req: AuthRequest, res, next) => {
  try {
    const attemptId = parseWithSchema(attemptIdSchema, req.params.attemptId);
    res.json({
      success: true,
      data: await trainingService.getResult(studentId(req), attemptId),
    });
  } catch (error) {
    next(error);
  }
});
