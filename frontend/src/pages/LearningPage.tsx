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
    return <EmptyState title="暂无学习数据" description="完成一次实训后，这里会显示模块进度和练习建议。" />;
  }

  const { summary, modules, records, suggestions } = query.data;
  const modulePath = (name: string) => moduleNavItems.find((item) => item.label === name && item.group === 'training')?.path;
  const trainingModules = modules.filter(([name]) => Boolean(modulePath(name)));
  const completion = trainingModules.length > 0
    ? Math.round(trainingModules.reduce((total, [, value]) => total + Number(value), 0) / trainingModules.length)
    : 0;

  return (
    <Page gap={5}>
      <PageHeader
        eyebrow="学习记录"
        title="复盘实训结果"
        description="查看课程模块进度、最近练习结果和下一轮训练建议。"
        status={query.isFetching ? <StatusBadge tone="info">正在加载</StatusBadge> : <StatusBadge tone="success">课程数据已加载</StatusBadge>}
      />

      <Section>
        <Metrics>
          <Metric><strong>{completion}%</strong><span>五个实训模块综合进度</span></Metric>
          <Metric><strong>{summary.average}</strong><span>平均成绩</span></Metric>
          <Metric><strong>{summary.duration} h</strong><span>累计训练时长</span></Metric>
        </Metrics>
      </Section>

      <WorkspaceLayout asideWidth="380px">
        <Stack gap={4}>
          <Section>
            <SectionTitle>模块进度</SectionTitle>
            <Muted>学习记录独立于五个实训模块，不参与完成率计算。</Muted>
            {trainingModules.length === 0 ? (
              <EmptyState
                title="还没有模块进度"
                description="选择一个实训模块开始练习，完成后可在这里查看结果。"
                action={<Button onClick={() => navigate('/structure')}>开始结构认知</Button>}
              />
            ) : (
              <Stack gap={3} style={{ marginTop: 16 }}>
                {trainingModules.map(([name, value, text]) => {
                  const path = modulePath(name);
                  return (
                    <Record key={name} surface="subtle">
                      <Stack gap={3}>
                        <div>
                          <strong>{name}</strong>
                          <Muted>{text}</Muted>
                        </div>
                        <Progress label={`${name}进度`} value={Number(value)} />
                        {path ? <Button variant="secondary" onClick={() => navigate(path)}>重新练习{name}</Button> : null}
                      </Stack>
                    </Record>
                  );
                })}
              </Stack>
            )}
          </Section>

          <Section>
            <SectionTitle>训练建议</SectionTitle>
            {suggestions.length === 0 ? (
              <EmptyState title="暂无训练建议" description="积累更多练习记录后，系统会给出下一步方向。" />
            ) : (
              <Stack gap={3} style={{ marginTop: 16 }}>
                {suggestions.map((suggestion) => <Record key={suggestion} surface="subtle">{suggestion}</Record>)}
              </Stack>
            )}
          </Section>
        </Stack>

        <Section>
          <SectionTitle>最近练习</SectionTitle>
          <Muted>按时间查看课程提供的成绩与反馈。</Muted>
          {records.length === 0 ? (
            <EmptyState
              title="尚无练习记录"
              description="完成并提交一次模块训练后，记录会显示在这里。"
              action={<Button onClick={() => navigate('/structure')}>开始训练</Button>}
            />
          ) : (
            <Stack gap={3} style={{ marginTop: 16 }}>
              {records.map(([date, module, score, note]) => (
                <Record key={`${date}-${module}`} surface="subtle">
                  <Stack gap={2}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                      <strong>{module}</strong>
                      <StatusBadge tone="info">{score}</StatusBadge>
                    </div>
                    <span style={{ fontSize: 13 }}>{date}</span>
                    <Muted>{note}</Muted>
                    {modulePath(module) ? <Button variant="ghost" onClick={() => navigate(modulePath(module)!)}>重新练习</Button> : null}
                  </Stack>
                </Record>
              ))}
            </Stack>
          )}
        </Section>
      </WorkspaceLayout>
    </Page>
  );
};

export default LearningPage;
