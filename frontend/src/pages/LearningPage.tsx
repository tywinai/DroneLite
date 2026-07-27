import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Button, EmptyState, ErrorState, LoadingState, Metric, Panel, Progress, Stack, StatusBadge } from '@/components/ui/primitives';
import { PageHeader, WorkspaceLayout } from '@/components/workbench';
import { moduleNavItems } from '@/components/Layout/navigation';
import { fetchLearningSummary } from '@/services/api';

const Page = styled(Stack)`
  max-width: ${({ theme }) => theme.sizes.contentMax};
  margin: 0 auto;
`;

const Section = styled(Panel)`
  padding: ${({ theme }) => theme.spacing[4]};
`;

const SectionTitle = styled.h2`
  margin: 0;
  font-size: 18px;
`;

const Muted = styled.p`
  margin: ${({ theme }) => theme.spacing[2]} 0 0;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 14px;
  line-height: 1.6;
`;

const Metrics = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[4]};

  @media (max-width: 640px) {
    grid-template-columns: 1fr;
  }
`;

const Record = styled(Panel)`
  padding: ${({ theme }) => theme.spacing[3]};
`;

/** Path for a training module by its key (self-practice entry point). */
function modulePathForKey(moduleKey: string): string | undefined {
  return moduleNavItems.find((item) => item.key === moduleKey && item.group === 'training')?.path;
}

function formatHours(totalSeconds: number): string {
  const hours = totalSeconds / 3600;
  return hours >= 10 ? hours.toFixed(0) : hours.toFixed(1);
}

function formatDate(iso: string): string {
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

const LearningPage: React.FC = () => {
  const navigate = useNavigate();
  const query = useQuery({ queryKey: ['learning-summary'], queryFn: fetchLearningSummary });

  if (query.isLoading) {
    return <LoadingState label="正在加载学习记录" />;
  }

  if (query.isError) {
    return <ErrorState title="学习记录加载失败" description="暂时无法读取你的实训结果，请稍后重试。" onRetry={() => void query.refetch()} />;
  }

  if (!query.data) {
    return <EmptyState title="暂无学习数据" description="完成一次实训后，这里会显示模块进度和练习记录。" />;
  }

  const { summary, modules, recentRecords } = query.data;
  const completion = summary.totalModules > 0
    ? Math.round((summary.practicedModules / summary.totalModules) * 100)
    : 0;

  return (
    <Page gap={5}>
      <PageHeader
        eyebrow="学习记录"
        title="复盘实训结果"
        description="查看自主练习的模块成绩、练习次数和最近记录。"
        status={query.isFetching ? <StatusBadge tone="info">正在加载</StatusBadge> : <StatusBadge tone="success">练习数据已加载</StatusBadge>}
      />

      <Section>
        <Metrics>
          <Metric><strong>{completion}%</strong><span>已练习模块占比（{summary.practicedModules}/{summary.totalModules}）</span></Metric>
          <Metric><strong>{summary.averageBestScore ?? '—'}</strong><span>各模块最佳成绩均分</span></Metric>
          <Metric><strong>{formatHours(summary.totalDurationSeconds)} h</strong><span>累计自主练习时长</span></Metric>
        </Metrics>
      </Section>

      <WorkspaceLayout asideWidth="380px">
        <Stack gap={4}>
          <Section>
            <SectionTitle>模块进度</SectionTitle>
            <Muted>基于你的自主练习记录，展示每个模块的最佳成绩与练习次数。</Muted>
            {modules.length === 0 ? (
              <EmptyState
                title="还没有练习记录"
                description="选择一个实训模块开始自主练习，完成后可在这里查看成绩。"
                action={<Button onClick={() => navigate('/structure')}>开始结构认知</Button>}
              />
            ) : (
              <Stack gap={3} style={{ marginTop: 16 }}>
                {modules.map((module) => {
                  const path = modulePathForKey(module.moduleKey);
                  return (
                    <Record key={module.moduleKey} surface="subtle">
                      <Stack gap={3}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                          <strong>{module.label}</strong>
                          <StatusBadge tone="info">
                            {module.bestAutomaticScore ?? '—'} 分
                          </StatusBadge>
                        </div>
                        <Muted>
                          练习 {module.attemptCount} 次 · 已提交 {module.submittedCount} 次
                        </Muted>
                        <Progress label={`${module.label}最佳成绩`} value={module.bestAutomaticScore ?? 0} />
                        {path ? <Button variant="secondary" onClick={() => navigate(path)}>重新练习{module.label}</Button> : null}
                      </Stack>
                    </Record>
                  );
                })}
              </Stack>
            )}
          </Section>
        </Stack>

        <Section>
          <SectionTitle>最近练习</SectionTitle>
          <Muted>按提交时间查看最近的自主练习成绩。</Muted>
          {recentRecords.length === 0 ? (
            <EmptyState
              title="尚无练习记录"
              description="完成并提交一次模块训练后，记录会显示在这里。"
              action={<Button onClick={() => navigate('/structure')}>开始训练</Button>}
            />
          ) : (
            <Stack gap={3} style={{ marginTop: 16 }}>
              {recentRecords.map((record) => {
                const path = modulePathForKey(record.moduleKey);
                return (
                  <Record key={record.attemptId} surface="subtle">
                    <Stack gap={2}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                        <strong>{record.label}</strong>
                        <StatusBadge tone="info">{record.automaticScore} 分</StatusBadge>
                      </div>
                      <span style={{ fontSize: 13 }}>{formatDate(record.submittedAt)}</span>
                      {path ? <Button variant="ghost" onClick={() => navigate(path)}>重新练习</Button> : null}
                    </Stack>
                  </Record>
                );
              })}
            </Stack>
          )}
        </Section>
      </WorkspaceLayout>
    </Page>
  );
};

export default LearningPage;
