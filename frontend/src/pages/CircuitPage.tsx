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
  grid-template-columns: repeat(5, minmax(96px, 1fr));
  gap: ${({ theme }) => theme.spacing[2]};
  margin-top: ${({ theme }) => theme.spacing[2]};
  overflow-x: auto;
  padding-bottom: 2px;

  @media (max-width: 720px) {
    grid-template-columns: repeat(5, 116px);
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

type DeviceKind = 'pdb' | 'esc' | 'fc' | 'power' | 'battery' | 'receiver' | 'gps';

const deviceKind = (id: string): DeviceKind => {
  if (id === 'pdb') return 'pdb';
  if (id === 'controller') return 'fc';
  if (id === 'power-module') return 'power';
  if (id === 'battery') return 'battery';
  if (id === 'receiver') return 'receiver';
  if (id === 'gps') return 'gps';
  if (id.startsWith('esc')) return 'esc';
  return 'fc';
};

// 每种硬件的外观特征：底色、边框、丝印文字色，以及右上角的类型徽标。
const chassisStyle: Record<DeviceKind, { bg: string; border: string; text: string; sub: string; tag: string; tagBg: string; terminal: 'pad' | 'lead' | 'plug' }> = {
  pdb: {
    bg: 'linear-gradient(155deg, #10402f 0%, #0c3325 100%)',
    border: '#1c6b4d',
    text: '#e8f6ee',
    sub: 'rgba(210, 240, 224, 0.62)',
    tag: 'PDB',
    tagBg: 'rgba(200, 137, 47, 0.9)',
    terminal: 'pad',
  },
  esc: {
    bg: 'linear-gradient(160deg, #1b1d22 0%, #101216 100%)',
    border: '#3a3f47',
    text: '#eef1f4',
    sub: 'rgba(226, 232, 238, 0.55)',
    tag: 'ESC',
    tagBg: 'rgba(209, 73, 79, 0.9)',
    terminal: 'lead',
  },
  fc: {
    bg: 'linear-gradient(160deg, #262d37 0%, #1a1f27 100%)',
    border: '#454e5b',
    text: '#f2f6fa',
    sub: 'rgba(226, 234, 242, 0.6)',
    tag: 'FC',
    tagBg: 'rgba(45, 113, 188, 0.92)',
    terminal: 'plug',
  },
  power: {
    bg: 'linear-gradient(160deg, #123a3c 0%, #0d2c2e 100%)',
    border: '#1f6f72',
    text: '#e8f7f7',
    sub: 'rgba(206, 240, 240, 0.6)',
    tag: 'PM',
    tagBg: 'rgba(220, 123, 50, 0.9)',
    terminal: 'plug',
  },
  battery: {
    bg: 'linear-gradient(160deg, #1d2a5a 0%, #141d40 100%)',
    border: '#2e3f86',
    text: '#eef2ff',
    sub: 'rgba(214, 224, 255, 0.62)',
    tag: 'LiPo',
    tagBg: 'rgba(209, 73, 79, 0.9)',
    terminal: 'plug',
  },
  receiver: {
    bg: 'linear-gradient(160deg, #22262d 0%, #171a20 100%)',
    border: '#3d434d',
    text: '#eef1f5',
    sub: 'rgba(224, 230, 238, 0.55)',
    tag: 'RX',
    tagBg: 'rgba(122, 99, 168, 0.92)',
    terminal: 'plug',
  },
  gps: {
    bg: 'radial-gradient(120% 120% at 50% 0%, #2a3340 0%, #171d26 72%)',
    border: '#434d5b',
    text: '#f0f4f8',
    sub: 'rgba(224, 232, 240, 0.58)',
    tag: 'GPS',
    tagBg: 'rgba(20, 133, 138, 0.92)',
    terminal: 'plug',
  },
};

const Chassis = styled.div<{ $kind: DeviceKind }>`
  position: relative;
  width: 232px;
  color: ${({ $kind }) => chassisStyle[$kind].text};
  background: ${({ $kind }) => chassisStyle[$kind].bg};
  border: 1.5px solid ${({ $kind }) => chassisStyle[$kind].border};
  border-radius: ${({ $kind }) => ($kind === 'gps' ? '20px 20px 12px 12px' : $kind === 'esc' ? '14px' : '10px')};
  box-shadow: 0 14px 30px rgba(9, 20, 28, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.07);

  /* PCB 类器件的板材质感网点 */
  ${({ $kind }) =>
    $kind === 'pdb' || $kind === 'power'
      ? 'background-image: radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(155deg, #10402f 0%, #0c3325 100%); background-size: 12px 12px, 100% 100%;'
      : ''}
`;

// 板卡四角的安装螺孔
const ScrewHole = styled.span<{ $pos: 'tl' | 'tr' | 'bl' | 'br' }>`
  position: absolute;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 0.4), rgba(0, 0, 0, 0.55) 70%);
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.4);
  ${({ $pos }) => ($pos === 'tl' || $pos === 'bl' ? 'left: 7px;' : 'right: 7px;')}
  ${({ $pos }) => ($pos === 'tl' || $pos === 'tr' ? 'top: 7px;' : 'bottom: 7px;')}
`;

// ESC 上的电解电容
const Capacitor = styled.span`
  position: absolute;
  top: -9px;
  right: 16px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: radial-gradient(circle at 40% 30%, #4a505a, #23272e 68%);
  border: 1px solid #2a2f36;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.4);

  &::after {
    content: '';
    position: absolute;
    inset: 6px;
    border-radius: 50%;
    border-top: 2px solid rgba(255, 255, 255, 0.5);
  }
`;

// 接收机 / GPS 的天线
const Antenna = styled.span`
  position: absolute;
  top: -22px;
  right: 18px;
  width: 3px;
  height: 24px;
  border-radius: 3px;
  background: linear-gradient(#8b93a0, #4b515b);

  &::before {
    content: '';
    position: absolute;
    top: -5px;
    left: -2px;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #cdd4dd;
  }
`;

const ChassisHead = styled.div<{ $kind: DeviceKind }>`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 11px 13px 9px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);

  strong {
    display: block;
    font-size: 13.5px;
    letter-spacing: 0.2px;
  }

  span {
    display: block;
    margin-top: 3px;
    color: ${({ $kind }) => chassisStyle[$kind].sub};
    font-size: 9.5px;
    line-height: 1.4;
  }
`;

const TypeTag = styled.span<{ $kind: DeviceKind }>`
  flex: 0 0 auto;
  padding: 2px 7px;
  border-radius: 5px;
  background: ${({ $kind }) => chassisStyle[$kind].tagBg};
  color: #fff;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: 0.4px;
  line-height: 1.5;
`;

const PortGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 7px;
  padding: 10px;
`;

const PortColumn = styled.div`
  display: grid;
  align-content: start;
  gap: 6px;
`;

const PortRow = styled.div<{ $side: 'left' | 'right'; $active: boolean; $target: boolean; $used: boolean; $dim: boolean }>`
  position: relative;
  min-height: 34px;
  display: flex;
  align-items: center;
  justify-content: ${({ $side }) => ($side === 'left' ? 'flex-start' : 'flex-end')};
  gap: 6px;
  padding: 6px 8px;
  border: 1px solid
    ${({ $active, $target }) =>
      $active ? 'rgba(247, 201, 103, 0.78)' : $target ? 'rgba(89, 207, 146, 0.78)' : 'rgba(255, 255, 255, 0.09)'};
  border-radius: 6px;
  background: ${({ $active, $target }) =>
    $active ? 'rgba(247, 201, 103, 0.16)' : $target ? 'rgba(89, 207, 146, 0.16)' : 'rgba(0, 0, 0, 0.22)'};
  opacity: ${({ $used, $dim }) => ($dim ? 0.32 : $used ? 0.55 : 1)};
  transition: opacity 0.15s ease, border-color 0.15s ease, background 0.15s ease;
  font-size: 11px;
  font-weight: 650;
`;

// 端子外观：pad=PCB 焊盘（方铜片），lead=ESC 镀锡线头，plug=接插件端子
const Terminal = styled.span<{ $tone: string; $shape: 'pad' | 'lead' | 'plug' }>`
  flex: 0 0 auto;
  ${({ $shape, $tone }) => {
    if ($shape === 'pad') {
      return `
        width: 12px;
        height: 12px;
        border-radius: 2px;
        background: ${$tone};
        box-shadow: inset 0 0 0 2px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(255, 255, 255, 0.28);
      `;
    }
    if ($shape === 'lead') {
      return `
        width: 16px;
        height: 8px;
        border-radius: 4px;
        background: linear-gradient(90deg, ${$tone} 60%, #d7dde3 60%);
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.3);
      `;
    }
    return `
      width: 11px;
      height: 13px;
      border-radius: 3px;
      background: ${$tone};
      border: 1px solid rgba(0, 0, 0, 0.4);
      box-shadow: inset 0 -3px 2px rgba(0, 0, 0, 0.28), inset 0 2px 1px rgba(255, 255, 255, 0.35);
    `;
  }}
`;

const Pin = styled.span`
  min-width: 22px;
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
  grid-template-columns: 14px minmax(0, 1fr);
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

// 图例色块做成一段线缆横截面：深色绝缘皮包裹彩色线芯。
const WireSwatch = styled.span<{ $tone: string }>`
  width: 14px;
  height: 8px;
  border-radius: 4px;
  background: ${({ $tone }) => $tone};
  box-shadow: 0 0 0 2px #0c1a24, inset 0 1px 0 rgba(255, 255, 255, 0.4);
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
  focusPortIds: ReadonlySet<string> | null;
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
  const kind = deviceKind(data.component.id);
  const shape = chassisStyle[kind].terminal;

  const renderPort = (port: CircuitPort) => {
    const active = data.activeSourcePortId === port.id;
    const target = data.validTargetIds.has(port.id);
    const used = data.usedPortIds.has(port.id);
    const dim = Boolean(data.focusPortIds && !data.focusPortIds.has(port.id) && !active && !target);
    const terminal = <Terminal $tone={wireColors[port.type]} $shape={shape} aria-hidden="true" />;
    return (
      <PortRow key={port.id} $side={port.side} $active={active} $target={target} $used={used} $dim={dim}>
        {port.side === 'left' ? (
          <Handle id={handleId(port.id)} type="source" position={Position.Left} style={{ width: 20, height: 20, left: -10, background: wireColors[port.type], border: '2px solid #fff' }} />
        ) : null}
        {port.side === 'left' ? terminal : null}
        <span>{port.label}</span>
        <Pin>{port.pin}</Pin>
        {port.side === 'right' ? terminal : null}
        {port.side === 'right' ? (
          <Handle id={handleId(port.id)} type="source" position={Position.Right} style={{ width: 20, height: 20, right: -10, background: wireColors[port.type], border: '2px solid #fff' }} />
        ) : null}
      </PortRow>
    );
  };

  return (
    <Chassis $kind={kind}>
      <ScrewHole $pos="tl" aria-hidden="true" />
      <ScrewHole $pos="tr" aria-hidden="true" />
      <ScrewHole $pos="bl" aria-hidden="true" />
      <ScrewHole $pos="br" aria-hidden="true" />
      {kind === 'esc' ? <Capacitor aria-hidden="true" /> : null}
      {kind === 'receiver' || kind === 'gps' ? <Antenna aria-hidden="true" /> : null}
      <ChassisHead $kind={kind}>
        <div>
          <strong>{data.component.name}</strong>
          <span>{data.component.location}</span>
        </div>
        <TypeTag $kind={kind}>{chassisStyle[kind].tag}</TypeTag>
      </ChassisHead>
      <PortGrid>
        <PortColumn>{leftPorts.map(renderPort)}</PortColumn>
        <PortColumn>{rightPorts.map(renderPort)}</PortColumn>
      </PortGrid>
    </Chassis>
  );
};

// 不同线型的实际线规：动力线最粗，信号/数据线最细。
const wireGauge: Record<CircuitPortType, number> = {
  vbat: 9,
  'power-ground': 9,
  'regulated-5v': 5,
  'signal-ground': 4,
  pwm: 4,
  'uart-tx': 3.5,
  'uart-rx': 3.5,
  'i2c-sda': 3.5,
  'i2c-scl': 3.5,
};

// 线缆用双层描边模拟：深色绝缘外皮打底，上面叠一层带颜色的线芯高光。
const CircuitEdge = ({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, style, data }: EdgeProps) => {
  const lane = typeof data?.lane === 'number' ? data.lane : 0;
  const wireType = (data?.wireType as CircuitPortType | undefined) ?? 'pwm';
  const dim = Boolean(data?.dim);
  const core = (style?.stroke as string) ?? wireColors[wireType];
  const gauge = wireGauge[wireType] ?? 4;
  const width = dim ? Math.max(2, gauge * 0.6) : gauge;
  const [path] = getSmoothStepPath({
    sourceX,
    sourceY: sourceY + lane * 12,
    targetX,
    targetY: targetY + lane * 12,
    sourcePosition,
    targetPosition,
    borderRadius: 18,
    offset: 26 + Math.abs(lane) * 14,
  });
  const opacity = dim ? 0.26 : 1;
  return (
    <g style={{ opacity }}>
      {/* 绝缘外皮 */}
      <path d={path} fill="none" stroke="#0c1a24" strokeWidth={width + 3} strokeLinecap="round" strokeLinejoin="round" />
      {/* 彩色线芯 */}
      <BaseEdge id={id} path={path} style={{ ...style, stroke: core, strokeWidth: width, opacity: 1 }} />
      {/* 顶部高光，制造圆柱线缆的立体感 */}
      <path d={path} fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth={Math.max(1, width * 0.28)} strokeLinecap="round" strokeLinejoin="round" transform="translate(0,-1)" />
    </g>
  );
};

const nodeTypes = { wiringNode: WiringNode };
const edgeTypes = { circuitEdge: CircuitEdge };

const stagePositions: Record<string, Record<string, { x: number; y: number }>> = {
  // 统一整机布线台：所有设备同时在场，按机头朝上的物理布局摆放。
  wiring: {
    gps: { x: 660, y: 0 },
    esc3: { x: 40, y: 150 },
    esc1: { x: 1260, y: 150 },
    controller: { x: 640, y: 210 },
    'power-module': { x: 250, y: 590 },
    receiver: { x: 1080, y: 610 },
    pdb: { x: 640, y: 760 },
    esc2: { x: 40, y: 900 },
    esc4: { x: 1260, y: 900 },
  },
  'final-inspection': { battery: { x: 100, y: 210 }, pdb: { x: 600, y: 210 } },
};

function buildStageNodes(
  course: CircuitCourseContent,
  view: Pick<CircuitStage | CircuitConnectionGroup, 'id' | 'componentIds' | 'connectionIds'>,
  activeSourcePortId: string | null,
  validTargetIds: ReadonlySet<string>,
  usedPortIds: ReadonlySet<string>,
  focusPortIds: ReadonlySet<string> | null
): Node<WiringNodeData>[] {
  const index = buildCircuitIndex(course);
  const stagePortIds = getConnectionPortIds(course, view.connectionIds);
  return view.componentIds.flatMap((componentId, componentIndex) => {
    const component = index.components.get(componentId);
    if (!component) return [];
    const ports = balancePorts(component.ports.filter(({ id }) => stagePortIds.has(id)));
    const fallbackPosition = { x: (componentIndex % 3) * 360 + 40, y: Math.floor(componentIndex / 3) * 360 + 60 };
    return [{
      id: component.id,
      type: 'wiringNode',
      position: stagePositions[view.id]?.[component.id] ?? fallbackPosition,
      draggable: true,
      selectable: false,
      data: { component, ports, activeSourcePortId, validTargetIds, usedPortIds, focusPortIds },
    }];
  });
}

function buildStageEdges(
  course: CircuitCourseContent,
  view: Pick<CircuitStage | CircuitConnectionGroup, 'connectionIds'>,
  connectedRuleIds: readonly string[],
  focusConnectionIds: ReadonlySet<string> | null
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
    const dim = focusConnectionIds !== null && !focusConnectionIds.has(rule.id);
    return [{
      id: rule.id,
      source: source.component.id,
      target: target.component.id,
      sourceHandle: handleId(rule.fromPortId),
      targetHandle: handleId(rule.toPortId),
      type: 'circuitEdge',
      className: signal && !dim ? 'signal-flow' : undefined,
      data: { lane, wireType: rule.wireType, dim },
      style: { stroke: wireColors[rule.wireType] },
      zIndex: dim ? 1 : 2 + Math.abs(lane),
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
  // -1 表示“全部系统”，不聚焦任何子系统；>=0 时聚焦对应 group。
  const [activeGroupIndex, setActiveGroupIndex] = useState(-1);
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
  // 整机布线台：画布始终由完整的布线阶段驱动，所有设备与连接同时在场。
  const activeView = activeStage;
  // 子系统标签只作为聚焦筛选，不再切断电路；activeGroupIndex 为 -1 表示“全部系统”。
  const focusGroup = mode === 'wiring' && activeGroupIndex >= 0 ? course.groups[activeGroupIndex] ?? null : null;
  const focusConnectionIds = useMemo(
    () => (focusGroup ? new Set(focusGroup.connectionIds) : null),
    [focusGroup]
  );
  const focusPortIds = useMemo(
    () => (focusGroup ? getConnectionPortIds(course, focusGroup.connectionIds) : null),
    [course, focusGroup]
  );
  const activeRules = useMemo(
    () => activeView.connectionIds.flatMap((id) => {
      const rule = index.connections.get(id);
      return rule ? [rule] : [];
    }),
    [activeView, index]
  );
  // 右侧任务清单在聚焦某系统时只列该系统任务，否则列出全部。
  const taskRules = useMemo(
    () => (focusGroup ? focusGroup.connectionIds : activeView.connectionIds).flatMap((id) => {
      const rule = index.connections.get(id);
      return rule ? [rule] : [];
    }),
    [activeView, focusGroup, index]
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
    () => buildStageNodes(course, activeView, activeSourcePortId, validTargetIds, usedPortIds, focusPortIds),
    [activeSourcePortId, activeView, course, focusPortIds, usedPortIds, validTargetIds]
  );
  const [layoutNodes, setLayoutNodes] = useState<Node<WiringNodeData>[]>(baseNodes);
  const edges = useMemo(
    () => buildStageEdges(course, activeView, connectedRuleIds, focusConnectionIds),
    [activeView, connectedRuleIds, course, focusConnectionIds]
  );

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
  const focusConnectionList = focusGroup ? focusGroup.connectionIds : activeView.connectionIds;
  const viewProgressLabel = `${focusConnectionList.filter((id) => connectedSet.has(id)).length}/${focusConnectionList.length}`;

  const changeMode = (nextMode: CircuitMode) => {
    if (nextMode === 'wiring' && !safetyComplete) return;
    if (nextMode === 'inspection' && !wiringComplete) return;
    setMode(nextMode);
    if (nextMode === 'wiring') setActiveGroupIndex(-1);
    setActiveSourcePortId(null);
    setSourcePortId('');
    setTargetPortId('');
    const stage = nextMode === 'safety' ? safetyStage : nextMode === 'wiring' ? wiringStage : inspectionStage;
    setFeedback({ tone: 'info', title: stage.title, explanation: stage.instruction });
  };

  const selectGroup = (indexValue: number) => {
    setActiveGroupIndex(indexValue);
    setActiveSourcePortId(null);
    setSourcePortId('');
    setTargetPortId('');
    if (indexValue < 0) {
      setFeedback({ tone: 'info', title: '全部系统', explanation: '画布显示整机全部连接，可在任意系统之间自由布线。' });
      return;
    }
    const group = course.groups[indexValue];
    setFeedback({ tone: 'info', title: `聚焦 · ${group.title}`, explanation: `${group.objective} 其他系统已淡化但仍可随时接线。` });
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
    setActiveGroupIndex(-1);
    setSourcePortId('');
    setTargetPortId('');
    setFeedback({ tone: 'warning', title: '训练已重新开始', explanation: '先完成断电、拆桨和工位检查。' });
  };

  return (
    <PageShell>
      <TrainingHeader
        eyebrow="实训模块 / 电路连接"
        title="四轴无人机电气装配工作台"
        meta="断电无桨 · 整机自由布线 · 最终上电检查"
        status={
          <Inline wrap>
            {courseComplete ? <StatusBadge tone="success">上电前检查通过</StatusBadge> : null}
            <StatusBadge tone="warning">PX4 Quad X 参考</StatusBadge>
            {isFetching ? <StatusBadge>同步中</StatusBadge> : null}
          </Inline>
        }
        progress={{
          ariaLabel: '电路训练进度',
          label: `当前：${mode === 'wiring' ? (focusGroup ? focusGroup.shortTitle : '整机布线') : activeStage.shortTitle}`,
          value: progress,
          detail: `${phaseProgressLabel} · 总进度 ${progress}%`,
        }}
      />

      <WiringLayout>
        <CanvasTool>
          <TaskHeader>
            <div>
              <SectionTitle>
                {mode === 'wiring' ? (focusGroup ? `${activeStage.title} · 聚焦${focusGroup.shortTitle}` : activeStage.title) : activeStage.title}
              </SectionTitle>
              <SectionText>
                <strong>{activeStage.id === 'wiring' ? (focusGroup ? '聚焦系统：' : '整机目标：') : '本阶段目标：'}</strong>
                {activeStage.id === 'wiring' ? (focusGroup ? focusGroup.objective : activeStage.objective) : activeStage.objective}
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
              <GroupTabs role="tablist" aria-label="聚焦子系统">
                <GroupButton
                  type="button"
                  role="tab"
                  aria-selected={activeGroupIndex < 0}
                  $active={activeGroupIndex < 0}
                  onClick={() => selectGroup(-1)}
                >
                  <PlugsConnected size={15} />全部
                </GroupButton>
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
                <SectionTitle>{activeStage.id === 'wiring' ? (focusGroup ? `${focusGroup.title}任务` : '整机布线任务') : '本阶段任务'}</SectionTitle>
                <SectionText>{activeStage.id === 'wiring' ? (focusGroup ? `${focusGroup.shortTitle}系统 ${viewProgressLabel}，其他系统仍可随时接线。` : `整机 ${viewProgressLabel} 条连接，可按任意顺序自由布线。`) : '安全与最终检查是接电操作的强制门禁。'}</SectionText>
              </div>
            </SectionHeader>
            {taskRules.length > 0 ? (
              <TaskList>
                {taskRules.map((rule) => (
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
                    <WireSwatch $tone={wireColors[item.type]} />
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
