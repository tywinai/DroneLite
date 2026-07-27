import { useEffect, useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EmptyState, LoadingState, StatusBadge } from '@/components/ui/primitives';
import {
  FormDialog,
  FormError,
  FormField,
  TeacherInput,
  TeacherTextarea,
} from '@/components/teacher/TeacherPrimitives';
import {
  listEvaluations,
  publishEvaluation,
  saveEvaluationDraft,
  type TeacherEvaluation,
} from '@/services/trainingApi';

/**
 * Per-student evaluation editor. The automatic score is read-only (it comes from
 * the server scorer); the teacher may set a final score, and the same rules the
 * backend enforces are surfaced here so the form fails fast rather than on
 * submit: a reason is required when the final score differs from the automatic
 * score, and a comment is required when it does not. Draft and publish reuse the
 * existing `saveEvaluationDraft` / `publishEvaluation` / `listEvaluations`
 * clients; version history is read straight from the list.
 */
const HistoryList = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  max-height: 220px;
  overflow: auto;
`;

const HistoryRow = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[1]};
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.surfaceRaised};
  font-size: 13px;

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: ${({ theme }) => theme.spacing[2]};
  }

  p {
    margin: 0;
    color: ${({ theme }) => theme.colors.textMuted};
    line-height: 1.55;
  }
`;

