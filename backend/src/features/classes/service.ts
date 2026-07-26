import bcrypt from 'bcryptjs';
import type { PoolClient } from 'pg';
import { database } from '../../config/database.js';
import { userRepository } from '../../repositories/userRepository.js';
import {
  AppError,
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../../types/errors.js';
import { parseStudentCsv } from './csv.js';
import { classRepository } from './repository.js';
import { createStudentSchema } from './schemas.js';
import type {
  ChangePasswordInput,
  CreateClassInput,
  CreateStudentInput,
  ResetPasswordInput,
  UpdateClassInput,
  UpdateStudentInput,
} from './schemas.js';
import type { ManagedStudent, StudentImportRowResult, TeacherClass } from './types.js';

interface PostgresError extends Error {
  code?: string;
  constraint?: string;
}

function isPostgresError(error: unknown): error is PostgresError {
  return error instanceof Error && 'code' in error;
}

function mapDatabaseConflict(error: unknown): never {
  if (isPostgresError(error) && error.code === '23505') {
    if (error.constraint === 'users_email_key') {
      throw new ConflictError('该邮箱已存在。');
    }
    if (error.constraint === 'users_student_number_key') {
      throw new ConflictError('该学号已存在。');
    }
    if (error.constraint === 'classes_teacher_active_name_key') {
      throw new ConflictError('当前教师已有同名班级。');
    }
    throw new ConflictError('存在重复数据，请检查后重试。');
  }
  throw error;
}

async function withTransaction<T>(run: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await database.getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await run(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

function classAudit(value: TeacherClass) {
  return { name: value.name, status: value.status };
}

function studentAudit(value: ManagedStudent) {
  return {
    name: value.name,
    email: value.email,
    studentNumber: value.studentNumber,
    classId: value.classId,
    status: value.status,
    passwordResetRequired: value.passwordResetRequired,
  };
}

async function requireOwnedClass(teacherId: string, classId: string): Promise<TeacherClass> {
  const classItem = await classRepository.findOwned(classId, teacherId);
  if (!classItem) throw new NotFoundError('未找到该班级。');
  return classItem;
}

async function requireOwnedStudent(
  teacherId: string,
  studentId: string
): Promise<ManagedStudent> {
  const student = await classRepository.findOwnedStudent(studentId, teacherId);
  if (!student) throw new NotFoundError('未找到该学生。');
  return student;
}

export const classService = {
  listClasses(teacherId: string): Promise<TeacherClass[]> {
    return classRepository.listByTeacher(teacherId);
  },

  getClass(teacherId: string, classId: string): Promise<TeacherClass> {
    return requireOwnedClass(teacherId, classId);
  },

  async createClass(teacherId: string, input: CreateClassInput): Promise<TeacherClass> {
    try {
      return await withTransaction(async (client) => {
        const created = await classRepository.create(client, teacherId, input.name);
        await classRepository.appendAudit(client, {
          actorId: teacherId,
          action: 'class.created',
          entityType: 'class',
          entityId: created.id,
          afterState: classAudit(created),
        });
        return created;
      });
    } catch (error) {
      return mapDatabaseConflict(error);
    }
  },

  async updateClass(
    teacherId: string,
    classId: string,
    input: UpdateClassInput
  ): Promise<TeacherClass> {
    const current = await requireOwnedClass(teacherId, classId);
    try {
      return await withTransaction(async (client) => {
        const updated = await classRepository.update(
          client,
          classId,
          input.name ?? current.name,
          input.status ?? current.status
        );
        await classRepository.appendAudit(client, {
          actorId: teacherId,
          action: input.status ? `class.${input.status}` : 'class.updated',
          entityType: 'class',
          entityId: classId,
          reason: input.reason,
          beforeState: classAudit(current),
          afterState: classAudit(updated),
        });
        return updated;
      });
    } catch (error) {
      return mapDatabaseConflict(error);
    }
  },

  async listStudents(teacherId: string, classId: string): Promise<ManagedStudent[]> {
    await requireOwnedClass(teacherId, classId);
    return classRepository.listStudents(classId, teacherId);
  },

  async createStudent(
    teacherId: string,
    classId: string,
    input: CreateStudentInput
  ): Promise<ManagedStudent> {
    const classItem = await requireOwnedClass(teacherId, classId);
    if (classItem.status !== 'active') {
      throw new BadRequestError('归档班级不能新增学生。');
    }
    const passwordHash = await bcrypt.hash(input.temporaryPassword, 12);

    try {
      return await withTransaction(async (client) => {
        const created = await classRepository.createStudent(client, {
          name: input.name,
          email: input.email,
          studentNumber: input.studentNumber,
          classId,
          passwordHash,
        });
        await classRepository.appendAudit(client, {
          actorId: teacherId,
          action: 'student.created',
          entityType: 'user',
          entityId: created.id,
          afterState: studentAudit(created),
        });
        return created;
      });
    } catch (error) {
      return mapDatabaseConflict(error);
    }
  },

  async updateStudent(
    teacherId: string,
    studentId: string,
    input: UpdateStudentInput
  ): Promise<ManagedStudent> {
    const current = await requireOwnedStudent(teacherId, studentId);
    const nextClassId = input.classId ?? current.classId;
    const targetClass = await requireOwnedClass(teacherId, nextClassId);
    const movingIntoArchivedClass = nextClassId !== current.classId && targetClass.status !== 'active';
    const activatingInsideArchivedClass =
      targetClass.status !== 'active' && input.status === 'active' && current.status !== 'active';
    if (movingIntoArchivedClass || activatingInsideArchivedClass) {
      throw new BadRequestError('学生只能启用或移入未归档班级。');
    }

    try {
      return await withTransaction(async (client) => {
        const updated = await classRepository.updateStudent(client, studentId, {
          name: input.name ?? current.name,
          email: input.email ?? current.email,
          studentNumber:
            input.studentNumber === undefined ? current.studentNumber : input.studentNumber,
          classId: nextClassId,
          status: input.status ?? current.status,
        });
        await classRepository.appendAudit(client, {
          actorId: teacherId,
          action:
            input.status !== undefined && input.status !== current.status
              ? `student.${input.status}`
              : input.classId !== undefined && input.classId !== current.classId
                ? 'student.moved'
                : 'student.updated',
          entityType: 'user',
          entityId: studentId,
          reason: input.reason,
          beforeState: studentAudit(current),
          afterState: studentAudit(updated),
        });
        return updated;
      });
    } catch (error) {
      return mapDatabaseConflict(error);
    }
  },

  async resetStudentPassword(
    teacherId: string,
    studentId: string,
    input: ResetPasswordInput
  ): Promise<void> {
    const current = await requireOwnedStudent(teacherId, studentId);
    const passwordHash = await bcrypt.hash(input.temporaryPassword, 12);
    await withTransaction(async (client) => {
      await classRepository.setPassword(client, studentId, passwordHash, true);
      await classRepository.appendAudit(client, {
        actorId: teacherId,
        action: 'student.password_reset',
        entityType: 'user',
        entityId: studentId,
        reason: input.reason,
        beforeState: { passwordResetRequired: current.passwordResetRequired },
        afterState: { passwordResetRequired: true },
      });
    });
  },

  async changeOwnPassword(userId: string, input: ChangePasswordInput): Promise<void> {
    const user = await userRepository.findById(userId);
    if (!user || user.status !== 'active') throw new UnauthorizedError();
    if (!(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
      throw new BadRequestError('当前密码不正确。');
    }
    const passwordHash = await bcrypt.hash(input.newPassword, 12);
    await withTransaction(async (client) => {
      await classRepository.setPassword(client, userId, passwordHash, false);
      await classRepository.appendAudit(client, {
        actorId: userId,
        action: 'account.password_changed',
        entityType: 'user',
        entityId: userId,
        beforeState: { passwordResetRequired: user.passwordResetRequired },
        afterState: { passwordResetRequired: false },
      });
    });
  },

  async importStudents(
    teacherId: string,
    classId: string,
    csv: string
  ): Promise<{ created: number; failed: number; rows: StudentImportRowResult[] }> {
    await requireOwnedClass(teacherId, classId);
    const rows = parseStudentCsv(csv);
    const results: StudentImportRowResult[] = [];

    for (const row of rows) {
      const parsed = createStudentSchema.safeParse(row);
      if (!parsed.success) {
        results.push({
          row: row.row,
          status: 'failed',
          error: 'BAD_REQUEST',
          message: parsed.error.issues[0]?.message ?? '数据格式不正确。',
        });
        continue;
      }

      try {
        const student = await classService.createStudent(teacherId, classId, parsed.data);
        results.push({
          row: row.row,
          status: 'created',
          userId: student.id,
          message: `已创建 ${student.name}`,
        });
      } catch (error) {
        results.push({
          row: row.row,
          status: 'failed',
          error: error instanceof AppError ? error.code : 'INTERNAL_ERROR',
          message: error instanceof AppError ? error.message : '创建学生失败。',
        });
      }
    }

    const created = results.filter((row) => row.status === 'created').length;
    return { created, failed: results.length - created, rows: results };
  },
};
