import { Router, type NextFunction, type Response } from 'express';
import type { ZodTypeAny } from 'zod';
import type { AuthRequest } from '../../middleware/auth.js';
import { BadRequestError } from '../../types/errors.js';
import { classService } from './service.js';
import {
  changePasswordSchema,
  classIdSchema,
  createClassSchema,
  createStudentSchema,
  importStudentsSchema,
  resetPasswordSchema,
  studentIdSchema,
  updateClassSchema,
  updateStudentSchema,
} from './schemas.js';

function parse<TSchema extends ZodTypeAny>(
  schema: TSchema,
  value: unknown
): TSchema['_output'] {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new BadRequestError(result.error.issues[0]?.message ?? '请求数据不正确。');
  }
  return result.data;
}

function teacherId(req: AuthRequest) {
  return req.user!.userId;
}

export const teacherClassesRouter = Router();

teacherClassesRouter.get('/classes', async (req: AuthRequest, res, next) => {
  try {
    res.json({ success: true, data: await classService.listClasses(teacherId(req)) });
  } catch (error) {
    next(error);
  }
});

teacherClassesRouter.post('/classes', async (req: AuthRequest, res, next) => {
  try {
    const created = await classService.createClass(
      teacherId(req),
      parse(createClassSchema, req.body)
    );
    res.status(201).json({ success: true, data: created });
  } catch (error) {
    next(error);
  }
});

teacherClassesRouter.get('/classes/:classId', async (req: AuthRequest, res, next) => {
  try {
    const classId = parse(classIdSchema, req.params.classId);
    res.json({ success: true, data: await classService.getClass(teacherId(req), classId) });
  } catch (error) {
    next(error);
  }
});

teacherClassesRouter.patch('/classes/:classId', async (req: AuthRequest, res, next) => {
  try {
    const classId = parse(classIdSchema, req.params.classId);
    const updated = await classService.updateClass(
      teacherId(req),
      classId,
      parse(updateClassSchema, req.body)
    );
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
});

teacherClassesRouter.get(
  '/classes/:classId/students',
  async (req: AuthRequest, res, next) => {
    try {
      const classId = parse(classIdSchema, req.params.classId);
      res.json({
        success: true,
        data: await classService.listStudents(teacherId(req), classId),
      });
    } catch (error) {
      next(error);
    }
  }
);

teacherClassesRouter.post(
  '/classes/:classId/students',
  async (req: AuthRequest, res, next) => {
    try {
      const classId = parse(classIdSchema, req.params.classId);
      const created = await classService.createStudent(
        teacherId(req),
        classId,
        parse(createStudentSchema, req.body)
      );
      res.status(201).json({ success: true, data: created });
    } catch (error) {
      next(error);
    }
  }
);

teacherClassesRouter.post(
  '/classes/:classId/students/import',
  async (req: AuthRequest, res, next) => {
    try {
      const classId = parse(classIdSchema, req.params.classId);
      const input = parse(importStudentsSchema, req.body);
      res.json({
        success: true,
        data: await classService.importStudents(teacherId(req), classId, input.csv),
      });
    } catch (error) {
      next(error);
    }
  }
);

teacherClassesRouter.patch('/students/:studentId', async (req: AuthRequest, res, next) => {
  try {
    const studentId = parse(studentIdSchema, req.params.studentId);
    const updated = await classService.updateStudent(
      teacherId(req),
      studentId,
      parse(updateStudentSchema, req.body)
    );
    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
});

teacherClassesRouter.post(
  '/students/:studentId/password-reset',
  async (req: AuthRequest, res, next) => {
    try {
      const studentId = parse(studentIdSchema, req.params.studentId);
      await classService.resetStudentPassword(
        teacherId(req),
        studentId,
        parse(resetPasswordSchema, req.body)
      );
      res.json({ success: true, data: { reset: true } });
    } catch (error) {
      next(error);
    }
  }
);

export const accountRouter = Router();

accountRouter.post('/password', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    await classService.changeOwnPassword(
      req.user!.userId,
      parse(changePasswordSchema, req.body)
    );
    res.json({ success: true, data: { changed: true } });
  } catch (error) {
    next(error);
  }
});
