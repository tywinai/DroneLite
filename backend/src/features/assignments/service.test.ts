import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestError, NotFoundError } from '../../types/errors.js';

const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
  clientQuery: vi.fn(),
  release: vi.fn(),
  audit: vi.fn(),
  listTeacher: vi.fn(),
  findTeacher: vi.fn(),
  findTeacherWithClient: vi.fn(),
  findTeacherForUpdate: vi.fn(),
  findOwnedClassForShare: vi.fn(),
  createDraft: vi.fn(),
  updateDraft: vi.fn(),
  publish: vi.fn(),
  insertCurrentRecipients: vi.fn(),
  setClosed: vi.fn(),
  setDueAt: vi.fn(),
  listRecipients: vi.fn(),
  listEligibleStudents: vi.fn(),
  listCurrentClassStudentsByIds: vi.fn(),
  syncRecipients: vi.fn(),
  findRecipientForUpdate: vi.fn(),
  updateRecipient: vi.fn(),
  listStudent: vi.fn(),
  findStudent: vi.fn(),
}));

vi.mock('../../config/database.js', () => ({
  database: { getPool: () => ({ connect: mocks.connect }) },
}));

vi.mock('../../repositories/auditRepository.js', () => ({
  auditRepository: { append: mocks.audit },
}));

vi.mock('./repository.js', () => ({
  assignmentRepository: {
    listTeacher: mocks.listTeacher,
    findTeacher: mocks.findTeacher,
    findTeacherWithClient: mocks.findTeacherWithClient,
    findTeacherForUpdate: mocks.findTeacherForUpdate,
    findOwnedClassForShare: mocks.findOwnedClassForShare,
    createDraft: mocks.createDraft,
    updateDraft: mocks.updateDraft,
    publish: mocks.publish,
    insertCurrentRecipients: mocks.insertCurrentRecipients,
    setClosed: mocks.setClosed,
    setDueAt: mocks.setDueAt,
    listRecipients: mocks.listRecipients,
    listEligibleStudents: mocks.listEligibleStudents,
    listCurrentClassStudentsByIds: mocks.listCurrentClassStudentsByIds,
    syncRecipients: mocks.syncRecipients,
    findRecipientForUpdate: mocks.findRecipientForUpdate,
    updateRecipient: mocks.updateRecipient,
    listStudent: mocks.listStudent,
    findStudent: mocks.findStudent,
  },
}));

import { assignmentService } from './service.js';
import type { AssignmentRecord, StudentAssignmentRecord } from './types.js';

const teacherId = '859769d2-b97e-48e4-a0e4-ceb8dd2de61c';
const assignmentId = '09bca8d7-35a1-49d4-b84d-42eebc7157c3';
const studentId = 'c999ef7c-98ba-43e9-a0ef-3264d9930110';

const draft: AssignmentRecord = {
  id: assignmentId,
  teacherId,
  classId: 'f0ac6b08-49cf-48ed-a911-d20fd708bf4d',
  className: '无人机实训一班',
  classStatus: 'active',
  title: '结构认知阶段训练',
  moduleKey: 'structure',
  mode: 'practice',
  status: 'draft',
  passScore: 80,
  maxAttempts: null,
  opensAt: new Date('2026-07-26T08:00:00.000Z'),
  dueAt: new Date('2026-07-27T08:00:00.000Z'),
  courseVersion: null,
  scoringVersion: null,
  publishedAt: null,
  closedAt: null,
  recipientCount: 0,
  createdAt: new Date('2026-07-26T00:00:00.000Z'),
  updatedAt: new Date('2026-07-26T00:00:00.000Z'),
};

const published: AssignmentRecord = {
  ...draft,
  status: 'published',
  courseVersion: '2026.07.3',
  scoringVersion: 'structure-assignment-v1',
  publishedAt: new Date('2026-07-26T01:00:00.000Z'),
  recipientCount: 2,
};

