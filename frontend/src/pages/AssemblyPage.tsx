import { useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import {
  closestCenter,
  DndContext,
  DragEndEvent,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Button,
  ErrorState,
  Inline,
  LoadingState,
  Metric,
  Progress,
  Stack,
  StatusBadge,
} from '@/components/ui/primitives';
import { FeedbackBanner, PageHeader, WorkPanel, WorkspaceLayout } from '@/components/workbench';
import { fetchModuleSnapshot } from '@/services/api';

interface PartDefinition {
  id: string;
  name: string;
  icon: string;
  spec: string;
  note: string;
}

interface AssemblyStep {
  id: string;
  title: string;
  slot: string;
  partId: string;
  instruction: string;
  inspection: string;
}

interface SlotDefinition {
  id: string;
  title: string;
  top: string;
  left: string;
  size?: 'sm' | 'md' | 'lg';
}

type Feedback = {
  tone: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  message: string;
};

const Page = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[5]};
`;

const MetricsPanel = styled(WorkPanel)`
  padding-block: ${({ theme }) => theme.spacing[2]};
`;

const MetricGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[4]};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

const AssemblyWorkspace = styled(WorkspaceLayout)`
  grid-template-areas: 'main aside';

  > [data-area='main'] {
    grid-area: main;
  }

  > [data-area='aside'] {
    grid-area: aside;
  }

  @media (max-width: 1100px) {
    grid-template-areas:
      'aside'
      'main';
  }
`;

const InventoryGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(148px, 1fr));
  gap: ${({ theme }) => theme.spacing[3]};
`;

const PartCard = styled.button<{ dragging?: boolean; placed?: boolean; selected?: boolean }>`
  min-width: 0;
  min-height: 132px;
  padding: ${({ theme }) => theme.spacing[3]};
  border: 1px solid
    ${({ theme, placed, selected }) =>
      placed ? theme.colors.success : selected ? theme.colors.accent : theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme, placed, selected }) =>
    placed
      ? theme.colors.successSubtle
      : selected
        ? theme.colors.accentSubtle
        : theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  opacity: ${({ dragging, placed }) => (dragging ? 0.5 : placed ? 0.68 : 1)};
  cursor: ${({ placed }) => (placed ? 'not-allowed' : 'grab')};
  text-align: left;
  touch-action: none;
  user-select: none;
  box-shadow: ${({ theme, dragging }) => (dragging ? theme.shadows.overlay : 'none')};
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

const Blueprint = styled.div`
  min-height: clamp(460px, 54vw, 620px);
  overflow: hidden;
  border: 1px solid rgba(225, 236, 243, 0.16);
  border-radius: ${({ theme }) => theme.radii.md};
  background:
    linear-gradient(rgba(129, 171, 202, 0.07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(129, 171, 202, 0.07) 1px, transparent 1px),
    linear-gradient(135deg, #091826 0%, #10253a 58%, #19344a 100%);
  background-size:
    24px 24px,
    24px 24px,
    auto;
`;

const DroneStage = styled.div`
  position: relative;
  width: 100%;
  min-height: clamp(460px, 54vw, 620px);
`;

const Arm = styled.div<{ rotate: string }>`
  position: absolute;
  top: 50%;
  left: 50%;
  width: min(58vw, 280px);
  height: 10px;
  transform: translate(-50%, -50%) rotate(${({ rotate }) => rotate});
  border-radius: ${({ theme }) => theme.radii.full};
  background: linear-gradient(90deg, rgba(230, 239, 245, 0.88), rgba(92, 148, 193, 0.82));
  opacity: 0.84;
`;

const CorePlate = styled.div<{ installed: boolean }>`
  position: absolute;
  top: 50%;
  left: 50%;
  width: clamp(94px, 22vw, 120px);
  height: clamp(94px, 22vw, 120px);
  transform: translate(-50%, -50%);
  border: 2px solid ${({ installed }) => (installed ? '#6d96b5' : 'rgba(168, 196, 220, 0.32)')};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ installed }) =>
    installed ? 'rgba(219, 230, 237, 0.94)' : 'rgba(120, 148, 171, 0.2)'};
