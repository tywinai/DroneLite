import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ArrowsOut, BookOpenText, Check, Compass, Cube, CubeFocus, ListBullets, TreeStructure, X } from '@phosphor-icons/react';
import { Button, EmptyState, ErrorState, IconButton, Inline, LoadingState, Panel, Stack, StatusBadge } from '@/components/ui/primitives';
import { FeedbackBanner, TrainingHeader, WorkPanel } from '@/components/workbench';
import { fetchModuleSnapshot } from '@/services/api';
import { ComponentInspector } from '@/components/structure/ComponentInspector';
import { CourseStageNav } from '@/components/structure/CourseStageNav';
import { KnowledgeCheck } from '@/components/structure/KnowledgeCheck';
import { RelationshipLab } from '@/components/structure/RelationshipLab';
import { SystemExplorer } from '@/components/structure/SystemExplorer';
import { buildTrainingResult, calculateAssessment, parseStructureCourse, sourceLabels, type AssessmentResult, type CourseMode, type StructureViewMode } from '@/components/structure/model';
import { TrainingSessionPanel } from '@/features/training/TrainingSessionPanel';
import { toStructureCheckpoint, fromStructureCheckpoint, structureStageEvent } from '@/features/training/modules/structureBridge';

const Page = styled(Stack)`
  width: 100%;
  min-width: 0;
  height: calc(100dvh - ${({ theme }) => theme.sizes.trainingTopbar});
  min-height: 640px;
  gap: 0;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    height: max(620px, calc(100dvh - 148px));
    min-height: 620px;
  }
`;
const ModeSwitch = styled.div`
  display: flex;
  align-self: center;
  gap: 2px;
  padding: 2px;
  border: 1px solid rgba(56, 189, 248, 0.24);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(14, 23, 38, 0.86);

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 100%;

    & > button { flex: 1; }
  }
`;
const HeaderActions = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 100%;
    align-items: stretch;
    flex-direction: column;

    [aria-label='训练会话'] {
      width: 100%;
    }
  }
`;
const ExploreNotice = styled.div`
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: 8px 14px;
  border-bottom: 1px solid rgba(56, 189, 248, 0.2);
  border-left: 3px solid ${({ theme }) => theme.lab.accent};
  background: rgba(9, 18, 32, 0.92);
  color: ${({ theme }) => theme.lab.text};
  font-size: 13px;
`;
const ModeButton = styled(Button)<{ $active: boolean }>`
  min-height: 28px;
  padding: 0 10px;
  border: 0;
  background: ${({ $active }) => ($active ? 'rgba(34, 211, 238, 0.22)' : 'transparent')};
  color: ${({ $active }) => ($active ? '#67e8f9' : '#94a3b8')};
  box-shadow: ${({ $active }) => ($active ? 'inset 0 0 0 1px rgba(34, 211, 238, 0.36)' : 'none')};
  font-size: 12px;

  &:hover:not(:disabled) {
    background: ${({ $active }) => ($active ? 'rgba(34, 211, 238, 0.26)' : 'rgba(148, 163, 184, 0.12)')};
    color: #f1f5f9;
  }

  svg {
    width: 15px;
    height: 15px;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: 40px;
  }
`;
const StagePanel = styled(WorkPanel)`h2, h3 { margin: 0; font-size: 18px; } p { line-height: 1.7; }`;
const ViewTabs = styled(Inline)`
  gap: 4px;
  overflow-x: auto;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 100%;

    & > button {
      flex: 1;
      min-width: max-content;
    }
  }
`;
const ViewButton = styled.button<{ $active: boolean }>`
  min-height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 10px;
  border: 1px solid ${({ theme, $active }) => $active ? theme.colors.accent : theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, $active }) => $active ? theme.colors.accent : theme.colors.surface};
  color: ${({ theme, $active }) => $active ? theme.colors.textInverse : theme.colors.text};
  font-size: 12px;
  font-weight: 650;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    border-color: ${({ theme }) => theme.colors.accent};
  }

  svg {
    width: 16px;
    height: 16px;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: 44px;
  }
