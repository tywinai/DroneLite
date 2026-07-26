import type { PoolClient } from 'pg';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AssignmentLearningProjection } from '../training/types.js';
import type { EvaluationRepository } from './repository.js';
import { createEvaluationService } from './service.js';
import type { TeacherEvaluationRecord } from './types.js';

const teacherId = '859769d2-b97e-48e4-a0e4-ceb8dd2de61c';
const studentId = 'c999ef7c-98ba-43e9-a0ef-3264d9930110';
const assignmentId = '09bca8d7-35a1-49d4-b84d-42eebc7157c3';
const evaluationId = 'bf05b6f9-6249-4ffc-8c18-fcad7da81b36';
const now = new Date('2026-07-26T12:00:00.000Z');

const draft: TeacherEvaluationRecord = {
  id: evaluationId,
  assignmentId,
  studentId,
  version: 1,
  status: 'draft',
  automaticScoreSnapshot: 90,
  previousFinalScore: null,
  finalScore: 88,
  reason: '综合过程表现调整',
  comment: '操作规范，注意复核。',
  createdBy: teacherId,
  supersedesId: null,
  publishedAt: null,
  createdAt: now,
  updatedAt: now,
};

const projection: AssignmentLearningProjection = {
  assignmentId,
  studentId,
  attemptCount: 2,
  submittedCount: 2,
  inProgressAttemptId: null,
  bestAttemptId: 'attempt-1',
  bestAutomaticScore: 90,
  finalScore: 90,
  passed: true,
  durationSeconds: 240,
  availability: 'open',
  latestPublishedEvaluation: null,
};

function repositoryMocks() {
  return {
    findScope: vi.fn(),
    findScopeForUpdate: vi.fn(),
    listTeacher: vi.fn(),
    findDraftForUpdate: vi.fn(),
    listPublishedWithClient: vi.fn(),
    listPublished: vi.fn(),
    nextVersion: vi.fn(),
    createDraft: vi.fn(),
    updateDraft: vi.fn(),
    publishDraft: vi.fn(),
  };
}

describe('evaluationService', () => {
  const repository = repositoryMocks();
  const projectionReader = { getAssignmentProjectionWithClient: vi.fn() };
  const appendAudit = vi.fn();
  const transaction = async <T>(run: (client: PoolClient) => Promise<T>) => run({} as PoolClient);
  const service = createEvaluationService({
    repository: repository as unknown as EvaluationRepository,
    projection: projectionReader,
    transaction,
    appendAudit,
  });

  beforeEach(() => {
    for (const mock of Object.values(repository)) mock.mockReset();
    projectionReader.getAssignmentProjectionWithClient.mockReset();
    appendAudit.mockReset();
    repository.findScope.mockResolvedValue({
      assignmentId,
      studentId,
      teacherId,
      passScore: 80,
    });
    repository.findScopeForUpdate.mockResolvedValue({
      assignmentId,
      studentId,
      teacherId,
      passScore: 80,
    });
    repository.findDraftForUpdate.mockResolvedValue(null);
    repository.nextVersion.mockResolvedValue(1);
    repository.createDraft.mockResolvedValue(draft);
    repository.updateDraft.mockResolvedValue(draft);
    repository.publishDraft.mockResolvedValue({
      ...draft,
      status: 'published',
      publishedAt: now,
    });
    projectionReader.getAssignmentProjectionWithClient.mockResolvedValue(projection);
  });

  it('requires a reason whenever the final score differs from automatic score', async () => {
    await expect(
      service.saveDraft(teacherId, assignmentId, studentId, {
        finalScore: 88,
        comment: '操作规范。',
      })
    ).rejects.toThrow('必须填写原因');
    expect(repository.createDraft).not.toHaveBeenCalled();
  });

  it('creates one editable draft from the shared best-score projection', async () => {
    await service.saveDraft(teacherId, assignmentId, studentId, {
      finalScore: 88,
      reason: '综合过程表现调整',
      comment: '操作规范，注意复核。',
    });

    expect(repository.createDraft).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        automaticScoreSnapshot: 90,
        finalScore: 88,
        version: 1,
        createdBy: teacherId,
      })
    );
  });

  it('publishes an immutable version and audits only allowlisted score metadata', async () => {
    repository.findDraftForUpdate.mockResolvedValue(draft);

    const result = await service.publish(teacherId, assignmentId, studentId);

    expect(result.status).toBe('published');
    expect(repository.publishDraft).toHaveBeenCalledWith(
      expect.anything(),
      evaluationId,
      90,
      88,
      '综合过程表现调整'
    );
    expect(appendAudit).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        afterState: expect.objectContaining({
          automaticScore: 90,
          finalScore: 88,
          adjusted: true,
        }),
      })
    );
    const auditJson = JSON.stringify(appendAudit.mock.calls[0][1]);
    expect(auditJson).not.toContain(draft.comment);
  });

  it('returns 404 for another teacher scope instead of leaking evaluation existence', async () => {
    repository.findScope.mockResolvedValue(null);

    await expect(service.list(teacherId, assignmentId, studentId)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(repository.listTeacher).not.toHaveBeenCalled();
  });
});
