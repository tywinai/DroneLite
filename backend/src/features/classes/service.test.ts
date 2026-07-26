import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
  clientQuery: vi.fn(),
  release: vi.fn(),
  findOwned: vi.fn(),
  findOwnedStudent: vi.fn(),
  createStudent: vi.fn(),
  appendAudit: vi.fn(),
  setPassword: vi.fn(),
  findById: vi.fn(),
  hash: vi.fn(),
  compare: vi.fn(),
}));

vi.mock('../../config/database.js', () => ({
  database: {
    getPool: () => ({ connect: mocks.connect }),
  },
}));

vi.mock('./repository.js', () => ({
  classRepository: {
    listByTeacher: vi.fn(),
    findOwned: mocks.findOwned,
    create: vi.fn(),
    update: vi.fn(),
    listStudents: vi.fn(),
    findOwnedStudent: mocks.findOwnedStudent,
    createStudent: mocks.createStudent,
    updateStudent: vi.fn(),
    setPassword: mocks.setPassword,
  },
}));

vi.mock('../../repositories/auditRepository.js', () => ({
  auditRepository: { append: mocks.appendAudit },
}));

vi.mock('../../repositories/userRepository.js', () => ({
  userRepository: { findById: mocks.findById },
}));

vi.mock('bcryptjs', () => ({
  default: {
    hash: mocks.hash,
    compare: mocks.compare,
  },
}));

import { classService } from './service.js';
import { updateStudentSchema } from './schemas.js';

const teacherClass = {
  id: 'f0ac6b08-49cf-48ed-a911-d20fd708bf4d',
  name: '无人机实训一班',
  teacherId: '859769d2-b97e-48e4-a0e4-ceb8dd2de61c',
  status: 'active' as const,
  activeStudentCount: 0,
  totalStudentCount: 0,
  createdAt: new Date('2026-07-26T00:00:00.000Z'),
  updatedAt: new Date('2026-07-26T00:00:00.000Z'),
};

const student = {
  id: 'c999ef7c-98ba-43e9-a0ef-3264d9930110',
  name: '张三',
  email: 'student@example.com',
  studentNumber: 'DL2026001',
  classId: teacherClass.id,
  className: teacherClass.name,
  status: 'active' as const,
  passwordResetRequired: true,
  deactivatedAt: null,
  createdAt: new Date('2026-07-26T00:00:00.000Z'),
  updatedAt: new Date('2026-07-26T00:00:00.000Z'),
};

describe('classService', () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    mocks.connect.mockResolvedValue({ query: mocks.clientQuery, release: mocks.release });
    mocks.clientQuery.mockResolvedValue({});
    mocks.findOwned.mockResolvedValue(teacherClass);
    mocks.hash.mockResolvedValue('bcrypt-hash');
    mocks.compare.mockResolvedValue(true);
    mocks.appendAudit.mockResolvedValue(undefined);
    mocks.setPassword.mockResolvedValue(undefined);
  });

  it('keeps legal CSV rows when another row conflicts or fails validation', async () => {
    const duplicate = Object.assign(new Error('duplicate email'), {
      code: '23505',
      constraint: 'users_email_key',
    });
    mocks.createStudent.mockResolvedValueOnce(student).mockRejectedValueOnce(duplicate);

    const result = await classService.importStudents(
      teacherClass.teacherId,
      teacherClass.id,
      [
        'name,email,studentNumber,temporaryPassword',
        '张三,student@example.com,DL2026001,password-2026',
        '李四,student@example.com,DL2026002,password-2026',
        '王五,not-an-email,DL2026003,password-2026',
      ].join('\n')
    );

    expect(result).toMatchObject({ created: 1, failed: 2 });
    expect(result.rows.map((row) => row.status)).toEqual(['created', 'failed', 'failed']);
    expect(result.rows[1]).toMatchObject({ error: 'CONFLICT', message: '该邮箱已存在。' });
    expect(result.rows[2]).toMatchObject({ error: 'BAD_REQUEST' });
    expect(mocks.clientQuery.mock.calls.filter(([sql]) => sql === 'COMMIT')).toHaveLength(1);
    expect(mocks.clientQuery.mock.calls.filter(([sql]) => sql === 'ROLLBACK')).toHaveLength(1);
    expect(JSON.stringify(mocks.appendAudit.mock.calls)).not.toContain('password-2026');
  });

  it('changes the current password and audits only reset metadata', async () => {
    mocks.findById.mockResolvedValue({
      id: student.id,
      name: student.name,
      email: student.email,
      passwordHash: 'old-hash',
      role: 'student',
      classId: student.classId,
      studentNumber: student.studentNumber,
      status: 'active',
      passwordResetRequired: true,
      deactivatedAt: null,
      createdAt: student.createdAt,
      updatedAt: student.updatedAt,
    });

    await classService.changeOwnPassword(student.id, {
      currentPassword: 'temporary-password',
      newPassword: 'student-password-2026',
    });

    expect(mocks.setPassword).toHaveBeenCalledWith(expect.anything(), student.id, 'bcrypt-hash', false);
    expect(mocks.appendAudit).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        action: 'account.password_changed',
        beforeState: { passwordResetRequired: true },
        afterState: { passwordResetRequired: false },
      })
    );
    expect(JSON.stringify(mocks.appendAudit.mock.calls)).not.toContain('student-password-2026');
  });

  it('resets an owned student password without auditing credentials', async () => {
    mocks.findOwnedStudent.mockResolvedValue(student);

    await classService.resetStudentPassword(teacherClass.teacherId, student.id, {
      temporaryPassword: 'new-temporary-password',
      reason: '学生忘记密码',
    });

    expect(mocks.hash).toHaveBeenCalledWith('new-temporary-password', 12);
    expect(mocks.setPassword).toHaveBeenCalledWith(
      expect.anything(),
      student.id,
      'bcrypt-hash',
      true
    );
    expect(mocks.appendAudit).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        actorId: teacherClass.teacherId,
        action: 'student.password_reset',
        reason: '学生忘记密码',
      })
    );
    expect(JSON.stringify(mocks.appendAudit.mock.calls)).not.toContain('new-temporary-password');
  });

  it('does not erase a student number when an unrelated update omits it', () => {
    const parsed = updateStudentSchema.parse({ name: '张三同学' });
    expect(parsed).toEqual({ name: '张三同学' });
    expect('studentNumber' in parsed).toBe(false);
  });
});
