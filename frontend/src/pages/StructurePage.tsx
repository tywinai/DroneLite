import { lazy, Suspense, useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Button, EmptyState, ErrorState, Inline, LoadingState, Panel, Stack, StatusBadge } from '@/components/ui/primitives';
import { FeedbackBanner, TrainingHeader, WorkPanel } from '@/components/workbench';
import { fetchModuleSnapshot } from '@/services/api';
import { ComponentInspector } from '@/components/structure/ComponentInspector';
import { CourseStageNav } from '@/components/structure/CourseStageNav';
import { KnowledgeCheck } from '@/components/structure/KnowledgeCheck';
import { RelationshipLab } from '@/components/structure/RelationshipLab';
import { SystemExplorer } from '@/components/structure/SystemExplorer';
import { buildTrainingResult, calculateAssessment, parseStructureCourse, sourceLabels, type AssessmentResult, type CourseMode, type StructureViewMode } from '@/components/structure/model';

const Page = styled(Stack)`width: 100%; min-width: 0; gap: ${({ theme }) => theme.spacing[3]};`;
const ModeSwitch = styled.div`
  display: flex;
  align-self: center;
  gap: ${({ theme }) => theme.spacing[2]};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 100%;

    & > button { flex: 1; }
  }
`;
const ExploreNotice = styled.div`
  min-height: 48px;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: 8px 12px;
  border-left: 3px solid ${({ theme }) => theme.colors.accent};
  background: ${({ theme }) => theme.colors.accentSubtle};
  color: ${({ theme }) => theme.colors.text};
  font-size: 13px;
`;
const ModeButton = styled(Button)<{ $active: boolean }>`border-color: ${({ theme, $active }) => $active ? theme.colors.accent : theme.colors.borderStrong}; background: ${({ theme, $active }) => $active ? theme.colors.accentSubtle : theme.colors.surface}; color: ${({ theme }) => theme.colors.text};`;
const Layout = styled.div`width: 100%; min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(300px, 350px); gap: ${({ theme }) => theme.spacing[4]}; align-items: start; & > * { min-width: 0; } @media (max-width: 1050px) { grid-template-columns: minmax(0, 1fr); }`;
const StagePanel = styled(WorkPanel)`h2, h3 { margin: 0; font-size: 18px; } p { line-height: 1.7; }`;
const ViewTabs = styled(Inline)`overflow-x: auto; padding-bottom: 2px;`;
const Choice = styled.button<{ $active: boolean }>`min-height: 56px; padding: 10px 12px; border: 1px solid ${({ theme, $active }) => $active ? theme.colors.accent : theme.colors.border}; border-radius: ${({ theme }) => theme.radii.sm}; background: ${({ theme, $active }) => $active ? theme.colors.accentSubtle : theme.colors.surface}; color: ${({ theme }) => theme.colors.text}; text-align: left; cursor: pointer;`;
const ComponentGrid = styled.div`display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: ${({ theme }) => theme.spacing[2]};`;
const StandardCard = styled(Panel)`padding: 12px;`;

const viewLabels: Record<StructureViewMode, string> = { assembled: '整机视图', exploded: '爆炸视图', systems: '系统分层' };
const StructureScene3D = lazy(() => import('@/components/structure/StructureScene3D').then((module) => ({ default: module.StructureScene3D })));

