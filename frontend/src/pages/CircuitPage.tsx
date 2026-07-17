import { useEffect, useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowCounterClockwise,
  ArrowUUpLeft,
  Check,
  Lock,
  PlugsConnected,
  ShieldCheck,
  WarningCircle,
} from '@phosphor-icons/react';
import ReactFlow, {
  Background,
  BackgroundVariant,
  BaseEdge,
  Connection,
  ConnectionLineType,
  ConnectionMode,
  Controls,
  Edge,
  EdgeProps,
  Handle,
  Node,
  NodeChange,
  NodeProps,
  Position,
  ReactFlowProvider,
  applyNodeChanges,
  getSmoothStepPath,
} from 'reactflow';
import 'reactflow/dist/style.css';
import {
  buildCircuitIndex,
  getConnectionPortIds,
  getCircuitProgress,
  isCircuitStageComplete,
  normalizePortPair,
  parseCircuitCourse,
  validateConnectionAttempt,
  type CircuitComponent,
  type CircuitConnectionGroup,
  type CircuitCourseContent,
  type CircuitPort,
  type CircuitPortType,
  type CircuitStage,
} from '@/components/circuit/model';
import { Button, EmptyState, ErrorState, Inline, LoadingState, Panel, Progress, Stack, StatusBadge } from '@/components/ui/primitives';
import { FeedbackBanner, TrainingHeader } from '@/components/workbench';
import { fetchModuleSnapshot } from '@/services/api';

const wireColors: Record<CircuitPortType, string> = {
  vbat: '#d1494f',
  'regulated-5v': '#dc7b32',
  'power-ground': '#202a31',
  'signal-ground': '#71818c',
  pwm: '#d3a01f',
  'uart-tx': '#2c9365',
  'uart-rx': '#2d71bc',
  'i2c-sda': '#7a63a8',
  'i2c-scl': '#14858a',
};

const PageShell = styled.div`
  display: grid;
  min-width: 0;
  gap: ${({ theme }) => theme.spacing[3]};
`;

const WiringLayout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: ${({ theme }) => theme.spacing[4]};
  align-items: start;
  min-width: 0;

  @media (max-width: 1100px) {
    grid-template-columns: 1fr;
  }
`;

const CanvasTool = styled.section`
  min-width: 0;
`;

const WorkbenchAside = styled(Panel)`
  overflow: hidden;
`;

const AsideSection = styled.section`
  padding: ${({ theme }) => theme.spacing[4]};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  &:last-child {
    border-bottom: 0;
  }
`;

const GroupTabs = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(120px, 1fr));
  gap: ${({ theme }) => theme.spacing[2]};
  margin-top: ${({ theme }) => theme.spacing[2]};
  overflow-x: auto;
  padding-bottom: 2px;

  @media (max-width: 720px) {
    grid-template-columns: repeat(4, 132px);
  }
`;

const GroupButton = styled.button<{ $active: boolean }>`
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: 0 ${({ theme }) => theme.spacing[3]};
  border: 1px solid ${({ theme, $active }) => $active ? theme.colors.accent : theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, $active }) => $active ? theme.colors.accentSubtle : theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;

  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.focusRing};
    outline-offset: 2px;
  }
`;

const SectionHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  margin-bottom: ${({ theme }) => theme.spacing[3]};
`;

const TaskHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  padding-bottom: ${({ theme }) => theme.spacing[2]};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    align-items: flex-start;
    flex-direction: column;
  }
`;

const SectionTitle = styled.h2`
  margin: 0;
  font-size: 17px;
  line-height: 1.3;
`;

const SectionText = styled.p`
  margin: ${({ theme }) => theme.spacing[1]} 0 0;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;
  line-height: 1.6;
`;

const Checklist = styled.div`
  display: grid;
  margin-top: ${({ theme }) => theme.spacing[4]};
  border-top: 1px solid ${({ theme }) => theme.colors.border};
`;

const ChecklistRow = styled.label`
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[3]} 0;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  cursor: pointer;

  input {
    width: 20px;
    height: 20px;
    margin: 2px 0 0;
    accent-color: ${({ theme }) => theme.colors.accent};
  }

  input:disabled {
    cursor: not-allowed;
  }
`;

const ChecklistCopy = styled.span`
  display: grid;
  gap: 4px;

  strong {
    font-size: 14px;
  }

  span {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 13px;
    line-height: 1.55;
  }
`;

