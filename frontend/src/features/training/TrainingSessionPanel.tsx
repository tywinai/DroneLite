import { useCallback } from 'react';
import styled from '@emotion/styled';
import { useSearchParams } from 'react-router-dom';
import { ArrowClockwise, ClipboardText, FloppyDisk, PaperPlaneTilt, Play } from '@phosphor-icons/react';
import { Button, IconButton, Inline, Stack, StatusBadge } from '@/components/ui/primitives';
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
const Wrap = styled.section<{ $compact: boolean }>`
  min-width: 0;
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme, $compact }) => ($compact ? '0' : `${theme.spacing[2]} 0`)};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-width: ${({ $compact }) => ($compact ? '0' : '1px 0')};
  background: transparent;

  ${({ $compact }) => $compact ? 'width: max-content;' : ''}
`;

const SessionRow = styled.div<{ $compact: boolean }>`
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme, $compact }) => ($compact ? theme.spacing[2] : theme.spacing[3])};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    ${({ $compact }) => $compact ? '' : 'align-items: flex-start; flex-direction: column;'}
  }
`;

const SessionIdentity = styled.div<{ $compact: boolean }>`
  display: flex;
  min-width: 0;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  flex-wrap: ${({ $compact }) => ($compact ? 'nowrap' : 'wrap')};
`;

const Title = styled.h3`
  margin: 0;
  font-size: 14px;
  font-weight: 720;
`;

const CompactLabel = styled.span`
  display: inline-flex;
  align-items: center;
  color: ${({ theme }) => theme.colors.textMuted};

  [data-training-header-slot] & {
    color: ${({ theme }) => theme.lab.accent};
  }

  svg {
    width: 17px;
    height: 17px;
  }
`;

const compactToneColor = {
  neutral: 'textMuted',
  info: 'accent',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
} as const;

const CompactStatus = styled.span<{ $tone: StatusTone }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
  font-weight: 650;
  white-space: nowrap;

  [data-training-header-slot] & {
    color: ${({ theme }) => theme.lab.text};
  }

  &::before {
    width: 7px;
    height: 7px;
    flex: 0 0 auto;
    border-radius: ${({ theme }) => theme.radii.full};
    background: ${({ theme, $tone }) => theme.colors[compactToneColor[$tone]]};
    box-shadow: 0 0 8px ${({ theme, $tone }) => theme.colors[compactToneColor[$tone]]};
    content: '';
  }
`;

const Actions = styled(Inline)`
  flex-shrink: 0;

  button {
    min-height: 34px;
    padding-block: 6px;
    font-size: 13px;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 100%;

    button {
      flex: 1;
    }
  }
`;

const CompactActions = styled(Inline)`
  flex-shrink: 0;
  gap: 4px;
`;

const CompactAction = styled(IconButton)`
  && {
    width: 32px;
    min-width: 32px;
    min-height: 32px;
    padding: 0;
  }

  [data-training-header-slot] && {
    border-color: rgba(56, 189, 248, 0.28);
    background: ${({ variant }) =>
      variant === 'secondary' ? 'rgba(15, 25, 41, 0.84)' : 'rgba(14, 116, 144, 0.88)'};
    color: #f1f5f9;

    &:hover:not(:disabled) {
      border-color: rgba(34, 211, 238, 0.65);
      background: ${({ variant }) =>
        variant === 'secondary' ? 'rgba(34, 211, 238, 0.16)' : '#0891b2'};
    }
  }

  svg {
    width: 16px;
    height: 16px;
  }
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

const compactStatusText: Record<TrainingSessionStatus, string> = {
  idle: '未记录',
  saving: '保存中',
  saved: '已保存',
  error: '保存失败',
  conflict: '版本冲突',
  locked: '已锁定',
  submitting: '提交中',
  submitted: '已提交',
};

export interface TrainingSessionPanelProps {
  moduleKey: TrainingModuleKey;
  getCheckpoint: () => { checkpoint: unknown; elapsedSeconds: number; events?: TrainingEventInput[] };
  onRestore?: (checkpoint: unknown) => void;
  canSubmit?: boolean;
  compact?: boolean;
}

export function TrainingSessionPanel({
  moduleKey,
  getCheckpoint,
  onRestore,
  canSubmit = true,
  compact = false,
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
  const compactStatusTitle = snapshot.error?.message
    ?? (snapshot.result
      ? `自动评分 ${snapshot.result.automaticScore} / 100，最终成绩 ${snapshot.result.finalScore} / 100`
      : statusText[snapshot.status]);

  const startAction = compact ? (
    <CompactAction
      aria-label={assignmentId ? '开始或恢复任务训练' : '开始记录'}
      title={assignmentId ? '开始或恢复任务训练' : '开始记录'}
      onClick={() => void handleStart()}
    >
      <Play weight="fill" aria-hidden="true" />
    </CompactAction>
  ) : (
    <Button onClick={() => void handleStart()}>
      {assignmentId ? '开始 / 恢复任务训练' : '开始记录'}
    </Button>
  );

  return (
    <Wrap aria-label="训练会话" $compact={compact}>
      <SessionRow $compact={compact}>
        <SessionIdentity $compact={compact}>
          {compact ? (
            <CompactLabel aria-label="训练记录" title="训练记录">
              <ClipboardText weight="bold" aria-hidden="true" />
            </CompactLabel>
          ) : (
            <Title>训练记录</Title>
          )}
          {compact ? (
            <CompactStatus
              $tone={statusTone[snapshot.status]}
              title={compactStatusTitle}
              aria-label={`训练记录：${statusText[snapshot.status]}`}
            >
              {compactStatusText[snapshot.status]}
            </CompactStatus>
          ) : (
            <StatusBadge tone={statusTone[snapshot.status]}>{statusText[snapshot.status]}</StatusBadge>
          )}
          {assignmentId ? <StatusBadge tone="info">任务模式</StatusBadge> : null}
        </SessionIdentity>

        {!started ? (
          compact ? <CompactActions>{startAction}</CompactActions> : <Actions gap={2} wrap>{startAction}</Actions>
        ) : compact ? (
          <CompactActions>
            <CompactAction
              variant="secondary"
              aria-label="保存进度"
              title="保存进度"
              onClick={() => void handleSave()}
              disabled={isTerminal || snapshot.status === 'saving'}
            >
              <FloppyDisk weight="bold" aria-hidden="true" />
            </CompactAction>
            {snapshot.status === 'conflict' ? (
              <CompactAction
                variant="secondary"
                aria-label="重新加载"
                title="重新加载"
                onClick={() => void session.reload()}
              >
                <ArrowClockwise weight="bold" aria-hidden="true" />
              </CompactAction>
            ) : null}
            {snapshot.status === 'error' ? (
              <CompactAction
                variant="secondary"
                aria-label="重试保存"
                title="重试保存"
                onClick={() => void session.retrySave()}
              >
                <ArrowClockwise weight="bold" aria-hidden="true" />
              </CompactAction>
            ) : null}
            <CompactAction
              aria-label="提交训练"
              title="提交训练"
              onClick={() => void handleSubmit()}
              disabled={isTerminal || !canSubmit || snapshot.status === 'submitting'}
            >
              <PaperPlaneTilt weight="fill" aria-hidden="true" />
            </CompactAction>
          </CompactActions>
        ) : (
          <Actions gap={2} wrap>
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
          </Actions>
        )}
      </SessionRow>

      {!compact && snapshot.error ? <Text role="alert">{snapshot.error.message}</Text> : null}

      {!compact && snapshot.result ? (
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
