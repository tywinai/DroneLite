import { useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  ErrorState,
  Inline,
  LoadingState,
  Stack,
  StatusBadge,
} from '@/components/ui/primitives';
import { FeedbackBanner, TrainingHeader, WorkPanel, WorkspaceLayout } from '@/components/workbench';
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

type Feedback = {
  tone: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  message: string;
};

const Page = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};
`;

const AssemblyWorkspace = styled(WorkspaceLayout)`
  width: 100%;
  min-width: 0;
  grid-template-areas: 'main aside';

  > [data-area='main'] {
    min-width: 0;
    grid-area: main;
  }

  > [data-area='aside'] {
    grid-area: aside;
  }

  @media (max-width: 1100px) {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      'current'
      'main'
      'inventory';

    > [data-area='aside'] {
      display: contents;
    }

    > [data-area='aside'] > [data-panel='current'] {
      min-width: 0;
      grid-area: current;
    }

    > [data-area='aside'] > [data-panel='inventory'] {
      min-width: 0;
      grid-area: inventory;
    }
  }
`;

const InventoryGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(148px, 1fr));
  gap: ${({ theme }) => theme.spacing[3]};
`;

const PartCard = styled.button<{ placed?: boolean; selected?: boolean; partial?: boolean }>`
  min-width: 0;
  min-height: 116px;
  padding: ${({ theme }) => theme.spacing[3]};
  border: 1px solid
    ${({ theme, placed, selected, partial }) =>
      placed
        ? theme.colors.success
        : selected
          ? theme.colors.accent
          : partial
            ? theme.colors.warning
            : theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme, placed, selected, partial }) =>
    placed
      ? theme.colors.successSubtle
      : selected
        ? theme.colors.accentSubtle
        : partial
          ? theme.colors.warningSubtle
          : theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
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
    transform: translateY(-1px);
  }
`;

const PartCode = styled.span`
  display: inline-flex;
  min-height: 24px;
  align-items: center;
  padding: 2px ${({ theme }) => theme.spacing[2]};
  border-radius: ${({ theme }) => theme.radii.xs};
  background: ${({ theme }) => theme.colors.surfaceSubtle};
  color: ${({ theme }) => theme.colors.textMuted};
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 12px;
  font-weight: 700;
`;

const PartName = styled.strong`
  display: block;
  margin-top: ${({ theme }) => theme.spacing[2]};
  font-size: 14px;
`;

const PartMeta = styled.span`
  display: block;
  margin-top: ${({ theme }) => theme.spacing[1]};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
  line-height: 1.55;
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

const ScrollBody = styled.div`
  max-height: 330px;
  overflow-y: auto;
  padding-right: ${({ theme }) => theme.spacing[1]};
  overscroll-behavior: contain;
  scrollbar-width: thin;