`;

const DropSlotShell = styled.button<{
  top: string;
  left: string;
  size: 'sm' | 'md' | 'lg';
  active: boolean;
  filled: boolean;
}>`
  position: absolute;
  top: ${({ top }) => top};
  left: ${({ left }) => left};
  width: ${({ size }) =>
    size === 'lg'
      ? 'clamp(108px, 28vw, 154px)'
      : size === 'md'
        ? 'clamp(96px, 24vw, 126px)'
        : 'clamp(78px, 20vw, 104px)'};
  min-height: ${({ size }) => (size === 'lg' ? '92px' : size === 'md' ? '78px' : '68px')};
  padding: ${({ theme }) => theme.spacing[2]};
  transform: translate(-50%, -50%);
  border: 1px dashed
    ${({ active, filled }) =>
      filled
        ? 'rgba(55, 163, 114, 0.5)'
        : active
          ? 'rgba(244, 208, 139, 0.9)'
          : 'rgba(218, 233, 244, 0.38)'};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ active, filled }) =>
    filled
      ? 'rgba(228, 244, 236, 0.94)'
      : active
        ? 'rgba(244, 208, 139, 0.17)'
        : 'rgba(228, 238, 245, 0.12)'};
  color: ${({ filled }) => (filled ? '#234c3a' : '#eef4f7')};
  cursor: ${({ filled }) => (filled ? 'default' : 'pointer')};
  text-align: left;
  transition:
    border-color ${({ theme }) => theme.transitions.fast},
    background-color ${({ theme }) => theme.transitions.fast};

  &:hover:not(:disabled) {
    border-color: rgba(244, 208, 139, 0.9);
    background: rgba(244, 208, 139, 0.17);
  }
`;

const SlotTitle = styled.span`
  display: block;
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.02em;
`;

const SlotHint = styled.span`
  display: block;
  margin-top: ${({ theme }) => theme.spacing[1]};
  font-size: 11px;
  line-height: 1.4;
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

const fallbackParts: PartDefinition[] = [
  {
    id: 'frame-kit',
    name: '机架套件',
    icon: 'A1',
    spec: '450 级 X 架',
    note: '锁紧上下板和四个机臂，确认对角尺寸一致。',
  },
  {
    id: 'pdb-board',
    name: '配电板 / 线束',
    icon: 'A2',
    spec: 'XT60 + PDB',
    note: '主电先进入配电板，再分发到电源模块和 ESC。',
  },
  {
    id: 'motor-set',
    name: '电机组',
    icon: 'B1',
    spec: '2212 ×4',
    note: '按 Quad X 编号安装，注意顺逆时针位置。',
  },
  {
    id: 'esc-set',
    name: '电调组',
    icon: 'B2',
    spec: '30A ×4',
    note: '靠近机臂布置，预留散热与走线空间。',
  },
  {
    id: 'controller',
    name: '飞控',
    icon: 'C1',
    spec: 'Pixhawk',
    note: '安装在重心附近，箭头朝前，并加减震。',
  },
  {
    id: 'power-module',
    name: '电源模块',
    icon: 'C2',
    spec: 'POWER1',
    note: '主电输入来自 PDB，5V 输出接入飞控 POWER1。',
  },
  {
    id: 'receiver',
    name: '接收机',
    icon: 'D1',
    spec: 'S.BUS',
    note: '布置在飞控侧面，天线远离高电流线束。',
  },
  {
    id: 'gps-mast',
    name: 'GPS / 指南针',
    icon: 'D2',
    spec: 'GPS1',
    note: '安装在机体上方桅杆，远离电调与主电线。',
  },
];

const fallbackSteps: AssemblyStep[] = [
  {
    id: 'frame',
    title: '固定机架',
    slot: '机架中心',
    partId: 'frame-kit',
    instruction: '完成机架上下板、机臂和起落架固定，校正 Quad X 对称。',
    inspection: '四臂夹角、对角尺寸和紧固状态符合要求。',
  },
  {
    id: 'pdb',
    title: '安装配电板',
    slot: '下层电源位',
    partId: 'pdb-board',
    instruction: '将 PDB 安装在机架下层，作为电池到 ESC 和电源模块的分配中枢。',
    inspection: 'XT60 方向、正负极和绝缘垫片正确。',
  },
  {
    id: 'motors',
    title: '安装电机组',
    slot: '四个机臂',
    partId: 'motor-set',
    instruction: '按 Quad X 标准把四个电机装到四个机臂末端。',
    inspection: '前右 M1、后左 M2、前左 M3、后右 M4，孔距和螺丝长度正确。',
  },
  {
    id: 'esc',
    title: '布置电调组',
    slot: '机臂电调位',
    partId: 'esc-set',
    instruction: '每个 ESC 对应一个机臂，靠近电机一侧固定，便于散热和走线。',
    inspection: '电调朝向一致，主电线回到 PDB，信号线朝向飞控。',
  },
  {
    id: 'controller',
    title: '安装飞控',
    slot: '飞控中心位',
    partId: 'controller',
    instruction: '飞控居中安装，箭头朝前，使用减震棉或减震柱。',
    inspection: '安装方向、重心位置和减震隔离符合要求。',
  },
  {
    id: 'power',
    title: '接入电源模块',
    slot: '电源模块位',
    partId: 'power-module',
    instruction: '电源模块主电输入接 PDB，5V 输出接飞控 POWER1。',
    inspection: '主电与稳压 5V 回路分离，未与 ESC 主电串错。',
  },
  {
    id: 'receiver',
    title: '安装接收机',
    slot: 'RC 侧挂位',
    partId: 'receiver',
    instruction: '接收机布置在飞控侧面，便于接入 DSM/SBUS 口。',
    inspection: '天线避开碳板、电调和主电线束。',
  },
  {
    id: 'gps',
    title: '安装 GPS / 指南针',
    slot: '上层桅杆位',
    partId: 'gps-mast',
    instruction: 'GPS 抬高安装在机体上方，保持前向一致。',
    inspection: '安装位远离高电流回路和磁干扰源。',
  },
];

