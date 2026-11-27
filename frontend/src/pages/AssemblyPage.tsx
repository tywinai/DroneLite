import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import { ArrowClockwise, BookOpenText, ListBullets, Package, X } from '@phosphor-icons/react';
import {
  Button,
  ErrorState,
  IconButton,
  Inline,
  LoadingState,
  Stack,
  StatusBadge,
} from '@/components/ui/primitives';
import { FeedbackBanner, TrainingHeader } from '@/components/workbench';
import { AssemblyScene3D } from '@/components/assembly/AssemblyScene3D';
import {
  getNextPendingSlotId,
  getSceneByStepId,
  getStepTargetCount,
  isStepTargetComplete,
  resolveAssemblyCourse,
  stepSlotGroups,
  type AssemblyPartDefinition,
} from '@/components/assembly/model';
import { fetchModuleSnapshot } from '@/services/api';
import { TrainingSessionPanel } from '@/features/training/TrainingSessionPanel';
import { toAssemblyCheckpoint, fromAssemblyCheckpoint } from '@/features/training/modules/assemblyBridge';

type Feedback = {
  tone: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  message: string;
};

type DrawerView = 'steps' | 'logs';
type OverlayView = DrawerView | 'result';

const Page = styled.div`
  min-width: 0;
  height: calc(100dvh - ${({ theme }) => theme.sizes.trainingTopbar});
  min-height: 620px;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    height: max(580px, calc(100dvh - 148px));
    min-height: 580px;
  }
`;

const WorkbenchStage = styled.section`
  position: relative;
  height: 100%;
  min-width: 0;
  overflow: hidden;
  border-radius: 0;
  background: ${({ theme }) => theme.lab.canvas};
`;

const StageHud = styled.div`
  position: absolute;
  z-index: 6;
  top: 12px;
  left: 12px;
  display: flex;
  max-width: min(620px, calc(100% - 76px));
  min-height: 48px;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: 6px 8px 6px 12px;
  border: 1px solid rgba(56, 189, 248, 0.24);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(9, 16, 28, 0.86);
  color: ${({ theme }) => theme.lab.text};
  box-shadow: 0 10px 28px rgba(2, 6, 14, 0.36);
  backdrop-filter: blur(14px);

  & > div:first-of-type {
    min-width: 0;
    flex: 1;
  }

  h2 {
    overflow: hidden;
    font-size: 14px;
    line-height: 1.25;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    display: block;
    overflow: hidden;
    margin-top: 3px;
    color: rgba(243, 247, 249, 0.7);
    font-size: 11px;
    line-height: 1.35;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @media (max-width: 720px) {
    max-width: calc(100% - 76px);
  }
`;

const CompactButton = styled(Button)`
  min-height: 34px;
  padding: 0 ${({ theme }) => theme.spacing[3]};
  font-size: 12px;
  white-space: nowrap;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: 42px;
    padding: 0 ${({ theme }) => theme.spacing[2]};
  }
`;

const StageStatus = styled(StatusBadge)`
  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    display: none;
  }
`;

const ToolDock = styled.div`
  position: absolute;
  z-index: 7;
  top: 12px;
  right: 12px;
  display: grid;
  gap: 3px;
  padding: 3px;
  border: 1px solid rgba(222, 236, 244, 0.2);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(8, 24, 35, 0.84);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
  backdrop-filter: blur(10px);
`;

const ToolButton = styled(IconButton)<{ $active?: boolean }>`
  width: 36px;
  height: 36px;
  min-height: 36px;
  border-color: ${({ theme, $active }) => ($active ? theme.colors.accent : 'transparent')};
  background: ${({ $active }) => ($active ? 'rgba(243, 247, 249, 0.14)' : 'transparent')};
  color: ${({ theme, $active }) =>
    $active ? theme.colors.textInverse : 'rgba(243, 247, 249, 0.72)'};

  &:hover:not(:disabled) {
    background: rgba(243, 247, 249, 0.12);
    color: ${({ theme }) => theme.colors.textInverse};
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 42px;
    height: 42px;
    min-height: 42px;
  }
`;

