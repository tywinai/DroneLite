import styled from '@emotion/styled';
import { ArrowLeft, CalendarBlank, ClipboardText, Info, LockKey } from '@phosphor-icons/react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState, Panel, Stack, StatusBadge } from '@/components/ui/primitives';
import { PageHeader } from '@/components/workbench';
import { getStudentAssignment } from '@/services/assignmentApi';
import {
  assignmentAvailabilityLabel,
  assignmentModeLabel,
  assignmentTone,
  formatAssignmentDate,
} from '@/utils/assignments';

const Page = styled(Stack)`
  max-width: 1180px;
  margin: 0 auto;
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(280px, 0.65fr);
  gap: ${({ theme }) => theme.spacing[4]};

  @media (max-width: 900px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const Surface = styled(Panel)`
  min-width: 0;
  padding: ${({ theme }) => theme.spacing[5]};
  box-shadow: ${({ theme }) => theme.shadows.raised};
`;

const Context = styled.dl`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[3]};
  margin: ${({ theme }) => theme.spacing[5]} 0 0;

  div {
    padding: ${({ theme }) => theme.spacing[4]};
    border-radius: ${({ theme }) => theme.radii.lg};
    background: ${({ theme }) => theme.colors.surfaceRaised};
  }

  dt { color: ${({ theme }) => theme.colors.textMuted}; font-size: 12px; }
  dd { margin: ${({ theme }) => theme.spacing[2]} 0 0; font-size: 14px; font-weight: 720; }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const HonestState = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[5]};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.accentSubtle};

  > span:first-of-type {
    width: 44px;
    height: 44px;
    display: grid;
    place-items: center;
    border-radius: ${({ theme }) => theme.radii.lg};
    background: ${({ theme }) => theme.colors.surface};
    color: ${({ theme }) => theme.colors.accent};
  }

  strong { font-size: 17px; }
  p { margin: 0; color: ${({ theme }) => theme.colors.textMuted}; font-size: 14px; line-height: 1.7; }
`;

const BackLink = styled(Link)`
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  color: ${({ theme }) => theme.colors.accent};
  font-weight: 700;
`;

export default function StudentAssignmentPage() {
  const { assignmentId = '' } = useParams();
  const assignment = useQuery({
    queryKey: ['student-assignment', assignmentId],
    queryFn: () => getStudentAssignment(assignmentId),
    enabled: Boolean(assignmentId),
  });

  if (assignment.isLoading) return <LoadingState label="正在加载教学任务" />;
  if (assignment.isError) {
    return <ErrorState title="任务加载失败" description={assignment.error instanceof Error ? assignment.error.message : '请稍后重试。'} onRetry={() => void assignment.refetch()} />;
  }
  if (!assignment.data) {
    return <EmptyState title="未找到该任务" description="仅任务收件学生可以查看详情。" />;
  }

  const item = assignment.data;

  return (
    <Page gap={5}>
      <PageHeader
        eyebrow={`教学任务 / ${item.moduleLabel}`}
        title={item.title}
        description={`${item.className} · ${assignmentModeLabel(item.mode)} · 本页时间状态由服务端统一判定。`}
        status={<StatusBadge tone={assignmentTone(item.availability)}>{assignmentAvailabilityLabel(item.availability)}</StatusBadge>}
        actions={<BackLink to="/"><ArrowLeft size={17} weight="light" aria-hidden="true" />返回实训中心</BackLink>}
      />

      <Grid>
        <Surface>
          <Stack gap={3}>
            <StatusBadge tone={assignmentTone(item.availability)}>{assignmentAvailabilityLabel(item.availability)}</StatusBadge>
            <h2 style={{ margin: 0 }}>任务要求与时间</h2>
            <p style={{ margin: 0, color: 'inherit', opacity: 0.72, lineHeight: 1.7 }}>
              该任务已绑定 {item.moduleLabel} 课程版本 {item.courseVersion}，及格线为 {item.passScore} 分。
            </p>
          </Stack>
          <Context>
            <div><dt><CalendarBlank size={15} weight="light" aria-hidden="true" /> 开放时间</dt><dd>{formatAssignmentDate(item.opensAt)}</dd></div>
            <div><dt><LockKey size={15} weight="light" aria-hidden="true" /> 有效截止</dt><dd>{formatAssignmentDate(item.effectiveDueAt)}</dd></div>
            <div><dt><ClipboardText size={15} weight="light" aria-hidden="true" /> 训练次数</dt><dd>{item.allowedAttempts === null ? '不限次数' : `${item.allowedAttempts} 次`}</dd></div>
            <div><dt><Info size={15} weight="light" aria-hidden="true" /> 评分版本</dt><dd>{item.scoringVersion}</dd></div>
          </Context>
        </Surface>

        <HonestState role="status">
          <span><LockKey size={22} weight="light" aria-hidden="true" /></span>
          <strong>训练记录接入中</strong>
          <p>当前任务和收件范围已经持久化到服务端。正式训练的开始、恢复、提交与成绩保存将在后续训练记录模块接入后开放。</p>
          <p>现有五个模块入口仍属于自主练习路径，不会被伪装成这项任务的正式提交。</p>
        </HonestState>
      </Grid>
    </Page>
  );
}