const CanvasShell = styled.div`
  position: relative;
  height: min(700px, calc(100dvh - 245px));
  min-height: 590px;
  margin-top: ${({ theme }) => theme.spacing[3]};
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: #eef4f7;
  overscroll-behavior: contain;

  .react-flow__attribution {
    display: none;
  }

  .react-flow__controls {
    border: 1px solid ${({ theme }) => theme.colors.border};
    box-shadow: none;
  }

  .react-flow__controls-button {
    background: ${({ theme }) => theme.colors.surface};
    color: ${({ theme }) => theme.colors.text};
    border-bottom-color: ${({ theme }) => theme.colors.border};
  }

  .react-flow__edge-path {
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .react-flow__edge.signal-flow .react-flow__edge-path {
    stroke-dasharray: 10 7;
    animation: signal-flow 1.25s linear infinite;
  }

  .react-flow__handle-valid,
  .react-flow__handle-connecting {
    box-shadow: none;
  }

  @keyframes signal-flow {
    to {
      stroke-dashoffset: -34;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .react-flow__edge.signal-flow .react-flow__edge-path {
      animation: none;
    }
  }

  @media (max-width: 768px) {
    height: 62dvh;
    min-height: 520px;
  }
`;

const OrientationMarker = styled.div`
  position: absolute;
  z-index: 4;
  top: 12px;
  left: 50%;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 9px;
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.xs};
  background: rgba(255, 255, 255, 0.9);
  color: ${({ theme }) => theme.colors.text};
  font-size: 11px;
  font-weight: 750;
  transform: translateX(-50%);
  pointer-events: none;
`;

const NodeShell = styled.div`
  width: 246px;
  overflow: hidden;
  border: 1px solid rgba(229, 239, 244, 0.22);
  border-radius: 8px;
  background: #142b3a;
  color: #f3f7f9;
  box-shadow: 0 10px 24px rgba(20, 43, 58, 0.16);
`;

const NodeHead = styled.div`
  padding: 12px 14px;
  border-bottom: 1px solid rgba(229, 239, 244, 0.14);

  strong {
    display: block;
    font-size: 14px;
  }

  span {
    display: block;
    margin-top: 4px;
    color: rgba(238, 246, 249, 0.68);
    font-size: 10px;
    line-height: 1.45;
  }
`;

const PortGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
  padding: 10px;
`;

const PortColumn = styled.div`
  display: grid;
  align-content: start;
  gap: 6px;
`;

const PortRow = styled.div<{ $side: 'left' | 'right'; $active: boolean; $target: boolean; $used: boolean }>`
  position: relative;
  min-height: 36px;
  display: flex;
  align-items: center;
  justify-content: ${({ $side }) => ($side === 'left' ? 'flex-start' : 'flex-end')};
  gap: 6px;
  padding: 7px 9px;
  border: 1px solid
    ${({ $active, $target }) =>
      $active ? 'rgba(247, 201, 103, 0.74)' : $target ? 'rgba(89, 207, 146, 0.74)' : 'rgba(255, 255, 255, 0.1)'};
  border-radius: 6px;
  background: ${({ $active, $target }) =>
    $active ? 'rgba(247, 201, 103, 0.14)' : $target ? 'rgba(89, 207, 146, 0.14)' : 'rgba(255, 255, 255, 0.04)'};
  opacity: ${({ $used }) => ($used ? 0.58 : 1)};
  font-size: 11px;
  font-weight: 650;
`;

const PortDot = styled.span<{ $tone: string }>`
  width: 10px;
  height: 10px;
  flex: 0 0 auto;
  border: 1px solid rgba(255, 255, 255, 0.58);
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ $tone }) => $tone};
`;

const Pin = styled.span`
  min-width: 24px;
  padding: 2px 4px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.1);
  color: rgba(245, 249, 251, 0.8);
  font-size: 9px;
  text-align: center;
`;

const BoardFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  margin-top: ${({ theme }) => theme.spacing[4]};

  @media (max-width: 720px) {
    align-items: stretch;
    flex-direction: column;
  }
`;

const TaskList = styled.div`
  display: grid;
  max-height: 260px;
  overflow-y: auto;
  border-top: 1px solid ${({ theme }) => theme.colors.border};
  scrollbar-width: thin;
`;

const TaskRow = styled.div`
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[3]} 0;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  font-size: 13px;
  line-height: 1.5;
`;

const TaskState = styled.span<{ $done: boolean }>`
  width: 22px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid ${({ theme, $done }) => ($done ? theme.colors.success : theme.colors.borderStrong)};
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme, $done }) => ($done ? theme.colors.successSubtle : theme.colors.surface)};
  color: ${({ theme, $done }) => ($done ? theme.colors.success : theme.colors.textMuted)};
`;

const FieldLabel = styled.label`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  font-size: 13px;
  font-weight: 650;
`;

const Select = styled.select`
  width: 100%;
  min-height: 44px;
  padding: 0 ${({ theme }) => theme.spacing[3]};
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  font: inherit;

  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.focusRing};
    outline-offset: 1px;
  }
`;

const LegendGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[2]};
`;

const LegendItem = styled.div`
  min-width: 0;
  display: grid;
  grid-template-columns: 12px minmax(0, 1fr);
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[2]};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.xs};
  background: ${({ theme }) => theme.colors.surfaceRaised};
  font-size: 11px;

  strong {
    display: block;
    overflow-wrap: anywhere;
  }

  small {
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;

const CompletionGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[3]};
  margin-top: ${({ theme }) => theme.spacing[4]};

  @media (max-width: 640px) {
    grid-template-columns: 1fr;
  }
`;

const CompletionItem = styled.div`
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[3]};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.successSubtle};
  font-size: 13px;
`;

interface WiringNodeData {
  component: CircuitComponent;
  ports: CircuitPort[];
  activeSourcePortId: string | null;
  validTargetIds: ReadonlySet<string>;
  usedPortIds: ReadonlySet<string>;
}

const handleId = (portId: string) => `port:${portId}`;
const portIdFromHandle = (handle?: string | null) => handle?.replace(/^port:/, '') ?? '';

function balancePorts(ports: CircuitPort[]) {
  if (ports.length <= 4 && new Set(ports.map(({ side }) => side)).size > 1) return ports;
  const split = Math.ceil(ports.length / 2);
  return ports.map((port, index) => ({ ...port, side: index < split ? 'left' as const : 'right' as const }));
}

const WiringNode = ({ data }: NodeProps<WiringNodeData>) => {
  const leftPorts = data.ports.filter(({ side }) => side === 'left');
  const rightPorts = data.ports.filter(({ side }) => side === 'right');

  const renderPort = (port: CircuitPort) => {
    const active = data.activeSourcePortId === port.id;
    const target = data.validTargetIds.has(port.id);
    const used = data.usedPortIds.has(port.id);
    const dot = <PortDot $tone={wireColors[port.type]} aria-hidden="true" />;
    return (
      <PortRow key={port.id} $side={port.side} $active={active} $target={target} $used={used}>
        {port.side === 'left' ? (
          <Handle id={handleId(port.id)} type="source" position={Position.Left} style={{ width: 20, height: 20, left: -10, background: wireColors[port.type], border: '2px solid #fff' }} />
        ) : null}
        {port.side === 'left' ? dot : null}
        <span>{port.label}</span>
        <Pin>{port.pin}</Pin>
        {port.side === 'right' ? dot : null}
        {port.side === 'right' ? (
          <Handle id={handleId(port.id)} type="source" position={Position.Right} style={{ width: 20, height: 20, right: -10, background: wireColors[port.type], border: '2px solid #fff' }} />
        ) : null}
      </PortRow>
    );
  };

  return (
    <NodeShell>
      <NodeHead>
        <strong>{data.component.name}</strong>
        <span>{data.component.location}</span>
      </NodeHead>
      <PortGrid>
        <PortColumn>{leftPorts.map(renderPort)}</PortColumn>
        <PortColumn>{rightPorts.map(renderPort)}</PortColumn>
      </PortGrid>
    </NodeShell>
  );
};

const CircuitEdge = ({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, style, data }: EdgeProps) => {
  const lane = typeof data?.lane === 'number' ? data.lane : 0;
  const [path] = getSmoothStepPath({
    sourceX,
    sourceY: sourceY + lane * 10,
    targetX,
    targetY: targetY + lane * 10,
    sourcePosition,
    targetPosition,
    borderRadius: 16,
    offset: 24 + Math.abs(lane) * 12,
  });
  return <BaseEdge id={id} path={path} style={style} />;
};

const nodeTypes = { wiringNode: WiringNode };
const edgeTypes = { circuitEdge: CircuitEdge };

const stagePositions: Record<string, Record<string, { x: number; y: number }>> = {
  'power-distribution': {
    esc3: { x: 20, y: 20 },
    esc2: { x: 20, y: 390 },
    pdb: { x: 390, y: 150 },
    'power-module': { x: 780, y: 20 },
    esc1: { x: 780, y: 220 },
    esc4: { x: 780, y: 420 },
  },
  'controller-power': { 'power-module': { x: 100, y: 180 }, controller: { x: 590, y: 180 } },
  'actuator-signals': {
    esc3: { x: 20, y: 20 },
    esc2: { x: 20, y: 380 },
    controller: { x: 390, y: 140 },
    esc1: { x: 790, y: 20 },
    esc4: { x: 790, y: 380 },
  },
  avionics: { gps: { x: 80, y: 40 }, controller: { x: 420, y: 180 }, receiver: { x: 800, y: 390 } },
  'final-inspection': { battery: { x: 100, y: 210 }, pdb: { x: 600, y: 210 } },
};

function buildStageNodes(
  course: CircuitCourseContent,
  view: Pick<CircuitStage | CircuitConnectionGroup, 'id' | 'componentIds' | 'connectionIds'>,
  activeSourcePortId: string | null,
  validTargetIds: ReadonlySet<string>,
  usedPortIds: ReadonlySet<string>
): Node<WiringNodeData>[] {
  const index = buildCircuitIndex(course);
  const stagePortIds = getConnectionPortIds(course, view.connectionIds);
  return view.componentIds.flatMap((componentId, componentIndex) => {
    const component = index.components.get(componentId);
    if (!component) return [];
    const ports = balancePorts(component.ports.filter(({ id }) => stagePortIds.has(id)));
    const fallbackPosition = { x: (componentIndex % 3) * 330 + 40, y: Math.floor(componentIndex / 3) * 300 + 60 };
    return [{
      id: component.id,
      type: 'wiringNode',
      position: stagePositions[view.id]?.[component.id] ?? fallbackPosition,
      draggable: true,
      selectable: false,
      data: { component, ports, activeSourcePortId, validTargetIds, usedPortIds },
    }];
  });
}

function buildStageEdges(
  course: CircuitCourseContent,
  view: Pick<CircuitStage | CircuitConnectionGroup, 'connectionIds'>,
  connectedRuleIds: readonly string[]
): Edge[] {
  const index = buildCircuitIndex(course);
  const pairCounts = new Map<string, number>();
  return connectedRuleIds.flatMap((ruleId) => {
    if (!view.connectionIds.includes(ruleId)) return [];
    const rule = index.connections.get(ruleId);
    const source = rule ? index.ports.get(rule.fromPortId) : null;
    const target = rule ? index.ports.get(rule.toPortId) : null;
    if (!rule || !source || !target) return [];
    const nodePair = normalizePortPair(source.component.id, target.component.id);
    const count = pairCounts.get(nodePair) ?? 0;
    pairCounts.set(nodePair, count + 1);
    const lane = count === 0 ? 0 : Math.ceil(count / 2) * (count % 2 === 1 ? 1 : -1);
    const signal = !['vbat', 'regulated-5v', 'power-ground', 'signal-ground'].includes(rule.wireType);
    return [{
      id: rule.id,
      source: source.component.id,
      target: target.component.id,
      sourceHandle: handleId(rule.fromPortId),
      targetHandle: handleId(rule.toPortId),
      type: 'circuitEdge',
      className: signal ? 'signal-flow' : undefined,
      data: { lane, wireType: rule.wireType },
      style: { stroke: wireColors[rule.wireType], strokeWidth: 3, opacity: 0.94 },
      zIndex: 2 + Math.abs(lane),
    }];
  });
}

type FeedbackState = { tone: 'info' | 'success' | 'warning' | 'danger'; title: string; explanation: string; risk?: string };
type CircuitMode = 'safety' | 'wiring' | 'inspection';

function CircuitTraining({ course, isFetching }: { course: CircuitCourseContent; isFetching: boolean }) {
  const index = useMemo(() => buildCircuitIndex(course), [course]);
  const safetyStage = course.stages.find(({ id }) => id === 'safety') ?? course.stages[0];
  const wiringStage = course.stages.find(({ id }) => id === 'wiring') ?? course.stages[1];
  const inspectionStage = course.stages.find(({ id }) => id === 'final-inspection') ?? course.stages.at(-1)!;
  const [mode, setMode] = useState<CircuitMode>('safety');
  const [activeGroupIndex, setActiveGroupIndex] = useState(0);
  const [connectedRuleIds, setConnectedRuleIds] = useState<string[]>([]);
  const [checkedChecklistIds, setCheckedChecklistIds] = useState<string[]>([]);
  const [activeSourcePortId, setActiveSourcePortId] = useState<string | null>(null);
  const [sourcePortId, setSourcePortId] = useState('');
  const [targetPortId, setTargetPortId] = useState('');
  const [feedback, setFeedback] = useState<FeedbackState>({
    tone: 'warning',
    title: '先完成安全隔离',
    explanation: '接线、改线和通断检查期间必须保持动力电池断开，并拆除螺旋桨。',
  });

  const connectedSet = useMemo(() => new Set(connectedRuleIds), [connectedRuleIds]);
  const checkedSet = useMemo(() => new Set(checkedChecklistIds), [checkedChecklistIds]);
  const activeStage = mode === 'safety' ? safetyStage : mode === 'wiring' ? wiringStage : inspectionStage;
  const activeGroup = course.groups[activeGroupIndex] ?? course.groups[0];
  const activeView = mode === 'wiring' ? activeGroup : activeStage;
  const activeRules = useMemo(
    () => activeView.connectionIds.flatMap((id) => {
      const rule = index.connections.get(id);
      return rule ? [rule] : [];
    }),
    [activeView, index]
  );
  const activeChecklist = useMemo(
    () => activeStage.checklistIds.flatMap((id) => {
      const item = index.checklists.get(id);
      return item ? [item] : [];
    }),
    [activeStage, index]
  );
  const stageComplete = isCircuitStageComplete(activeStage, connectedSet, checkedSet);
  const safetyComplete = isCircuitStageComplete(safetyStage, connectedSet, checkedSet);
  const wiringComplete = isCircuitStageComplete(wiringStage, connectedSet, checkedSet);
  const courseComplete = isCircuitStageComplete(inspectionStage, connectedSet, checkedSet) && wiringComplete && safetyComplete;
  const progress = getCircuitProgress(course, connectedSet, checkedSet);
  const checklistReady = activeStage.checklistIds.every((id) => checkedSet.has(id));
  const stagePortIds = useMemo(() => getConnectionPortIds(course, activeView.connectionIds), [activeView, course]);
  const usedPortIds = useMemo(
    () => new Set(connectedRuleIds.flatMap((id) => {
      const rule = index.connections.get(id);
      return rule ? [rule.fromPortId, rule.toPortId] : [];
    })),
    [connectedRuleIds, index]
  );
  const validTargetIds = useMemo(() => {
    if (!activeSourcePortId || !checklistReady || usedPortIds.has(activeSourcePortId)) return new Set<string>();
    return new Set(activeRules.flatMap((rule) => {
      if (connectedSet.has(rule.id)) return [];
      if (rule.fromPortId === activeSourcePortId) return [rule.toPortId];
      if (rule.toPortId === activeSourcePortId) return [rule.fromPortId];
      return [];
    }));
  }, [activeRules, activeSourcePortId, checklistReady, connectedSet, usedPortIds]);
  const baseNodes = useMemo(
    () => buildStageNodes(course, activeView, activeSourcePortId, validTargetIds, usedPortIds),
    [activeSourcePortId, activeView, course, usedPortIds, validTargetIds]
  );
  const [layoutNodes, setLayoutNodes] = useState<Node<WiringNodeData>[]>(baseNodes);
  const edges = useMemo(() => buildStageEdges(course, activeView, connectedRuleIds), [activeView, connectedRuleIds, course]);

  useEffect(() => {
    setLayoutNodes(baseNodes);
  }, [baseNodes]);

  const stagePorts = useMemo(
    () => Array.from(index.ports.entries()).filter(([id]) => stagePortIds.has(id) && !usedPortIds.has(id)),
    [index, stagePortIds, usedPortIds]
  );
  const targetOptions = useMemo(() => {
    const source = index.ports.get(sourcePortId);
    if (!source) return [];
    return stagePorts.filter(([id, entry]) => id !== sourcePortId && entry.component.id !== source.component.id);
  }, [index, sourcePortId, stagePorts]);
  const activeLegend = useMemo(() => {
    const types = new Set(Array.from(stagePortIds).flatMap((id) => {
      const entry = index.ports.get(id);
      return entry ? [entry.port.type] : [];
    }));
    return course.legend.filter(({ type }) => types.has(type));
  }, [course.legend, index, stagePortIds]);
  const lastRuleId = connectedRuleIds.at(-1);
  const canUndo = Boolean(lastRuleId && activeView.connectionIds.includes(lastRuleId));
  const checklistLocked = mode === 'inspection' && activeRules.some(({ id }) => connectedSet.has(id));
  const phaseProgressLabel = activeStage.connectionIds.length > 0
    ? `${activeStage.connectionIds.filter((id) => connectedSet.has(id)).length}/${activeStage.connectionIds.length} 条连接`
    : `${activeStage.checklistIds.filter((id) => checkedSet.has(id)).length}/${activeStage.checklistIds.length} 项检查`;
  const viewProgressLabel = `${activeView.connectionIds.filter((id) => connectedSet.has(id)).length}/${activeView.connectionIds.length}`;

  const changeMode = (nextMode: CircuitMode) => {
    if (nextMode === 'wiring' && !safetyComplete) return;
    if (nextMode === 'inspection' && !wiringComplete) return;
    setMode(nextMode);
    setActiveSourcePortId(null);
    setSourcePortId('');
    setTargetPortId('');
    const stage = nextMode === 'safety' ? safetyStage : nextMode === 'wiring' ? wiringStage : inspectionStage;
    setFeedback({ tone: 'info', title: stage.title, explanation: stage.instruction });
  };

  const selectGroup = (indexValue: number) => {
    const group = course.groups[indexValue];
    setActiveGroupIndex(indexValue);
    setActiveSourcePortId(null);
    setSourcePortId('');
    setTargetPortId('');
    setFeedback({ tone: 'info', title: group.title, explanation: `${group.objective} 可随时切换到其他系统继续布线。` });
  };

  const attemptConnection = (from: string, to: string) => {
    const result = validateConnectionAttempt({
      sourcePortId: from,
      targetPortId: to,
      activeStageId: activeStage.id,
      connectedRuleIds: connectedSet,
      checkedChecklistIds: checkedSet,
      course,
    });
    if (result.status === 'invalid') {
      setFeedback({ tone: result.reason === 'polarity' ? 'danger' : 'warning', title: result.title, explanation: result.explanation, risk: result.risk });
      return;
    }
    setConnectedRuleIds((current) => current.includes(result.rule.id) ? current : [...current, result.rule.id]);
    setFeedback({ tone: 'success', title: `${result.title} · ${result.rule.instruction}`, explanation: result.explanation, risk: result.risk });
    setActiveSourcePortId(null);
    setSourcePortId('');
    setTargetPortId('');
  };

  const isValidDrop = (connection: Connection) => {
    const from = portIdFromHandle(connection.sourceHandle);
    const to = portIdFromHandle(connection.targetHandle);
    const source = index.ports.get(from);
    const target = index.ports.get(to);
    return Boolean(
      checklistReady && from && to && from !== to && source && target &&
      source.component.id !== target.component.id && stagePortIds.has(from) && stagePortIds.has(to) &&
      !usedPortIds.has(from) && !usedPortIds.has(to)
    );
  };

  const toggleChecklist = (id: string, checked: boolean) => {
    setCheckedChecklistIds((current) => checked ? [...current, id] : current.filter((item) => item !== id));
    const item = index.checklists.get(id);
    if (item) {
      setFeedback({
        tone: checked ? 'success' : 'warning',
        title: checked ? `已确认 · ${item.label}` : `已取消 · ${item.label}`,
        explanation: item.detail,
        risk: item.risk,
      });
    }
  };

  const restart = () => {
    setConnectedRuleIds([]);
    setCheckedChecklistIds([]);
    setMode('safety');
    setActiveGroupIndex(0);
    setSourcePortId('');
    setTargetPortId('');
    setFeedback({ tone: 'warning', title: '训练已重新开始', explanation: '先完成断电、拆桨和工位检查。' });
  };

  return (
    <PageShell>
      <TrainingHeader
        eyebrow="实训模块 / 电路连接"
        title="四轴无人机电气装配工作台"
        meta="断电无桨 · 四系统自由布线 · 最终上电检查"
        status={
          <Inline wrap>
            {courseComplete ? <StatusBadge tone="success">上电前检查通过</StatusBadge> : null}
            <StatusBadge tone="warning">PX4 Quad X 参考</StatusBadge>
            {isFetching ? <StatusBadge>同步中</StatusBadge> : null}
          </Inline>
        }
        progress={{
          ariaLabel: '电路训练进度',
          label: `当前：${mode === 'wiring' ? activeGroup.shortTitle : activeStage.shortTitle}`,
          value: progress,
          detail: `${phaseProgressLabel} · 总进度 ${progress}%`,
        }}
      />

      <WiringLayout>
        <CanvasTool>
          <TaskHeader>
            <div>
              <SectionTitle>
                {mode === 'wiring' ? activeGroup.title : activeStage.title}
              </SectionTitle>
              <SectionText>
                <strong>{activeStage.id === 'wiring' ? '当前系统：' : '本阶段目标：'}</strong>
                {activeStage.id === 'wiring' ? activeGroup.objective : activeStage.objective}
              </SectionText>
            </div>
            <Inline wrap>
              <StatusBadge tone={stageComplete ? 'success' : 'neutral'}>{stageComplete ? '已完成' : phaseProgressLabel}</StatusBadge>
              {mode === 'wiring' ? (
                <Button type="button" variant="secondary" disabled={!wiringComplete} onClick={() => changeMode('inspection')} title={wiringComplete ? '打开上电前检查' : '完成全部 29 条断电布线后可用'}>
                  {wiringComplete ? <ShieldCheck size={17} /> : <Lock size={17} />}上电前检查
                </Button>
              ) : null}
              {mode === 'inspection' && !courseComplete ? (
                <Button type="button" variant="secondary" onClick={() => changeMode('wiring')}>返回布线</Button>
              ) : null}
            </Inline>
          </TaskHeader>

          {mode === 'wiring' ? (
            <div>
              <GroupTabs role="tablist" aria-label="画布范围">
                {course.groups.map((group, indexValue) => {
                  const active = indexValue === activeGroupIndex;
                  return (
                    <GroupButton
                      key={group.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      $active={active}
                      onClick={() => selectGroup(indexValue)}
                    >
                      <PlugsConnected size={15} />{group.shortTitle}
                    </GroupButton>
                  );
                })}
              </GroupTabs>
            </div>
          ) : null}

          {courseComplete && mode === 'inspection' ? (
            <Stack gap={4} style={{ marginTop: 24 }}>
              <FeedbackBanner tone="success" title="全流程检查完成">
                31 条电气连接与 7 项安全检查均已完成。首次真实上电仍须保持无桨，并准备随时断开动力电池。
              </FeedbackBanner>
              <CompletionGrid>
                {course.stages.map((stage) => (
                  <CompletionItem key={stage.id}>
                    <TaskState $done><Check size={15} weight="bold" /></TaskState>
                    <div><strong>{stage.title}</strong><div>{stage.objective}</div></div>
                  </CompletionItem>
                ))}
              </CompletionGrid>
            </Stack>
          ) : (
            <>
              {activeChecklist.length > 0 ? (
                <Checklist>
                  {activeChecklist.map((item) => (
                    <ChecklistRow key={item.id}>
                      <input
                        type="checkbox"
                        checked={checkedSet.has(item.id)}
                        disabled={checklistLocked}
                        onChange={(event) => toggleChecklist(item.id, event.target.checked)}
                      />
                      <ChecklistCopy><strong>{item.label}</strong><span>{item.detail}</span></ChecklistCopy>
                    </ChecklistRow>
                  ))}
                </Checklist>
              ) : null}

              {activeRules.length > 0 ? (
                <CanvasShell aria-label={`${activeView.title}接线画布`}>
                  <OrientationMarker><span aria-hidden="true">↑</span> 机头 / FRONT</OrientationMarker>
                  <ReactFlowProvider>
                    <ReactFlow
                      key={activeView.id}
                      nodes={layoutNodes}
                      edges={edges}
                      nodeTypes={nodeTypes}
                      edgeTypes={edgeTypes}
                      onNodesChange={(changes: NodeChange[]) => setLayoutNodes((current) => applyNodeChanges(changes, current))}
                      onConnect={(connection) => attemptConnection(portIdFromHandle(connection.sourceHandle), portIdFromHandle(connection.targetHandle))}
                      onConnectStart={(_event, params) => setActiveSourcePortId(portIdFromHandle(params.handleId))}
                      onConnectEnd={() => setActiveSourcePortId(null)}
                      isValidConnection={isValidDrop}
                      nodesDraggable
                      nodesConnectable={checklistReady}
                      elementsSelectable={false}
                      fitView
                      fitViewOptions={{ padding: 0.18, maxZoom: 1.1 }}
                      connectionMode={ConnectionMode.Loose}
                      connectionLineType={ConnectionLineType.SmoothStep}
                      defaultEdgeOptions={{ type: 'circuitEdge', style: { strokeWidth: 3 } }}
                      minZoom={0.42}
                      maxZoom={1.7}
                      zoomOnScroll={false}
                      panOnScroll={false}
                      preventScrolling={false}
                      zoomOnPinch
                      panOnDrag
                      zoomOnDoubleClick={false}
                    >
                      <Background color="#b9cbd6" gap={24} size={1} variant={BackgroundVariant.Dots} />
                      <Controls showInteractive={false} position="bottom-right" />
                    </ReactFlow>
                  </ReactFlowProvider>
                </CanvasShell>
              ) : null}
            </>
          )}

          <BoardFooter>
            <div style={{ flex: 1, minWidth: 180 }}><Progress label="课程完成度" value={progress} /></div>
            <Inline wrap>
              {activeRules.length > 0 ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!canUndo}
                    title="撤销当前系统最近一条连接"
                    onClick={() => {
                      const removed = connectedRuleIds.at(-1);
                      setConnectedRuleIds((current) => current.slice(0, -1));
                      setFeedback({ tone: 'info', title: '已撤销最近连接', explanation: removed ? index.connections.get(removed)?.instruction ?? '可重新连接该端口。' : '当前没有可撤销连接。' });
                    }}
                  >
                    <ArrowUUpLeft size={17} />撤销
                  </Button>
                  <Button type="button" variant="secondary" title="恢复当前系统设备位置" onClick={() => setLayoutNodes(baseNodes)}>
                    <ArrowCounterClockwise size={17} />恢复布局
                  </Button>
                </>
              ) : null}
              <Button type="button" variant="ghost" onClick={restart}>重新开始</Button>
            </Inline>
          </BoardFooter>

          {mode === 'safety' && stageComplete ? (
            <Inline wrap style={{ justifyContent: 'flex-end', marginTop: 16 }}>
              <Button type="button" onClick={() => changeMode('wiring')}>
                确认安全状态并开始布线
              </Button>
            </Inline>
          ) : null}
        </CanvasTool>

        <WorkbenchAside>
          <AsideSection>
            <SectionHeader>
              <div>
                <SectionTitle>{activeStage.id === 'wiring' ? `${activeGroup.title}任务` : '本阶段任务'}</SectionTitle>
                <SectionText>{activeStage.id === 'wiring' ? `当前系统 ${viewProgressLabel}，可随时切换其他系统。` : '安全与最终检查是接电操作的强制门禁。'}</SectionText>
              </div>
            </SectionHeader>
            {activeRules.length > 0 ? (
              <TaskList>
                {activeRules.map((rule) => (
                  <TaskRow key={rule.id}>
                    <TaskState $done={connectedSet.has(rule.id)}>{connectedSet.has(rule.id) ? <Check size={14} weight="bold" /> : <PlugsConnected size={14} />}</TaskState>
                    <div><strong>{rule.instruction}</strong><div style={{ color: '#5e7180', marginTop: 3 }}>{rule.verification}</div></div>
                  </TaskRow>
                ))}
              </TaskList>
            ) : (
              <TaskList>
                {activeChecklist.map((item) => (
                  <TaskRow key={item.id}>
                    <TaskState $done={checkedSet.has(item.id)}>{checkedSet.has(item.id) ? <Check size={14} weight="bold" /> : <ShieldCheck size={14} />}</TaskState>
                    <div><strong>{item.label}</strong><div style={{ color: '#5e7180', marginTop: 3 }}>{item.detail}</div></div>
                  </TaskRow>
                ))}
              </TaskList>
            )}
          </AsideSection>

          {activeRules.length > 0 ? (
            <AsideSection>
              <SectionHeader><div><SectionTitle>端口选择接线</SectionTitle><SectionText>键盘或触屏可选择任意可见目标；错接会解释原因，不会计入进度。</SectionText></div></SectionHeader>
              <Stack gap={3}>
                <FieldLabel>
                  起始端口
                  <Select aria-label="端口选择起始端口" value={sourcePortId} disabled={!checklistReady} onChange={(event) => { setSourcePortId(event.target.value); setTargetPortId(''); }}>
                    <option value="">请选择当前系统端口</option>
                    {stagePorts.map(([id, entry]) => <option key={id} value={id}>{entry.component.name} · {entry.port.label} [{entry.port.pin}]</option>)}
                  </Select>
                </FieldLabel>
                <FieldLabel>
                  目标端口
                  <Select aria-label="端口选择目标端口" value={targetPortId} disabled={!sourcePortId || !checklistReady} onChange={(event) => setTargetPortId(event.target.value)}>
                    <option value="">请选择另一设备端口</option>
                    {targetOptions.map(([id, entry]) => <option key={id} value={id}>{entry.component.name} · {entry.port.label} [{entry.port.pin}]</option>)}
                  </Select>
                </FieldLabel>
                <Button type="button" disabled={!sourcePortId || !targetPortId || !checklistReady} onClick={() => attemptConnection(sourcePortId, targetPortId)}>
                  <PlugsConnected size={18} />验证并连接
                </Button>
              </Stack>
            </AsideSection>
          ) : null}

          <AsideSection aria-live={feedback.tone === 'danger' ? 'assertive' : 'polite'}>
            <StatusBadge tone={feedback.tone}>{feedback.title}</StatusBadge>
            <div>{feedback.explanation}</div>
            {feedback.risk ? <div style={{ marginTop: 8 }}><WarningCircle size={16} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />风险：{feedback.risk}</div> : null}
          </AsideSection>

          {activeLegend.length > 0 ? (
            <AsideSection>
              <SectionHeader><div><SectionTitle>当前线束图例</SectionTitle><SectionText>颜色、名称和针脚符号共同识别线路。</SectionText></div></SectionHeader>
              <LegendGrid>
                {activeLegend.map((item) => (
                  <LegendItem key={item.type}>
                    <PortDot $tone={wireColors[item.type]} />
                    <span><strong>{item.label}</strong><small>{item.symbol}</small></span>
                  </LegendItem>
                ))}
              </LegendGrid>
            </AsideSection>
          ) : null}

          <AsideSection>
            <SectionHeader><div><SectionTitle>适用边界</SectionTitle><SectionText>教学参考不能替代具体硬件手册。</SectionText></div></SectionHeader>
            <SectionText style={{ margin: 0 }}>{course.profile.disclaimer}</SectionText>
          </AsideSection>
        </WorkbenchAside>
      </WiringLayout>
    </PageShell>
  );
}

const CircuitPage = () => {
  const query = useQuery({ queryKey: ['module', 'circuit'], queryFn: () => fetchModuleSnapshot('circuit') });
  const course = useMemo(() => parseCircuitCourse(query.data?.content), [query.data?.content]);

  if (query.isLoading) return <LoadingState label="正在加载电路连接训练" />;
  if (query.isError) {
    return <ErrorState description={query.error instanceof Error ? query.error.message : '无法加载电路训练数据，请检查连接后重试。'} onRetry={() => void query.refetch()} />;
  }
  if (!course) {
    return <EmptyState title="电路课程配置无效" description="课程端口、阶段或连接引用不完整。请联系教师或管理员检查课程版本。" action={<Button onClick={() => void query.refetch()}>重新加载</Button>} />;
  }
  return <CircuitTraining course={course} isFetching={query.isFetching} />;
};

export default CircuitPage;