`;
const Choice = styled.button<{ $active: boolean }>`min-height: 56px; padding: 10px 12px; border: 1px solid ${({ theme, $active }) => $active ? theme.colors.accent : theme.colors.border}; border-radius: ${({ theme }) => theme.radii.sm}; background: ${({ theme, $active }) => $active ? theme.colors.accentSubtle : theme.colors.surface}; color: ${({ theme }) => theme.colors.text}; text-align: left; cursor: pointer;`;
const ComponentGrid = styled.div`display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: ${({ theme }) => theme.spacing[2]};`;
const StandardCard = styled(Panel)`padding: 12px;`;
const Workbench = styled.div`
  position: relative;
  min-width: 0;
  min-height: 0;
  flex: 1;
`;
const ModelPanel = styled(WorkPanel)`
  position: relative;
  height: 100%;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0;
  border: 0;
  border-radius: 0;
`;
const ModelHeader = styled.div`
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  z-index: 6;
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: 10px ${({ theme }) => theme.spacing[3]};
  background: linear-gradient(180deg, rgba(8, 24, 35, 0.94) 0%, rgba(8, 24, 35, 0.72) 76%, transparent 100%);

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    align-items: stretch;
    flex-direction: column;
  }
`;
const ModelTitle = styled.div`
  min-width: 0;

  strong {
    display: block;
    font-size: 15px;
  }

  span {
    display: block;
    margin-top: 3px;
    color: ${({ theme }) => theme.colors.textInverse};
    font-size: 12px;
    opacity: 0.68;
  }
`;
const ModelStage = styled.div`
  position: relative;
  height: 100%;
  min-width: 0;
  min-height: 0;
  flex: 1;
  overflow: hidden;
`;
const SceneViewport = styled.div`
  height: 100%;
  min-width: 0;
  min-height: 0;

  & > div {
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
    border: 0;
    border-radius: 0;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    & > div {
      min-height: 0;
    }
  }
`;
const ToolDock = styled.div`
  position: absolute;
  right: 16px;
  bottom: 16px;
  z-index: 6;
  display: grid;
  grid-template-columns: repeat(4, 34px);
  gap: 2px;
  padding: 2px;
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.surfaceRaised};
  box-shadow: ${({ theme }) => theme.shadows.overlay};
  backdrop-filter: blur(10px);

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    position: static;
    width: 100%;
    display: flex;
    justify-content: center;
    gap: ${({ theme }) => theme.spacing[2]};
    overflow-x: auto;
    padding: 6px ${({ theme }) => theme.spacing[2]};
    border-width: 1px 0 0;
    border-radius: 0;
    box-shadow: none;
  }
`;
const ToolButton = styled.button<{ $active: boolean }>`
  width: 34px;
  min-width: 34px;
  min-height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid ${({ theme, $active }) => ($active ? theme.colors.accent : 'transparent')};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, $active }) => ($active ? theme.colors.surface : 'transparent')};
  color: ${({ theme, $active }) => ($active ? theme.colors.accent : theme.colors.textMuted)};
  cursor: pointer;

  &:hover {
    color: ${({ theme }) => theme.colors.accent};
    background: ${({ theme }) => theme.colors.surface};
  }

  svg {
    flex: 0 0 auto;
    width: 17px;
    height: 17px;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 44px;
    min-width: 44px;
    min-height: 44px;

    svg {
      width: 18px;
      height: 18px;
    }
  }
`;
const OverlayBackdrop = styled.button`
  position: fixed;
  inset: ${({ theme }) => theme.sizes.trainingTopbar} 0 0;
  z-index: ${({ theme }) => theme.zIndex.drawerBackdrop};
  border: 0;
  background: ${({ theme }) => theme.colors.overlay};
  cursor: default;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    inset: 0;
  }
