import { useCallback } from 'react';
import styled from '@emotion/styled';
import { useSearchParams } from 'react-router-dom';
import { Button, Inline, Panel, Stack, StatusBadge } from '@/components/ui/primitives';
import type { StatusTone } from '@/components/ui/primitives';
import type { TrainingModuleKey } from '@/services/assignmentApi';
import type { TrainingEventInput } from '@/services/trainingApi';
import { useTrainingSession } from './useTrainingSession';
import type { TrainingSessionStatus } from './TrainingSessionController';

/**
 * Module-agnostic training session UI. Mounted inside each module workbench, it
 * drives start/resume, checkpoint save status, submit and result display via
 * the shared controller. The host page supplies a pure projection of its state
 * (`getCheckpoint`) and an optional restore callback (`onRestore`) used on
 * resume; the page's own interactions are otherwise untouched.
 *
 * Assignment context comes from the `?assignment=<id>` search param. Without it
 * the panel runs the self-practice path (no deadline, unlimited attempts).
 */
const Wrap = styled(Panel)`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
`;

const Title = styled.h3`
  margin: 0;
  font-size: 15px;
  font-weight: 720;
`;

const Text = styled.p`
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: ${({ theme }) => theme.colors.textMuted};
`;

const statusText: Record<TrainingSessionStatus, string> = {
  idle: '尚未开始',
  saving: '正在保存…',
  saved: '已保存到服务端',
  error: '保存失败',
  conflict: '检查点版本冲突',
  locked: '训练已锁定',
  submitting: '正在提交…',
  submitted: '已提交',
};

const statusTone: Record<TrainingSessionStatus, StatusTone> = {
  idle: 'neutral',
  saving: 'info',
  saved: 'success',
  error: 'danger',
  conflict: 'warning',
  locked: 'warning',
  submitting: 'info',
  submitted: 'success',
};

export interface TrainingSessionPanelProps {
  moduleKey: TrainingModuleKey;
  getCheckpoint: () => { checkpoint: unknown; elapsedSeconds: number; events?: TrainingEventInput[] };
  onRestore?: (checkpoint: unknown) => void;
  canSubmit?: boolean;
  submitHint?: string;
}

export function TrainingSessionPanel({
  moduleKey,
  getCheckpoint,
  onRestore,
  canSubmit = true,
  submitHint,
}: TrainingSessionPanelProps) {
  const [searchParams] = useSearchParams();
  const assignmentId = searchParams.get('assignment');
  const session = useTrainingSession();
  const { snapshot } = session;

  const handleStart = useCallback(async () => {
    const attempt = assignmentId
      ? await session.startAssignment(assignmentId)
      : await session.startPractice(moduleKey);
    if (onRestore && attempt && typeof attempt === 'object' && 'checkpoint' in attempt) {
      onRestore((attempt as { checkpoint: unknown }).checkpoint);
    }
    return attempt;
  }, [assignmentId, moduleKey, onRestore, session]);

  const handleSave = useCallback(async () => {
    const { checkpoint, elapsedSeconds, events } = getCheckpoint();
    session.queueCheckpoint(checkpoint, elapsedSeconds, events);
    await session.flush();
  }, [getCheckpoint, session]);

  const handleSubmit = useCallback(async () => {
    const { checkpoint, elapsedSeconds, events } = getCheckpoint();
    session.queueCheckpoint(checkpoint, elapsedSeconds, events);
    await session.submit();
  }, [getCheckpoint, session]);

  const started = snapshot.attempt !== null;
  const isTerminal = snapshot.status === 'submitted';

  return (
    <Wrap aria-label="训练会话">
      <Inline gap={2} wrap>
        <Title>训练记录</Title>
        <StatusBadge tone={statusTone[snapshot.status]}>{statusText[snapshot.status]}</StatusBadge>
        {assignmentId ? (
          <StatusBadge tone="info">任务模式</StatusBadge>
        ) : (
          <StatusBadge tone="neutral">自主练习</StatusBadge>
        )}
      </Inline>

      {snapshot.error ? <Text role="alert">{snapshot.error.message}</Text> : null}

      {!started ? (
        <Button onClick={() => void handleStart()}>
          {assignmentId ? '开始 / 恢复任务训练' : '开始自主练习'}
        </Button>
      ) : (
        <Inline gap={2} wrap>
          <Button
            variant="secondary"
            onClick={() => void handleSave()}
            disabled={isTerminal || snapshot.status === 'saving'}
          >
            保存进度
          </Button>
          {snapshot.status === 'conflict' ? (
            <Button variant="secondary" onClick={() => void session.reload()}>
              重新加载
            </Button>
          ) : null}
          {snapshot.status === 'error' ? (
            <Button variant="secondary" onClick={() => void session.retrySave()}>
              重试保存
            </Button>
          ) : null}
          <Button
            onClick={() => void handleSubmit()}
            disabled={isTerminal || !canSubmit || snapshot.status === 'submitting'}
          >
            提交训练
          </Button>
        </Inline>
      )}

      {!canSubmit && submitHint && started && !isTerminal ? (
        <Text>{submitHint}</Text>
      ) : null}

      {snapshot.result ? (
        <Stack gap={1}>
          <Text>
            自动评分：{snapshot.result.automaticScore} / 100 ·{' '}
            {snapshot.result.passed ? '通过' : '未通过'}
          </Text>
          <Text>最终成绩：{snapshot.result.finalScore} / 100</Text>
        </Stack>
      ) : null}
    </Wrap>
  );
}
