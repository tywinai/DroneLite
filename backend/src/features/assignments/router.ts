import { Router } from 'express';
import type { AuthRequest } from '../../middleware/auth.js';
import { parseWithSchema } from '../../utils/validation.js';
import {
  assignmentIdSchema,
  assignmentListQuerySchema,
  assignmentStudentIdSchema,
  closeAssignmentSchema,
  createAssignmentSchema,
  extendAssignmentSchema,
  overrideAssignmentRecipientSchema,
  reopenAssignmentSchema,
  syncAssignmentRecipientsSchema,
  updateAssignmentSchema,
} from './schemas.js';
import { assignmentService } from './service.js';

function currentUserId(req: AuthRequest) {
  return req.user!.userId;
}

export const teacherAssignmentsRouter = Router();

teacherAssignmentsRouter.get('/assignments', async (req: AuthRequest, res, next) => {
  try {
    const filters = parseWithSchema(assignmentListQuerySchema, req.query);
    res.json({
      success: true,
      data: await assignmentService.listTeacherAssignments(currentUserId(req), filters),
    });
  } catch (error) {
    next(error);
  }
});

teacherAssignmentsRouter.post('/assignments', async (req: AuthRequest, res, next) => {
  try {
    const created = await assignmentService.createDraft(
      currentUserId(req),
      parseWithSchema(createAssignmentSchema, req.body)
    );
    res.status(201).json({ success: true, data: created });
  } catch (error) {
    next(error);
  }
});

teacherAssignmentsRouter.get(
  '/assignments/:assignmentId',
  async (req: AuthRequest, res, next) => {
    try {
      const assignmentId = parseWithSchema(assignmentIdSchema, req.params.assignmentId);
      res.json({
        success: true,
        data: await assignmentService.getTeacherAssignment(currentUserId(req), assignmentId),
      });
    } catch (error) {
      next(error);
    }
  }
);

teacherAssignmentsRouter.patch(
  '/assignments/:assignmentId',
  async (req: AuthRequest, res, next) => {
    try {
      const assignmentId = parseWithSchema(assignmentIdSchema, req.params.assignmentId);
      res.json({
        success: true,
        data: await assignmentService.updateDraft(
          currentUserId(req),
          assignmentId,
          parseWithSchema(updateAssignmentSchema, req.body)
        ),
      });
    } catch (error) {
      next(error);
    }
  }
);

teacherAssignmentsRouter.post(
  '/assignments/:assignmentId/publish',
  async (req: AuthRequest, res, next) => {
    try {
      const assignmentId = parseWithSchema(assignmentIdSchema, req.params.assignmentId);
      res.json({
        success: true,
        data: await assignmentService.publish(currentUserId(req), assignmentId),
      });
    } catch (error) {
      next(error);
    }
  }
);

teacherAssignmentsRouter.post(
  '/assignments/:assignmentId/close',
  async (req: AuthRequest, res, next) => {
    try {
      const assignmentId = parseWithSchema(assignmentIdSchema, req.params.assignmentId);
      const input = parseWithSchema(closeAssignmentSchema, req.body);
      res.json({
        success: true,
        data: await assignmentService.close(currentUserId(req), assignmentId, input.reason),
      });
    } catch (error) {
      next(error);
    }
  }
);

teacherAssignmentsRouter.post(
  '/assignments/:assignmentId/reopen',
  async (req: AuthRequest, res, next) => {
    try {
      const assignmentId = parseWithSchema(assignmentIdSchema, req.params.assignmentId);
      res.json({
        success: true,
        data: await assignmentService.reopen(
          currentUserId(req),
          assignmentId,
          parseWithSchema(reopenAssignmentSchema, req.body)
        ),
      });
    } catch (error) {
      next(error);
    }
  }
);

teacherAssignmentsRouter.post(
  '/assignments/:assignmentId/extend',
  async (req: AuthRequest, res, next) => {
    try {
      const assignmentId = parseWithSchema(assignmentIdSchema, req.params.assignmentId);
      res.json({
        success: true,
        data: await assignmentService.extend(
          currentUserId(req),
          assignmentId,
          parseWithSchema(extendAssignmentSchema, req.body)
        ),
      });
    } catch (error) {
      next(error);
    }
  }
);

teacherAssignmentsRouter.post(
  '/assignments/:assignmentId/recipients',
  async (req: AuthRequest, res, next) => {
    try {
      const assignmentId = parseWithSchema(assignmentIdSchema, req.params.assignmentId);
      res.json({
        success: true,
        data: await assignmentService.syncRecipients(
          currentUserId(req),
          assignmentId,
          parseWithSchema(syncAssignmentRecipientsSchema, req.body)
        ),
      });
    } catch (error) {
      next(error);
    }
  }
);

teacherAssignmentsRouter.post(
  '/assignments/:assignmentId/students/:studentId/override',
  async (req: AuthRequest, res, next) => {
    try {
      const assignmentId = parseWithSchema(assignmentIdSchema, req.params.assignmentId);
      const studentId = parseWithSchema(assignmentStudentIdSchema, req.params.studentId);
      res.json({
        success: true,
        data: await assignmentService.overrideRecipient(
          currentUserId(req),
          assignmentId,
          studentId,
          parseWithSchema(overrideAssignmentRecipientSchema, req.body)
        ),
      });
    } catch (error) {
      next(error);
    }
  }
);

export const studentAssignmentsRouter = Router();

studentAssignmentsRouter.get('/assignments', async (req: AuthRequest, res, next) => {
  try {
    res.json({
      success: true,
      data: await assignmentService.listStudentAssignments(currentUserId(req)),
    });
  } catch (error) {
    next(error);
  }
});

studentAssignmentsRouter.get(
  '/assignments/:assignmentId',
  async (req: AuthRequest, res, next) => {
    try {
      const assignmentId = parseWithSchema(assignmentIdSchema, req.params.assignmentId);
      res.json({
        success: true,
        data: await assignmentService.getStudentAssignment(currentUserId(req), assignmentId),
      });
    } catch (error) {
      next(error);
    }
  }
);