const ReadOnlyScore = styled.div`
  display: flex;
  align-items: baseline;
  gap: ${({ theme }) => theme.spacing[2]};

  strong {
    font-size: 24px;
    line-height: 1;
  }

  span {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 12px;
  }
`;

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function EvaluationDialog({
  assignmentId,
  studentId,
  studentName,
  automaticScore,
  open,
  onClose,
  onSaved,
}: {
  assignmentId: string;
  studentId: string;
  studentName: string;
  automaticScore: number | null;
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const queryClient = useQueryClient();
  const evaluationsKey = ['evaluations', assignmentId, studentId];
  const [finalScore, setFinalScore] = useState('');
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [seeded, setSeeded] = useState(false);
  const [formError, setFormError] = useState('');

  const history = useQuery({
    queryKey: evaluationsKey,
    queryFn: () => listEvaluations(assignmentId, studentId),
    enabled: open && Boolean(assignmentId && studentId),
  });

  // Seed the form from the latest evaluation (draft or published) once its
  // history has loaded, falling back to the automatic score. Guarded by
  // `seeded` so it runs a single time per open and never clobbers later edits.
  useEffect(() => {
    if (!open || seeded || !history.isSuccess) return;
    const latest = history.data[0];
    setFinalScore(String(latest?.finalScore ?? automaticScore ?? ''));
    setReason(latest?.reason ?? '');
    setComment(latest?.comment ?? '');
    setSeeded(true);
  }, [open, seeded, history.isSuccess, history.data, automaticScore]);

  const parsedFinal = finalScore.trim() === '' ? null : Number(finalScore);
  const adjusted = parsedFinal !== null && automaticScore !== null && parsedFinal !== automaticScore;

  const validation = useMemo(() => {
    if (parsedFinal === null || Number.isNaN(parsedFinal)) return '请填写有效的最终成绩。';
    if (parsedFinal < 0 || parsedFinal > 100) return '最终成绩需在 0–100 之间。';
    if (adjusted && reason.trim().length === 0) return '调整最终成绩时必须填写原因。';
    if (!adjusted && comment.trim().length === 0) return '未调整成绩时请填写评语。';
    return null;
  }, [parsedFinal, adjusted, reason, comment]);

  const resetAndClose = () => {
    setSeeded(false);
    setFormError('');
    onClose();
  };

  const draft = useMutation({
    mutationFn: () =>
      saveEvaluationDraft(assignmentId, studentId, {
        finalScore: parsedFinal ?? undefined,
        reason: reason.trim() ? reason.trim() : null,
        comment: comment.trim() ? comment.trim() : null,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: evaluationsKey });
    },
    onError: (error) => setFormError(error instanceof Error ? error.message : '保存草稿失败。'),
  });

  const publish = useMutation({
    mutationFn: async () => {
      await saveEvaluationDraft(assignmentId, studentId, {
        finalScore: parsedFinal ?? undefined,
        reason: reason.trim() ? reason.trim() : null,
        comment: comment.trim() ? comment.trim() : null,
      });
      return publishEvaluation(assignmentId, studentId);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: evaluationsKey });
      onSaved?.();
      resetAndClose();
    },
    onError: (error) => setFormError(error instanceof Error ? error.message : '发布评价失败。'),
  });

  if (!open) return null;

  const busy = draft.isLoading || publish.isLoading;

  return (
    <FormDialog
      open={open}
      title={`评价 ${studentName}`}
      description="自动分由系统评分给出，不可修改。调整最终成绩必须填写原因；未调整时请填写评语。"
      submitLabel="发布评价"
      submitting={busy}
      onClose={resetAndClose}
      onSubmit={(event) => {
        event.preventDefault();
        if (validation) {
          setFormError(validation);
          return;
        }
        setFormError('');
        publish.mutate();
      }}
    >
      <FormField as="div">
        自动评分
        <ReadOnlyScore>
          <strong>{automaticScore ?? '—'}</strong>
          <span>由服务端评分器给出，只读</span>
        </ReadOnlyScore>
      </FormField>

      <FormField>
        最终成绩
        <TeacherInput
          type="number"
          min={0}
          max={100}
          aria-label="最终成绩"
          value={finalScore}
          onChange={(event) => {
            setFinalScore(event.target.value);
            setFormError('');
          }}
        />
      </FormField>

      <FormField>
        {adjusted ? '调分原因（必填）' : '调分原因（未调分可留空）'}
        <TeacherTextarea
          aria-label="调分原因"
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            setFormError('');
          }}
          maxLength={500}
        />
      </FormField>

      <FormField>
        {adjusted ? '评语（可选）' : '评语（必填）'}
        <TeacherTextarea
          aria-label="评语"
          value={comment}
          onChange={(event) => {
            setComment(event.target.value);
            setFormError('');
          }}
          maxLength={2000}
        />
      </FormField>

      {formError ? <FormError role="alert">{formError}</FormError> : null}

      <FormField as="div">
        历史版本
        {history.isLoading ? (
          <LoadingState label="正在加载评价历史" />
        ) : history.data && history.data.length > 0 ? (
          <HistoryList>
            {history.data.map((evaluation: TeacherEvaluation) => (
              <HistoryRow key={evaluation.id}>
                <header>
                  <strong>
                    v{evaluation.version} · 最终 {evaluation.finalScore}（自动{' '}
                    {evaluation.automaticScoreSnapshot}）
                  </strong>
                  <StatusBadge tone={evaluation.status === 'published' ? 'success' : 'neutral'}>
                    {evaluation.status === 'published' ? '已发布' : '草稿'}
                  </StatusBadge>
                </header>
                {evaluation.reason ? <p>原因：{evaluation.reason}</p> : null}
                {evaluation.comment ? <p>评语：{evaluation.comment}</p> : null}
                <p>
                  {evaluation.status === 'published'
                    ? `发布于 ${formatDateTime(evaluation.publishedAt)}`
                    : `更新于 ${formatDateTime(evaluation.updatedAt)}`}
                </p>
              </HistoryRow>
            ))}
          </HistoryList>
        ) : (
          <EmptyState title="暂无评价历史" description="保存草稿或发布后，版本会显示在这里。" />
        )}
      </FormField>

      <SecondaryActions>
        <button
          type="button"
          onClick={() => {
            if (validation) {
              setFormError(validation);
              return;
            }
            setFormError('');
            draft.mutate();
          }}
          disabled={busy || Boolean(validation)}
        >
          {draft.isLoading ? '保存中…' : '保存草稿'}
        </button>
        {draft.isSuccess ? <span role="status">草稿已保存</span> : null}
      </SecondaryActions>
    </FormDialog>
  );
}

const SecondaryActions = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};

  button {
    min-height: 44px;
    padding: 0 ${({ theme }) => theme.spacing[4]};
    border: 1px solid ${({ theme }) => theme.colors.border};
    border-radius: ${({ theme }) => theme.radii.md};
    background: ${({ theme }) => theme.colors.surface};
    color: ${({ theme }) => theme.colors.text};
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;

    &:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  }

  span {
    color: ${({ theme }) => theme.colors.success};
    font-size: 13px;
  }
`;
