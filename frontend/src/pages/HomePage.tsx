import styled from '@emotion/styled';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { moduleNavItems } from '@/components/Layout/navigation';
import { Button, EmptyState, ErrorState, Inline, LoadingState, Panel, Progress, Stack, StatusBadge } from '@/components/ui/primitives';
import { PageHeader } from '@/components/workbench';
import { fetchDashboard } from '@/services/api';
import { listStudentAssignments } from '@/services/assignmentApi';
import { assignmentAvailabilityLabel, assignmentTone, formatAssignmentDate } from '@/utils/assignments';
import { useStore } from '@/store';

const Page = styled(Stack)`
  max-width: ${({ theme }) => theme.sizes.contentMax};
  margin: 0 auto;
`;

const Overview = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(280px, 0.5fr);
  gap: ${({ theme }) => theme.spacing[4]};

  @media (max-width: 960px) {
    grid-template-columns: 1fr;
  }
`;

const Section = styled(Panel)`
  padding: ${({ theme }) => theme.spacing[5]};
`;

const SectionTitle = styled.h2`
  margin: 0;
  font-size: 18px;
`;

const SectionText = styled.p`
  margin: ${({ theme }) => theme.spacing[2]} 0 0;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 14px;
  line-height: 1.65;
`;

const ModuleGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: ${({ theme }) => theme.spacing[3]};
`;

const ModuleCard = styled(Panel)`
  display: flex;
  min-height: 210px;
  flex-direction: column;
  padding: ${({ theme }) => theme.spacing[4]};
`;

const ModuleTitle = styled.h3`
  margin: 0;
  font-size: 16px;
`;

const ModuleDescription = styled.p`
  flex: 1;
  margin: ${({ theme }) => theme.spacing[2]} 0 ${({ theme }) => theme.spacing[4]};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;
  line-height: 1.6;
`;

