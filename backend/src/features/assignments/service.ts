import { auditRepository } from '../../repositories/auditRepository.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../types/errors.js';
import { withTransaction } from '../../utils/transaction.js';
import { deriveAvailability } from './availability.js';
import { loadAssignmentCourse } from './courseRegistry.js';
import { productionTrainingAdapterRegistry } from '../training/adapter.js';
import { registerProductionTrainingAdapters } from '../training/adapters/index.js';
import { assignmentRepository } from './repository.js';
import { createAssignmentSchema } from './schemas.js';
import type {
  AssignmentListQuery,
  CreateAssignmentInput,
  ExtendAssignmentInput,
  OverrideAssignmentRecipientInput,
  ReopenAssignmentInput,
  SyncAssignmentRecipientsInput,
  UpdateAssignmentInput,
} from './schemas.js';
import { trainingModuleLabels } from './types.js';
import type {
  AssignmentRecord,
  AssignmentRecipientRecord,
  StudentAssignment,
  StudentAssignmentRecord,
  TeacherAssignment,
  TeacherAssignmentDetail,
  TeacherAssignmentRecipient,
} from './types.js';

// The production training adapter registry is populated on import; the student
// assignment projection reports trainingAvailable from whether a matching
// (module, scoringVersion) adapter is registered rather than a hardcoded flag.
registerProductionTrainingAdapters();

function trainingAvailableFor(value: {
  moduleKey: StudentAssignmentRecord['moduleKey'];
  scoringVersion: string;
}): boolean {
  return productionTrainingAdapterRegistry.has(value.moduleKey, value.scoringVersion);
}

function assignmentAudit(value: AssignmentRecord) {
  return {
    title: value.title,
    classId: value.classId,
    moduleKey: value.moduleKey,
    mode: value.mode,
    status: value.status,
    passScore: value.passScore,
    maxAttempts: value.maxAttempts,
    opensAt: value.opensAt.toISOString(),
    dueAt: value.dueAt.toISOString(),
    courseVersion: value.courseVersion,
    scoringVersion: value.scoringVersion,
  };
}

function recipientAudit(value: AssignmentRecipientRecord) {
  return {
    studentId: value.studentId,
    dueAtOverride: value.dueAtOverride?.toISOString() ?? null,
    extraAttempts: value.extraAttempts,
  };
}

function toTeacherAssignment(value: AssignmentRecord, now: Date): TeacherAssignment {
  return {
    ...value,
    moduleLabel: trainingModuleLabels[value.moduleKey],
    availability: deriveAvailability(value.status, value.opensAt, value.dueAt, now),
  };
}

function toTeacherRecipient(
  value: AssignmentRecipientRecord,
  assignment: AssignmentRecord,
  now: Date
): TeacherAssignmentRecipient {
  const effectiveDueAt = value.dueAtOverride ?? assignment.dueAt;
  return {
    ...value,
    effectiveDueAt,
    availability: deriveAvailability(assignment.status, assignment.opensAt, effectiveDueAt, now),
    allowedAttempts:
      assignment.mode === 'practice'
        ? null
        : (assignment.maxAttempts ?? 0) + value.extraAttempts,
  };
}

function toStudentAssignment(value: StudentAssignmentRecord, now: Date): StudentAssignment {
  const effectiveDueAt = value.dueAtOverride ?? value.dueAt;
  return {
    ...value,
    moduleLabel: trainingModuleLabels[value.moduleKey],
    availability: deriveAvailability(value.status, value.opensAt, effectiveDueAt, now),
    effectiveDueAt,
    allowedAttempts:
      value.mode === 'practice' ? null : (value.maxAttempts ?? 0) + value.extraAttempts,
    trainingAvailable: trainingAvailableFor(value),
  };
}

function validateDraft(input: CreateAssignmentInput): CreateAssignmentInput {
  const result = createAssignmentSchema.safeParse(input);
  if (!result.success) {
    throw new BadRequestError(result.error.issues[0]?.message ?? '任务信息不正确。');
  }
  return result.data;
}