const stageSlots: SlotDefinition[] = [
  { id: 'frame', title: '机架中心', top: '50%', left: '50%', size: 'lg' },
  { id: 'pdb', title: '下层电源位', top: '70%', left: '36%', size: 'md' },
  { id: 'power', title: '电源模块位', top: '70%', left: '56%', size: 'md' },
  { id: 'controller', title: '飞控中心位', top: '50%', left: '50%', size: 'md' },
  { id: 'receiver', title: 'RC 侧挂位', top: '46%', left: '73%', size: 'sm' },
  { id: 'gps', title: '上层桅杆位', top: '18%', left: '50%', size: 'sm' },
  { id: 'motors-front-left', title: 'M3 前左', top: '20%', left: '23%', size: 'sm' },
  { id: 'motors-front-right', title: 'M1 前右', top: '20%', left: '77%', size: 'sm' },
  { id: 'motors-rear-left', title: 'M2 后左', top: '80%', left: '23%', size: 'sm' },
  { id: 'motors-rear-right', title: 'M4 后右', top: '80%', left: '77%', size: 'sm' },
  { id: 'esc-front-left', title: 'ESC3', top: '32%', left: '30%', size: 'sm' },
  { id: 'esc-front-right', title: 'ESC1', top: '32%', left: '70%', size: 'sm' },
  { id: 'esc-rear-left', title: 'ESC2', top: '68%', left: '30%', size: 'sm' },
  { id: 'esc-rear-right', title: 'ESC4', top: '68%', left: '70%', size: 'sm' },
];

const stepSlotGroups: Record<string, string[]> = {
  frame: ['frame'],
  pdb: ['pdb'],
  motors: ['motors-front-left', 'motors-front-right', 'motors-rear-left', 'motors-rear-right'],
  esc: ['esc-front-left', 'esc-front-right', 'esc-rear-left', 'esc-rear-right'],
  controller: ['controller'],
  power: ['power'],
  receiver: ['receiver'],
  gps: ['gps'],
};

function readParts(value: unknown): PartDefinition[] | null {
  if (!Array.isArray(value) || value.length === 0) {
    return null;
  }

  const valid = value.every(
    (item): item is PartDefinition =>
      typeof item === 'object' &&
      item !== null &&
      typeof item.id === 'string' &&
      typeof item.name === 'string' &&
      typeof item.icon === 'string' &&
      typeof item.spec === 'string' &&
      typeof item.note === 'string'
  );

  return valid ? value : null;
}

function readSteps(value: unknown): AssemblyStep[] | null {
  if (!Array.isArray(value) || value.length === 0) {
    return null;
  }

  const valid = value.every(
    (item): item is AssemblyStep =>
      typeof item === 'object' &&
      item !== null &&
      typeof item.id === 'string' &&
      typeof item.title === 'string' &&
      typeof item.slot === 'string' &&
      typeof item.partId === 'string' &&
      typeof item.instruction === 'string' &&
      typeof item.inspection === 'string' &&
      Boolean(stepSlotGroups[item.id])
  );

  return valid ? value : null;
}