export default function HomePage() {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useStore();
  const dashboard = useQuery({
    queryKey: ['dashboard'],
    queryFn: fetchDashboard,
    enabled: isAuthenticated,
  });
  const assignments = useQuery({
    queryKey: ['student-assignments'],
    queryFn: listStudentAssignments,
    enabled: isAuthenticated && user?.role === 'student',
  });

  const trainingItems = moduleNavItems.filter((item) => item.group === 'training');
  const dashboardModules = dashboard.data?.modules.filter((module) =>
    trainingItems.some((item) => item.key === module.key)
  );
  const nextModule = dashboardModules
    ?.filter((module) => module.progress < 100)
    .sort((left, right) => right.progress - left.progress)[0] ?? dashboardModules?.[0];

  return (
    <Page gap={5}>
      <PageHeader
        eyebrow="学生实训中心"
        title={isAuthenticated ? `${user?.name ?? '同学'}，继续今天的训练` : '开始无人机实训'}
        description="继续推荐训练，或选择结构、电路、装配、诊断与飞行模块开始实训。"
        status={<StatusBadge tone={isAuthenticated ? 'success' : 'neutral'}>{isAuthenticated ? '已登录' : '访客'}</StatusBadge>}
        actions={
          <Button onClick={() => navigate(isAuthenticated && nextModule ? `/${nextModule.key}` : '/login')}>
            {isAuthenticated && nextModule
              ? nextModule.progress > 0 ? '继续训练' : '开始训练'
              : '登录并开始'}
          </Button>
        }
      />

      <Overview>
        <Section>
          <SectionTitle>推荐训练</SectionTitle>
          {!isAuthenticated ? (
            <EmptyState
              title="登录后查看训练进度"
              description="登录教学账号后，系统会根据当前模块进度推荐下一项训练。"
            />
          ) : dashboard.isLoading ? (
            <LoadingState label="正在加载推荐训练" />
          ) : dashboard.isError ? (
            <ErrorState description="暂时无法读取训练进度，请检查连接后重试。" onRetry={() => void dashboard.refetch()} />
          ) : !nextModule ? (
            <EmptyState
              title="暂无可用训练模块"
              description="课程模块尚未配置，请稍后刷新或联系任课教师。"
              action={<Button onClick={() => void dashboard.refetch()}>重新加载</Button>}
            />
          ) : (
            <Stack gap={4} style={{ marginTop: 20 }}>
              <div>
                <StatusBadge tone={nextModule.progress > 0 ? 'info' : 'neutral'}>
                  {nextModule.progress > 0 ? '继续进行' : '建议开始'}
                </StatusBadge>
                <SectionTitle style={{ marginTop: 12 }}>{nextModule.title}</SectionTitle>
                <SectionText>{nextModule.description}</SectionText>
              </div>
              <Progress label={`${nextModule.title}进度`} value={nextModule.progress} />
              <Button onClick={() => navigate(`/${nextModule.key}`)}>
                {nextModule.progress > 0 ? '继续本模块' : '开始本模块'}
              </Button>
            </Stack>
          )}
        </Section>

        <Stack gap={4}>
          <Section>
            <SectionTitle>学习记录</SectionTitle>
            <SectionText>
              {isAuthenticated
                ? '查看各模块成绩、最近练习结果和下一轮训练建议。'
                : '登录后可查看各模块成绩、最近练习结果和下一轮训练建议。'}
            </SectionText>
            {isAuthenticated ? (
              <Button variant="secondary" style={{ marginTop: 16, width: '100%' }} onClick={() => navigate('/learning')}>
                查看学习记录
              </Button>
            ) : null}
          </Section>
          <Section>
            <StatusBadge tone="warning">训练提醒</StatusBadge>
            <SectionText>开始连线、装配或飞行操作前，先阅读当前模块的安全检查与完成标准。</SectionText>
          </Section>
        </Stack>
      </Overview>

      {isAuthenticated && user?.role === 'student' ? (
        <Section>
          <SectionTitle>我的教学任务</SectionTitle>
          <SectionText>任务时间、收件范围和个人延期均来自服务端；正式训练记录将在后续模块接入。</SectionText>
          {assignments.isLoading ? <LoadingState label="正在加载教学任务" /> : null}
          {assignments.isError ? (
            <ErrorState description={assignments.error instanceof Error ? assignments.error.message : '暂时无法读取教学任务。'} onRetry={() => void assignments.refetch()} />
          ) : null}
          {assignments.isSuccess && assignments.data.length === 0 ? (
            <EmptyState title="暂无教学任务" description="教师发布并将你加入收件范围后，任务会出现在这里。" />
          ) : null}
          {assignments.isSuccess && assignments.data.length > 0 ? (
            <ModuleGrid style={{ marginTop: 20 }}>
              {assignments.data.slice(0, 3).map((assignment) => (
                <ModuleCard key={assignment.id} surface="subtle">
                  <StatusBadge tone={assignmentTone(assignment.availability)}>
                    {assignmentAvailabilityLabel(assignment.availability)}
                  </StatusBadge>
                  <ModuleTitle style={{ marginTop: 12 }}>{assignment.title}</ModuleTitle>
                  <ModuleDescription>{assignment.className} · {assignment.moduleLabel} · 有效截止 {formatAssignmentDate(assignment.effectiveDueAt)}</ModuleDescription>
                  <Button variant="secondary" onClick={() => navigate(`/assignments/${assignment.id}`)}>查看任务详情</Button>
                </ModuleCard>
              ))}
            </ModuleGrid>
          ) : null}
        </Section>
      ) : null}

      {isAuthenticated && !dashboard.isLoading && !dashboard.isError && dashboardModules?.length ? (
        <Section>
          <SectionTitle>全部实训模块</SectionTitle>
          <SectionText>学习记录为独立复盘入口，不计入实训模块数量。</SectionText>
          <ModuleGrid style={{ marginTop: 20 }}>
            {dashboardModules.map((module) => (
              <ModuleCard key={module.key} surface="subtle">
                <ModuleTitle>{module.title}</ModuleTitle>
                <ModuleDescription>{module.description}</ModuleDescription>
                <Progress label={`${module.title}进度`} value={module.progress} />
                <Button variant="secondary" style={{ marginTop: 16 }} onClick={() => navigate(`/${module.key}`)}>
                  {module.progress > 0 ? '继续训练' : '开始训练'}
                </Button>
              </ModuleCard>
            ))}
          </ModuleGrid>
        </Section>
      ) : null}

      <Section>
        <Inline style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
          <div>
            <StatusBadge tone="info">应用场景</StatusBadge>
            <SectionTitle style={{ marginTop: 12 }}>场景模拟</SectionTitle>
            <SectionText>进入独立场景大厅，体验植保作业、无人机足球等应用场景；结果不计入训练进度。</SectionText>
          </div>
          <Button variant="secondary" onClick={() => navigate('/scenarios')}>进入场景大厅</Button>
        </Inline>
      </Section>
    </Page>
  );
}