async function requireActiveOwnedClass(
  client: Parameters<typeof assignmentRepository.findOwnedClassForShare>[0],
  teacherId: string,
  classId: string
) {
  const classItem = await assignmentRepository.findOwnedClassForShare(client, classId, teacherId);
  if (!classItem) throw new NotFoundError('未找到该班级。');
  if (classItem.status !== 'active') {
    throw new BadRequestError('归档班级不能创建或发布任务。');
  }
  return classItem;
}

async function requireTeacherAssignment(
  teacherId: string,
  assignmentId: string
): Promise<AssignmentRecord> {
  const assignment = await assignmentRepository.findTeacher(assignmentId, teacherId);
  if (!assignment) throw new NotFoundError('未找到该任务。');
  return assignment;
}

async function requireLockedAssignment(
  client: Parameters<typeof assignmentRepository.findTeacherForUpdate>[0],
  teacherId: string,
  assignmentId: string
): Promise<AssignmentRecord> {
  const assignment = await assignmentRepository.findTeacherForUpdate(
    client,
    assignmentId,
    teacherId
  );
  if (!assignment) throw new NotFoundError('未找到该任务。');
  return assignment;
}

async function getTeacherDetail(
  teacherId: string,
  assignmentId: string,
  now = new Date()
): Promise<TeacherAssignmentDetail> {
  const assignment = await requireTeacherAssignment(teacherId, assignmentId);
  const [recipients, eligibleStudents] = await Promise.all([
    assignmentRepository.listRecipients(assignmentId, teacherId),
    assignmentRepository.listEligibleStudents(assignmentId, teacherId),
  ]);
  return {
    ...toTeacherAssignment(assignment, now),
    recipients: recipients.map((recipient) => toTeacherRecipient(recipient, assignment, now)),
    eligibleStudents,
  };
}