`;

const DetailGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(280px, 0.8fr);
  gap: ${({ theme }) => theme.spacing[4]};
  align-items: start;

  @media (max-width: 900px) {
    grid-template-columns: 1fr;
  }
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

function InventoryPart({
  part,
  placed,
  selected,
  completedTargets,
  targetCount,
  onSelect,
}: {
  part: AssemblyPartDefinition;
  placed: boolean;
  selected: boolean;
  completedTargets: number;
  targetCount: number;
  onSelect: (partId: string) => void;
}) {
  return (
    <PartCard
      type="button"
      placed={placed}
      selected={selected}
      partial={completedTargets > 0 && !placed}
      disabled={placed}
      aria-pressed={selected}
      onClick={() => onSelect(part.id)}
    >
      <PartCode>{part.icon}</PartCode>
      <PartName>{part.name}</PartName>
      <PartMeta>{part.spec}</PartMeta>
      <PartMeta>
        {placed
          ? '已安装到工位'
          : completedTargets > 0
            ? `已完成 ${completedTargets}/${targetCount} 个目标`
            : selected
              ? '已选择，可点击高亮目标'
              : part.note}
      </PartMeta>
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
  const [logs, setLogs] = useState<string[]>([
    '工位已就绪。先选择物料，再点击 3D 目标位或“安装到当前工位”。',
  ]);
  const [feedback, setFeedback] = useState<Feedback>({
    tone: 'info',
    title: '开始装配',
    message: '从机架套件开始，按工艺顺序完成八个装配步骤。',
  });

  const completedStepIds = flowSteps
    .filter((step) => Boolean(placedByStep[step.id]))
    .map((step) => step.id);
  const currentStep = flowSteps.find((step) => !placedByStep[step.id]);
  const progress = Math.round((completedStepIds.length / flowSteps.length) * 100);
  const isFinished = completedStepIds.length === flowSteps.length;
  const usedPartIds = useMemo(() => new Set(Object.values(placedByStep)), [placedByStep]);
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
        message: '在物料区选择一个部件，再点击安装位。',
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
    setLogs(['工位已复位。请从固定机架开始重新装配。']);
    setFeedback({
      tone: 'info',
      title: '装配进度已重置',
      message: '从机架套件开始重新执行标准装配流程。',
    });
  };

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
        title="四轴无人机标准装配"
        meta="标准工序 · 3D 精细装配 · 选择物料后点击目标位"
        status={headerStatus}
        actions={
          <Button
            type="button"
            variant="secondary"
            onClick={resetAssembly}
            disabled={isLoading || isError || (!hasProgress && !selectedPartId)}
          >
            重置进度
          </Button>
        }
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
          <FeedbackBanner tone={feedback.tone} title={feedback.title}>
            {feedback.message}
          </FeedbackBanner>

          <AssemblyWorkspace asideWidth="360px">
            <Stack data-area="aside" gap={4}>
              <WorkPanel data-panel="current">
                <Stack gap={3}>
                  <Inline wrap style={{ justifyContent: 'space-between' }}>
                    <SectionTitle>
                      {isFinished ? '全部工序完成' : `当前：${currentStep?.title}`}
                    </SectionTitle>
                    <Inline wrap gap={2}>
                      {resolvedCourse.source !== 'remote' ? (
                        <StatusBadge tone="warning">
                          {resolvedCourse.source === 'compatible' ? '兼容课程' : '本地标准课程'}
                        </StatusBadge>
                      ) : null}
                      <StatusBadge tone={isFinished ? 'success' : 'info'}>
                        {isFinished
                          ? '质检通过'
                          : currentTargetCount > 1
                            ? `${currentCompletedSlots.length}/${currentTargetCount} 目标`
                            : currentStep?.slot}
                      </StatusBadge>
                    </Inline>
                  </Inline>
                  <SectionText>
                    {isFinished ? '所有部件已按标准工序安装完成。' : currentStep?.instruction}
                  </SectionText>
                  <div>
                    <strong>已选物料：</strong>
                    <span>{selectedPart?.name ?? '未选择'}</span>
                  </div>
                  {!isFinished && activeTarget ? (
                    <div>
                      <strong>当前目标：</strong>
                      <span>{activeTarget.label}</span>
                    </div>
                  ) : null}
                  <Button
                    type="button"
                    onClick={executeCurrentStep}
                    disabled={!selectedPartId || isFinished}
                  >
                    {currentTargetCount > 1 ? '安装下一个目标' : '安装到当前工位'}
                  </Button>
                </Stack>
              </WorkPanel>

              <WorkPanel data-panel="inventory" aria-labelledby="inventory-title">
                <Stack gap={3}>
                  <div>
                    <SectionTitle id="inventory-title">物料区</SectionTitle>
                    <SectionText>选择物料后，点击 3D 目标位或“安装到当前工位”。</SectionText>
                  </div>
                  <InventoryGrid>
                    {inventory.map((part) => {
                      const step = flowSteps.find((candidate) => candidate.partId === part.id);
                      const completedTargets = step
                        ? (completedSlotsByStep[step.id]?.length ?? 0)
                        : 0;
                      const targetCount = step ? getStepTargetCount(step.id) : 0;
                      return (
                        <InventoryPart
                          key={part.id}
                          part={part}
                          placed={usedPartIds.has(part.id)}
                          selected={selectedPartId === part.id}
                          completedTargets={completedTargets}
                          targetCount={targetCount}
                          onSelect={selectPart}
                        />
                      );
                    })}
                  </InventoryGrid>
                </Stack>
              </WorkPanel>
            </Stack>

            <WorkPanel data-area="main" surface="inverse" aria-labelledby="assembly-stage-title">
              <Stack gap={4}>
                <Inline wrap style={{ justifyContent: 'space-between' }}>
                  <div>
                    <SectionTitle id="assembly-stage-title">装配工位</SectionTitle>
                    <SectionText style={{ color: 'rgba(243, 247, 249, 0.72)' }}>
                      当前工序目标以全息高亮显示。可旋转查看，点击目标位完成安装。
                    </SectionText>
                  </div>
                  <StatusBadge tone={isFinished ? 'success' : 'warning'}>
                    {isFinished ? '装配完成' : '工艺校验中'}
                  </StatusBadge>
                </Inline>

                <AssemblyScene3D
                  placedByStep={placedByStep}
                  completedSlotsByStep={completedSlotsByStep}
                  currentStepId={currentStep?.id ?? null}
                  activeSlotId={activeSlotId}
                  onSelectSlot={selectSlot}
                />
              </Stack>
            </WorkPanel>
          </AssemblyWorkspace>

          <DetailGrid>
            <WorkPanel aria-labelledby="steps-title">
              <Stack gap={3}>
                <div>
                  <SectionTitle id="steps-title">工艺步骤</SectionTitle>
                  <SectionText>
                    完成当前工序后才会开放下一步，质检结果在操作完成后显示。
                  </SectionText>
                </div>
                <ScrollBody>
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
                            <StatusBadge tone={complete ? 'success' : active ? 'info' : 'neutral'}>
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
                </ScrollBody>
              </Stack>
            </WorkPanel>

            <WorkPanel aria-labelledby="logs-title">
              <Stack gap={3}>
                <div>
                  <SectionTitle id="logs-title">操作记录</SectionTitle>
                  <SectionText>保留最近的工序、工位和质检反馈，便于复盘。</SectionText>
                </div>
                <ScrollBody>
                  <LogList>
                    {logs.map((entry, index) => (
                      <LogItem key={`${entry}-${index}`}>{entry}</LogItem>
                    ))}
                  </LogList>
                </ScrollBody>
              </Stack>
            </WorkPanel>
          </DetailGrid>
        </>
      ) : null}
    </Page>
  );
};

export default AssemblyPage;