`;
const OverlaySurface = styled.aside<{ $dialog: boolean }>`
  position: fixed;
  z-index: ${({ theme }) => theme.zIndex.drawer};
  display: flex;
  min-width: 0;
  flex-direction: column;
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  box-shadow: ${({ theme }) => theme.shadows.overlay};

  ${({ $dialog, theme }) => $dialog
    ? `
      top: 50%;
      left: 50%;
      width: min(460px, calc(100vw - 32px));
      max-height: calc(100dvh - 32px);
      border: 1px solid ${theme.colors.border};
      border-radius: ${theme.radii.md};
      transform: translate(-50%, -50%);
    `
    : `
      top: ${theme.sizes.trainingTopbar};
      right: 0;
      bottom: 0;
      width: min(460px, calc(100vw - ${theme.sizes.sidebarCollapsed}));
      border-left: 1px solid ${theme.colors.border};
    `}

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    ${({ $dialog, theme }) => $dialog
      ? ''
      : `
        top: auto;
        left: 0;
        width: 100%;
        max-height: min(82dvh, 720px);
        border-top: 1px solid ${theme.colors.border};
        border-left: 0;
        border-radius: ${theme.radii.md} ${theme.radii.md} 0 0;
      `}
  }
`;
const InspectorSurface = styled.aside<{ $side: 'left' | 'right' }>`
  position: absolute;
  top: 68px;
  ${({ $side }) => $side}: 14px;
  z-index: ${({ theme }) => theme.zIndex.popover};
  width: min(320px, calc(100% - 28px));
  max-height: min(460px, calc(100% - 86px));
  display: flex;
  min-width: 0;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid rgba(102, 205, 235, 0.46);
  border-radius: 8px;
  background: linear-gradient(145deg, rgba(15, 42, 59, 0.98), rgba(7, 24, 37, 0.98));
  color: ${({ theme }) => theme.colors.textInverse};
  box-shadow: 0 18px 42px rgba(2, 12, 20, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(16px);

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    top: 112px;
    right: 10px;
    left: 10px;
    width: auto;
    max-height: min(380px, calc(100% - 130px));
  }
`;
const OverlayHeader = styled.div<{ $floating?: boolean }>`
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  ${({ $floating }) => $floating ? `
    padding: 12px 14px;
    border-bottom-color: rgba(125, 219, 241, 0.18);

    button {
      color: #dff8ff;
    }

    button:hover:not(:disabled) {
      background: rgba(126, 220, 242, 0.12);
    }
  ` : ''}

  strong {
    font-size: ${({ $floating }) => $floating ? '14px' : '15px'};

    ${({ $floating }) => $floating ? `
      color: #8fe8ff;
    ` : ''}
  }
`;
const OverlayClose = styled(IconButton)<{ $compact?: boolean }>`
  width: ${({ $compact }) => $compact ? '30px' : '36px'};
  height: ${({ $compact }) => $compact ? '30px' : '36px'};
  min-height: ${({ $compact }) => $compact ? '30px' : '36px'};
`;
const OverlayBody = styled.div<{ $floating?: boolean }>`
  min-height: 0;
  overflow: auto;
  padding: ${({ theme }) => theme.spacing[4]};

  ${({ $floating }) => $floating ? `
    padding: 14px;
    scrollbar-color: rgba(104, 211, 237, 0.42) transparent;
  ` : ''}
`;
const DrawerFooter = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  border-top: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.surfaceRaised};

  & > button {
    flex: 1;
  }
`;
const DirectoryHeading = styled.div`
  margin-bottom: ${({ theme }) => theme.spacing[4]};

  h2 {
    margin: 0;
    font-size: 18px;
  }

  p {
    margin: 6px 0 0;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 13px;
    line-height: 1.6;
  }
`;
const ResultSummary = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};

  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[4]};
    margin: 0;
  }

  dt {
    color: ${({ theme }) => theme.colors.textMuted};
  }

  dd {
    margin: 0;
    text-align: right;
    font-weight: 650;
  }