export const assignmentService = {
  async listTeacherAssignments(
    teacherId: string,
    filters: AssignmentListQuery,
    now = new Date()
  ): Promise<TeacherAssignment[]> {
    const assignments = await assignmentRepository.listTeacher(teacherId, filters);
    return assignments.map((assignment) => toTeacherAssignment(assignment, now));
  },

  getTeacherAssignment(
    teacherId: string,
    assignmentId: string,
    now = new Date()
  ): Promise<TeacherAssignmentDetail> {
    return getTeacherDetail(teacherId, assignmentId, now);
  },

  async createDraft(
    teacherId: string,
    input: CreateAssignmentInput
  ): Promise<TeacherAssignmentDetail> {
    const created = await withTransaction(async (client) => {
      await requireActiveOwnedClass(client, teacherId, input.classId);
      const assignment = await assignmentRepository.createDraft(client, teacherId, input);
      await auditRepository.append(client, {
        actorId: teacherId,
        action: 'assignment.draft_created',
        entityType: 'assignment',
        entityId: assignment.id,
        afterState: assignmentAudit(assignment),
      });
      return assignment;
    });
    return getTeacherDetail(teacherId, created.id);
  },

  async updateDraft(
    teacherId: string,
    assignmentId: string,
    input: UpdateAssignmentInput
  ): Promise<TeacherAssignmentDetail> {
    await withTransaction(async (client) => {
      const current = await requireLockedAssignment(client, teacherId, assignmentId);
      if (current.status !== 'draft') {
        throw new ConflictError('任务发布后不可修改固定内容。');
      }
      const next = validateDraft({
        title: input.title ?? current.title,
        classId: input.classId ?? current.classId,
        moduleKey: input.moduleKey ?? current.moduleKey,
        mode: input.mode ?? current.mode,
        passScore: input.passScore ?? current.passScore,
        maxAttempts: input.maxAttempts === undefined ? current.maxAttempts : input.maxAttempts,
        opensAt: input.opensAt ?? current.opensAt,
        dueAt: input.dueAt ?? current.dueAt,
      });
      await requireActiveOwnedClass(client, teacherId, next.classId);
      const updated = await assignmentRepository.updateDraft(
        client,
        assignmentId,
        teacherId,
        next
      );
      await auditRepository.append(client, {
        actorId: teacherId,
        action: 'assignment.draft_updated',
        entityType: 'assignment',
        entityId: assignmentId,
        beforeState: assignmentAudit(current),
        afterState: assignmentAudit(updated),
      });
    });
    return getTeacherDetail(teacherId, assignmentId);
  },

  async publish(teacherId: string, assignmentId: string): Promise<TeacherAssignmentDetail> {
    await withTransaction(async (client) => {
      const current = await requireLockedAssignment(client, teacherId, assignmentId);
      if (current.status === 'published') return;
      if (current.status !== 'draft') {
        throw new ConflictError('关闭任务不能再次发布，请使用重开操作。');
      }
      await requireActiveOwnedClass(client, teacherId, current.classId);
      const course = loadAssignmentCourse(current.moduleKey);
      await assignmentRepository.publish(
        client,
        assignmentId,
        course.courseVersion,
        course.scoringVersion,
        course.snapshot
      );
      const recipientCount = await assignmentRepository.insertCurrentRecipients(
        client,
        assignmentId,
        current.classId
      );
      const published = (await assignmentRepository.findTeacherWithClient(
        client,
        assignmentId,
        teacherId
      ))!;
      await auditRepository.append(client, {
        actorId: teacherId,
        action: 'assignment.published',
        entityType: 'assignment',
        entityId: assignmentId,
        beforeState: assignmentAudit(current),
        afterState: { ...assignmentAudit(published), recipientCount },
      });
    });
    return getTeacherDetail(teacherId, assignmentId);
  },

  async close(
    teacherId: string,
    assignmentId: string,
    reason: string
  ): Promise<TeacherAssignmentDetail> {
    await withTransaction(async (client) => {
      const current = await requireLockedAssignment(client, teacherId, assignmentId);
      if (current.status !== 'published') {
        throw new ConflictError('只有已发布任务可以关闭。');
      }
      await assignmentRepository.setClosed(client, assignmentId, true);
      await auditRepository.append(client, {
        actorId: teacherId,
        action: 'assignment.closed',
        entityType: 'assignment',
        entityId: assignmentId,
        reason,
        beforeState: { status: current.status },
        afterState: { status: 'closed' },
      });
    });
    return getTeacherDetail(teacherId, assignmentId);
  },

  async reopen(
    teacherId: string,
    assignmentId: string,
    input: ReopenAssignmentInput,
    now = new Date()
  ): Promise<TeacherAssignmentDetail> {
    await withTransaction(async (client) => {
      const current = await requireLockedAssignment(client, teacherId, assignmentId);
      if (current.status !== 'closed') {
        throw new ConflictError('只有已关闭任务可以重开。');
      }
      const wasOverdue = now.getTime() >= current.dueAt.getTime();
      if (wasOverdue && !input.dueAt) {
        throw new BadRequestError('已截止任务重开时必须设置新的未来截止时间。');
      }
      if (input.dueAt) {
        if (
          input.dueAt.getTime() <= now.getTime() ||
          input.dueAt.getTime() <= current.opensAt.getTime()
        ) {
          throw new BadRequestError('重开截止时间必须晚于当前时间和开放时间。');
        }
        await assignmentRepository.setDueAt(client, assignmentId, input.dueAt);
      }
      await assignmentRepository.setClosed(client, assignmentId, false);
      await auditRepository.append(client, {
        actorId: teacherId,
        action: 'assignment.reopened',
        entityType: 'assignment',
        entityId: assignmentId,
        reason: input.reason,
        beforeState: { status: current.status, dueAt: current.dueAt.toISOString() },
        afterState: {
          status: 'published',
          dueAt: (input.dueAt ?? current.dueAt).toISOString(),
        },
      });
    });
    return getTeacherDetail(teacherId, assignmentId, now);
  },

  async extend(
    teacherId: string,
    assignmentId: string,
    input: ExtendAssignmentInput
  ): Promise<TeacherAssignmentDetail> {
    await withTransaction(async (client) => {
      const current = await requireLockedAssignment(client, teacherId, assignmentId);
      if (current.status === 'draft') {
        throw new ConflictError('草稿任务请直接修改时间。');
      }
      if (input.dueAt.getTime() <= current.dueAt.getTime()) {
        throw new BadRequestError('延期后的截止时间必须晚于原截止时间。');
      }
      await assignmentRepository.setDueAt(client, assignmentId, input.dueAt);
      await auditRepository.append(client, {
        actorId: teacherId,
        action: 'assignment.extended',
        entityType: 'assignment',
        entityId: assignmentId,
        reason: input.reason,
        beforeState: { dueAt: current.dueAt.toISOString() },
        afterState: { dueAt: input.dueAt.toISOString() },
      });
    });
    return getTeacherDetail(teacherId, assignmentId);
  },

  async syncRecipients(
    teacherId: string,
    assignmentId: string,
    input: SyncAssignmentRecipientsInput
  ): Promise<{ assignment: TeacherAssignmentDetail; added: number }> {
    let added = 0;
    await withTransaction(async (client) => {
      const current = await requireLockedAssignment(client, teacherId, assignmentId);
      if (current.status === 'draft') {
        throw new ConflictError('任务发布后才能同步学生。');
      }
      await requireActiveOwnedClass(client, teacherId, current.classId);
      const studentIds = [...new Set(input.studentIds)];
      const students = await assignmentRepository.listCurrentClassStudentsByIds(
        client,
        current.classId,
        studentIds
      );
      if (students.length !== studentIds.length) {
        throw new BadRequestError('只能同步任务班级内当前启用的学生。');
      }
      added = await assignmentRepository.syncRecipients(
        client,
        assignmentId,
        current.classId,
        studentIds
      );
      if (added > 0) {
        await auditRepository.append(client, {
          actorId: teacherId,
          action: 'assignment.recipients_synced',
          entityType: 'assignment',
          entityId: assignmentId,
          reason: input.reason,
          afterState: { added, studentIds },
        });
      }
    });
    return { assignment: await getTeacherDetail(teacherId, assignmentId), added };
  },

  async overrideRecipient(
    teacherId: string,
    assignmentId: string,
    studentId: string,
    input: OverrideAssignmentRecipientInput,
    now = new Date()
  ): Promise<TeacherAssignmentDetail> {
    await withTransaction(async (client) => {
      const assignment = await requireLockedAssignment(client, teacherId, assignmentId);
      if (assignment.status === 'draft') {
        throw new ConflictError('任务发布后才能设置个人策略。');
      }
      const current = await assignmentRepository.findRecipientForUpdate(
        client,
        assignmentId,
        studentId,
        teacherId
      );
      if (!current) throw new NotFoundError('未找到该任务收件学生。');

      const nextDueAt =
        input.dueAtOverride === undefined ? current.dueAtOverride : input.dueAtOverride;
      if (
        nextDueAt &&
        (nextDueAt.getTime() <= assignment.opensAt.getTime() ||
          nextDueAt.getTime() <= now.getTime())
      ) {
        throw new BadRequestError('个人截止时间必须晚于开放时间和当前时间。');
      }
      if (input.extraAttempts !== undefined && assignment.mode !== 'exam') {
        throw new BadRequestError('练习任务不限次数，不能追加考核次数。');
      }
      const dueChanged =
        nextDueAt?.getTime() !== current.dueAtOverride?.getTime() ||
        (nextDueAt === null) !== (current.dueAtOverride === null);
      const extraAttemptsToAdd = input.extraAttempts ?? 0;
      if (!dueChanged && extraAttemptsToAdd === 0) return;

      await assignmentRepository.updateRecipient(
        client,
        assignmentId,
        studentId,
        nextDueAt,
        extraAttemptsToAdd
      );
      await auditRepository.append(client, {
        actorId: teacherId,
        action: 'assignment.recipient_overridden',
        entityType: 'assignment',
        entityId: assignmentId,
        reason: input.reason,
        beforeState: recipientAudit(current),
        afterState: {
          studentId,
          dueAtOverride: nextDueAt?.toISOString() ?? null,
          extraAttempts: current.extraAttempts + extraAttemptsToAdd,
        },
      });
    });
    return getTeacherDetail(teacherId, assignmentId, now);
  },

  async listStudentAssignments(studentId: string, now = new Date()): Promise<StudentAssignment[]> {
    const assignments = await assignmentRepository.listStudent(studentId);
    return assignments.map((assignment) => toStudentAssignment(assignment, now));
  },

  async getStudentAssignment(
    studentId: string,
    assignmentId: string,
    now = new Date()
  ): Promise<StudentAssignment> {
    const assignment = await assignmentRepository.findStudent(assignmentId, studentId);
    if (!assignment) throw new NotFoundError('未找到该任务。');
    return toStudentAssignment(assignment, now);
  },
};
