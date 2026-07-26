import styled from '@emotion/styled';
import { Buildings, CheckCircle, ClockCounterClockwise, Student } from '@phosphor-icons/react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '@/components/ui/primitives';
import {
  BentoGrid,
  DataList,
  DataRow,
  ManagementPanel,
  MetricTile,
  RowActions,
  RowIdentity,
  TeacherAction,
  TeacherPageIntro,
  TeacherPrimaryAction,
  TeacherShell,
} from '@/components/teacher/TeacherPrimitives';
import { listTeacherClasses } from '@/services/teacherApi';

const TextLink = styled(Link)`
  color: ${({ theme }) => theme.colors.accent};
  font-size: 13px;
  font-weight: 700;
`;

const ReadinessList = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
`;

const ReadinessItem = styled.div`
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr);
  gap: ${({ theme }) => theme.spacing[3]};
  align-items: center;
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surfaceRaised};

  > span:first-of-type {
    width: 36px;
    height: 36px;
    display: grid;
    place-items: center;
    border-radius: 13px;
    background: ${({ theme }) => theme.colors.successSubtle};
    color: ${({ theme }) => theme.colors.success};
  }

  strong,
  small { display: block; }
  strong { font-size: 13px; }
  small { margin-top: 3px; color: ${({ theme }) => theme.colors.textMuted}; line-height: 1.45; }
`;

export default function TeacherDashboardPage() {
  const navigate = useNavigate();
  const classes = useQuery({ queryKey: ['teacher-classes'], queryFn: listTeacherClasses });

  if (classes.isLoading) {
    return <TeacherShell><LoadingState label="正在加载教学总览" /></TeacherShell>;
  }

  if (classes.isError) {
    return (
      <TeacherShell>
        <ErrorState
          title="教学总览加载失败"
          description={classes.error instanceof Error ? classes.error.message : '请稍后重试。'}
          onRetry={() => void classes.refetch()}
        />
      </TeacherShell>
    );
  }

  const items = classes.data ?? [];
  const activeClasses = items.filter((item) => item.status === 'active');
  const activeStudents = items.reduce((total, item) => total + item.activeStudentCount, 0);
  const inactiveStudents = items.reduce(
    (total, item) => total + item.totalStudentCount - item.activeStudentCount,
    0
  );

  return (
    <TeacherShell>
      <TeacherPageIntro
        eyebrow="TEACHING CONTROL"
        title="把每个班级，带进同一个教学节奏。"
        description="班级和学生账号已经成为任务发布的服务端边界；现在可按单个训练模块创建、发布并维护教学任务。"
        actions={
          <TeacherPrimaryAction onClick={() => navigate('/teacher/classes')}>
            管理班级
          </TeacherPrimaryAction>
        }
      />
      <BentoGrid>
        <MetricTile icon={<Buildings size={20} weight="light" />} value={activeClasses.length} label="启用班级" span={3} />
        <MetricTile icon={<Student size={20} weight="light" />} value={activeStudents} label="启用学生账号" span={3} />
        <MetricTile icon={<ClockCounterClockwise size={20} weight="light" />} value={inactiveStudents} label="已停用学生账号" span={3} />
        <MetricTile icon={<CheckCircle size={20} weight="light" />} value={items.length} label="班级数据已持久化" span={3} />

        <ManagementPanel
          title="最近维护的班级"
          description="班级规模来自服务端数据库，归档班级仍保留历史。"
          action={<TextLink to="/teacher/classes">查看全部</TextLink>}
          span={8}
        >
          {items.length === 0 ? (
            <EmptyState
              title="还没有教学班级"
              description="创建第一个班级后，就可以添加或批量导入学生。"
              action={<TeacherAction onClick={() => navigate('/teacher/classes')}>创建班级</TeacherAction>}
            />
          ) : (
            <DataList>
              {items.slice(0, 5).map((item) => (
                <DataRow key={item.id}>
                  <RowIdentity>
                    <strong>{item.name}</strong>
                    <span>{item.activeStudentCount} 名启用学生 · 共 {item.totalStudentCount} 个账号</span>
                  </RowIdentity>
                  <RowActions>
                    <StatusBadge tone={item.status === 'active' ? 'success' : 'neutral'}>
                      {item.status === 'active' ? '启用' : '已归档'}
                    </StatusBadge>
                    <TextLink to={`/teacher/classes/${item.id}`}>进入名册</TextLink>
                  </RowActions>
                </DataRow>
              ))}
            </DataList>
          )}
        </ManagementPanel>

        <ManagementPanel
          title="数据基础就绪"
          description="身份、组织与任务范围已建立稳定的持久化边界。"
          span={4}
        >
          <ReadinessList>
            <ReadinessItem>
              <span><CheckCircle size={19} weight="light" /></span>
              <div><strong>教师数据隔离</strong><small>每次查询均从登录身份推导教师范围。</small></div>
            </ReadinessItem>
            <ReadinessItem>
              <span><CheckCircle size={19} weight="light" /></span>
              <div><strong>账号状态可追踪</strong><small>停用、移班、重置密码均保留审计记录。</small></div>
            </ReadinessItem>
            <ReadinessItem>
              <span><CheckCircle size={19} weight="light" /></span>
              <div><strong>学习数据可承接</strong><small>后续任务将以班级与学生 ID 关联训练数据。</small></div>
            </ReadinessItem>
          </ReadinessList>
        </ManagementPanel>
      </BentoGrid>
    </TeacherShell>
  );
}
