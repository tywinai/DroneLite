import type { PoolClient } from 'pg';
import { auditRepository } from '../../repositories/auditRepository.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../types/errors.js';
import { withTransaction } from '../../utils/transaction.js';
import { learningProjectionService } from '../training/learningProjection.js';
import type { AssignmentLearningProjection } from '../training/types.js';
import { evaluationRepository, type EvaluationRepository } from './repository.js';
import type { SaveEvaluationDraftInput } from './schemas.js';
import type { TeacherEvaluationRecord } from './types.js';

interface EvaluationProjectionReader {
  getAssignmentProjectionWithClient(
    client: PoolClient,
    assignmentId: string,
    studentId: string,
    passScore: number
  ): Promise<AssignmentLearningProjection>;
}

interface EvaluationServiceDependencies {
  repository: EvaluationRepository;
  transaction: typeof withTransaction;
  projection: EvaluationProjectionReader;
  appendAudit: typeof auditRepository.append;
}

function normalizedText(value: string | null | undefined): string | null {
  const normalized = value?.trim() ?? '';
  return normalized.length > 0 ? normalized : null;
}

function validateDraftContent(
  automaticScore: number,
  finalScore: number,
  reason: string | null,
  comment: string | null
): void {
  if (finalScore !== automaticScore && !reason) {
    throw new BadRequestError('调整最终成绩时必须填写原因。');
  }
  if (finalScore === automaticScore && !comment) {
    throw new BadRequestError('请填写评语，或对最终成绩进行有理由的调整。');
  }
}

function requireAutomaticScore(projection: AssignmentLearningProjection): number {
  if (projection.bestAutomaticScore === null) {
    throw new ConflictError('学生尚无已提交的训练成绩。', 'NO_SUBMITTED_ATTEMPT');
  }
  return projection.bestAutomaticScore;
}

export function createEvaluationService(overrides: Partial<EvaluationServiceDependencies> = {}) {
  const dependencies: EvaluationServiceDependencies = {
    repository: overrides.repository ?? evaluationRepository,
    transaction: overrides.transaction ?? withTransaction,
    projection: overrides.projection ?? learningProjectionService,
    appendAudit: overrides.appendAudit ?? auditRepository.append,
  };

  return {
    async list(
      teacherId: string,
      assignmentId: string,
      studentId: string
    ): Promise<TeacherEvaluationRecord[]> {
      const scope = await dependencies.repository.findScope(assignmentId, studentId, teacherId);
      if (!scope) throw new NotFoundError('未找到该任务学生。');
      return dependencies.repository.listTeacher(assignmentId, studentId);
    },

    async saveDraft(
      teacherId: string,
      assignmentId: string,
      studentId: string,
      input: SaveEvaluationDraftInput
    ): Promise<TeacherEvaluationRecord> {
      return dependencies.transaction(async (client) => {
        const scope = await dependencies.repository.findScopeForUpdate(
          client,
          assignmentId,
          studentId,
          teacherId
        );
        if (!scope) throw new NotFoundError('未找到该任务学生。');
        const projection = await dependencies.projection.getAssignmentProjectionWithClient(
          client,
          assignmentId,
          studentId,
          scope.passScore
        );
        const automaticScore = requireAutomaticScore(projection);
        const finalScore = input.finalScore ?? automaticScore;
        const reason = normalizedText(input.reason);
        const comment = normalizedText(input.comment);
        validateDraftContent(automaticScore, finalScore, reason, comment);
        const draft = await dependencies.repository.findDraftForUpdate(
          client,
          assignmentId,
          studentId
        );
        if (draft) {
          return dependencies.repository.updateDraft(client, draft.id, {
            automaticScoreSnapshot: automaticScore,
            finalScore,
            reason,
            comment,
          });
        }
        const version = await dependencies.repository.nextVersion(client, assignmentId, studentId);
        const latestPublished = projection.latestPublishedEvaluation;
        return dependencies.repository.createDraft(client, {
          assignmentId,
          studentId,
          version,
          automaticScoreSnapshot: automaticScore,
          previousFinalScore: latestPublished?.finalScore ?? null,
          finalScore,
          reason,
          comment,
          createdBy: teacherId,
          supersedesId: latestPublished?.id ?? null,
        });
      });
    },

    async publish(
      teacherId: string,
      assignmentId: string,
      studentId: string
    ): Promise<TeacherEvaluationRecord> {
      return dependencies.transaction(async (client) => {
        const scope = await dependencies.repository.findScopeForUpdate(
          client,
          assignmentId,
          studentId,
          teacherId
        );
        if (!scope) throw new NotFoundError('未找到该任务学生。');
        const draft = await dependencies.repository.findDraftForUpdate(
          client,
          assignmentId,
          studentId
        );
        if (!draft) {
          throw new ConflictError('当前没有可发布的评价草稿。', 'EVALUATION_DRAFT_MISSING');
        }
        const projection = await dependencies.projection.getAssignmentProjectionWithClient(
          client,
          assignmentId,
          studentId,
          scope.passScore
        );
        const automaticScore = requireAutomaticScore(projection);
        const wasAdjusted = draft.finalScore !== draft.automaticScoreSnapshot;
        const finalScore = wasAdjusted ? draft.finalScore : automaticScore;
        const reason = wasAdjusted ? draft.reason : null;
        validateDraftContent(automaticScore, finalScore, reason, draft.comment);
        const published = await dependencies.repository.publishDraft(
          client,
          draft.id,
          automaticScore,
          finalScore,
          reason
        );
        await dependencies.appendAudit(client, {
          actorId: teacherId,
          action: 'teacher_evaluation.published',
          entityType: 'teacher_evaluation',
          entityId: published.id,
          reason: '发布教师评价',
          afterState: {
            assignmentId,
            studentId,
            version: published.version,
            automaticScore,
            finalScore,
            adjusted: finalScore !== automaticScore,
            supersedesId: published.supersedesId,
          },
        });
        return published;
      });
    },
  };
}

export const evaluationService = createEvaluationService();
