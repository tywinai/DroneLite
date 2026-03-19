import { useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import {
  closestCenter,
  DndContext,
  DragEndEvent,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import {
  Badge,
  Button,
  ButtonRow,
  Hero,
  HeroEyebrow,
  HeroText,
  HeroTitle,
  LayoutGrid,
  PageShell,
  Panel,
  PanelHeader,
  PanelText,
  PanelTitle,
  ProgressBar,
  ProgressFill,
  SoftCard,
  StatCard,
  StatGrid,
  StatLabel,
  StatValue,
} from '@/components/sim/Workbench';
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

const InventoryGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 12px;
`;

const PartCard = styled.div<{ dragging?: boolean; placed?: boolean }>`
  padding: 14px;
  border-radius: 18px;
  border: 1px solid ${({ placed }) => (placed ? 'rgba(36, 132, 97, 0.24)' : 'rgba(16, 38, 58, 0.08)')};
  background: ${({ placed }) => (placed ? 'rgba(236, 248, 242, 0.96)' : 'rgba(255, 255, 255, 0.92)')};
  color: #10263a;
  opacity: ${({ dragging, placed }) => (dragging ? 0.5 : placed ? 0.72 : 1)};
  cursor: ${({ placed }) => (placed ? 'default' : 'grab')};
  touch-action: none;
  user-select: none;
  box-shadow: ${({ dragging }) => (dragging ? '0 18px 36px rgba(16, 38, 58, 0.18)' : 'none')};
`;

const StepList = styled.div`
  display: grid;
  gap: 10px;
`;

const StepCard = styled.div<{ active: boolean; complete: boolean }>`
  padding: 14px 16px;
  border-radius: 18px;
  border: 1px solid
    ${({ active, complete }) =>
      complete ? 'rgba(27, 138, 102, 0.26)' : active ? 'rgba(31, 110, 180, 0.26)' : 'rgba(16, 38, 58, 0.08)'};
  background:
    ${({ active, complete }) =>
      complete ? 'rgba(234, 248, 243, 0.96)' : active ? 'rgba(238, 245, 251, 0.96)' : 'rgba(255, 255, 255, 0.86)'};
`;

const Blueprint = styled.div`
  min-height: 640px;
  border-radius: 28px;
  padding: 18px;
  background:
    linear-gradient(rgba(129, 171, 202, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(129, 171, 202, 0.06) 1px, transparent 1px),
    linear-gradient(135deg, #091826 0%, #10253a 58%, #19344a 100%);
  background-size: 26px 26px, 26px 26px, auto;
  border: 1px solid rgba(135, 164, 191, 0.16);
  overflow: hidden;
`;

const DroneStage = styled.div`
  position: relative;
  width: 100%;
  min-height: 600px;
`;

const Arm = styled.div<{ rotate: string }>`
  position: absolute;
  top: 50%;
  left: 50%;
  width: 280px;
  height: 12px;
  transform: translate(-50%, -50%) rotate(${({ rotate }) => rotate});
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(230, 239, 245, 0.88), rgba(92, 148, 193, 0.82));
  opacity: 0.9;
`;

const CorePlate = styled.div<{ installed: boolean }>`
  position: absolute;
  top: 50%;
  left: 50%;
  width: 120px;
  height: 120px;
  transform: translate(-50%, -50%);
  border-radius: 28px;
  border: 2px solid ${({ installed }) => (installed ? '#6d96b5' : 'rgba(168, 196, 220, 0.32)')};
  background: ${({ installed }) => (installed ? 'rgba(219, 230, 237, 0.94)' : 'rgba(120, 148, 171, 0.2)')};
`;

const DropSlotShell = styled.div<{ top: string; left: string; size: 'sm' | 'md' | 'lg'; active: boolean; filled: boolean }>`
  position: absolute;
  top: ${({ top }) => top};
  left: ${({ left }) => left};
  width: ${({ size }) => (size === 'lg' ? '160px' : size === 'md' ? '132px' : '110px')};
  min-height: ${({ size }) => (size === 'lg' ? '100px' : '84px')};
  transform: translate(-50%, -50%);
  padding: 12px;
  border-radius: 20px;
  border: 1px dashed
    ${({ active, filled }) => (filled ? 'rgba(55, 163, 114, 0.24)' : active ? 'rgba(244, 208, 139, 0.72)' : 'rgba(218, 233, 244, 0.32)')};
  background:
    ${({ active, filled }) =>
      filled ? 'rgba(228, 244, 236, 0.92)' : active ? 'rgba(244, 208, 139, 0.12)' : 'rgba(228, 238, 245, 0.12)'};
  color: #eef4f7;
  transition: border-color 0.18s ease, background 0.18s ease;
`;

const ScrollBody = styled.div`
  max-height: 280px;
  overflow-y: auto;
  padding-right: 6px;
  overscroll-behavior: contain;
  scrollbar-width: thin;
`;

const fallbackParts: PartDefinition[] = [
  { id: 'frame-kit', name: '机架套件', icon: 'A1', spec: '450 级 X 架', note: '先锁紧上下板和四个机臂，确认对角尺寸一致。' },
  { id: 'pdb-board', name: '配电板 / 线束', icon: 'A2', spec: 'XT60 + PDB', note: '主电先进入配电板，再分发到电源模块和 ESC。' },
  { id: 'motor-set', name: '电机组', icon: 'B1', spec: '2212 x4', note: '按 Quad X 编号安装，注意顺逆时针位置。' },
  { id: 'esc-set', name: '电调组', icon: 'B2', spec: '30A x4', note: '靠近机臂布置，预留散热与走线空间。' },
  { id: 'controller', name: '飞控', icon: 'C1', spec: 'Pixhawk', note: '安装在重心附近，箭头朝前，并加减震。' },
  { id: 'power-module', name: '电源模块', icon: 'C2', spec: 'POWER1', note: '主电输入来自 PDB，5V 输出接入飞控 POWER1。' },
  { id: 'receiver', name: '接收机', icon: 'D1', spec: 'S.BUS', note: '布置在飞控侧面，天线远离高电流线束。' },
  { id: 'gps-mast', name: 'GPS / 指南针', icon: 'D2', spec: 'GPS1', note: '安装在机体上方桅杆，远离电调与主电线。' },
];

const fallbackSteps: AssemblyStep[] = [
  { id: 'frame', title: '固定机架', slot: '机架中心', partId: 'frame-kit', instruction: '完成机架上下板、机臂和起落架固定，校正 Quad X 对称。', inspection: '检查四臂夹角、对角尺寸和紧固扭矩。' },
  { id: 'pdb', title: '安装配电板', slot: '下层电源位', partId: 'pdb-board', instruction: '将 PDB 安装在机架下层，作为电池到 ESC / 电源模块的分配中枢。', inspection: '确认 XT60 方向、正负极和绝缘垫片。' },
  { id: 'motors', title: '安装电机组', slot: '四个机臂', partId: 'motor-set', instruction: '按 Quad X 标准把四个电机装到四个机臂末端。', inspection: '前右 M1、后左 M2、前左 M3、后右 M4，孔距和螺丝长度正确。' },
  { id: 'esc', title: '布置电调组', slot: '机臂电调位', partId: 'esc-set', instruction: '每个 ESC 对应一个机臂，靠近电机一侧固定，便于散热和走线。', inspection: '确保电调朝向一致，主电线回到 PDB，信号线朝向飞控。' },
  { id: 'controller', title: '安装飞控', slot: '飞控中心位', partId: 'controller', instruction: '飞控居中安装，箭头朝前，使用减震棉或减震柱。', inspection: '确认安装方向、重心位置和减震隔离。' },
  { id: 'power', title: '接入电源模块', slot: '电源模块位', partId: 'power-module', instruction: '电源模块主电输入接 PDB，5V 输出接飞控 POWER1。', inspection: '确认主电与稳压 5V 回路分离，不与 ESC 主电串错。' },
  { id: 'receiver', title: '安装接收机', slot: 'RC 侧挂位', partId: 'receiver', instruction: '接收机布置在飞控侧面，便于接入 DSM/SBUS 口。', inspection: '确认天线避开碳板、电调和主电线束。' },
  { id: 'gps', title: '安装 GPS / 指南针', slot: '上层桅杆位', partId: 'gps-mast', instruction: 'GPS 抬高安装在机体上方，保持前向一致。', inspection: '确认远离高电流回路和磁干扰源。' },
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

function DraggablePart({ part, placed }: { part: PartDefinition; placed: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: part.id,
    disabled: placed,
    data: { type: 'part', partId: part.id },
  });

  return (
    <PartCard
      ref={setNodeRef}
      dragging={isDragging}
      placed={placed}
      style={{ transform: CSS.Translate.toString(transform) }}
      {...attributes}
      {...listeners}
    >
      <Badge tone={placed ? 'green' : 'slate'}>{part.icon}</Badge>
      <div style={{ marginTop: 10, fontWeight: 700 }}>{part.name}</div>
      <div style={{ marginTop: 6, fontSize: 13, color: '#5d7588' }}>{part.spec}</div>
      <div style={{ marginTop: 8, fontSize: 12, lineHeight: 1.6, color: '#5d7588' }}>
        {placed ? '已装配到工位' : part.note}
      </div>
    </PartCard>
  );
}

function DropSlot({
  slot,
  active,
  filled,
  installedLabel,
}: {
  slot: SlotDefinition;
  active: boolean;
  filled: boolean;
  installedLabel?: string;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: slot.id, data: { type: 'slot', slotId: slot.id } });

  return (
    <DropSlotShell
      ref={setNodeRef}
      top={slot.top}
      left={slot.left}
      size={slot.size ?? 'sm'}
      active={active || isOver}
      filled={filled}
    >
      <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.04em' }}>{slot.title}</div>
      <div style={{ marginTop: 8, fontSize: 12, lineHeight: 1.55, color: filled ? '#33586f' : 'rgba(238, 244, 248, 0.72)' }}>
        {installedLabel ?? (active ? '当前目标工位' : '拖零件到这里')}
      </div>
    </DropSlotShell>
  );
}

const AssemblyPage = () => {
  const { data } = useQuery({
    queryKey: ['module', 'assembly'],
    queryFn: () => fetchModuleSnapshot('assembly'),
  });

  const rawParts = (data?.content.parts as PartDefinition[] | undefined) ?? [];
  const rawSteps = (data?.content.steps as AssemblyStep[] | undefined) ?? [];
  const useStandardAssemblyModel =
    rawParts.length === 0 ||
    rawSteps.length === 0 ||
    !rawParts.every((item) => 'spec' in item && 'note' in item) ||
    !rawSteps.every((item) => 'partId' in item && 'inspection' in item);

  const inventory = useStandardAssemblyModel ? fallbackParts : rawParts;
  const flowSteps = useStandardAssemblyModel ? fallbackSteps : rawSteps;

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const [placedByStep, setPlacedByStep] = useState<Record<string, string>>({});
  const [activePartId, setActivePartId] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>(['工位已就绪。按工艺顺序把零件拖到正确位置。']);

  const completedStepIds = Object.keys(placedByStep);
  const currentStep = flowSteps[completedStepIds.length];
  const progress = Math.round((completedStepIds.length / flowSteps.length) * 100);
  const isFinished = completedStepIds.length === flowSteps.length;
  const usedPartIds = new Set(Object.values(placedByStep));

  const slotLabels = useMemo(() => {
    const mapping = new Map<string, string>();
    flowSteps.forEach((step) => {
      const part = inventory.find((item) => item.id === placedByStep[step.id]);
      if (!part) {
        return;
      }
      stepSlotGroups[step.id].forEach((slotId) => {
        mapping.set(slotId, part.name);
      });
    });
    return mapping;
  }, [flowSteps, inventory, placedByStep]);

  const activeSlots = currentStep ? new Set(stepSlotGroups[currentStep.id]) : new Set<string>();

  const handleDragEnd = (event: DragEndEvent) => {
    setActivePartId(null);
    const partId = String(event.active.id);
    const slotId = event.over?.id ? String(event.over.id) : null;

    if (!slotId || !currentStep) {
      return;
    }

    if (usedPartIds.has(partId)) {
      return;
    }

    if (partId !== currentStep.partId) {
      const wrongPart = inventory.find((item) => item.id === partId);
      setLogs((prev) => [`顺序错误：当前工序应先安装“${currentStep.title}”，不是“${wrongPart?.name ?? partId}”。`, ...prev].slice(0, 8));
      return;
    }

    if (!stepSlotGroups[currentStep.id].includes(slotId)) {
      setLogs((prev) => [`工位错误：${currentStep.title} 应放到 “${currentStep.slot}” 对应区域。`, ...prev].slice(0, 8));
      return;
    }

    setPlacedByStep((prev) => ({ ...prev, [currentStep.id]: partId }));
    setLogs((prev) => [`质检通过：${currentStep.inspection}`, `装配完成：${currentStep.title}`, ...prev].slice(0, 8));
  };

  const resetAssembly = () => {
    setPlacedByStep({});
    setActivePartId(null);
    setLogs(['工位已复位。重新开始四轴装配流程。']);
  };

  const activePart = inventory.find((item) => item.id === activePartId) ?? null;

  return (
    <PageShell>
      <Hero>
        <HeroEyebrow>Assembly Workflow</HeroEyebrow>
        <HeroTitle>四轴无人机标准装配实训</HeroTitle>
        <HeroText>
          装配页改成了更接近行业培训的拖放工位模式，交互基于 `dnd-kit`。流程按 Quad X 四轴常见装配顺序推进：
          机架、配电板、电机、电调、飞控、电源模块、接收机、GPS，系统同时校验工序和工位，不再只是点按钮过关。
        </HeroText>
        <StatGrid>
          <StatCard>
            <StatLabel>工艺步骤</StatLabel>
            <StatValue>{flowSteps.length}</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>已完成</StatLabel>
            <StatValue>{completedStepIds.length}</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>当前工序</StatLabel>
            <StatValue>{isFinished ? '完工' : currentStep?.title ?? '待开始'}</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>完成度</StatLabel>
            <StatValue>{progress}%</StatValue>
          </StatCard>
        </StatGrid>
      </Hero>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={(event) => setActivePartId(String(event.active.id))}
        onDragCancel={() => setActivePartId(null)}
        onDragEnd={handleDragEnd}
      >
        <LayoutGrid>
          <Panel tone="dark">
            <PanelHeader>
              <div>
                <PanelTitle>装配工位图</PanelTitle>
                <PanelText>把零件拖到指定工位。当前步骤的目标区域会高亮，错误工位不会通过工艺检查。</PanelText>
              </div>
              <Badge tone={isFinished ? 'green' : 'amber'}>{isFinished ? '装配完成' : '工艺校验中'}</Badge>
            </PanelHeader>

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
                  />
                ))}
              </DroneStage>
            </Blueprint>

            <div style={{ marginTop: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, color: '#d4e0e8' }}>
                <span>工艺完成度</span>
                <span>{progress}%</span>
              </div>
              <ProgressBar>
                <ProgressFill value={progress} tone="green" />
              </ProgressBar>
            </div>
          </Panel>

          <div style={{ display: 'grid', gap: 20 }}>
            <Panel>
              <PanelHeader>
                <div>
                  <PanelTitle>物料区</PanelTitle>
                  <PanelText>拖拽物料到工位。已经装上的零件不会重复出现为可拖状态。</PanelText>
                </div>
              </PanelHeader>
              <InventoryGrid>
                {inventory.map((part) => (
                  <DraggablePart key={part.id} part={part} placed={usedPartIds.has(part.id)} />
                ))}
              </InventoryGrid>
              <ButtonRow style={{ marginTop: 16 }}>
                <Button variant="secondary" onClick={resetAssembly}>
                  重置流程
                </Button>
              </ButtonRow>
            </Panel>

            <Panel tone="accent">
              <PanelHeader>
                <div>
                  <PanelTitle>工艺步骤</PanelTitle>
                  <PanelText>工序顺序按四轴无人机常见装配逻辑排列，先结构与供电，再控制与导航。</PanelText>
                </div>
              </PanelHeader>
              <ScrollBody>
                <StepList>
                  {flowSteps.map((step, index) => {
                    const complete = Boolean(placedByStep[step.id]);
                    const active = index === completedStepIds.length;
                    return (
                      <StepCard key={step.id} active={active} complete={complete}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                          <div style={{ fontWeight: 700 }}>{step.title}</div>
                          <Badge tone={complete ? 'green' : active ? 'blue' : 'slate'}>{step.slot}</Badge>
                        </div>
                        <div style={{ marginTop: 8, fontSize: 14, lineHeight: 1.7, color: '#4e697d' }}>{step.instruction}</div>
                        <div style={{ marginTop: 8, fontSize: 12, lineHeight: 1.7, color: '#6e8798' }}>
                          质检点：{step.inspection}
                        </div>
                      </StepCard>
                    );
                  })}
                </StepList>
              </ScrollBody>
            </Panel>

            <Panel>
              <PanelHeader>
                <div>
                  <PanelTitle>装配日志</PanelTitle>
                  <PanelText>记录工位错误、工序错误和质检通过结果，方便复盘。</PanelText>
                </div>
              </PanelHeader>
              <ScrollBody>
                <div style={{ display: 'grid', gap: 10 }}>
                  {logs.map((entry) => (
                    <SoftCard key={entry}>
                      <div style={{ fontSize: 14, lineHeight: 1.7 }}>{entry}</div>
                    </SoftCard>
                  ))}
                </div>
              </ScrollBody>
            </Panel>
          </div>
        </LayoutGrid>

        <DragOverlay>
          {activePart ? (
            <div style={{ width: 190 }}>
              <PartCard dragging>
                <Badge tone="blue">{activePart.icon}</Badge>
                <div style={{ marginTop: 10, fontWeight: 700 }}>{activePart.name}</div>
                <div style={{ marginTop: 6, fontSize: 13, color: '#5d7588' }}>{activePart.spec}</div>
              </PartCard>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </PageShell>
  );
};

export default AssemblyPage;
