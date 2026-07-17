import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  EmptyState,
  ErrorState,
  Inline,
  LoadingState,
  Stack,
  StatusBadge,
} from '@/components/ui/primitives';
import {
  FeedbackBanner,
  TrainingHeader,
  WorkPanel,
  WorkspaceLayout,
} from '@/components/workbench';
import {
  buildProbeIndex,
  getProbe,
  getScenario,
  parseFaultCourse,
  type FaultCourseContent,
  type FaultScenario,
} from '@/components/fault/model';
import {
  applyRemedy,
  createWorld,
  explainInconsistency,
  isVerified,
  measure as measureProbe,
  type FaultWorldState,
  type MeasurementResult,
} from '@/components/fault/simulation';
import { ScenarioPicker } from '@/components/fault/ScenarioPicker';
import { SystemDiagram2D } from '@/components/fault/SystemDiagram2D';
import { FaultSceneFallback } from '@/components/fault/FaultSceneFallback';
import { MultimeterPanel } from '@/components/fault/MultimeterPanel';
import {
  hintsEnabled,
  isEvidenceSufficient,
  requiredProbeThreshold,
  scoreSession,
  type TrainingMode,
} from '@/components/fault/scoring';
import { fetchModuleSnapshot } from '@/services/api';

const FaultScene3D = lazy(() =>
  import('@/components/fault/FaultScene3D').then((module) => ({ default: module.FaultScene3D }))
);

type WorkbenchView = 'diagram' | 'scene' | 'list';

interface EvidenceEntry {
  probeId: string;
  instrumentId: string;
  result: MeasurementResult;
  at: number;
}

const Page = styled(Stack)`
  gap: ${({ theme }) => theme.spacing[3]};
`;

const ToolbarRow = styled(Inline)`
  gap: ${({ theme }) => theme.spacing[2]};
  align-items: center;
`;

const MainColumn = styled(Stack)`
  gap: ${({ theme }) => theme.spacing[3]};
  min-width: 0;
`;

const StagePanel = styled(WorkPanel)`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  min-width: 0;
`;

const StageViewport = styled.div`
  height: clamp(360px, 48vh, 560px);
  min-height: 360px;
  border-radius: ${({ theme }) => theme.radii.md};
  overflow: hidden;
`;

const EvidenceStrip = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
`;

const EvidenceScroller = styled.div`
  max-height: 140px;
  overflow: auto;
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
`;

const FlowColumn = styled(Stack)`
  gap: ${({ theme }) => theme.spacing[3]};
  max-height: calc(48vh + 280px);
  overflow: auto;
  padding-right: 2px;
  min-width: 0;

  @media (max-width: 1100px) {
    max-height: none;
    overflow: visible;
  }
`;

const PanelHeading = styled.div`
  margin-bottom: ${({ theme }) => theme.spacing[2]};

  h2,
  h3 {
    margin: 0;
    font-size: 15px;
  }

  p {
    margin: ${({ theme }) => theme.spacing[1]} 0 0;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 12px;
    line-height: 1.55;
  }
`;

const SymptomList = styled.ul`
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  line-height: 1.7;
`;

const ViewTabs = styled(Inline)`
  gap: ${({ theme }) => theme.spacing[2]};
`;

const TabButton = styled.button<{ active: boolean }>`
  min-height: 36px;
  padding: 0 12px;
  border: 1px solid
    ${({ theme, active }) => (active ? theme.colors.accent : theme.colors.borderStrong)};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, active }) => (active ? theme.colors.accentSubtle : theme.colors.surface)};
  color: ${({ theme }) => theme.colors.text};
  cursor: pointer;
`;

const OptionList = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
`;

const OptionRow = styled.label<{ selected: boolean }>`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  min-height: 44px;
  padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[3]};
  border: 1px solid
    ${({ theme, selected }) => (selected ? theme.colors.accent : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, selected }) =>
    selected ? theme.colors.accentSubtle : theme.colors.surface};
  cursor: pointer;

  input {
    margin: 0;
    accent-color: ${({ theme }) => theme.colors.accent};
  }
`;