export default function StructurePage() {
  const navigate = useNavigate();
  const query = useQuery({ queryKey: ['module', 'structure'], queryFn: () => fetchModuleSnapshot('structure') });
  const course = useMemo(() => parseStructureCourse(query.data?.content), [query.data?.content]);
  const [mode, setMode] = useState<CourseMode>('guided');
  const [activeStageId, setActiveStageId] = useState('intro');
  const [maxUnlockedIndex, setMaxUnlockedIndex] = useState(0);
  const [completedStageIds, setCompletedStageIds] = useState<Set<string>>(new Set());
  const [selectedSystemId, setSelectedSystemId] = useState<string | null>(null);
  const [selectedComponentId, setSelectedComponentId] = useState('frame');
  const [visitedSystemIds, setVisitedSystemIds] = useState<Set<string>>(new Set());
  const [visitedComponentIds, setVisitedComponentIds] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<StructureViewMode>('assembled');
  const [orientationAnswer, setOrientationAnswer] = useState('');
  const [completedScenarioIds, setCompletedScenarioIds] = useState<Set<string>>(new Set());
  const [assessmentAnswers, setAssessmentAnswers] = useState<Record<string, string>>({});
  const [assessmentResult, setAssessmentResult] = useState<AssessmentResult | null>(null);

  if (query.isLoading) return <LoadingState label="正在加载结构认知课程" />;
  if (query.isError) return <ErrorState description={query.error instanceof Error ? query.error.message : '无法读取结构认知课程。'} onRetry={() => void query.refetch()} />;
  if (!course) return <EmptyState title="结构课程配置不完整" description="当前数据缺少课程阶段、系统、部件或检查题目，请联系任课教师。" action={<Button onClick={() => void query.refetch()}>重新加载</Button>} />;

  const activeStageIndex = Math.max(0, course.stages.findIndex((stage) => stage.id === activeStageId));
  const activeStage = course.stages[activeStageIndex];
  const selectedComponent = course.components.find((item) => item.id === selectedComponentId) ?? course.components[0];
  const selectedSystem = course.systems.find((item) => item.id === selectedComponent.systemId);
  const progress = Math.round((completedStageIds.size / course.stages.length) * 100);
  const componentSystemCoverage = new Set(course.components.filter((item) => visitedComponentIds.has(item.id)).map((item) => item.systemId)).size;

  const selectSystem = (id: string) => {
    setSelectedSystemId(id);
    setVisitedSystemIds((current) => new Set(current).add(id));
    const first = course.components.find((item) => item.systemId === id);
    if (first) setSelectedComponentId(first.id);
    setViewMode('systems');
  };
  const selectComponent = (id: string) => {
    const component = course.components.find((item) => item.id === id);
    setSelectedComponentId(id);
    setVisitedComponentIds((current) => new Set(current).add(id));
    if (component) setSelectedSystemId(component.systemId);
  };
  const previewSystem = (id: string) => {
    setSelectedSystemId(id);
    const first = course.components.find((item) => item.systemId === id);
    if (first) setSelectedComponentId(first.id);
    setViewMode('systems');
  };
  const previewComponent = (id: string) => {
    const component = course.components.find((item) => item.id === id);
    setSelectedComponentId(id);
    if (component) setSelectedSystemId(component.systemId);
  };
  const canCompleteStage = activeStage.id === 'intro' ||
    (activeStage.id === 'orientation' && orientationAnswer === 'front-arrow') ||
    (activeStage.id === 'systems' && visitedSystemIds.size === course.systems.length) ||
    (activeStage.id === 'components' && componentSystemCoverage === course.systems.length) ||
    (activeStage.id === 'relationships' && completedScenarioIds.size === course.scenarios.length) ||
    (activeStage.id === 'assessment' && Boolean(assessmentResult));
  const completeStage = () => {
    if (!canCompleteStage) return;
    setCompletedStageIds((current) => new Set(current).add(activeStage.id));
    const next = Math.min(activeStageIndex + 1, course.stages.length - 1);
    setMaxUnlockedIndex((current) => Math.max(current, next));
    setActiveStageId(course.stages[next].id);
  };

  const trainingResult = buildTrainingResult(course, Array.from(completedStageIds), Array.from(completedScenarioIds), assessmentResult);

  const stageContent = () => {
    if (mode === 'explore') return <StagePanel><h2>自由探索</h2><p>按系统或部件浏览同一套标准课程数据。自由探索不会自动完成课程阶段。</p><SystemExplorer systems={course.systems} selectedId={selectedSystemId} visitedIds={new Set()} onSelect={previewSystem} /><ComponentGrid style={{ marginTop: 16 }}>{course.components.filter((item) => !selectedSystemId || item.systemId === selectedSystemId).map((item) => <Choice key={item.id} type="button" $active={item.id === selectedComponent.id} onClick={() => previewComponent(item.id)}><strong>{item.name}</strong><div style={{ marginTop: 5, fontSize: 12 }}>{item.location}</div></Choice>)}</ComponentGrid></StagePanel>;
    if (activeStage.id === 'intro') return <StagePanel><h2>{activeStage.title}</h2><p>{activeStage.instruction}</p><FeedbackBanner tone="warning" title="安全边界">桌面进行电机方向或输出检查时默认拆除桨叶；不要用手压住带桨机体进行通电测试。</FeedbackBanner><h3 style={{ marginTop: 18 }}>标准来源口径</h3><Stack gap={2} style={{ marginTop: 10 }}>{course.standards.map((standard) => <StandardCard key={standard.id} surface="subtle"><StatusBadge>{sourceLabels[standard.sourceType]}</StatusBadge><strong style={{ marginLeft: 8 }}>{standard.label}</strong><div style={{ marginTop: 6, fontSize: 13 }}>{standard.detail}</div></StandardCard>)}</Stack></StagePanel>;
    if (activeStage.id === 'orientation') return <StagePanel><h2>{activeStage.title}</h2><p>先确定机头和机体系，再识别位置；电机编号、实际旋转方向和桨型是三个需要分别核对的概念。</p><Stack gap={2}>{[{ id: 'front-arrow', label: '以飞控/机体机头箭头作为前向基准' }, { id: 'battery', label: '以电池线束朝向作为前向基准' }, { id: 'random', label: '无需基准，按观察者方向编号' }].map((option) => <Choice key={option.id} type="button" $active={orientationAnswer === option.id} onClick={() => setOrientationAnswer(option.id)}>{option.label}</Choice>)}</Stack>{orientationAnswer ? <div style={{ marginTop: 14 }}><FeedbackBanner tone={orientationAnswer === 'front-arrow' ? 'success' : 'danger'} title={orientationAnswer === 'front-arrow' ? '方位基准正确' : '需要修正'}>{orientationAnswer === 'front-arrow' ? '当前 PX4 参考：前右 M1、后左 M2、前左 M3、后右 M4。换用其他平台时必须查阅对应机架映射。' : '观察者位置和线束朝向都不是稳定的机体系基准。'}</FeedbackBanner></div> : null}</StagePanel>;
    if (activeStage.id === 'systems') return <StagePanel><h2>{activeStage.title}</h2><p>需要查看全部 {course.systems.length} 个系统。已查看 {visitedSystemIds.size}/{course.systems.length}。</p><SystemExplorer systems={course.systems} selectedId={selectedSystemId} visitedIds={visitedSystemIds} onSelect={selectSystem} />{selectedSystemId ? (() => { const system = course.systems.find((item) => item.id === selectedSystemId)!; return <Panel surface="subtle" style={{ marginTop: 14, padding: 14 }}><strong>{system.name}</strong><p>输入：{system.input}</p><p>输出：{system.output}</p></Panel>; })() : null}</StagePanel>;
    if (activeStage.id === 'components') return <StagePanel><h2>{activeStage.title}</h2><p>每个系统至少探究一个部件。当前覆盖 {componentSystemCoverage}/{course.systems.length} 个系统。</p><ComponentGrid>{course.components.map((item) => <Choice key={item.id} type="button" $active={item.id === selectedComponent.id} onClick={() => selectComponent(item.id)}><strong>{item.name}</strong><div style={{ marginTop: 5, fontSize: 12 }}>{course.systems.find((system) => system.id === item.systemId)?.name} · {visitedComponentIds.has(item.id) ? '已查看' : '待查看'}</div></Choice>)}</ComponentGrid></StagePanel>;
    if (activeStage.id === 'relationships') return <StagePanel><h2>{activeStage.title}</h2><p>完成全部 {course.scenarios.length} 个验证任务。已通过 {completedScenarioIds.size}/{course.scenarios.length}。</p><RelationshipLab tasks={course.scenarios} completedIds={completedScenarioIds} onComplete={(id) => setCompletedScenarioIds((current) => new Set(current).add(id))} /><h3 style={{ marginTop: 18 }}>系统链路</h3><Stack gap={2} style={{ marginTop: 10 }}>{course.relationships.map((relationship) => <Panel key={relationship.id} surface="subtle" style={{ padding: 12 }}><strong>{relationship.title}</strong><div style={{ marginTop: 6 }}>{relationship.nodeIds.map((id) => course.components.find((item) => item.id === id)?.name).join(' → ')}</div><div style={{ marginTop: 6, fontSize: 13 }}>{relationship.explanation}</div></Panel>)}</Stack></StagePanel>;
    return <StagePanel><h2>{activeStage.title}</h2><p>{activeStage.instruction}</p><KnowledgeCheck questions={course.assessment} stages={course.stages} answers={assessmentAnswers} result={assessmentResult} onAnswer={(id, optionId) => setAssessmentAnswers((current) => ({ ...current, [id]: optionId }))} onSubmit={() => { const result = calculateAssessment(course.assessment, assessmentAnswers, course.profile.passScore); setAssessmentResult(result); setCompletedStageIds((current) => new Set(current).add('assessment')); }} onRetry={() => { setAssessmentAnswers({}); setAssessmentResult(null); }} />{assessmentResult ? <Inline wrap style={{ marginTop: 16 }}><Button onClick={() => navigate('/circuit')}>进入电路连接</Button><Button variant="secondary" onClick={() => { setMode('guided'); setActiveStageId(assessmentResult.reviewStageIds[0] ?? 'components'); }}>复习薄弱阶段</Button></Inline> : null}</StagePanel>;
  };

  return (
    <Page>
      <TrainingHeader
        eyebrow="实训模块 / 结构认知"
        title="从整机构型到系统协同"
        meta={<>通用 Quad X · PX4 教学参考 · {course.profile.estimatedMinutes} 分钟</>}
        status={query.isFetching ? <StatusBadge>同步中</StatusBadge> : null}
        actions={
          <ModeSwitch role="group" aria-label="课程模式">
            <ModeButton
              type="button"
              $active={mode === 'guided'}
              aria-pressed={mode === 'guided'}
              onClick={() => setMode('guided')}
            >
              引导课程
            </ModeButton>
            <ModeButton
              type="button"
              $active={mode === 'explore'}
              aria-pressed={mode === 'explore'}
              onClick={() => setMode('explore')}
            >
              自由探索
            </ModeButton>
          </ModeSwitch>
        }
        progress={{
          ariaLabel: '课程完成进度',
          label: mode === 'guided' ? `当前：${activeStage.shortTitle}` : '当前：自由探索模式',
          value: progress,
          detail: assessmentResult
            ? `本次检查 ${assessmentResult.score}%`
            : `${completedStageIds.size}/${course.stages.length} 阶段 · ${progress}%`,
        }}
      />

      {mode === 'guided' ? (
        <CourseStageNav
          stages={course.stages}
          activeId={activeStage.id}
          completedIds={completedStageIds}
          maxUnlockedIndex={maxUnlockedIndex}
          onSelect={setActiveStageId}
        />
      ) : (
        <ExploreNotice>
          <strong>自由探索模式</strong>
          <span>按系统或部件浏览，不改变引导课程进度。</span>
        </ExploreNotice>
      )}

      <Layout>
        <Stack gap={4}>
          <WorkPanel surface="inverse">
            <Inline wrap style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <div>
                <strong>Quad X 程序化教学模型</strong>
                <div style={{ marginTop: 4, fontSize: 12 }}>点击模型或右侧目录选择部件</div>
              </div>
              <ViewTabs>
                {(Object.keys(viewLabels) as StructureViewMode[]).map((view) => (
                  <Button
                    key={view}
                    type="button"
                    variant={viewMode === view ? 'primary' : 'secondary'}
                    onClick={() => setViewMode(view)}
                  >
                    {viewLabels[view]}
                  </Button>
                ))}
              </ViewTabs>
            </Inline>
            <Suspense fallback={<LoadingState label="正在加载三维教学模型" />}>
              <StructureScene3D
                components={course.components}
                selectedComponentId={selectedComponent.id}
                selectedSystemId={viewMode === 'systems' ? selectedSystemId : null}
                viewMode={viewMode}
                onSelect={mode === 'guided' ? selectComponent : previewComponent}
              />
            </Suspense>
          </WorkPanel>
          {stageContent()}
          {mode === 'guided' && activeStage.id !== 'assessment' ? (
            <Button type="button" disabled={!canCompleteStage} onClick={completeStage}>
              完成本阶段并继续
            </Button>
          ) : null}
        </Stack>
        <aside>
          <ComponentInspector component={selectedComponent} system={selectedSystem} />
          <Panel surface="subtle" style={{ marginTop: 14, padding: 14 }}>
            <strong>本次训练结果</strong>
            <div style={{ marginTop: 7, fontSize: 13 }}>课程版本：{trainingResult.courseVersion}</div>
            <div style={{ marginTop: 4, fontSize: 13 }}>已完成任务：{trainingResult.completedScenarioIds.length}</div>
            <div style={{ marginTop: 4, fontSize: 13 }}>结果仅用于当前训练，尚未保存到学习档案。</div>
          </Panel>
        </aside>
      </Layout>
    </Page>
  );
}
