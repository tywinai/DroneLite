import { useState } from 'react';
import styled from '@emotion/styled';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BookOpenText,
  ClipboardText,
  Cube,
  GameController,
  ShieldWarning,
  Sparkle,
  SquaresFour,
} from '@phosphor-icons/react';
import { moduleNavItems } from '@/components/Layout/navigation';
import { HangarDroneCanvas } from '@/components/lobby/HangarDroneCanvas';
import type { HangarFocusZone } from '@/components/lobby/hangarPresets';
import { GridStage, NineGridContainer, NineGridTileCard } from '@/components/lobby/LabNineGrid';
import { LAB_BAY_CATALOG, LOBBY_NINE_GRID_IDS } from '@/components/lobby/nineGridData';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/primitives';
import { fetchDashboard } from '@/services/api';
import { listStudentAssignments } from '@/services/assignmentApi';
import { assignmentAvailabilityLabel, formatAssignmentDate } from '@/utils/assignments';
import { useStore } from '@/store';

const Page = styled.div`
  display: flex;
  flex-direction: column;
  gap: 22px;
  max-width: ${({ theme }) => theme.sizes.contentMax};
  margin: 0 auto;
  color: ${({ theme }) => theme.lab.text};
`;

const HangarHero = styled.section`
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(320px, 0.95fr);
  min-height: 320px;
  overflow: hidden;
  border: 1px solid rgba(56, 189, 248, 0.24);
  border-radius: 18px;
  background:
    radial-gradient(circle at 14% 22%, rgba(34, 211, 238, 0.14), transparent 46%),
    linear-gradient(135deg, rgba(10, 18, 31, 0.96) 0%, rgba(7, 13, 23, 0.94) 100%);
  box-shadow: 0 24px 60px rgba(2, 6, 14, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.06);

  @media (max-width: 1020px) {
    grid-template-columns: 1fr;
  }
`;

const HeroLeft = styled.div`
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 18px;
  padding: 26px 30px;
`;

const EyebrowRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
`;

const LabEyebrow = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border: 1px solid rgba(34, 211, 238, 0.3);
  border-radius: 6px;
  background: rgba(34, 211, 238, 0.12);
  color: #67e8f9;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
`;

const HudPill = styled.span<{ $tone?: 'cyan' | 'emerald' | 'amber' | 'slate' }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid
    ${({ $tone = 'slate' }) =>
      $tone === 'emerald'
        ? 'rgba(16, 185, 129, 0.36)'
        : $tone === 'amber'
          ? 'rgba(245, 158, 11, 0.38)'
          : $tone === 'cyan'
            ? 'rgba(34, 211, 238, 0.34)'
            : 'rgba(148, 163, 184, 0.24)'};
  background: ${({ $tone = 'slate' }) =>
    $tone === 'emerald'
      ? 'rgba(16, 185, 129, 0.14)'
      : $tone === 'amber'
        ? 'rgba(245, 158, 11, 0.15)'
        : $tone === 'cyan'
          ? 'rgba(34, 211, 238, 0.12)'
          : 'rgba(148, 163, 184, 0.12)'};
  color: ${({ $tone = 'slate' }) =>
    $tone === 'emerald'
      ? '#6ee7b7'
      : $tone === 'amber'
        ? '#fcd34d'
        : $tone === 'cyan'
          ? '#67e8f9'
          : '#cbd5e1'};
  font-size: 11px;
  font-weight: 700;
`;

const HeroTitle = styled.h1`
  margin: 12px 0 8px;
  font-size: clamp(26px, 3vw, 36px);
  line-height: 1.15;
  color: #f8fafc;
  letter-spacing: -0.01em;
`;

const HeroDescription = styled.p`
  max-width: 54ch;
  margin: 0;
  color: #94a3b8;
  font-size: 14px;
  line-height: 1.65;
`;

const TelemetryStrip = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;

  @media (max-width: 600px) {
    grid-template-columns: 1fr;
  }
`;

const TelemetryCell = styled.div`
  padding: 10px 12px;
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 9px;
  background: rgba(6, 12, 22, 0.65);

  strong {
    display: block;
    color: #e2e8f0;
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 16px;
    font-variant-numeric: tabular-nums;
  }

  span {
    display: block;
    margin-top: 2px;
    color: #64748b;
    font-size: 11px;
  }
`;