`;

type OverlayView = 'task' | 'directory' | 'inspector' | 'result';

const viewOptions = [
  { id: 'assembled', label: '整机', Icon: CubeFocus },
  { id: 'exploded', label: '爆炸', Icon: ArrowsOut },
  { id: 'systems', label: '分层', Icon: TreeStructure },
] satisfies Array<{ id: StructureViewMode; label: string; Icon: typeof CubeFocus }>;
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
  const [overlayView, setOverlayView] = useState<OverlayView | null>(null);
  const [inspectorSide, setInspectorSide] = useState<'left' | 'right'>('right');
  const modelStageRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const startedAtRef = useRef<number>(Date.now());

  // Pure projection of the page's guided-course state into the server
  // `structure-assignment-v1` checkpoint. The page's own interactions are
  // untouched; the training layer only reads this snapshot.
  const getCheckpoint = useCallback(() => {
    const checkpoint = toStructureCheckpoint({ completedStageIds, assessmentAnswers });
    return {
      checkpoint,
      elapsedSeconds: Math.max(0, Math.round((Date.now() - startedAtRef.current) / 1000)),
      events: [...completedStageIds].map(structureStageEvent),
    };
  }, [completedStageIds, assessmentAnswers]);

  // On resume, load the server checkpoint back into the page's own state.
  const restoreCheckpoint = useCallback((checkpoint: unknown) => {
    const restored = fromStructureCheckpoint(checkpoint);
    setCompletedStageIds(new Set(restored.completedStageIds));
    setAssessmentAnswers(restored.assessmentAnswers);
  }, []);

  useEffect(() => {
    if (!overlayView) return;
    const previousOverflow = document.body.style.overflow;
    const modal = overlayView !== 'inspector';
    if (modal) document.body.style.overflow = 'hidden';
    const focusFrame = window.requestAnimationFrame(() => {
      if (!overlayRef.current?.contains(document.activeElement)) {
        closeButtonRef.current?.focus();
      }
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOverlayView(null);
        lastTriggerRef.current?.focus();
        return;
      }

      if (!modal || event.key !== 'Tab') return;
      const focusable = Array.from(
        overlayRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ) ?? []
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.removeEventListener('keydown', onKeyDown);
      if (modal) document.body.style.overflow = previousOverflow;
    };
  }, [overlayView]);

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
  const selectComponent = (id: string, anchor?: { x: number; y: number }) => {
    const component = course.components.find((item) => item.id === id);
    setSelectedComponentId(id);
    setVisitedComponentIds((current) => new Set(current).add(id));
    if (component) setSelectedSystemId(component.systemId);
    if (anchor) {
      const bounds = modelStageRef.current?.getBoundingClientRect();
      setInspectorSide(bounds && anchor.x > bounds.left + bounds.width / 2 ? 'left' : 'right');
    }
    setOverlayView('inspector');
  };
  const previewSystem = (id: string) => {
    setSelectedSystemId(id);
    const first = course.components.find((item) => item.systemId === id);
    if (first) setSelectedComponentId(first.id);
    setViewMode('systems');
  };
  const previewComponent = (id: string, anchor?: { x: number; y: number }) => {
    const component = course.components.find((item) => item.id === id);
    setSelectedComponentId(id);
    if (component) setSelectedSystemId(component.systemId);
    if (anchor) {
      const bounds = modelStageRef.current?.getBoundingClientRect();
      setInspectorSide(bounds && anchor.x > bounds.left + bounds.width / 2 ? 'left' : 'right');
    }
    setOverlayView('inspector');
  };
  const openOverlay = (view: OverlayView, trigger?: HTMLElement | null) => {
    lastTriggerRef.current = trigger ?? null;
    if (view === 'inspector' && trigger) {
      const bounds = trigger.getBoundingClientRect();
      const stageBounds = modelStageRef.current?.getBoundingClientRect();
      setInspectorSide(stageBounds && bounds.left + bounds.width / 2 > stageBounds.left + stageBounds.width / 2 ? 'left' : 'right');
    }
    setOverlayView((current) => current === view ? null : view);
  };
  const closeOverlay = () => {
    setOverlayView(null);
    lastTriggerRef.current?.focus();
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
        title="结构认知"
        status={query.isFetching ? <StatusBadge>同步中</StatusBadge> : null}
        actions={
          <HeaderActions>
            <ModeSwitch role="group" aria-label="课程模式">
              <ModeButton
                type="button"
                $active={mode === 'guided'}
                aria-pressed={mode === 'guided'}
                onClick={() => {
                  setMode('guided');
                  setOverlayView('task');
                }}
              >
                <BookOpenText weight="bold" aria-hidden="true" />
                引导课程
              </ModeButton>
              <ModeButton
                type="button"
                $active={mode === 'explore'}
                aria-pressed={mode === 'explore'}
                onClick={() => {
                  setMode('explore');
                  setOverlayView('directory');
                }}
              >
                <Compass weight="bold" aria-hidden="true" />
                自由探索
              </ModeButton>
            </ModeSwitch>
            <TrainingSessionPanel
              compact
              moduleKey="structure"
              getCheckpoint={getCheckpoint}
              onRestore={restoreCheckpoint}
              canSubmit={completedStageIds.has('assessment')}
            />
          </HeaderActions>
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
          onSelect={(id) => {
            setActiveStageId(id);
            setOverlayView('task');
          }}
        />
      ) : (
        <ExploreNotice>
          <strong>自由探索模式</strong>
          <span>按系统或部件浏览，不改变引导课程进度。</span>
        </ExploreNotice>
      )}

      <Workbench>
        <ModelPanel surface="inverse" aria-labelledby="structure-model-title">
          <ModelHeader>
            <ModelTitle>
              <strong id="structure-model-title">Quad X 程序化教学模型</strong>
              <span>PX4 Quad X · 机头前向 · M1–M4</span>
            </ModelTitle>
            <ViewTabs role="group" aria-label="模型视图">
              {viewOptions.map(({ id, label, Icon }) => (
                <ViewButton
                  key={id}
                  type="button"
                  $active={viewMode === id}
                  aria-label={`${label}视图`}
                  title={`${label}视图`}
                  aria-pressed={viewMode === id}
                  onClick={() => setViewMode(id)}
                >
                  <Icon weight="bold" aria-hidden="true" />
                  <span>{label}</span>
                </ViewButton>
              ))}
            </ViewTabs>
          </ModelHeader>
          <ModelStage ref={modelStageRef}>
            <SceneViewport>
              <Suspense fallback={<LoadingState label="正在加载三维教学模型" />}>
                <StructureScene3D
                  components={course.components}
                  selectedComponentId={selectedComponent.id}
                  selectedSystemId={viewMode === 'systems' ? selectedSystemId : null}
                  viewMode={viewMode}
                  onSelect={(id, anchor) => (mode === 'guided' ? selectComponent : previewComponent)(id, anchor)}
                />
              </Suspense>
            </SceneViewport>
            <ToolDock aria-label="结构工作台工具">
              {([
                ['task', '当前任务', BookOpenText],
                ['directory', '部件目录', ListBullets],
                ['inspector', '部件详情', Cube],
                ['result', '训练结果', Check],
              ] as const).map(([view, label, Icon]) => (
                <ToolButton
                  key={view}
                  type="button"
                  $active={overlayView === view}
                  aria-pressed={overlayView === view}
                  aria-controls="structure-workbench-overlay"
                  aria-expanded={overlayView === view}
                  aria-label={label}
                  title={label}
                  onClick={(event) => openOverlay(view, event.currentTarget)}
                >
                  <Icon weight="bold" aria-hidden="true" />
                </ToolButton>
              ))}
            </ToolDock>
            {overlayView === 'inspector' ? (
              <InspectorSurface
                ref={overlayRef}
                id="structure-workbench-overlay"
                $side={inspectorSide}
                role="dialog"
                aria-labelledby="structure-overlay-title"
              >
                <OverlayHeader $floating>
                  <strong id="structure-overlay-title">{selectedComponent.name}</strong>
                  <OverlayClose
                    ref={closeButtonRef}
                    $compact
                    type="button"
                    variant="ghost"
                    aria-label="关闭工作台面板"
                    title="关闭"
                    onClick={closeOverlay}
                  >
                    <X weight="bold" aria-hidden="true" />
                  </OverlayClose>
                </OverlayHeader>
                <OverlayBody $floating>
                  <ComponentInspector component={selectedComponent} system={selectedSystem} />
                </OverlayBody>
              </InspectorSurface>
            ) : null}
          </ModelStage>
        </ModelPanel>
      </Workbench>

      {overlayView && overlayView !== 'inspector' ? (
        <>
          <OverlayBackdrop type="button" aria-label="关闭面板遮罩" onClick={closeOverlay} />
          <OverlaySurface
            ref={overlayRef}
            id="structure-workbench-overlay"
            $dialog={overlayView === 'result'}
            role="dialog"
            aria-modal="true"
            aria-labelledby="structure-overlay-title"
          >
            <OverlayHeader>
              <strong id="structure-overlay-title">
                {overlayView === 'task'
                  ? (mode === 'guided' ? `当前任务 · ${activeStage.shortTitle}` : '自由探索')
                  : overlayView === 'directory'
                    ? '部件目录'
                    : '本次训练结果'}
              </strong>
              <OverlayClose
                ref={closeButtonRef}
                type="button"
                variant="ghost"
                aria-label="关闭工作台面板"
                title="关闭"
                onClick={closeOverlay}
              >
                <X weight="bold" aria-hidden="true" />
              </OverlayClose>
            </OverlayHeader>
            <OverlayBody>
              {overlayView === 'task' ? stageContent() : null}
              {overlayView === 'directory' ? (
                <div>
                  <DirectoryHeading>
                    <h2>系统与部件</h2>
                    <p>Quad X 参考部件按结构、动力、供电、飞控与通信系统组织。</p>
                  </DirectoryHeading>
                  <SystemExplorer
                    systems={course.systems}
                    selectedId={selectedSystemId}
                    visitedIds={mode === 'guided' ? visitedSystemIds : new Set()}
                    onSelect={mode === 'guided' ? selectSystem : previewSystem}
                  />
                  <ComponentGrid style={{ marginTop: 16 }}>
                    {course.components
                      .filter((item) => !selectedSystemId || item.systemId === selectedSystemId)
                      .map((item) => (
                        <Choice
                          key={item.id}
                          type="button"
                          $active={item.id === selectedComponent.id}
                          onClick={(event) => {
                            const anchor = { x: event.clientX, y: event.clientY };
                            (mode === 'guided' ? selectComponent : previewComponent)(item.id, anchor);
                          }}
                        >
                          <strong>{item.name}</strong>
                          <div style={{ marginTop: 5, fontSize: 12 }}>{item.location}</div>
                        </Choice>
                      ))}
                  </ComponentGrid>
                </div>
              ) : null}
              {overlayView === 'result' ? (
                <ResultSummary>
                  <StatusBadge tone={assessmentResult?.passed ? 'success' : 'info'}>
                    {assessmentResult ? `认知检查 ${assessmentResult.score}%` : '训练进行中'}
                  </StatusBadge>
                  <dl>
                    <dt>课程版本</dt>
                    <dd>{trainingResult.courseVersion}</dd>
                    <dt>完成阶段</dt>
                    <dd>{completedStageIds.size}/{course.stages.length}</dd>
                    <dt>完成任务</dt>
                    <dd>{trainingResult.completedScenarioIds.length}/{course.scenarios.length}</dd>
                  </dl>
                  <p style={{ margin: 0, color: 'inherit', lineHeight: 1.65 }}>
                    结果仅用于当前训练，尚未保存到学习档案。
                  </p>
                </ResultSummary>
              ) : null}
            </OverlayBody>
            {overlayView === 'task' && mode === 'guided' && activeStage.id !== 'assessment' ? (
              <DrawerFooter>
                <Button type="button" disabled={!canCompleteStage} onClick={completeStage}>
                  完成本阶段并继续
                </Button>
              </DrawerFooter>
            ) : null}
          </OverlaySurface>
        </>
      ) : null}
    </Page>
  );
}