const EvidenceList = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};

  li {
    padding: ${({ theme }) => theme.spacing[2]};
    border: 1px solid ${({ theme }) => theme.colors.border};
    border-radius: ${({ theme }) => theme.radii.sm};
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 12px;
    line-height: 1.5;
    background: ${({ theme }) => theme.colors.surface};
  }
`;

const ModeToggle = styled(Inline)`
  gap: ${({ theme }) => theme.spacing[2]};
`;

const ScoreGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[2]};
  font-size: 13px;
  line-height: 1.5;
`;

const CompactWorkspace = styled(WorkspaceLayout)`
  align-items: start;

  @media (max-width: 1100px) {
    grid-template-columns: 1fr;
  }
`;

function getHint(measuredCount: number, requiredCount: number, ladder: string[]): string {
  if (ladder.length === 0) {
    if (measuredCount === 0) return '先从电源入口开始，沿供电链路由上游向下游测量。';
    if (measuredCount < requiredCount) return '继续补充关键测点证据，不要只凭单个读数下结论。';
    return '证据已基本齐全。逐项核对哪个候选原因能够同时解释全部测量结果。';
  }
  if (measuredCount <= 0) return ladder[0];
  if (measuredCount < requiredCount) {
    return ladder[Math.min(measuredCount, ladder.length - 1)];
  }
  return ladder[ladder.length - 1];
}

function createSession(course: FaultCourseContent, scenarioId: string) {
  return {
    scenarioId,
    world: createWorld(course, scenarioId),
  };
}

