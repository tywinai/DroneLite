import { useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ChartBar } from '@phosphor-icons/react';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '@/components/ui/primitives';
import {
  DataList,
  DataRow,
  ManagementPanel,
  RowActions,
  RowIdentity,
  TeacherAction,
} from '@/components/teacher/TeacherPrimitives';
import { getAssignmentResults, type AssignmentStudentResult } from '@/services/analyticsApi';
import { EvaluationDialog } from './EvaluationDialog';

const DetailLink = styled(Link)`
  min-height: 46px;
  display: inline-flex;
  align-items: center;
  padding-inline: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.full};
  color: ${({ theme }) => theme.colors.accent};
  font-size: 13px;
  font-weight: 700;
`;

/** Format a whole-second duration as `Mm Ss` (or `Ss` under a minute). */
function formatDuration(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0 秒';
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds} 秒`;
  return `${minutes} 分 ${seconds} 秒`;
}

/** One-line state label per student, derived from the same figures as the distribution. */
function studentStateLabel(student: {
  attemptCount: number;
  submittedCount: number;
  passed: boolean;
}): { label: string; tone: 'neutral' | 'info' | 'success' | 'danger' } {
  if (student.attemptCount === 0) return { label: '未开始', tone: 'neutral' };
  if (student.submittedCount === 0) return { label: '进行中', tone: 'info' };
  return student.passed ? { label: '已通过', tone: 'success' } : { label: '未达标', tone: 'danger' };
}

/**
 * Teacher-facing per-assignment result distribution + student table. Every
 * figure is read from `/api/teacher/assignments/:id/results`, which derives from
 * the shared learning projection, so these match the student's own view. The
 * panel only renders published/closed assignments; a draft has no results yet.
 */
export function AssignmentResultsPanel({
  assignmentId,
  enabled,
}: {
  assignmentId: string;
  enabled: boolean;
}) {
  const [evaluating, setEvaluating] = useState<AssignmentStudentResult | null>(null);
  const query = useQuery({
    queryKey: ['assignment-results', assignmentId],
    queryFn: () => getAssignmentResults(assignmentId),
    enabled: enabled && Boolean(assignmentId),
  });

  if (!enabled) {
    return (
      <ManagementPanel
        title="任务结果"
        description="发布任务后，这里会显示每位学生的完成状态与成绩分布。"
        span={12}
      >
        <EmptyState title="草稿暂无结果" description="任务发布并有学生开始训练后，结果会显示在这里。" />
      </ManagementPanel>
    );
  }

  return (
    <ManagementPanel
      title="任务结果"
      description="完成状态与成绩均来自服务端学情投影，与学生端口径一致。"
      span={12}
    >
      {query.isLoading ? (
        <LoadingState label="正在加载任务结果" />
      ) : query.isError || !query.data ? (
        <ErrorState
          title="任务结果加载失败"
          description={query.error instanceof Error ? query.error.message : '暂时无法读取结果。'}
          onRetry={() => void query.refetch()}
        />
      ) : query.data.recipientCount === 0 ? (
        <EmptyState title="当前没有收件学生" description="该任务发布时没有启用学生。" />
      ) : (
        <>
          <Distribution data={query.data} />
          <DataList>
            {query.data.students.map((student) => {
              const state = studentStateLabel(student);
              return (
                <DataRow key={student.studentId}>
                  <RowIdentity>
                    <strong>{student.name}</strong>
                    <span>
                      {student.studentNumber ?? '未设置学号'} · 练习 {student.attemptCount} 次 · 用时{' '}
                      {formatDuration(student.durationSeconds)}
                    </span>
                  </RowIdentity>
                  <RowActions wrap>
                    <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
                    <StatusBadge tone="neutral">
                      自动 {student.bestAutomaticScore ?? '—'}
                    </StatusBadge>
                    <StatusBadge tone={student.hasPublishedEvaluation ? 'info' : 'neutral'}>
                      {student.hasPublishedEvaluation
                        ? `最终 ${student.finalScore ?? '—'}`
                        : '待评价'}
                    </StatusBadge>
                    <DetailLink to={`/teacher/students/${student.studentId}`}>详情</DetailLink>
                    <TeacherAction
                      variant="ghost"
                      disabled={student.submittedCount === 0}
                      onClick={() => setEvaluating(student)}
                    >
                      评价
                    </TeacherAction>
                  </RowActions>
                </DataRow>
              );
            })}
          </DataList>
        </>
      )}

      {evaluating ? (
        <EvaluationDialog
          open
          assignmentId={assignmentId}
          studentId={evaluating.studentId}
          studentName={evaluating.name}
          automaticScore={evaluating.bestAutomaticScore}
          onClose={() => setEvaluating(null)}
          onSaved={() => void query.refetch()}
        />
      ) : null}
    </ManagementPanel>
  );
}

function Distribution({
  data,
}: {
  data: {
    recipientCount: number;
    notStarted: number;
    inProgress: number;
    submitted: number;
    passed: number;
    failed: number;
    evaluated: number;
    averageFinalScore: number | null;
    passRate: number | null;
  };
}) {
  const cells: Array<{ label: string; value: string | number }> = [
    { label: '收件学生', value: data.recipientCount },
    { label: '未开始', value: data.notStarted },
    { label: '进行中', value: data.inProgress },
    { label: '已提交', value: data.submitted },
    { label: '已通过', value: data.passed },
    { label: '未达标', value: data.failed },
    { label: '已评价', value: data.evaluated },
    { label: '平均最终分', value: data.averageFinalScore ?? '—' },
    { label: '通过率', value: data.passRate === null ? '—' : `${data.passRate}%` },
  ];
  return (
    <DistributionGrid aria-label="成绩分布">
      {cells.map((cell) => (
        <DistributionCell key={cell.label}>
          <ChartBar size={16} weight="light" aria-hidden="true" />
          <strong>{cell.value}</strong>
          <span>{cell.label}</span>
        </DistributionCell>
      ))}
    </DistributionGrid>
  );
}

const DistributionGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(96px, 1fr));
  gap: ${({ theme }) => theme.spacing[3]};
  margin-bottom: ${({ theme }) => theme.spacing[5]};
`;

const DistributionCell = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[1]};
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surfaceRaised};

  strong {
    font-size: 20px;
    line-height: 1.1;
  }

  span {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 12px;
  }
`;