const FeedbackCard = styled.div`
  position: absolute;
  z-index: 6;
  bottom: 126px;
  left: 12px;
  width: min(520px, calc(100% - 120px));
  padding: ${({ theme }) => theme.spacing[3]};
  border: 1px solid rgba(222, 236, 244, 0.2);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(8, 24, 35, 0.88);
  color: ${({ theme }) => theme.colors.textInverse};
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
  font-size: 12px;
  line-height: 1.45;
  backdrop-filter: blur(10px);

  & > div {
    margin-top: 6px;
    color: rgba(243, 247, 249, 0.72);
  }

  @media (max-width: 720px) {
    width: calc(100% - 24px);
    bottom: 132px;
  }
`;

const EquipmentBar = styled.aside`
  position: absolute;
  right: 12px;
  bottom: 12px;
  left: 12px;
  z-index: 7;
  display: grid;
  min-width: 0;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: stretch;
  gap: 6px;
  padding: 6px;
  border: 1px solid rgba(222, 236, 244, 0.22);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(8, 24, 35, 0.9);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.28);
  backdrop-filter: blur(12px);
`;

const EquipmentLabel = styled.div`
  display: grid;
  width: 52px;
  place-items: center;
  align-content: center;
  gap: 3px;
  border-right: 1px solid rgba(222, 236, 244, 0.16);
  color: rgba(243, 247, 249, 0.72);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;

  svg {
    width: 18px;
    height: 18px;
    color: ${({ theme }) => theme.colors.accent};
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 40px;
  }
`;

const EquipmentRail = styled.ul`
  display: flex;
  min-width: 0;
  gap: 6px;
  margin: 0;
  overflow-x: auto;
  overflow-y: hidden;
  padding: 0 0 3px;
  list-style: none;
  overscroll-behavior-x: contain;
  scroll-padding-inline: 2px;
  scroll-snap-type: x proximity;
  scrollbar-color: rgba(243, 247, 249, 0.34) transparent;
  scrollbar-width: thin;

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.focusRing};
    outline-offset: 2px;
  }

  &::-webkit-scrollbar {
    height: 5px;
  }

  &::-webkit-scrollbar-thumb {
    border-radius: 999px;
    background: rgba(243, 247, 249, 0.34);
  }
`;

const EquipmentSlot = styled.li`
  flex: 0 0 158px;
  min-width: 0;
  scroll-snap-align: start;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    flex-basis: 148px;
  }
`;

const PartCard = styled.button<{
  placed?: boolean;
  selected?: boolean;
  partial?: boolean;
  recommended?: boolean;
}>`
  width: 100%;
  min-width: 0;
  height: 82px;
  padding: 7px 8px;
  border: 1px solid
    ${({ theme, placed, selected, partial, recommended }) =>
      placed
        ? theme.colors.success
        : selected
          ? theme.colors.accent
          : recommended
            ? theme.colors.warning
            : partial
              ? theme.colors.warning
              : 'rgba(222, 236, 244, 0.2)'};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, placed, selected, partial, recommended }) =>
    placed
      ? `color-mix(in srgb, ${theme.colors.success} 20%, rgba(8, 24, 35, 0.94))`
      : selected
        ? `color-mix(in srgb, ${theme.colors.accent} 20%, rgba(8, 24, 35, 0.94))`
        : recommended
          ? `color-mix(in srgb, ${theme.colors.warning} 20%, rgba(8, 24, 35, 0.94))`
          : partial
            ? `color-mix(in srgb, ${theme.colors.warning} 20%, rgba(8, 24, 35, 0.94))`
            : 'rgba(243, 247, 249, 0.08)'};
  color: ${({ theme }) => theme.colors.textInverse};
  opacity: ${({ placed }) => (placed ? 0.68 : 1)};
  cursor: ${({ placed }) => (placed ? 'not-allowed' : 'pointer')};
  text-align: left;
  user-select: none;
  transition:
    background-color ${({ theme }) => theme.transitions.fast},
    border-color ${({ theme }) => theme.transitions.fast},
    transform ${({ theme }) => theme.transitions.fast};

  &:hover:not(:disabled) {
    border-color: ${({ theme }) => theme.colors.accent};
    background: rgba(243, 247, 249, 0.14);
    transform: translateY(-1px);
  }
`;

const PartTopline = styled.span`
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
`;

const PartCode = styled.span`
  display: inline-flex;
  min-height: 20px;
  align-items: center;
  padding: 1px 6px;
  border-radius: ${({ theme }) => theme.radii.xs};
  background: rgba(243, 247, 249, 0.1);
  color: rgba(243, 247, 249, 0.72);
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 10px;
  font-weight: 700;
`;