const HeroActions = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
`;

const HeroStage = styled.div`
  position: relative;
  min-height: 290px;
  border-left: 1px solid rgba(56, 189, 248, 0.18);

  @media (max-width: 1020px) {
    border-left: 0;
    border-top: 1px solid rgba(56, 189, 248, 0.18);
    min-height: 250px;
  }
`;

const LabButton = styled.button<{ $variant?: 'primary' | 'secondary' }>`
  min-height: 42px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 18px;
  border: 1px solid
    ${({ $variant = 'primary' }) =>
      $variant === 'primary' ? 'rgba(34, 211, 238, 0.55)' : 'rgba(148, 163, 184, 0.24)'};
  border-radius: 9px;
  background: ${({ $variant = 'primary' }) =>
    $variant === 'primary'
      ? 'linear-gradient(135deg, #0891b2 0%, #0284c7 100%)'
      : 'rgba(15, 25, 41, 0.8)'};
  color: #f8fafc;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: ${({ $variant = 'primary' }) =>
    $variant === 'primary' ? '0 10px 24px rgba(8, 145, 178, 0.32)' : 'none'};
  transition: transform 140ms ease, border-color 140ms ease, background-color 140ms ease, filter 140ms ease;

  &:hover:not(:disabled) {
    transform: translateY(-1px);
    border-color: rgba(34, 211, 238, 0.65);
    filter: ${({ $variant = 'primary' }) => ($variant === 'primary' ? 'brightness(1.08)' : 'none')};
    background: ${({ $variant = 'primary' }) =>
      $variant === 'primary'
        ? 'linear-gradient(135deg, #0891b2 0%, #0284c7 100%)'
        : 'rgba(34, 211, 238, 0.14)'};
  }
`;

const Overview = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(290px, 0.55fr);
  gap: 18px;

  @media (max-width: 960px) {
    grid-template-columns: 1fr;
  }
`;

const GlassPanel = styled.section`
  position: relative;
  padding: 22px;
  border: 1px solid rgba(56, 189, 248, 0.18);
  border-radius: 16px;
  background: rgba(11, 19, 32, 0.82);
  box-shadow: 0 18px 40px rgba(2, 6, 14, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.04);
  backdrop-filter: blur(14px);
`;

const PanelHeaderRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
`;

const SectionTitle = styled.h2`
  margin: 0;
  font-size: 18px;
  color: #f8fafc;
`;

const SectionText = styled.p`
  margin: 8px 0 0;
  color: #94a3b8;
  font-size: 13px;
  line-height: 1.65;
`;

const CodeTag = styled.span`
  color: #38bdf8;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
`;

const SideStack = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const TileClickWrapper = styled.div`
  display: block;
  width: 100%;
  border-radius: 15px;

  &:focus-visible {
    outline: 2px solid #22d3ee;
    outline-offset: 3px;
  }
`;

const ModuleGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  gap: 14px;
  margin-top: 18px;
`;

const PodCard = styled.article`
  position: relative;
  display: flex;
  min-height: 204px;
  flex-direction: column;
  padding: 18px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(16, 26, 43, 0.9) 0%, rgba(10, 18, 30, 0.94) 100%);
`;

const PodHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
`;

const PodTitle = styled.h3`
  margin: 0;
  font-size: 16px;
  color: #f8fafc;
`;

const PodDescription = styled.p`
  flex: 1;
  margin: 8px 0 16px;
  color: #94a3b8;
  font-size: 13px;
  line-height: 1.6;
`;

const LabProgressWrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 5px;
`;

const LabProgressMeta = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  color: #94a3b8;

  strong {
    color: #67e8f9;
    font-family: ${({ theme }) => theme.typography.mono};
    font-variant-numeric: tabular-nums;
  }
`;

const LabProgressTrack = styled.div`
  height: 5px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.18);
`;

const LabProgressFill = styled.div<{ $value: number }>`
  width: ${({ $value }) => `${Math.max(0, Math.min(100, $value))}%`};
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #06b6d4 0%, #22d3ee 70%, #67e8f9 100%);
  box-shadow: 0 0 10px rgba(34, 211, 238, 0.45);
  transition: width 220ms ease;