export default function FaultPage() {
  const { data, error, isError, isFetching, isLoading, refetch } = useQuery({
    queryKey: ['module', 'fault'],
    queryFn: () => fetchModuleSnapshot('fault'),
  });

  const course = useMemo(
    () => (data ? parseFaultCourse(data.content) : null),
    [data]
  );

  const [scenarioId, setScenarioId] = useState<string | null>(null);
  const [world, setWorld] = useState<FaultWorldState | null>(null);
  const [view, setView] = useState<WorkbenchView>('diagram');
  const [selectedProbeId, setSelectedProbeId] = useState<string | null>(null);
  const [instrumentId, setInstrumentId] = useState('dmm-vdc');
  const [hypotheses, setHypotheses] = useState<string[]>([]);
  const [evidence, setEvidence] = useState<EvidenceEntry[]>([]);
  const [selectedCauseId, setSelectedCauseId] = useState('');
  const [causeSubmitted, setCauseSubmitted] = useState(false);
  const [causeFeedback, setCauseFeedback] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<MeasurementResult | null>(null);
  const [mode, setMode] = useState<TrainingMode>('practice');
  const [hintsUsed, setHintsUsed] = useState(0);

  const scenario: FaultScenario | undefined = useMemo(() => {
    if (!course || !scenarioId) return undefined;
    return getScenario(course, scenarioId);
  }, [course, scenarioId]);

  const probeIndex = useMemo(
    () => (course ? buildProbeIndex(course) : new Map()),
    [course]
  );

  const measuredProbeIds = useMemo(
    () => [...new Set(evidence.map((item) => item.probeId))],
    [evidence]
  );

  const requiredProbes = useMemo(
    () => (scenario ? requiredProbeThreshold(scenario, mode) : []),
    [mode, scenario]
  );

  const requiredMet = useMemo(() => {
    if (!scenario) return false;
    return isEvidenceSufficient(scenario, mode, measuredProbeIds);
  }, [measuredProbeIds, mode, scenario]);

  const showHints = scenario ? hintsEnabled(scenario, mode) : true;

  const score = useMemo(() => {
    if (!course || !scenario) return null;
    return scoreSession({
      mode,
      scenario,
      passScore: course.profile.passScore,
      measuredProbeIds,
      submittedCauseId: selectedCauseId || null,
      causeSubmitted,
      appliedRemedies: world?.appliedRemedies ?? [],
      verified,
      hintsUsed,
    });
  }, [
    causeSubmitted,
    course,
    hintsUsed,
    measuredProbeIds,
    mode,
    scenario,
    selectedCauseId,
    verified,
    world?.appliedRemedies,
  ]);

  const selectedProbe = selectedProbeId && course ? getProbe(course, selectedProbeId) ?? null : null;

  useEffect(() => {
    if (!selectedProbe) return;
    if (!selectedProbe.compatibleInstrumentIds.includes(instrumentId)) {
      setInstrumentId(selectedProbe.compatibleInstrumentIds[0] ?? 'dmm-vdc');
    }
  }, [instrumentId, selectedProbe]);

  const progress = scenario
    ? Math.round((measuredProbeIds.length / Math.max(scenario.visibleProbeIds.length, 1)) * 100)
    : 0;

  const parseFailed = Boolean(data) && !course;

  const startScenario = (id: string, nextMode: TrainingMode = mode) => {
    if (!course) return;
    const session = createSession(course, id);
    setScenarioId(id);
    setWorld(session.world);
    setView('diagram');
    setSelectedProbeId(null);
    setInstrumentId('dmm-vdc');
    setHypotheses([]);
    setEvidence([]);
    setLastResult(null);
    setSelectedCauseId('');
    setCauseSubmitted(false);
    setCauseFeedback(null);
    setVerified(false);
    setVerifyFeedback(null);
    setMode(nextMode);
    setHintsUsed(0);
  };

  const resetCase = () => {
    if (!course || !scenarioId) return;
    startScenario(scenarioId, mode);
  };

  const switchMode = (nextMode: TrainingMode) => {
    if (nextMode === mode) return;
    if (scenarioId) {
      startScenario(scenarioId, nextMode);
      return;
    }
    setMode(nextMode);
    setHintsUsed(0);
  };

  const backToLibrary = () => {
    setScenarioId(null);
    setWorld(null);
    setEvidence([]);
    setCauseSubmitted(false);
    setVerified(false);
    setCauseFeedback(null);
    setVerifyFeedback(null);
    setHintsUsed(0);
  };

  const handleSelectProbe = (probeId: string) => {
    setSelectedProbeId(probeId);
    setLastResult(null);
    if (!course) return;
    const probe = getProbe(course, probeId);
    if (probe && !probe.compatibleInstrumentIds.includes(instrumentId)) {
      setInstrumentId(probe.compatibleInstrumentIds[0] ?? 'dmm-vdc');
    }
  };

  const handleMeasure = () => {
    if (!course || !world || !selectedProbeId || !scenario) return;
    const result = measureProbe(world, course, selectedProbeId, instrumentId);
    setLastResult(result);
    // Only successful measurements count as evidence for root-cause gating.
    if (result.ok) {
      setEvidence((current) => [
        ...current.filter((item) => item.probeId !== selectedProbeId),
        { probeId: selectedProbeId, instrumentId, result, at: Date.now() },
      ]);
    }
    setVerified(false);
    setVerifyFeedback(null);
  };

  const handleSubmitCause = () => {
    if (!course || !world || !scenario || !selectedCauseId || !requiredMet) return;
    setCauseSubmitted(true);
    setCauseFeedback(explainInconsistency(world, course, scenario, selectedCauseId));
    setVerified(false);
  };

  const handleRemedy = (remedyId: string) => {
    if (!course || !world || !causeSubmitted) return;
    const next = applyRemedy(world, course, remedyId);
    setWorld(next);
    setVerified(false);
    setVerifyFeedback(null);
    setLastResult(null);
    // Refresh measured texts for already measured probes under new world
    setEvidence((current) =>
      current.map((entry) => ({
        ...entry,
        result: measureProbe(next, course, entry.probeId, entry.instrumentId),
      }))
    );
  };

  const handleVerify = () => {
    if (!course || !world || !scenario) return;
    if (world.appliedRemedies.length === 0) {
      setVerified(false);
      setVerifyFeedback('请先执行维修处置，再进行验证。');
      return;
    }
    const ok = isVerified(world, course, scenario);
    setVerified(ok);
    setVerifyFeedback(
      ok
        ? '验证通过：关键测点已恢复健康，故障已清除。'
        : '验证未通过：请确认已执行正确处置，并复测验证测点。'
    );
  };

  const toggleHypothesis = (id: string) => {
    setHypotheses((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  };

  const title = scenario
    ? `故障诊断：${scenario.title}`
    : '故障诊断：高级排故工作台';

  return (
    <Page>
      <TrainingHeader
        eyebrow="实训模块 / 故障诊断"
        title={title}
        meta={
          scenario
            ? `${scenario.summary} · ${mode === 'exam' ? '考核' : '练习'} · 观察 → 假设 → 测量 → 定位 → 修复 → 验证`
            : '选择案例 · 建立证据链 · 完成闭环验证'
        }
        status={
          <StatusBadge
            tone={
              isFetching && data
                ? 'info'
                : verified
                  ? 'success'
                  : causeSubmitted
                    ? 'warning'
                    : 'neutral'
            }
          >
            {isFetching && data
              ? '正在同步'
              : verified
                ? '验证通过'
                : scenario
                  ? `已测 ${measuredProbeIds.length}/${scenario.visibleProbeIds.length}`
                  : '选择案例'}
          </StatusBadge>
        }
        progress={
          !isLoading && !isError && !parseFailed && scenario
            ? {
                ariaLabel: '诊断进度',
                label: verified ? '当前：验证通过' : causeSubmitted ? '当前：处置验证' : '当前：证据测量',
                value: verified ? 100 : progress,
                detail: `已测 ${measuredProbeIds.length}/${scenario.visibleProbeIds.length} · ${progress}%`,
              }
            : undefined
        }
      />

      {isLoading ? <LoadingState label="正在加载故障诊断案例" /> : null}
      {isError ? (
        <ErrorState
          description={error instanceof Error ? error.message : '无法读取故障诊断案例。'}
          onRetry={() => void refetch()}
        />
      ) : null}
      {!isLoading && !isError && parseFailed ? (
        <EmptyState
          title="故障课程配置无效"
          description="服务端返回的 faultCourse 缺少关键字段或引用关系错误，请修复内容后重新加载。"
        />
      ) : null}
      {!isLoading && !isError && course && course.scenarios.length === 0 ? (
        <EmptyState title="诊断案例尚未配置" description="课程中没有可用案例。" />
      ) : null}

      {!isLoading && !isError && course && !scenarioId ? (
        <ScenarioPicker scenarios={course.scenarios} onSelect={startScenario} />
      ) : null}

      {!isLoading && !isError && course && scenario && world ? (
        <>
          <ToolbarRow wrap>
            <Button type="button" variant="secondary" onClick={backToLibrary}>
              返回案例库
            </Button>
            <Button type="button" variant="secondary" onClick={resetCase}>
              重置本案例
            </Button>
            <ModeToggle wrap aria-label="训练模式">
              <TabButton
                type="button"
                active={mode === 'practice'}
                aria-pressed={mode === 'practice'}
                onClick={() => switchMode('practice')}
              >
                练习模式
              </TabButton>
              <TabButton
                type="button"
                active={mode === 'exam'}
                aria-pressed={mode === 'exam'}
                onClick={() => switchMode('exam')}
              >
                考核模式
              </TabButton>
            </ModeToggle>
          </ToolbarRow>

          <CompactWorkspace asideWidth="340px">
            <MainColumn>
              <StagePanel>
                <Inline wrap style={{ justifyContent: 'space-between', width: '100%' }}>
                  <div>
                    <strong style={{ fontSize: 15 }}>诊断工作台</strong>
                    <div style={{ marginTop: 4, fontSize: 12, opacity: 0.72 }}>
                      主舞台选测点 · 底部万用表测量 · 右侧完成推理闭环
                    </div>
                  </div>
                  <ViewTabs wrap>
                    {(
                      [
                        ['diagram', '系统框图'],
                        ['scene', '3D 机身'],
                        ['list', '测点列表'],
                      ] as const
                    ).map(([id, label]) => (
                      <TabButton
                        key={id}
                        type="button"
                        active={view === id}
                        aria-pressed={view === id}
                        onClick={() => setView(id)}
                      >
                        {label}
                      </TabButton>
                    ))}
                  </ViewTabs>
                </Inline>

                <StageViewport>
                  {view === 'diagram' ? (
                    <SystemDiagram2D
                      course={course}
                      scenario={scenario}
                      selectedProbeId={selectedProbeId}
                      measuredProbeIds={measuredProbeIds}
                      onSelectProbe={handleSelectProbe}
                    />
                  ) : null}
                  {view === 'list' ? (
                    <div style={{ height: '100%', overflow: 'auto', padding: 8 }}>
                      <FaultSceneFallback
                        course={course}
                        scenario={scenario}
                        selectedProbeId={selectedProbeId}
                        measuredProbeIds={measuredProbeIds}
                        onSelectProbe={handleSelectProbe}
                      />
                    </div>
                  ) : null}
                  {view === 'scene' ? (
                    <Suspense fallback={<LoadingState label="正在加载 3D 场景" />}>
                      <FaultScene3D
                        course={course}
                        scenario={scenario}
                        selectedProbeId={selectedProbeId}
                        measuredProbeIds={measuredProbeIds}
                        onSelectProbe={handleSelectProbe}
                      />
                    </Suspense>
                  ) : null}
                </StageViewport>

                <MultimeterPanel
                  course={course}
                  probe={selectedProbe}
                  instrumentId={instrumentId}
                  onInstrumentChange={(id) => {
                    setInstrumentId(id);
                    setLastResult(null);
                  }}
                  onMeasure={handleMeasure}
                  lastResult={lastResult}
                />
              </StagePanel>

              <WorkPanel>
                <EvidenceStrip>
                  <PanelHeading>
                    <h2>证据本</h2>
                    <p>
                      已记录 {evidence.length} 条。提交前需覆盖关键测点 {requiredProbes.length} 个
                      {mode === 'exam' ? '（考核门槛）' : ''}。
                    </p>
                  </PanelHeading>
                  {evidence.length === 0 ? (
                    <p style={{ margin: 0, fontSize: 13, opacity: 0.75 }}>
                      尚未测量。在框图/3D/列表选择测点后，用万用表执行测量。
                    </p>
                  ) : (
                    <EvidenceScroller>
                      <EvidenceList>
                        {evidence.map((entry) => {
                          const probe = probeIndex.get(entry.probeId);
                          return (
                            <li key={`${entry.probeId}-${entry.at}`}>
                              <div>{probe?.label ?? entry.probeId}</div>
                              <div>
                                {entry.result.ok
                                  ? entry.result.valueText
                                  : entry.result.warning ?? entry.result.valueText}
                              </div>
                            </li>
                          );
                        })}
                      </EvidenceList>
                    </EvidenceScroller>
                  )}
                </EvidenceStrip>
              </WorkPanel>
            </MainColumn>

            <FlowColumn>
              <WorkPanel surface="inverse">
                <PanelHeading>
                  <h3>1. 现象</h3>
                  <p>仅现场可观察信息</p>
                </PanelHeading>
                <SymptomList>
                  {scenario.symptoms.map((symptom) => (
                    <li key={symptom}>{symptom}</li>
                  ))}
                </SymptomList>
              </WorkPanel>

              <WorkPanel>
                <PanelHeading>
                  <h3>2. 假设</h3>
                  <p>可多选，不直接判分</p>
                </PanelHeading>
                <OptionList>
                  {scenario.hypothesisOptions.map((option) => (
                    <OptionRow key={option.id} selected={hypotheses.includes(option.id)}>
                      <input
                        type="checkbox"
                        checked={hypotheses.includes(option.id)}
                        onChange={() => toggleHypothesis(option.id)}
                      />
                      <span>{option.label}</span>
                    </OptionRow>
                  ))}
                </OptionList>
              </WorkPanel>

              <WorkPanel>
                <PanelHeading>
                  <h3>3. 根因</h3>
                  <p>
                    关键测点 {requiredProbes.filter((id) => measuredProbeIds.includes(id)).length}/
                    {requiredProbes.length}
                  </p>
                </PanelHeading>
                <OptionList>
                  {scenario.causeOptions.map((cause) => (
                    <OptionRow key={cause.id} selected={selectedCauseId === cause.id}>
                      <input
                        type="radio"
                        name="fault-cause"
                        value={cause.id}
                        checked={selectedCauseId === cause.id}
                        aria-label={cause.label}
                        onChange={() => {
                          setSelectedCauseId(cause.id);
                          setCauseSubmitted(false);
                          setCauseFeedback(null);
                        }}
                      />
                      <span>{cause.label}</span>
                    </OptionRow>
                  ))}
                </OptionList>
                <Inline wrap style={{ marginTop: 12 }}>
                  <Button
                    type="button"
                    disabled={!selectedCauseId || !requiredMet}
                    onClick={handleSubmitCause}
                  >
                    提交诊断
                  </Button>
                </Inline>
              </WorkPanel>

              <WorkPanel>
                <PanelHeading>
                  <h3>4. 处置与验证</h3>
                  <p>提交根因后可维修并复测</p>
                </PanelHeading>
                <Inline wrap style={{ gap: 8 }}>
                  {scenario.allowedRemedyIds.map((remedyId) => {
                    const remedy = course.remedies.find((item) => item.id === remedyId);
                    if (!remedy) return null;
                    return (
                      <Button
                        key={remedyId}
                        type="button"
                        variant="secondary"
                        disabled={!causeSubmitted}
                        onClick={() => handleRemedy(remedyId)}
                      >
                        {remedy.label}
                      </Button>
                    );
                  })}
                </Inline>
                {world.appliedRemedies.length > 0 ? (
                  <p style={{ margin: '10px 0 0', fontSize: 12 }}>
                    已执行：{world.appliedRemedies.join('、')}
                  </p>
                ) : null}
                <div style={{ marginTop: 12 }}>
                  <Button
                    type="button"
                    disabled={!causeSubmitted || world.appliedRemedies.length === 0}
                    onClick={handleVerify}
                    aria-label="执行验证"
                  >
                    执行验证
                  </Button>
                </div>
              </WorkPanel>

              {showHints ? (
                <div>
                  <FeedbackBanner tone="info" title="推理提示">
                    {getHint(measuredProbeIds.length, requiredProbes.length, scenario.hintLadder)}
                  </FeedbackBanner>
                  <Button
                    type="button"
                    variant="secondary"
                    style={{ marginTop: 8 }}
                    aria-label="记录已查看提示"
                    onClick={() => setHintsUsed((count) => count + 1)}
                  >
                    我已阅读提示（考核将扣分）
                  </Button>
                </div>
              ) : (
                <FeedbackBanner tone="warning" title="考核模式">
                  已关闭分阶段提示。请独立完成测点取证、根因判断与验证。
                </FeedbackBanner>
              )}

              {score && (causeSubmitted || verified) ? (
                <WorkPanel>
                  <PanelHeading>
                    <h3>过程评分</h3>
                    <p>
                      通过线 {course.profile.passScore} 分 · 当前 <strong>{score.total}</strong> 分 ·{' '}
                      {score.passed ? '已通过' : '未通过'}
                    </p>
                  </PanelHeading>
                  <ScoreGrid>
                    <div>根因 {score.cause}/40</div>
                    <div>
                      测点 {score.probes}/{mode === 'exam' ? 30 : 25}
                    </div>
                    <div>处置 {score.remedy}/20</div>
                    <div>验证 {score.verify}/15</div>
                    {score.penalties > 0 ? <div>扣分 −{score.penalties}</div> : null}
                  </ScoreGrid>
                  {score.details.length > 0 ? (
                    <SymptomList style={{ marginTop: 12 }}>
                      {score.details.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </SymptomList>
                  ) : (
                    <p style={{ margin: '12px 0 0', fontSize: 13 }}>证据链完整，过程分达标。</p>
                  )}
                </WorkPanel>
              ) : null}
            </FlowColumn>
          </CompactWorkspace>

          {causeSubmitted && causeFeedback ? (
            <FeedbackBanner
              tone={scenario.correctCauseIds.includes(selectedCauseId) ? 'success' : 'danger'}
              title={
                scenario.correctCauseIds.includes(selectedCauseId) ? '诊断正确' : '诊断需要修正'
              }
            >
              {causeFeedback}
            </FeedbackBanner>
          ) : null}
          {verifyFeedback ? (
            <FeedbackBanner tone={verified ? 'success' : 'warning'} title={verified ? '验证通过' : '验证未通过'}>
              {verifyFeedback}
            </FeedbackBanner>
          ) : null}
        </>
      ) : null}
    </Page>
  );
}