const PartState = styled.span`
  overflow: hidden;
  color: rgba(243, 247, 249, 0.68);
  font-size: 9px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const PartName = styled.strong`
  display: block;
  overflow: hidden;
  margin-top: 5px;
  font-size: 12px;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const PartMeta = styled.span`
  display: block;
  overflow: hidden;
  margin-top: 4px;
  color: rgba(243, 247, 249, 0.58);
  font-size: 10px;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const SectionTitle = styled.h2`
  margin: 0;
  font-size: 18px;
`;
const SectionText = styled.p`
  margin: ${({ theme }) => theme.spacing[1]} 0 0;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;
  line-height: 1.6;
`;

const StepList = styled.ol`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  margin: 0;
  padding: 0;
  list-style: none;
`;

const StepCard = styled.li<{ active: boolean; complete: boolean }>`
  padding: ${({ theme }) => theme.spacing[3]};
  border: 1px solid
    ${({ theme, active, complete }) =>
      complete ? theme.colors.success : active ? theme.colors.accent : theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, active, complete }) =>
    complete
      ? theme.colors.successSubtle
      : active
        ? theme.colors.accentSubtle
        : theme.colors.surface};
`;

const LogList = styled.ul`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  margin: 0;
  padding: 0;
  list-style: none;
`;

const LogItem = styled.li`
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surfaceSubtle};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;
  line-height: 1.6;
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

  ${({ $dialog, theme }) =>
    $dialog
      ? `
      top: 50%;
      left: 50%;
      width: min(560px, calc(100vw - 32px));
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
    ${({ $dialog, theme }) =>
      $dialog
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

const OverlayHeader = styled.div`
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  strong {
    font-size: 15px;
  }
`;

const OverlayClose = styled(IconButton)`
  width: 36px;
  height: 36px;
  min-height: 36px;
`;

const OverlayBody = styled.div`
  min-height: 0;
  overflow: auto;
  padding: ${({ theme }) => theme.spacing[4]};
`;

const OverlayFooter = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  border-top: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.surfaceRaised};
`;

function InventoryPart({
  part,
  placed,
  selected,
  recommended,
  completedTargets,
  targetCount,
  onSelect,
}: {
  part: AssemblyPartDefinition;
  placed: boolean;
  selected: boolean;
  recommended: boolean;
  completedTargets: number;
  targetCount: number;
  onSelect: (partId: string) => void;
}) {
  const partial = completedTargets > 0 && !placed;
  const stateLabel = placed
    ? '已安装'
    : selected && partial
      ? `已选择 · ${completedTargets}/${targetCount}`
      : selected
        ? '已选择'
        : partial
          ? `${completedTargets}/${targetCount} 已完成`
          : recommended
            ? '当前推荐'
            : '可选择';

  return (
    <PartCard
      type="button"
      placed={placed}
      selected={selected}
      partial={partial}
      recommended={recommended}
      disabled={placed}
      aria-pressed={selected}
      aria-label={`${part.name}，${stateLabel}，${part.spec}`}
      data-recommended={recommended || undefined}
      onClick={() => onSelect(part.id)}
    >
      <PartTopline>
        <PartCode>{part.icon}</PartCode>
        <PartState>{stateLabel}</PartState>
      </PartTopline>
      <PartName>{part.name}</PartName>
      <PartMeta>{part.spec}</PartMeta>
    </PartCard>
  );
}

const AssemblyPage = () => {
  const { data, error, isError, isFetching, isLoading, refetch } = useQuery({
    queryKey: ['module', 'assembly'],
    queryFn: () => fetchModuleSnapshot('assembly'),
  });

  const resolvedCourse = useMemo(() => resolveAssemblyCourse(data?.content), [data?.content]);
  const inventory = resolvedCourse.course.parts;
  const flowSteps = resolvedCourse.course.steps;

  const [placedByStep, setPlacedByStep] = useState<Record<string, string>>({});
  const [completedSlotsByStep, setCompletedSlotsByStep] = useState<Record<string, string[]>>({});
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [drawerView, setDrawerView] = useState<DrawerView | null>(null);
  const [resultDialogDismissed, setResultDialogDismissed] = useState(false);
  const equipmentRailRef = useRef<HTMLUListElement>(null);
  const overlayRef = useRef<HTMLElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const assemblyStartedAtRef = useRef<number>(Date.now());
  const [logs, setLogs] = useState<string[]>([
    '实验工作台已就绪。可直接从左侧零件盘按住拖拽组件推入装调位，或点击下方物料栏快速安装。',
  ]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const completedStepIds = flowSteps
    .filter((step) => Boolean(placedByStep[step.id]))
    .map((step) => step.id);
  const currentStep = flowSteps.find((step) => !placedByStep[step.id]);
  const progress = Math.round((completedStepIds.length / flowSteps.length) * 100);
  const isFinished = completedStepIds.length === flowSteps.length;
  const usedPartIds = useMemo(() => new Set(Object.values(placedByStep)), [placedByStep]);

  const getTrainingCheckpoint = useCallback(() => {
    const elapsedSeconds = Math.max(
      0,
      Math.round((Date.now() - assemblyStartedAtRef.current) / 1000)
    );
    return {
      checkpoint: toAssemblyCheckpoint({ placedSlotsByStep: completedSlotsByStep, errorLog: [] }),
      elapsedSeconds,
    };
  }, [completedSlotsByStep]);
  const restoreTrainingCheckpoint = useCallback((checkpoint: unknown) => {
    setCompletedSlotsByStep(fromAssemblyCheckpoint(checkpoint).placedSlotsByStep);
  }, []);
  const selectedPart = inventory.find((item) => item.id === selectedPartId) ?? null;
  const currentCompletedSlots = currentStep ? (completedSlotsByStep[currentStep.id] ?? []) : [];
  const activeSlotId = currentStep
    ? getNextPendingSlotId(currentStep.id, currentCompletedSlots)
    : null;
  const currentScene = currentStep ? getSceneByStepId(currentStep.id) : null;
  const activeTarget =
    currentScene?.targets.find((target) => target.slotId === activeSlotId) ?? null;
  const currentTargetCount = currentStep ? getStepTargetCount(currentStep.id) : 0;
  const hasProgress =
    completedStepIds.length > 0 ||
    Object.values(completedSlotsByStep).some((slots) => slots.length > 0);
  const activeOverlay: OverlayView | null =
    isFinished && !resultDialogDismissed ? 'result' : drawerView;

  const appendLog = (entry: string) => {
    setLogs((previous) => [entry, ...previous].slice(0, 8));
  };

  const attemptInstallation = (partId: string, slotId: string) => {
    if (!currentStep) {
      setFeedback({
        tone: 'success',
        title: '装配已完成',
        message: '全部工序已经通过，可查看质检记录。',
      });
      return;
    }

    if (usedPartIds.has(partId)) {
      setFeedback({ tone: 'warning', title: '物料已使用', message: '请选择尚未安装的物料。' });
      return;
    }

    if (partId !== currentStep.partId) {
      const wrongPart = inventory.find((item) => item.id === partId);
      const message = `当前应先完成“${currentStep.title}”，不能安装“${wrongPart?.name ?? partId}”。`;
      appendLog(`顺序错误：${message}`);
      setFeedback({ tone: 'danger', title: '工序顺序不正确', message });
      return;
    }

    if (!stepSlotGroups[currentStep.id].includes(slotId)) {
      const message = `${currentStep.title}应安装到“${currentStep.slot}”对应区域。`;
      appendLog(`工位错误：${message}`);
      setFeedback({ tone: 'danger', title: '安装位不正确', message });
      return;
    }

    const completedSlots = completedSlotsByStep[currentStep.id] ?? [];
    if (completedSlots.includes(slotId)) {
      setFeedback({
        tone: 'warning',
        title: '目标已安装',
        message: '请选择当前步骤尚未完成的安装位。',
      });
      return;
    }

    const nextCompletedSlots = [...completedSlots, slotId];
    setCompletedSlotsByStep((previous) => ({ ...previous, [currentStep.id]: nextCompletedSlots }));
    const scene = getSceneByStepId(currentStep.id);
    const targetLabel =
      scene?.targets.find((target) => target.slotId === slotId)?.label ?? currentStep.slot;
    const targetCount = getStepTargetCount(currentStep.id);

    if (!isStepTargetComplete(currentStep.id, nextCompletedSlots)) {
      appendLog(`目标完成：${targetLabel}（${nextCompletedSlots.length}/${targetCount}）`);
      setFeedback({
        tone: 'success',
        title: `${targetLabel}已完成`,
        message: `质检通过。当前步骤还需完成 ${targetCount - nextCompletedSlots.length} 个目标。`,
      });
      return;
    }

    setPlacedByStep((previous) => ({ ...previous, [currentStep.id]: partId }));
    setSelectedPartId(null);
    appendLog(`质检通过：${currentStep.inspection}`);
    appendLog(`装配完成：${currentStep.title}`);
    setFeedback({
      tone: 'success',
      title: `${currentStep.title}已完成`,
      message: `${currentStep.inspection}${completedStepIds.length + 1 === flowSteps.length ? ' 全部装配工序已完成。' : ' 请继续下一工序。'}`,
    });
  };

  const selectPart = (partId: string) => {
    const part = inventory.find((item) => item.id === partId);
    if (!part || usedPartIds.has(partId)) {
      return;
    }

    setSelectedPartId(partId);
    setFeedback({
      tone: 'info',
      title: `已选择${part.name}`,
      message: currentStep
        ? `现在点击“${currentStep.slot}”目标位，或执行当前步骤。`
        : '全部装配工序已完成。',
    });
  };

  const selectSlot = (slotId: string) => {
    if (!selectedPartId) {
      setFeedback({
        tone: 'warning',
        title: '请先选择物料',
        message: '在底部物料栏选择一个部件，再点击安装位。',
      });
      return;
    }
    attemptInstallation(selectedPartId, slotId);
  };

  const executeCurrentStep = () => {
    if (!selectedPartId || !currentStep) {
      return;
    }
    if (activeSlotId) {
      attemptInstallation(selectedPartId, activeSlotId);
    }
  };

  const resetAssembly = () => {
    const confirmed = window.confirm('确定要重置装配进度吗？已完成的工序和质检记录将被清除。');
    if (!confirmed) {
      return;
    }

    setPlacedByStep({});
    setCompletedSlotsByStep({});
    setSelectedPartId(null);
    setDrawerView(null);
    setResultDialogDismissed(false);
    setLogs(['工位已复位。请从固定机架开始重新装配。']);
    setFeedback({
      tone: 'info',
      title: '装配进度已重置',
      message: '从机架套件开始重新执行标准装配流程。',
    });
  };

  const openDrawer = (view: DrawerView, trigger: HTMLElement) => {
    lastTriggerRef.current = trigger;
    setDrawerView((current) => (current === view ? null : view));
  };

  const closeOverlay = useCallback(() => {
    if (activeOverlay === 'result') setResultDialogDismissed(true);
    if (activeOverlay === 'steps' || activeOverlay === 'logs') {
      setDrawerView(null);
    }
    window.requestAnimationFrame(() => lastTriggerRef.current?.focus());
  }, [activeOverlay]);

  useEffect(() => {
    if (!currentStep) return;
    const frame = window.requestAnimationFrame(() => {
      equipmentRailRef.current
        ?.querySelector<HTMLElement>('[data-recommended="true"]')
        ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [currentStep]);

  useEffect(() => {
    if (!activeOverlay) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusFrame = window.requestAnimationFrame(() => {
      overlayRef.current
        ?.querySelector<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
        ?.focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeOverlay();
        return;
      }
      if (event.key !== 'Tab') return;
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
      document.body.style.overflow = previousOverflow;
    };
  }, [activeOverlay, closeOverlay]);

  const headerStatus = isLoading ? (
    <StatusBadge>加载中</StatusBadge>
  ) : isError ? (
    <StatusBadge tone="danger">数据异常</StatusBadge>
  ) : isFetching ? (
    <StatusBadge tone="info">同步中</StatusBadge>
  ) : isFinished ? (
    <StatusBadge tone="success">装配完成</StatusBadge>
  ) : (
    <StatusBadge tone="warning">
      工序 {completedStepIds.length + 1}/{flowSteps.length}
    </StatusBadge>
  );

  return (
    <Page>
      <TrainingHeader
        eyebrow="实训课程 / 装配实训"
        title="装配实训"
        status={headerStatus}
        progress={
          !isLoading && !isError
            ? {
                ariaLabel: '装配进度',
                label: `当前：${isFinished ? '装配完成' : (currentStep?.title ?? '待开始')}`,
                value: progress,
                detail: `${completedStepIds.length}/${flowSteps.length} 工序 · ${progress}%`,
              }
            : undefined
        }
      />

      {isLoading ? <LoadingState label="正在加载装配课程" /> : null}

      {isError ? (
        <ErrorState
          title="装配课程加载失败"
          description={
            error instanceof Error ? error.message : '暂时无法获取装配课程，请稍后重试。'
          }
          onRetry={() => void refetch()}
        />
      ) : null}

      {!isLoading && !isError ? (
        <>
          <TrainingSessionPanel
            moduleKey="assembly"
            getCheckpoint={getTrainingCheckpoint}
            onRestore={restoreTrainingCheckpoint}
            canSubmit={isFinished}
          />
          <WorkbenchStage aria-label="装配工位">
            <AssemblyScene3D
              placedByStep={placedByStep}
              completedSlotsByStep={completedSlotsByStep}
              currentStepId={currentStep?.id ?? null}
              activeSlotId={activeSlotId}
              selectedPartId={selectedPartId}
              onSelectSlot={selectSlot}
              onSelectPart={selectPart}
              onAttemptInstall={attemptInstallation}
            />

            <StageHud>
              <div>
                <SectionTitle id="assembly-stage-title">
                  {isFinished ? '全部工序完成' : `当前：${currentStep?.title}`}
                </SectionTitle>
                <small>
                  已选：{selectedPart?.name ?? '未选择'}
                  {!isFinished && activeTarget ? ` · 目标：${activeTarget.label}` : ''}
                </small>
              </div>
              <StageStatus tone={isFinished ? 'success' : 'info'}>
                {isFinished
                  ? '质检通过'
                  : currentTargetCount > 1
                    ? `${currentCompletedSlots.length}/${currentTargetCount} 目标`
                    : currentStep?.slot}
              </StageStatus>
              <CompactButton
                type="button"
                onClick={executeCurrentStep}
                disabled={!selectedPartId || isFinished}
              >
                {currentTargetCount > 1 ? '安装下一个目标' : '安装到当前工位'}
              </CompactButton>
            </StageHud>

            <ToolDock aria-label="装配工作台工具">
              <ToolButton
                type="button"
                variant="ghost"
                $active={drawerView === 'steps'}
                aria-label="工艺步骤"
                title="工艺步骤"
                aria-controls="assembly-workbench-overlay"
                aria-expanded={drawerView === 'steps'}
                onClick={(event) => openDrawer('steps', event.currentTarget)}
              >
                <ListBullets weight="bold" aria-hidden="true" />
              </ToolButton>
              <ToolButton
                type="button"
                variant="ghost"
                $active={drawerView === 'logs'}
                aria-label="操作记录"
                title="操作记录"
                aria-controls="assembly-workbench-overlay"
                aria-expanded={drawerView === 'logs'}
                onClick={(event) => openDrawer('logs', event.currentTarget)}
              >
                <BookOpenText weight="bold" aria-hidden="true" />
              </ToolButton>
              <ToolButton
                type="button"
                variant="ghost"
                aria-label="重置装配进度"
                title="重置装配进度"
                onClick={resetAssembly}
                disabled={!hasProgress && !selectedPartId}
              >
                <ArrowClockwise weight="bold" aria-hidden="true" />
              </ToolButton>
            </ToolDock>

            <EquipmentBar aria-label="装配物料栏">
              <EquipmentLabel aria-hidden="true">
                <Package weight="bold" />
                <span>物料</span>
              </EquipmentLabel>
              <EquipmentRail ref={equipmentRailRef} tabIndex={0} aria-label="装配物料，可左右滚动">
                {inventory.map((part) => {
                  const step = flowSteps.find((candidate) => candidate.partId === part.id);
                  const completedTargets = step ? (completedSlotsByStep[step.id]?.length ?? 0) : 0;
                  const targetCount = step ? getStepTargetCount(step.id) : 0;
                  return (
                    <EquipmentSlot key={part.id}>
                      <InventoryPart
                        part={part}
                        placed={usedPartIds.has(part.id)}
                        selected={selectedPartId === part.id}
                        recommended={currentStep?.partId === part.id}
                        completedTargets={completedTargets}
                        targetCount={targetCount}
                        onSelect={selectPart}
                      />
                    </EquipmentSlot>
                  );
                })}
              </EquipmentRail>
            </EquipmentBar>

            {feedback ? (
              <FeedbackCard aria-live={feedback.tone === 'danger' ? 'assertive' : 'polite'}>
                <StatusBadge tone={feedback.tone}>{feedback.title}</StatusBadge>
                <div>{feedback.message}</div>
              </FeedbackCard>
            ) : null}
          </WorkbenchStage>

          {activeOverlay ? (
            <>
              <OverlayBackdrop type="button" aria-label="关闭工作台面板" onClick={closeOverlay} />
              <OverlaySurface
                ref={overlayRef}
                id="assembly-workbench-overlay"
                $dialog={activeOverlay === 'result'}
                role="dialog"
                aria-modal="true"
                aria-labelledby="assembly-overlay-title"
              >
                <OverlayHeader>
                  <strong id="assembly-overlay-title">
                    {activeOverlay === 'steps'
                      ? '工艺步骤'
                      : activeOverlay === 'logs'
                        ? '操作记录'
                        : '装配完成'}
                  </strong>
                  <OverlayClose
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
                  {activeOverlay === 'steps' ? (
                    <Stack gap={3}>
                      <div>
                        <SectionTitle>八步装配工艺</SectionTitle>
                        <SectionText>完成当前工序后开放下一步，完成项保留质检记录。</SectionText>
                      </div>
                      <StepList>
                        {flowSteps.map((step, index) => {
                          const complete = Boolean(placedByStep[step.id]);
                          const active = step.id === currentStep?.id;
                          const completedTargets = completedSlotsByStep[step.id]?.length ?? 0;
                          const targetCount = getStepTargetCount(step.id);
                          return (
                            <StepCard
                              key={step.id}
                              active={active}
                              complete={complete}
                              aria-current={active ? 'step' : undefined}
                            >
                              <Inline wrap style={{ justifyContent: 'space-between' }}>
                                <strong>
                                  {index + 1}. {step.title}
                                </strong>
                                <StatusBadge
                                  tone={complete ? 'success' : active ? 'info' : 'neutral'}
                                >
                                  {complete
                                    ? '已完成'
                                    : active && targetCount > 1
                                      ? `${completedTargets}/${targetCount} 目标`
                                      : active
                                        ? step.slot
                                        : '待执行'}
                                </StatusBadge>
                              </Inline>
                              <SectionText>
                                {complete
                                  ? `质检记录：${step.inspection}`
                                  : active
                                    ? step.instruction
                                    : '完成前序工序后继续。'}
                              </SectionText>
                            </StepCard>
                          );
                        })}
                      </StepList>
                    </Stack>
                  ) : null}

                  {activeOverlay === 'logs' ? (
                    <Stack gap={3}>
                      <div>
                        <SectionTitle>操作与质检记录</SectionTitle>
                        <SectionText>保留最近的工序、工位和质检反馈，便于复盘。</SectionText>
                      </div>
                      <LogList>
                        {logs.map((entry, index) => (
                          <LogItem key={`${entry}-${index}`}>{entry}</LogItem>
                        ))}
                      </LogList>
                    </Stack>
                  ) : null}

                  {activeOverlay === 'result' ? (
                    <Stack gap={4}>
                      <FeedbackBanner tone="success" title="全部装配工序完成">
                        八个工序均已通过质检。可关闭结果查看最终模型，或重新开始训练。
                      </FeedbackBanner>
                      <StepList>
                        {flowSteps.map((step, index) => (
                          <StepCard key={step.id} active={false} complete>
                            <Inline wrap style={{ justifyContent: 'space-between' }}>
                              <strong>
                                {index + 1}. {step.title}
                              </strong>
                              <StatusBadge tone="success">已完成</StatusBadge>
                            </Inline>
                            <SectionText>质检记录：{step.inspection}</SectionText>
                          </StepCard>
                        ))}
                      </StepList>
                    </Stack>
                  ) : null}
                </OverlayBody>

                {activeOverlay === 'result' ? (
                  <OverlayFooter>
                    <Button type="button" variant="secondary" onClick={closeOverlay}>
                      关闭查看模型
                    </Button>
                    <Button type="button" onClick={resetAssembly}>
                      重新开始
                    </Button>
                  </OverlayFooter>
                ) : null}
              </OverlaySurface>
            </>
          ) : null}
        </>
      ) : null}
    </Page>
  );
};

export default AssemblyPage;