`;

const ScenarioDeck = styled(GlassPanel)`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
  border-color: rgba(16, 185, 129, 0.28);
  background:
    radial-gradient(circle at 86% 50%, rgba(16, 185, 129, 0.14), transparent 44%),
    rgba(11, 19, 32, 0.88);
`;

const DarkStateAdapter = styled.div`
  margin-top: 16px;

  section {
    border-color: rgba(148, 163, 184, 0.18);
    background: rgba(7, 13, 24, 0.72);
    color: #cbd5e1;
  }
`;

function LabProgress({ label, value }: { label: string; value: number }) {
  const normalized = Math.max(0, Math.min(100, value));
  return (
    <LabProgressWrap
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={normalized}
    >
      <LabProgressMeta>
        <span>{label}</span>
        <strong>{normalized}%</strong>
      </LabProgressMeta>
      <LabProgressTrack>
        <LabProgressFill $value={normalized} />
      </LabProgressTrack>
    </LabProgressWrap>
  );
}

const moduleZoneMap: Record<string, HangarFocusZone> = {
  structure: 'structure',
  circuit: 'circuit',
  assembly: 'assembly',
  fault: 'fault',
  flight: 'flight',
};

export default function HomePage() {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useStore();
  const [focusZone, setFocusZone] = useState<HangarFocusZone>('overview');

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
  const progressByKey = new Map(
    (dashboardModules ?? []).map((module) => [module.key, module])
  );
  const nextModule =
    dashboardModules
      ?.filter((module) => module.progress < 100)
      .sort((left, right) => right.progress - left.progress)[0] ?? dashboardModules?.[0];

  const averageProgress =
    dashboardModules && dashboardModules.length > 0
      ? Math.round(
          dashboardModules.reduce((sum, item) => sum + item.progress, 0) / dashboardModules.length
        )
      : 0;

  return (
    <Page>
      <HangarHero>
        <HeroLeft>
          <div>
            <EyebrowRow>
              <LabEyebrow>
                <Cube size={13} weight="bold" aria-hidden="true" />
                DRONELITE VIRTUAL HANGAR · 学生实训中心
              </LabEyebrow>
              <HudPill $tone={isAuthenticated ? 'emerald' : 'slate'}>
                {isAuthenticated ? '已登录' : '访客'}
              </HudPill>
            </EyebrowRow>

            <HeroTitle id="page-title" tabIndex={-1}>
              {isAuthenticated ? `${user?.name ?? '同学'}，继续今天的训练` : '开始无人机实训'}
            </HeroTitle>
            <HeroDescription>
              通过下方三维九宫格实验舱直接传送至任意工作台，悬停舱格即可联动机库 3D 无人机镜头视角。
            </HeroDescription>
          </div>

          <TelemetryStrip>
            <TelemetryCell>
              <strong>3 × 3 BAYS</strong>
              <span>仿 3D 九宫格实验矩阵</span>
            </TelemetryCell>
            <TelemetryCell>
              <strong>{isAuthenticated ? `${averageProgress}%` : 'CAD 3D'}</strong>
              <span>{isAuthenticated ? '当前综合实训进度' : '实时渲染引擎就绪'}</span>
            </TelemetryCell>
            <TelemetryCell>
              <strong>FULLSCREEN</strong>
              <span>无侧边栏沉浸式仿真</span>
            </TelemetryCell>
          </TelemetryStrip>

          <HeroActions>
            <LabButton
              onClick={() => navigate(isAuthenticated && nextModule ? `/${nextModule.key}` : '/login')}
            >
              {isAuthenticated && nextModule
                ? nextModule.progress > 0
                  ? '继续训练'
                  : '开始训练'
                : '登录并开始'}
              <ArrowRight size={16} weight="bold" aria-hidden="true" />
            </LabButton>
          </HeroActions>
        </HeroLeft>

        <HeroStage>
          <HangarDroneCanvas focusZone={focusZone} />
        </HeroStage>
      </HangarHero>

      {/* Primary Game-Like 3x3 Pseudo-3D Nine-Grid Hub */}
      <GlassPanel>
        <PanelHeaderRow>
          <SectionTitle style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <SquaresFour size={20} color="#22d3ee" weight="duotone" aria-hidden="true" />
            {isAuthenticated && !dashboard.isLoading && !dashboard.isError && dashboardModules?.length
              ? '全部实训模块'
              : '三维实验舱九宫格'}
          </SectionTitle>
          <CodeTag>3×3 3D LAB MATRIX · CLICK TO ENTER</CodeTag>
        </PanelHeaderRow>
        <SectionText>
          9 大虚拟实验室舱位全屏直达；悬停舱格触发三维透视倾斜并联动上方机库无人机视角。
        </SectionText>

        <div style={{ marginTop: 18 }}>
          <GridStage>
            <NineGridContainer>
              {LOBBY_NINE_GRID_IDS.map((bayId) => {
                const rawBay = LAB_BAY_CATALOG[bayId];
                const bay =
                  bayId === 'scenarios'
                    ? { ...rawBay, label: '综合场景舱' }
                    : rawBay;
                const moduleData = progressByKey.get(bay.id);

                return (
                  <TileClickWrapper
                    key={bay.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`进入${bay.label}`}
                    onClick={() => navigate(bay.path)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        navigate(bay.path);
                      }
                    }}
                  >
                    <NineGridTileCard
                      bay={bay}
                      onHover={() => setFocusZone(bay.focusZone)}
                      onLeave={() => setFocusZone('overview')}
                      footerSlot={
                        isAuthenticated &&
                        !dashboard.isLoading &&
                        !dashboard.isError &&
                        moduleData ? (
                          <LabProgress
                            label={`${moduleData.title}进度`}
                            value={moduleData.progress}
                          />
                        ) : null
                      }
                    />
                  </TileClickWrapper>
                );
              })}
            </NineGridContainer>
          </GridStage>
        </div>
      </GlassPanel>

      <Overview>
        <GlassPanel
          onMouseEnter={() =>
            setFocusZone(nextModule ? (moduleZoneMap[nextModule.key] ?? 'overview') : 'overview')
          }
          onMouseLeave={() => setFocusZone('overview')}
        >
          <PanelHeaderRow>
            <SectionTitle>推荐训练</SectionTitle>
            <CodeTag>MISSION BRIEFING</CodeTag>
          </PanelHeaderRow>

          {!isAuthenticated ? (
            <DarkStateAdapter>
              <EmptyState
                title="登录后查看训练进度"
                description="登录教学账号后，系统会根据当前模块进度推荐下一项训练。"
              />
            </DarkStateAdapter>
          ) : dashboard.isLoading ? (
            <DarkStateAdapter>
              <LoadingState label="正在加载推荐训练" />
            </DarkStateAdapter>
          ) : dashboard.isError ? (
            <DarkStateAdapter>
              <ErrorState
                description="暂时无法读取训练进度，请检查连接后重试。"
                onRetry={() => void dashboard.refetch()}
              />
            </DarkStateAdapter>
          ) : !nextModule ? (
            <DarkStateAdapter>
              <EmptyState
                title="暂无可用训练模块"
                description="课程模块尚未配置，请稍后刷新或联系任课教师。"
                action={<LabButton onClick={() => void dashboard.refetch()}>重新加载</LabButton>}
              />
            </DarkStateAdapter>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginTop: 18 }}>
              <div>
                <HudPill $tone={nextModule.progress > 0 ? 'cyan' : 'slate'}>
                  <Sparkle size={12} weight="fill" aria-hidden="true" />
                  {nextModule.progress > 0 ? '继续进行' : '建议开始'}
                </HudPill>
                <SectionTitle style={{ marginTop: 12, fontSize: 21 }}>{nextModule.title}</SectionTitle>
                <SectionText>{nextModule.description}</SectionText>
              </div>
              <LabProgress label={`${nextModule.title}进度`} value={nextModule.progress} />
              <div>
                <LabButton onClick={() => navigate(`/${nextModule.key}`)}>
                  {nextModule.progress > 0 ? '继续本模块' : '开始本模块'}
                  <ArrowRight size={15} weight="bold" aria-hidden="true" />
                </LabButton>
              </div>
            </div>
          )}
        </GlassPanel>

        <SideStack>
          <GlassPanel>
            <PanelHeaderRow>
              <SectionTitle style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <BookOpenText size={18} color="#22d3ee" weight="duotone" aria-hidden="true" />
                学习记录
              </SectionTitle>
              <CodeTag>LOGS</CodeTag>
            </PanelHeaderRow>
            <SectionText>
              {isAuthenticated
                ? '查看各模块成绩、最近练习结果和下一轮训练建议。'
                : '登录后可查看各模块成绩、最近练习结果和下一轮训练建议。'}
            </SectionText>
            {isAuthenticated ? (
              <LabButton
                $variant="secondary"
                style={{ marginTop: 16, width: '100%' }}
                onClick={() => navigate('/learning')}
              >
                查看学习记录
              </LabButton>
            ) : null}
          </GlassPanel>

          <GlassPanel style={{ borderColor: 'rgba(245, 158, 11, 0.28)' }}>
            <HudPill $tone="amber">
              <ShieldWarning size={13} weight="bold" aria-hidden="true" />
              训练提醒
            </HudPill>
            <SectionText>
              开始连线、装配或飞行操作前，先阅读当前模块的安全检查与完成标准。
            </SectionText>
          </GlassPanel>
        </SideStack>
      </Overview>

      {isAuthenticated && user?.role === 'student' ? (
        <GlassPanel>
          <PanelHeaderRow>
            <SectionTitle style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <ClipboardText size={19} color="#22d3ee" weight="duotone" aria-hidden="true" />
              我的教学任务
            </SectionTitle>
            <CodeTag>ASSIGNMENTS</CodeTag>
          </PanelHeaderRow>
          <SectionText>
            任务时间、收件范围和个人延期均来自服务端；正式训练记录将在后续模块接入。
          </SectionText>
          {assignments.isLoading ? (
            <DarkStateAdapter>
              <LoadingState label="正在加载教学任务" />
            </DarkStateAdapter>
          ) : null}
          {assignments.isError ? (
            <DarkStateAdapter>
              <ErrorState
                description={
                  assignments.error instanceof Error ? assignments.error.message : '暂时无法读取教学任务。'
                }
                onRetry={() => void assignments.refetch()}
              />
            </DarkStateAdapter>
          ) : null}
          {assignments.isSuccess && assignments.data.length === 0 ? (
            <DarkStateAdapter>
              <EmptyState
                title="暂无教学任务"
                description="教师发布并将你加入收件范围后，任务会出现在这里。"
              />
            </DarkStateAdapter>
          ) : null}
          {assignments.isSuccess && assignments.data.length > 0 ? (
            <ModuleGrid>
              {assignments.data.slice(0, 3).map((assignment) => (
                <PodCard key={assignment.id}>
                  <PodHeader>
                    <HudPill
                      $tone={
                        assignment.availability === 'open'
                          ? 'emerald'
                          : assignment.availability === 'closed'
                            ? 'amber'
                            : 'slate'
                      }
                    >
                      {assignmentAvailabilityLabel(assignment.availability)}
                    </HudPill>
                    <CodeTag>{assignment.moduleLabel}</CodeTag>
                  </PodHeader>
                  <PodTitle>{assignment.title}</PodTitle>
                  <PodDescription>
                    {assignment.className} · {assignment.moduleLabel} · 有效截止{' '}
                    {formatAssignmentDate(assignment.effectiveDueAt)}
                  </PodDescription>
                  <LabButton
                    $variant="secondary"
                    onClick={() => navigate(`/assignments/${assignment.id}`)}
                  >
                    查看任务详情
                  </LabButton>
                </PodCard>
              ))}
            </ModuleGrid>
          ) : null}
        </GlassPanel>
      ) : null}

      <ScenarioDeck
        onMouseEnter={() => setFocusZone('scenarios')}
        onMouseLeave={() => setFocusZone('overview')}
      >
        <div>
          <HudPill $tone="emerald">
            <GameController size={13} weight="bold" aria-hidden="true" />
            应用场景 · FIELD SIMULATOR
          </HudPill>
          <SectionTitle style={{ marginTop: 12 }}>场景模拟</SectionTitle>
          <SectionText>
            进入独立场景大厅，体验植保作业、无人机足球等应用场景；结果不计入训练进度。
          </SectionText>
        </div>
        <LabButton $variant="secondary" onClick={() => navigate('/scenarios')}>
          进入场景大厅
          <ArrowRight size={16} weight="bold" aria-hidden="true" />
        </LabButton>
      </ScenarioDeck>
    </Page>
  );
}