function DraggablePart({
  part,
  placed,
  selected,
  onSelect,
}: {
  part: PartDefinition;
  placed: boolean;
  selected: boolean;
  onSelect: (partId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: part.id,
    disabled: placed,
    data: { type: 'part', partId: part.id },
  });

  return (
    <PartCard
      ref={setNodeRef}
      type="button"
      dragging={isDragging}
      placed={placed}
      selected={selected}
      disabled={placed}
      style={{ transform: CSS.Translate.toString(transform) }}
      {...attributes}
      {...listeners}
      aria-pressed={selected}
      onClick={() => onSelect(part.id)}
    >
      <PartCode>{part.icon}</PartCode>
      <PartName>{part.name}</PartName>
      <PartMeta>{part.spec}</PartMeta>
      <PartMeta>{placed ? '已安装到工位' : selected ? '已选择，可点击安装位' : part.note}</PartMeta>
    </PartCard>
  );
}

function DropSlot({
  slot,
  active,
  filled,
  installedLabel,
  onSelect,
}: {
  slot: SlotDefinition;
  active: boolean;
  filled: boolean;
  installedLabel?: string;
  onSelect: (slotId: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: slot.id,
    data: { type: 'slot', slotId: slot.id },
  });
  const highlighted = active || isOver;

  return (
    <DropSlotShell
      ref={setNodeRef}
      type="button"
      top={slot.top}
      left={slot.left}
      size={slot.size ?? 'sm'}
      active={highlighted}
      filled={filled}
      disabled={filled}
      aria-label={`${slot.title}安装位${active ? '，当前步骤目标' : ''}${filled ? `，已安装${installedLabel ?? ''}` : ''}`}
      onClick={() => onSelect(slot.id)}
    >
      <SlotTitle>{slot.title}</SlotTitle>
      <SlotHint>{installedLabel ?? (active ? '当前目标，点击安装' : '可选择安装')}</SlotHint>
    </DropSlotShell>
  );
}

