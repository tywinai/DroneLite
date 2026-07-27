import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, GraduationCap, Student, Trophy } from '@phosphor-icons/react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '@/components/ui/primitives';
import {
  BentoGrid,
  DataList,
  DataRow,
  ManagementPanel,
  MetricTile,
  RowActions,
  RowIdentity,
  TeacherPageIntro,
  TeacherShell,
} from '@/components/teacher/TeacherPrimitives';
import { getStudentProfile } from '@/services/analyticsApi';
import { assignmentModules } from '@/utils/assignments';

const BackLink = styled(Link)`
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  color: ${({ theme }) => theme.colors.accent};
  font-size: 13px;
  font-weight: 700;
`;

const VersionList = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
`;

const VersionRow = styled.div`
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

const MODULE_LABELS: Record<string, string> = Object.fromEntries(
  assignmentModules.map((module) => [module.key, module.label])
);

function moduleLabel(moduleKey: string): string {
  return MODULE_LABELS[moduleKey] ?? moduleKey;
}

function formatDuration(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0 秒';
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds} 秒`;
  return `${minutes} 分 ${seconds} 秒`;
}

function formatDateTime(iso: string): string {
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

/**
 * Per-student learning profile for teachers: formal-assignment history, self-
 * practice aggregates, and the published evaluation version trail. Every figure
 * comes from `/api/teacher/students/:id/profile`, which derives from the shared
 * learning projection, so it matches the assignment result view and the
 * student's own learning centre. Course snapshots and stored checkpoints are
 * never fetched — this is a read-only projection.
 */
export default function TeacherStudentDetailPage() {
  const { studentId = '' } = useParams();
  const query = useQuery({
    queryKey: ['teacher-student-profile', studentId],
    queryFn: () => getStudentProfile(studentId),
    enabled: Boolean(studentId),
  });

  if (query.isLoading) {
    return (
      <TeacherShell>
        <LoadingState label="正在加载学生学情" />
      </TeacherShell>
    );
  }

  if (query.isError || !query.data) {
    return (
      <TeacherShell>
        <ErrorState
          title="学生学情加载失败"
          description={query.error instanceof Error ? query.error.message : '未找到该学生。'}
          onRetry={() => void query.refetch()}
        />
      </TeacherShell>
    );
  }

  const { student, formalHistory, selfPractice, evaluations } = query.data;
  const passedCount = formalHistory.filter((row) => row.passed).length;

  return (
    <TeacherShell>
      <TeacherPageIntro
        eyebrow={`${student.className} / ${student.status === 'active' ? '在读' : '已停用'}`}
        title={student.name}
        description={`${student.studentNumber ?? '未设置学号'} · ${student.email}。以下学情均来自服务端投影，与学生端口径一致。`}
        actions={
          <BackLink to="/teacher/classes">
            <ArrowLeft size={17} weight="light" aria-hidden="true" />
            返回班级
          </BackLink>
        }
      />

      <BentoGrid>
        <MetricTile
          icon={<GraduationCap size={20} weight="light" />}
          value={formalHistory.length}
          label="教学任务数"
          span={4}
        />
        <MetricTile
          icon={<Trophy size={20} weight="light" />}
          value={passedCount}
          label="已通过任务"
          span={4}
        />
        <MetricTile
          icon={<Student size={20} weight="light" />}
          value={selfPractice.length}
          label="自主练习模块"
          span={4}
        />

        <ManagementPanel
          title="教学任务历史"
          description="按截止时间倒序，每条为一次任务的完成状态与最终成绩。"
          span={12}
        >
          {formalHistory.length === 0 ? (
            <EmptyState title="暂无教学任务" description="该学生还没有被分配任何教学任务。" />
          ) : (
            <DataList>
              {formalHistory.map((row) => (
                <DataRow key={row.assignmentId}>
                  <RowIdentity>
                    <strong>{row.title}</strong>
                    <span>
                      {moduleLabel(row.moduleKey)} · {row.mode === 'exam' ? '考核' : '练习'} · 练习{' '}
                      {row.attemptCount} 次 · 用时 {formatDuration(row.durationSeconds)}
                    </span>
                  </RowIdentity>
                  <RowActions wrap>
                    <StatusBadge tone={row.passed ? 'success' : row.submittedCount > 0 ? 'danger' : 'neutral'}>
                      {row.submittedCount === 0 ? '未提交' : row.passed ? '已通过' : '未达标'}
                    </StatusBadge>
                    <StatusBadge tone="neutral">自动 {row.bestAutomaticScore ?? '—'}</StatusBadge>
                    <StatusBadge tone={row.hasPublishedEvaluation ? 'info' : 'neutral'}>
                      {row.hasPublishedEvaluation ? `最终 ${row.finalScore ?? '—'}` : '待评价'}
                    </StatusBadge>
                  </RowActions>
                </DataRow>
              ))}
            </DataList>
          )}
        </ManagementPanel>

        <ManagementPanel
          title="自主练习"
          description="学生在教学任务之外的自主练习，按模块聚合。"
          span={6}
        >
          {selfPractice.length === 0 ? (
            <EmptyState title="暂无自主练习" description="该学生还没有自主练习记录。" />
          ) : (
            <DataList>
              {selfPractice.map((row) => (
                <DataRow key={row.moduleKey}>
                  <RowIdentity>
                    <strong>{moduleLabel(row.moduleKey)}</strong>
                    <span>
                      练习 {row.attemptCount} 次 · 已提交 {row.submittedCount} 次 · 用时{' '}
                      {formatDuration(row.durationSeconds)}
                    </span>
                  </RowIdentity>
                  <RowActions>
                    <StatusBadge tone="neutral">最佳 {row.bestAutomaticScore ?? '—'}</StatusBadge>
                  </RowActions>
                </DataRow>
              ))}
            </DataList>
          )}
        </ManagementPanel>

        <ManagementPanel
          title="评价版本"
          description="已发布的教师评价版本，最新在前。"
          span={6}
        >
          {evaluations.length === 0 ? (
            <EmptyState title="暂无已发布评价" description="发布评价后，版本会显示在这里。" />
          ) : (
            <VersionList>
              {evaluations.map((evaluation) => (
                <VersionRow key={`${evaluation.assignmentId}:${evaluation.version}`}>
                  <header>
                    <strong>
                      v{evaluation.version} · 最终 {evaluation.finalScore}（自动{' '}
                      {evaluation.automaticScoreSnapshot}）
                    </strong>
                    <StatusBadge tone="success">已发布</StatusBadge>
                  </header>
                  {evaluation.reason ? <p>原因：{evaluation.reason}</p> : null}
                  {evaluation.comment ? <p>评语：{evaluation.comment}</p> : null}
                  <p>发布于 {formatDateTime(evaluation.publishedAt)}</p>
                </VersionRow>
              ))}
            </VersionList>
          )}
        </ManagementPanel>
      </BentoGrid>
    </TeacherShell>
  );
}