describe('assignmentService', () => {
  beforeEach(() => {
    for (const mock of Object.values(mocks)) mock.mockReset();
    mocks.connect.mockResolvedValue({ query: mocks.clientQuery, release: mocks.release });
    mocks.clientQuery.mockResolvedValue({});
    mocks.audit.mockResolvedValue(undefined);
    mocks.findTeacher.mockResolvedValue(published);
    mocks.findTeacherWithClient.mockResolvedValue(published);
    mocks.findTeacherForUpdate.mockResolvedValue(draft);
    mocks.findOwnedClassForShare.mockResolvedValue({
      id: draft.classId,
      name: draft.className,
      status: 'active',
    });
    mocks.listRecipients.mockResolvedValue([]);
    mocks.listEligibleStudents.mockResolvedValue([]);
    mocks.insertCurrentRecipients.mockResolvedValue(2);
  });

  it('publishes from the locked row with one snapshot, recipient set and audit', async () => {
    const result = await assignmentService.publish(teacherId, assignmentId);

    expect(result.status).toBe('published');
    expect(mocks.findTeacherForUpdate).toHaveBeenCalledWith(expect.anything(), assignmentId, teacherId);
    expect(mocks.publish).toHaveBeenCalledWith(
      expect.anything(),
      assignmentId,
      '2026.07.3',
      'structure-assignment-v1',
      expect.objectContaining({ version: '2026.07.3' })
    );
    expect(mocks.insertCurrentRecipients).toHaveBeenCalledOnce();
    expect(mocks.audit).toHaveBeenCalledTimes(1);
    expect(mocks.clientQuery.mock.calls.map(([sql]) => sql)).toEqual(['BEGIN', 'COMMIT']);
  });

  it('returns an already-published assignment without duplicating recipients or audit', async () => {
    mocks.findTeacherForUpdate.mockResolvedValue(published);

    await assignmentService.publish(teacherId, assignmentId);

    expect(mocks.publish).not.toHaveBeenCalled();
    expect(mocks.insertCurrentRecipients).not.toHaveBeenCalled();
    expect(mocks.audit).not.toHaveBeenCalled();
  });

  it('hides an assignment outside the teacher scope and rolls back', async () => {
    mocks.findTeacherForUpdate.mockResolvedValue(null);

    await expect(assignmentService.publish(teacherId, assignmentId)).rejects.toBeInstanceOf(
      NotFoundError
    );
    expect(mocks.clientQuery.mock.calls.map(([sql]) => sql)).toEqual(['BEGIN', 'ROLLBACK']);
  });

  it('requires a future deadline when reopening an overdue assignment', async () => {
    mocks.findTeacherForUpdate.mockResolvedValue({
      ...published,
      status: 'closed',
      closedAt: new Date('2026-07-28T00:00:00.000Z'),
    });

    await expect(
      assignmentService.reopen(
        teacherId,
        assignmentId,
        { reason: '继续完成训练' },
        new Date('2026-07-28T01:00:00.000Z')
      )
    ).rejects.toBeInstanceOf(BadRequestError);
    expect(mocks.setClosed).not.toHaveBeenCalled();
  });

  it('rejects added attempts for practice assignments', async () => {
    mocks.findTeacherForUpdate.mockResolvedValue(published);
    mocks.findRecipientForUpdate.mockResolvedValue({
      studentId,
      name: '张三',
      email: 'student@example.com',
      studentNumber: 'DL2026001',
      currentClassId: draft.classId,
      status: 'active',
      classIdSnapshot: draft.classId,
      dueAtOverride: null,
      extraAttempts: 0,
      createdAt: draft.createdAt,
      updatedAt: draft.updatedAt,
    });

    await expect(
      assignmentService.overrideRecipient(
        teacherId,
        assignmentId,
        studentId,
        { reason: '追加一次补考', extraAttempts: 1 },
        new Date('2026-07-26T09:00:00.000Z')
      )
    ).rejects.toBeInstanceOf(BadRequestError);
    expect(mocks.updateRecipient).not.toHaveBeenCalled();
  });

  it('adds exam attempts cumulatively and audits only recipient policy metadata', async () => {
    const examAssignment = { ...published, mode: 'exam' as const, maxAttempts: 2 };
    mocks.findTeacherForUpdate.mockResolvedValue(examAssignment);
    mocks.findTeacher.mockResolvedValue(examAssignment);
    mocks.findRecipientForUpdate.mockResolvedValue({
      studentId,
      name: '张三',
      email: 'student@example.com',
      studentNumber: 'DL2026001',
      currentClassId: draft.classId,
      status: 'active',
      classIdSnapshot: draft.classId,
      dueAtOverride: null,
      extraAttempts: 1,
      createdAt: draft.createdAt,
      updatedAt: draft.updatedAt,
    });

    await assignmentService.overrideRecipient(
      teacherId,
      assignmentId,
      studentId,
      { reason: '安排补考', extraAttempts: 2 },
      new Date('2026-07-26T09:00:00.000Z')
    );

    expect(mocks.updateRecipient).toHaveBeenCalledWith(
      expect.anything(),
      assignmentId,
      studentId,
      null,
      2
    );
    expect(mocks.audit).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        afterState: { studentId, dueAtOverride: null, extraAttempts: 3 },
      })
    );
  });

  it('keeps repeated explicit recipient sync idempotent without a misleading audit', async () => {
    mocks.findTeacherForUpdate.mockResolvedValue(published);
    mocks.listCurrentClassStudentsByIds.mockResolvedValue([
      { studentId, name: '张三', email: 'student@example.com', studentNumber: 'DL2026001' },
    ]);
    mocks.syncRecipients.mockResolvedValue(0);

    const result = await assignmentService.syncRecipients(teacherId, assignmentId, {
      reason: '同步新加入学生',
      studentIds: [studentId, studentId],
    });

    expect(result.added).toBe(0);
    expect(mocks.syncRecipients).toHaveBeenCalledWith(
      expect.anything(),
      assignmentId,
      draft.classId,
      [studentId]
    );
    expect(mocks.audit).not.toHaveBeenCalled();
  });

  it('rejects publishing when the owned class has been archived', async () => {
    mocks.findOwnedClassForShare.mockResolvedValue({
      id: draft.classId,
      name: draft.className,
      status: 'archived',
    });

    await expect(assignmentService.publish(teacherId, assignmentId)).rejects.toBeInstanceOf(
      BadRequestError
    );
    expect(mocks.publish).not.toHaveBeenCalled();
    expect(mocks.insertCurrentRecipients).not.toHaveBeenCalled();
  });

  it('allows whole-class extension only when the deadline moves later', async () => {
    mocks.findTeacherForUpdate.mockResolvedValue(published);

    await expect(
      assignmentService.extend(teacherId, assignmentId, {
        reason: '延长练习时间',
        dueAt: published.dueAt,
      })
    ).rejects.toBeInstanceOf(BadRequestError);
    expect(mocks.setDueAt).not.toHaveBeenCalled();
  });

  it('returns only the recipient student projection without snapshot or other students', async () => {
    const studentRecord: StudentAssignmentRecord = {
      id: assignmentId,
      title: published.title,
      classId: published.classId,
      className: published.className,
      moduleKey: published.moduleKey,
      mode: published.mode,
      status: 'published',
      passScore: published.passScore,
      maxAttempts: published.maxAttempts,
      opensAt: published.opensAt,
      dueAt: published.dueAt,
      dueAtOverride: null,
      extraAttempts: 0,
      courseVersion: published.courseVersion!,
      scoringVersion: published.scoringVersion!,
      publishedAt: published.publishedAt!,
      closedAt: null,
      updatedAt: published.updatedAt,
    };
    mocks.findStudent.mockResolvedValue(studentRecord);

    const result = await assignmentService.getStudentAssignment(
      studentId,
      assignmentId,
      new Date('2026-07-26T09:00:00.000Z')
    );
    const serialized = JSON.stringify(result);

    expect(result).toMatchObject({ availability: 'open', trainingAvailable: false });
    expect(serialized).not.toContain('courseSnapshot');
    expect(serialized).not.toContain('recipients');
    expect(serialized).not.toContain(teacherId);
  });
});