const AssemblyPage = () => {
  const { data, error, isError, isFetching, isLoading, refetch } = useQuery({
    queryKey: ['module', 'assembly'],
    queryFn: () => fetchModuleSnapshot('assembly'),
  });

  const rawParts = readParts(data?.content.parts);
  const rawSteps = readSteps(data?.content.steps);
  const inventory = rawParts ?? fallbackParts;
  const flowSteps = rawSteps ?? fallbackSteps;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const [placedByStep, setPlacedByStep] = useState<Record<string, string>>({});
  const [activePartId, setActivePartId] = useState<string | null>(null);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([
    '工位已就绪。可拖拽物料，也可先选择物料再点击安装位。',
  ]);
  const [feedback, setFeedback] = useState<Feedback>({
    tone: 'info',
    title: '开始装配',
    message: '从机架套件开始，按工艺顺序完成八个装配步骤。',
  });

  const completedStepIds = Object.keys(placedByStep);
  const currentStep = flowSteps[completedStepIds.length];
  const progress = Math.round((completedStepIds.length / flowSteps.length) * 100);
  const isFinished = completedStepIds.length === flowSteps.length;
  const usedPartIds = useMemo(() => new Set(Object.values(placedByStep)), [placedByStep]);
  const selectedPart = inventory.find((item) => item.id === selectedPartId) ?? null;
  const activePart = inventory.find((item) => item.id === activePartId) ?? null;

  const slotLabels = useMemo(() => {
    const mapping = new Map<string, string>();
    flowSteps.forEach((step) => {
      const part = inventory.find((item) => item.id === placedByStep[step.id]);
      if (!part) {
        return;
      }
      stepSlotGroups[step.id].forEach((slotId) => mapping.set(slotId, part.name));
    });
    return mapping;
  }, [flowSteps, inventory, placedByStep]);

  const activeSlots = currentStep ? new Set(stepSlotGroups[currentStep.id]) : new Set<string>();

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

  const handleDragEnd = (event: DragEndEvent) => {
    setActivePartId(null);
    const partId = String(event.active.id);
    const slotId = event.over?.id ? String(event.over.id) : null;

    if (!slotId) {
      setFeedback({
        tone: 'warning',
        title: '尚未安装',
        message: '请把物料放入一个明确的安装位。',
      });
      return;
    }

    attemptInstallation(partId, slotId);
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
        ? `现在点击“${currentStep.slot}”对应安装位，或执行当前步骤。`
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
    attemptInstallation(selectedPartId, stepSlotGroups[currentStep.id][0]);
  };

  const resetAssembly = () => {
    const confirmed = window.confirm('确定要重置装配进度吗？已完成的工序和质检记录将被清除。');
    if (!confirmed) {
      return;
    }

    setPlacedByStep({});
    setActivePartId(null);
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
      <PageHeader
        eyebrow="实训课程 / 装配实训"
        title="四轴无人机标准装配"
        description="按机架、供电、动力、控制和导航顺序完成装配。可拖拽物料，也可先选择物料再点击安装位。"
        status={headerStatus}
        actions={
          <Button
            type="button"
            variant="secondary"
            onClick={resetAssembly}
            disabled={isLoading || isError || (completedStepIds.length === 0 && !selectedPartId)}
          >
            重置进度
          </Button>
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
          <MetricsPanel>
            <MetricGrid>
              <Metric>
                <strong>{flowSteps.length}</strong>
                <span>工艺步骤</span>
              </Metric>
              <Metric>
                <strong>{completedStepIds.length}</strong>
                <span>已完成</span>
              </Metric>
              <Metric>
                <strong>{isFinished ? '完工' : (currentStep?.title ?? '待开始')}</strong>
                <span>当前工序</span>
              </Metric>
              <Metric>
                <strong>{progress}%</strong>
                <span>完成度</span>
              </Metric>
            </MetricGrid>
          </MetricsPanel>

          <FeedbackBanner tone={feedback.tone} title={feedback.title}>
            {feedback.message}
          </FeedbackBanner>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={(event) => setActivePartId(String(event.active.id))}
            onDragCancel={() => setActivePartId(null)}
            onDragEnd={handleDragEnd}
          >
            <AssemblyWorkspace asideWidth="360px">
              <Stack data-area="aside" gap={4}>
                <WorkPanel>
                  <Stack gap={3}>
                    <Inline wrap style={{ justifyContent: 'space-between' }}>
                      <SectionTitle>
                        {isFinished ? '全部工序完成' : `当前：${currentStep?.title}`}
                      </SectionTitle>
                      <StatusBadge tone={isFinished ? 'success' : 'info'}>
                        {isFinished ? '质检通过' : currentStep?.slot}
                      </StatusBadge>
                    </Inline>
                    <SectionText>
                      {isFinished ? '所有部件已按标准工序安装完成。' : currentStep?.instruction}
                    </SectionText>
                    <div>
                      <strong>已选物料：</strong>
                      <span>{selectedPart?.name ?? '未选择'}</span>
                    </div>
                    <Button
                      type="button"
                      onClick={executeCurrentStep}
                      disabled={!selectedPartId || isFinished}
                    >
                      安装到当前工位
                    </Button>
                  </Stack>
                </WorkPanel>

                <WorkPanel aria-labelledby="inventory-title">
                  <Stack gap={3}>
                    <div>
                      <SectionTitle id="inventory-title">物料区</SectionTitle>
                      <SectionText>选择物料后点击工位；也可使用鼠标、触摸或键盘拖放。</SectionText>
                    </div>
                    <InventoryGrid>
                      {inventory.map((part) => (
                        <DraggablePart
                          key={part.id}
                          part={part}
                          placed={usedPartIds.has(part.id)}
                          selected={selectedPartId === part.id}
                          onSelect={selectPart}
                        />
                      ))}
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
                        当前目标会高亮。点击其他工位会得到具体的工位校验反馈。
                      </SectionText>
                    </div>
                    <StatusBadge tone={isFinished ? 'success' : 'warning'}>
                      {isFinished ? '装配完成' : '工艺校验中'}
                    </StatusBadge>
                  </Inline>

                  <Blueprint>
                    <DroneStage>
                      <Arm rotate="0deg" />
                      <Arm rotate="90deg" />
                      <Arm rotate="45deg" />
                      <Arm rotate="-45deg" />
                      <CorePlate installed={Boolean(placedByStep.frame)} />

                      {stageSlots.map((slot) => (
                        <DropSlot
                          key={slot.id}
                          slot={slot}
                          active={activeSlots.has(slot.id)}
                          filled={slotLabels.has(slot.id)}
                          installedLabel={slotLabels.get(slot.id)}
                          onSelect={selectSlot}
                        />
                      ))}
                    </DroneStage>
                  </Blueprint>

                  <Progress label="工艺完成度" value={progress} />
                </Stack>
              </WorkPanel>

              <DragOverlay>
                {activePart ? (
                  <div style={{ width: 190 }}>
                    <PartCard type="button" dragging tabIndex={-1}>
                      <PartCode>{activePart.icon}</PartCode>
                      <PartName>{activePart.name}</PartName>
                      <PartMeta>{activePart.spec}</PartMeta>
                    </PartCard>
                  </div>
                ) : null}
              </DragOverlay>
            </AssemblyWorkspace>
          </DndContext>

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
                      const active = index === completedStepIds.length;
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
                              {complete ? '已完成' : active ? step.slot : '待执行'}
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
