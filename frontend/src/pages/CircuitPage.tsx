import { useEffect, useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import ReactFlow, {
  BaseEdge,
  Background,
  BackgroundVariant,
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
import { Button, ErrorState, Inline, LoadingState, Panel, Progress, Stack, StatusBadge } from '@/components/ui/primitives';
import { PageHeader, WorkPanel, WorkspaceLayout } from '@/components/workbench';
import { fetchModuleSnapshot } from '@/services/api';

type PortType = 'power' | 'ground' | 'pwm' | 'uart_tx' | 'uart_rx' | 'i2c_sda' | 'i2c_scl';
type PortSide = 'left' | 'right';
type RequiredConnection = [string, string, string];

interface PortDefinition {
  id: string;
  label: string;
  type: PortType;
  side: PortSide;
  pinOrder?: string;
}

interface ComponentDefinition {
  id: string;
  name: string;
  ports: PortDefinition[];
}

interface LegendItem {
  type: PortType;
  label: string;
}

interface WiringNodeData {
  name: string;
  hint: string;
  ports: PortDefinition[];
  activeSourcePortId: string | null;
  validTargets: string[];
  usedPorts: string[];
}

const portColors: Record<PortType, string> = {
  power: '#d94b4b',
  ground: '#29313a',
  pwm: '#d7a329',
  uart_tx: '#2e9e69',
  uart_rx: '#2d71c7',
  i2c_sda: '#dfe5ea',
  i2c_scl: '#cb7a31',
};

const PageShell = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};
`;

const SectionHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  margin-bottom: ${({ theme }) => theme.spacing[3]};
`;

const SectionTitle = styled.h2`
  margin: 0;
  font-size: 17px;
`;

const SectionText = styled.p`
  margin: ${({ theme }) => theme.spacing[1]} 0 0;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;
  line-height: 1.6;
`;

const InverseSectionText = styled(SectionText)`
  color: rgba(228, 239, 246, 0.74);
`;

const RuleCard = styled.div`
  padding: ${({ theme }) => theme.spacing[3]};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surfaceRaised};
`;

const FieldLabel = styled.label`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  color: ${({ theme }) => theme.colors.text};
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
`;

const edgeStrokeColors: Record<PortType, string> = {
  ...portColors,
  i2c_sda: '#91a8b9',
};

const wireTypeVerticalBias: Record<PortType, number> = {
  power: -34,
  ground: 34,
  pwm: 0,
  uart_tx: -10,
  uart_rx: 10,
  i2c_sda: -4,
  i2c_scl: 4,
};

const standardNodePositions: Record<string, { x: number; y: number }> = {
  gps: { x: 500, y: 40 },
  esc3: { x: 120, y: 110 },
  esc1: { x: 960, y: 110 },
  controller: { x: 420, y: 250 },
  receiver: { x: 980, y: 280 },
  power: { x: 520, y: 620 },
  pdb: { x: 180, y: 420 },
  battery: { x: 120, y: 690 },
  esc2: { x: 120, y: 540 },
  esc4: { x: 960, y: 540 },
};

const componentHints: Record<string, string> = {
  controller: '机身中心安装，箭头朝前。POWER1 走供电，MAIN1-4 对应 Quad X 电机输出。',
  gps: '机体上层抬高安装，使用 GPS1 的 UART 与 I2C 复合接口。',
  receiver: '靠近飞控 RC 侧，按 S / + / - 三针标准接入 DSM/SBUS 口。',
  power: '位于重心附近，主电输入与 5V 稳压输出分离。',
  pdb: '配电板位于机体下层，负责把电池主电与地线分配给电源模块和各路 ESC。',
  battery: '靠近机体下层中轴，经 XT60 接入配电板，不直接一口分多路。',
  esc1: '前右臂电调，接 MAIN1。',
  esc2: '后左臂电调，接 MAIN2。',
  esc3: '前左臂电调，接 MAIN3。',
  esc4: '后右臂电调，接 MAIN4。',
};

const fallbackComponents: ComponentDefinition[] = [
  {
    id: 'battery',
    name: '电池',
    ports: [
      { id: 'battery-vbat', label: 'VBAT+', type: 'power', side: 'right', pinOrder: '+' },
      { id: 'battery-gnd', label: 'GND', type: 'ground', side: 'right', pinOrder: '-' },
    ],
  },
  {
    id: 'power',
    name: 'POWER1',
    ports: [
      { id: 'power-vin', label: 'VBAT IN', type: 'power', side: 'left', pinOrder: '+' },
      { id: 'power-gnd-in', label: 'GND IN', type: 'ground', side: 'left', pinOrder: '-' },
      { id: 'power-5v', label: '5V REG', type: 'power', side: 'right', pinOrder: '+' },
      { id: 'power-gnd-out', label: 'GND OUT', type: 'ground', side: 'right', pinOrder: '-' },
    ],
  },
  {
    id: 'pdb',
    name: 'PDB 配电板',
    ports: [
      { id: 'pdb-vbat-in', label: 'VBAT IN', type: 'power', side: 'left', pinOrder: '+' },
      { id: 'pdb-gnd-in', label: 'GND IN', type: 'ground', side: 'left', pinOrder: '-' },
      { id: 'pdb-power-vbat', label: 'PWR OUT +', type: 'power', side: 'right', pinOrder: '+' },
      { id: 'pdb-power-gnd', label: 'PWR OUT -', type: 'ground', side: 'right', pinOrder: '-' },
      { id: 'pdb-esc1-vbat', label: 'ESC1 +', type: 'power', side: 'right', pinOrder: '+' },
      { id: 'pdb-esc1-gnd', label: 'ESC1 -', type: 'ground', side: 'right', pinOrder: '-' },
      { id: 'pdb-esc2-vbat', label: 'ESC2 +', type: 'power', side: 'right', pinOrder: '+' },
      { id: 'pdb-esc2-gnd', label: 'ESC2 -', type: 'ground', side: 'right', pinOrder: '-' },
      { id: 'pdb-esc3-vbat', label: 'ESC3 +', type: 'power', side: 'right', pinOrder: '+' },
      { id: 'pdb-esc3-gnd', label: 'ESC3 -', type: 'ground', side: 'right', pinOrder: '-' },
      { id: 'pdb-esc4-vbat', label: 'ESC4 +', type: 'power', side: 'right', pinOrder: '+' },
      { id: 'pdb-esc4-gnd', label: 'ESC4 -', type: 'ground', side: 'right', pinOrder: '-' },
    ],
  },
  {
    id: 'esc1',
    name: 'ESC1 前右',
    ports: [
      { id: 'esc1-vbat', label: 'VBAT+', type: 'power', side: 'left', pinOrder: '+' },
      { id: 'esc1-gnd', label: 'GND', type: 'ground', side: 'left', pinOrder: '-' },
      { id: 'esc1-pwm', label: 'PWM', type: 'pwm', side: 'left', pinOrder: 'S' },
    ],
  },
  {
    id: 'esc2',
    name: 'ESC2 后左',
    ports: [
      { id: 'esc2-vbat', label: 'VBAT+', type: 'power', side: 'right', pinOrder: '+' },
      { id: 'esc2-gnd', label: 'GND', type: 'ground', side: 'right', pinOrder: '-' },
      { id: 'esc2-pwm', label: 'PWM', type: 'pwm', side: 'right', pinOrder: 'S' },
    ],
  },
  {
    id: 'esc3',
    name: 'ESC3 前左',
    ports: [
      { id: 'esc3-vbat', label: 'VBAT+', type: 'power', side: 'right', pinOrder: '+' },
      { id: 'esc3-gnd', label: 'GND', type: 'ground', side: 'right', pinOrder: '-' },
      { id: 'esc3-pwm', label: 'PWM', type: 'pwm', side: 'right', pinOrder: 'S' },
    ],
  },
  {
    id: 'esc4',
    name: 'ESC4 后右',
    ports: [
      { id: 'esc4-vbat', label: 'VBAT+', type: 'power', side: 'left', pinOrder: '+' },
      { id: 'esc4-gnd', label: 'GND', type: 'ground', side: 'left', pinOrder: '-' },
      { id: 'esc4-pwm', label: 'PWM', type: 'pwm', side: 'left', pinOrder: 'S' },
    ],
  },
  {
    id: 'controller',
    name: 'Pixhawk FC',
    ports: [
      { id: 'controller-power1-5v', label: 'POWER1 5V', type: 'power', side: 'left', pinOrder: '+' },
      { id: 'controller-power1-gnd', label: 'POWER1 GND', type: 'ground', side: 'left', pinOrder: '-' },
      { id: 'controller-main1', label: 'MAIN1', type: 'pwm', side: 'left', pinOrder: 'S' },
      { id: 'controller-main1-gnd', label: 'MAIN1 GND', type: 'ground', side: 'left', pinOrder: '-' },
      { id: 'controller-main2', label: 'MAIN2', type: 'pwm', side: 'left', pinOrder: 'S' },
      { id: 'controller-main2-gnd', label: 'MAIN2 GND', type: 'ground', side: 'left', pinOrder: '-' },
      { id: 'controller-main3', label: 'MAIN3', type: 'pwm', side: 'right', pinOrder: 'S' },
      { id: 'controller-main3-gnd', label: 'MAIN3 GND', type: 'ground', side: 'right', pinOrder: '-' },
      { id: 'controller-main4', label: 'MAIN4', type: 'pwm', side: 'right', pinOrder: 'S' },
      { id: 'controller-main4-gnd', label: 'MAIN4 GND', type: 'ground', side: 'right', pinOrder: '-' },
      { id: 'controller-gps-rx', label: 'GPS1 RX', type: 'uart_rx', side: 'right', pinOrder: 'RX' },
      { id: 'controller-gps-tx', label: 'GPS1 TX', type: 'uart_tx', side: 'right', pinOrder: 'TX' },
      { id: 'controller-gps-5v', label: 'GPS1 5V', type: 'power', side: 'right', pinOrder: '+' },
      { id: 'controller-gps-gnd', label: 'GPS1 GND', type: 'ground', side: 'right', pinOrder: '-' },
      { id: 'controller-gps-scl', label: 'GPS1 SCL', type: 'i2c_scl', side: 'right', pinOrder: 'SCL' },
      { id: 'controller-gps-sda', label: 'GPS1 SDA', type: 'i2c_sda', side: 'right', pinOrder: 'SDA' },
      { id: 'controller-rc-5v', label: 'DSM/SBUS 5V', type: 'power', side: 'right', pinOrder: '+' },
      { id: 'controller-rc-sig', label: 'DSM/SBUS SIG', type: 'pwm', side: 'right', pinOrder: 'S' },
      { id: 'controller-rc-gnd', label: 'DSM/SBUS GND', type: 'ground', side: 'right', pinOrder: '-' },
    ],
  },
  {
    id: 'receiver',
    name: 'S.BUS 接收机',
    ports: [
      { id: 'receiver-5v', label: '5V', type: 'power', side: 'left', pinOrder: '+' },
      { id: 'receiver-gnd', label: 'GND', type: 'ground', side: 'left', pinOrder: '-' },
      { id: 'receiver-sbus', label: 'S.BUS', type: 'pwm', side: 'left', pinOrder: 'S' },
    ],
  },
  {
    id: 'gps',
    name: 'GPS/Compass',
    ports: [
      { id: 'gps-5v', label: '5V', type: 'power', side: 'left', pinOrder: '+' },
      { id: 'gps-gnd', label: 'GND', type: 'ground', side: 'left', pinOrder: '-' },
      { id: 'gps-tx', label: 'TX', type: 'uart_tx', side: 'left', pinOrder: 'TX' },
      { id: 'gps-rx', label: 'RX', type: 'uart_rx', side: 'left', pinOrder: 'RX' },
      { id: 'gps-sda', label: 'SDA', type: 'i2c_sda', side: 'left', pinOrder: 'SDA' },
      { id: 'gps-scl', label: 'SCL', type: 'i2c_scl', side: 'left', pinOrder: 'SCL' },
    ],
  },
];

const fallbackLegend: LegendItem[] = [
  { type: 'power', label: '5V / VBAT 电源' },
  { type: 'ground', label: '地线 GND' },
  { type: 'pwm', label: 'PWM / S.BUS 信号' },
  { type: 'uart_tx', label: 'UART TX' },
  { type: 'uart_rx', label: 'UART RX' },
  { type: 'i2c_sda', label: 'I2C SDA' },
  { type: 'i2c_scl', label: 'I2C SCL' },
];

const fallbackRules: RequiredConnection[] = [
  ['battery-vbat', 'pdb-vbat-in', '主电池正极先进入 PDB 配电板输入端'],
  ['battery-gnd', 'pdb-gnd-in', '主电池地线先进入 PDB 配电板输入端'],
  ['pdb-power-vbat', 'power-vin', 'PDB 为电源模块提供一组主电输出'],
  ['pdb-power-gnd', 'power-gnd-in', '电源模块输入地线来自 PDB 配电板'],
  ['power-5v', 'controller-power1-5v', 'Pixhawk 通过 POWER1 接收稳压 5V'],
  ['power-gnd-out', 'controller-power1-gnd', 'Pixhawk POWER1 必须与电源模块共地'],
  ['controller-rc-5v', 'receiver-5v', 'DSM/SBUS RC 口给接收机供电'],
  ['controller-rc-gnd', 'receiver-gnd', '接收机与飞控 RC 口共地'],
  ['controller-rc-sig', 'receiver-sbus', 'S.BUS 接收机应接入 DSM/SBUS RC 信号口'],
  ['controller-gps-5v', 'gps-5v', 'GPS 由飞控 GPS1 口直接提供 5V'],
  ['controller-gps-gnd', 'gps-gnd', 'GPS 由飞控 GPS1 口直接提供地线参考'],
  ['controller-gps-tx', 'gps-rx', 'Pixhawk GPS1 TX 对接 GPS RX'],
  ['controller-gps-rx', 'gps-tx', 'Pixhawk GPS1 RX 对接 GPS TX'],
  ['controller-gps-sda', 'gps-sda', 'Pixhawk GPS1 SDA 对接 GPS/Compass SDA'],
  ['controller-gps-scl', 'gps-scl', 'Pixhawk GPS1 SCL 对接 GPS/Compass SCL'],
  ['pdb-esc1-vbat', 'esc1-vbat', 'Quad X 主电通过 PDB 分配到 ESC1 前右'],
  ['pdb-esc1-gnd', 'esc1-gnd', 'ESC1 地线通过 PDB 回到主电地'],
  ['pdb-esc2-vbat', 'esc2-vbat', 'Quad X 主电通过 PDB 分配到 ESC2 后左'],
  ['pdb-esc2-gnd', 'esc2-gnd', 'ESC2 地线通过 PDB 回到主电地'],
  ['pdb-esc3-vbat', 'esc3-vbat', 'Quad X 主电通过 PDB 分配到 ESC3 前左'],
  ['pdb-esc3-gnd', 'esc3-gnd', 'ESC3 地线通过 PDB 回到主电地'],
  ['pdb-esc4-vbat', 'esc4-vbat', 'Quad X 主电通过 PDB 分配到 ESC4 后右'],
  ['pdb-esc4-gnd', 'esc4-gnd', 'ESC4 地线通过 PDB 回到主电地'],
  ['controller-main1', 'esc1-pwm', 'PX4 Quad X: MAIN1 -> Motor1 前右'],
  ['controller-main1-gnd', 'esc1-gnd', 'MAIN1 信号与 ESC1 共享地参考'],
  ['controller-main2', 'esc2-pwm', 'PX4 Quad X: MAIN2 -> Motor2 后左'],
  ['controller-main2-gnd', 'esc2-gnd', 'MAIN2 信号与 ESC2 共享地参考'],
  ['controller-main3', 'esc3-pwm', 'PX4 Quad X: MAIN3 -> Motor3 前左'],
  ['controller-main3-gnd', 'esc3-gnd', 'MAIN3 信号与 ESC3 共享地参考'],
  ['controller-main4', 'esc4-pwm', 'PX4 Quad X: MAIN4 -> Motor4 后右'],
  ['controller-main4-gnd', 'esc4-gnd', 'MAIN4 信号与 ESC4 共享地参考'],
];

const NodeShell = styled.div`
  min-width: 224px;
  border-radius: 22px;
  border: 1px solid rgba(216, 230, 239, 0.14);
  background: rgba(8, 23, 36, 0.92);
  box-shadow: 0 18px 36px rgba(4, 16, 27, 0.26);
  color: #eef4f7;
  overflow: hidden;
`;

const NodeHead = styled.div`
  padding: 14px 16px 10px;
  border-bottom: 1px solid rgba(216, 230, 239, 0.1);
`;

const NodeTitle = styled.div`
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 0.02em;
`;

const NodeHint = styled.div`
  margin-top: 6px;
  font-size: 11px;
  line-height: 1.55;
  color: rgba(222, 234, 241, 0.66);
`;

const PortColumns = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
  padding: 14px;
`;

const PortColumn = styled.div`
  display: grid;
  gap: 8px;
  align-content: start;
`;

const PortRow = styled.div<{ side: PortSide }>`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: ${({ side }) => (side === 'left' ? 'flex-start' : 'flex-end')};
  gap: 8px;
  min-height: 34px;
  padding: 8px 12px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.035);
  font-size: 12px;
  font-weight: 600;
  transition: border-color 0.18s ease, background 0.18s ease, opacity 0.18s ease;
`;

const PortDot = styled.span<{ tone: string }>`
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.46);
  background: ${({ tone }) => tone};
  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.08);
  flex: 0 0 auto;
`;

const PortMeta = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 18px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(235, 242, 246, 0.76);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
`;

const CanvasShell = styled.div`
  position: relative;
  height: min(740px, calc(100dvh - 230px));
  min-height: 560px;
  border-radius: 12px;
  overflow: hidden;
  overscroll-behavior: contain;
  border: 1px solid rgba(140, 168, 193, 0.38);
  background:
    radial-gradient(circle at top, rgba(180, 208, 230, 0.38), transparent 42%),
    linear-gradient(rgba(129, 171, 202, 0.12) 1px, transparent 1px),
    linear-gradient(90deg, rgba(129, 171, 202, 0.12) 1px, transparent 1px),
    linear-gradient(135deg, #f6fbff 0%, #edf5fb 56%, #e6f0f8 100%);
  background-size: auto, 28px 28px, 28px 28px, auto;

  .react-flow__renderer {
    background: transparent;
  }

  .react-flow__pane {
    cursor: grab;
  }

  .react-flow__pane.dragging {
    cursor: grabbing;
  }

  .react-flow__attribution {
    display: none;
  }

  .react-flow__controls {
    border: 1px solid rgba(145, 169, 190, 0.42);
    box-shadow: none;
    background: rgba(246, 251, 255, 0.94);
  }

  .react-flow__controls-button {
    background: transparent;
    color: #274156;
    border-bottom-color: rgba(145, 169, 190, 0.34);
  }

  .react-flow__edge-path {
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .react-flow__edge.signal-flow .react-flow__edge-path {
    stroke-dasharray: 10 8;
    animation: signal-pulse 1.2s linear infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    .react-flow__edge.signal-flow .react-flow__edge-path {
      animation: none;
    }
  }

  @keyframes signal-pulse {
    from {
      stroke-dashoffset: 0;
    }

    to {
      stroke-dashoffset: -36;
    }
  }

  .react-flow__handle {
    width: 28px;
    height: 28px;
    border: 2px solid rgba(255, 255, 255, 0.78);
    background: #e7eff5;
    box-shadow: 0 0 0 4px rgba(231, 239, 245, 0.08);
  }

  .react-flow__handle-connecting {
    box-shadow: 0 0 0 6px rgba(244, 208, 139, 0.24);
  }

  .react-flow__handle-valid {
    box-shadow: 0 0 0 6px rgba(77, 201, 137, 0.24);
  }

  @media (max-width: 768px) {
    height: 68dvh;
    min-height: 500px;
  }
`;

const OrientationOverlay = styled.div`
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 3;
`;

const OrientationBadge = styled.div<{ placement: 'front' | 'back' | 'left' | 'right' }>`
  position: absolute;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 84px;
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid rgba(117, 154, 183, 0.44);
  background: rgba(248, 252, 255, 0.82);
  color: #35536a;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  backdrop-filter: blur(1px);

  ${({ placement }) => {
    if (placement === 'front') {
      return 'top: 14px; left: 50%; transform: translateX(-50%);';
    }
    if (placement === 'back') {
      return 'bottom: 14px; left: 50%; transform: translateX(-50%);';
    }
    if (placement === 'left') {
      return 'top: 50%; left: 14px; transform: translateY(-50%);';
    }
    return 'top: 50%; right: 14px; transform: translateY(-50%);';
  }}
`;

const ForwardArrow = styled.div`
  position: absolute;
  left: 50%;
  top: 50%;
  width: 3px;
  height: 120px;
  transform: translate(-50%, -88%);
  background: linear-gradient(180deg, rgba(65, 115, 150, 0.08), rgba(65, 115, 150, 0.6));
  border-radius: 999px;

  &::before {
    content: '';
    position: absolute;
    left: 50%;
    top: -12px;
    width: 14px;
    height: 14px;
    border-left: 3px solid rgba(65, 115, 150, 0.6);
    border-top: 3px solid rgba(65, 115, 150, 0.6);
    transform: translateX(-50%) rotate(45deg);
    border-radius: 2px;
  }
`;

const SideColumn = styled.div`
  display: grid;
  gap: 16px;
  align-content: start;
`;

const ScrollPanelBody = styled.div`
  max-height: min(320px, 36vh);
  overflow-y: auto;
  padding-right: 6px;
  overscroll-behavior: contain;
  scrollbar-width: thin;

  &::-webkit-scrollbar {
    width: 8px;
  }

  &::-webkit-scrollbar-thumb {
    background: rgba(104, 133, 156, 0.48);
    border-radius: 999px;
  }

  @media (max-width: 1100px) {
    max-height: none;
  }
`;

const handleBaseStyle = {
  width: 18,
  height: 18,
  border: '2px solid rgba(255, 255, 255, 0.82)',
} as const;

const handleId = (portId: string) => `port:${portId}`;
const portIdFromHandle = (value?: string | null) => value?.split(':')[1] ?? '';

function normalizePair(from: string, to: string) {
  return [from, to].sort().join(':');
}

function normalizeNodePair(fromNodeId: string, toNodeId: string) {
  return [fromNodeId, toNodeId].sort().join('::');
}

function pickEdgeLane(existingEdges: Edge[], sourceNodeId: string, targetNodeId: string) {
  const pair = normalizeNodePair(sourceNodeId, targetNodeId);
  const siblingCount = existingEdges.filter((edge) => normalizeNodePair(edge.source, edge.target) === pair).length;

  if (siblingCount === 0) {
    return 0;
  }

  const level = Math.ceil(siblingCount / 2);
  return siblingCount % 2 === 1 ? level : -level;
}

function laneToPathOffset(lane: number) {
  return 26 + Math.abs(lane) * 14;
}

const WiringEdge = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  data,
}: EdgeProps) => {
  const lane = typeof data?.lane === 'number' ? data.lane : 0;
  const wireType = (data?.wireType as PortType | undefined) ?? 'pwm';
  const bias = (wireTypeVerticalBias[wireType] ?? 0) + lane * 12;

  const [edgePath] = getSmoothStepPath({
    sourceX,
    sourceY: sourceY + bias,
    targetX,
    targetY: targetY + bias,
    sourcePosition,
    targetPosition,
    borderRadius: 18,
    offset: laneToPathOffset(lane),
  });

  return <BaseEdge id={id} path={edgePath} style={style} />;
};

function buildNodes(components: ComponentDefinition[]): Node<WiringNodeData>[] {
  return components.map((component) => ({
    id: component.id,
    type: 'wiringNode',
    draggable: true,
    selectable: false,
    position: standardNodePositions[component.id] ?? { x: 0, y: 0 },
    data: {
      name: component.name,
      hint: componentHints[component.id] ?? '按标准接口和针序完成连线。',
      ports: component.ports,
      activeSourcePortId: null,
      validTargets: [],
      usedPorts: [],
    },
  }));
}

function estimateNodeSize(node: Node<WiringNodeData>) {
  const leftPorts = node.data.ports.filter((port) => port.side === 'left').length;
  const rightPorts = node.data.ports.filter((port) => port.side === 'right').length;
  const rows = Math.max(leftPorts, rightPorts);

  return {
    width: 248,
    height: 92 + rows * 40,
  };
}

function intersects(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
  gap: number
) {
  return !(
    a.x + a.width + gap <= b.x ||
    b.x + b.width + gap <= a.x ||
    a.y + a.height + gap <= b.y ||
    b.y + b.height + gap <= a.y
  );
}

function applyIndustrialTemplateLayout(nodes: Node<WiringNodeData>[]) {
  const placed: Array<{ x: number; y: number; width: number; height: number }> = [];
  const gap = 24;
  const fallbackStart = { x: 1230, y: 120 };
  const fallbackStep = { x: 0, y: 220 };

  const fallbackQueue = nodes
    .filter((node) => !standardNodePositions[node.id])
    .map((node) => node.id);
  const fallbackIndexMap = new Map<string, number>(fallbackQueue.map((id, index) => [id, index]));

  const ordered = [...nodes].sort((a, b) => {
    const hasA = Number(Boolean(standardNodePositions[a.id]));
    const hasB = Number(Boolean(standardNodePositions[b.id]));
    if (hasA !== hasB) {
      return hasB - hasA;
    }
    return a.id.localeCompare(b.id);
  });

  const microOffsets = (() => {
    const offsets: Array<{ x: number; y: number }> = [{ x: 0, y: 0 }];
    const stepX = 30;
    const stepY = 26;

    for (let ring = 1; ring <= 10; ring += 1) {
      for (let dx = -ring; dx <= ring; dx += 1) {
        for (let dy = -ring; dy <= ring; dy += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) {
            continue;
          }

          offsets.push({ x: dx * stepX, y: dy * stepY });
        }
      }
    }

    return offsets.sort((a, b) => {
      const da = a.x * a.x + a.y * a.y;
      const db = b.x * b.x + b.y * b.y;
      return da - db;
    });
  })();

  const positionedMap = new Map<string, Node<WiringNodeData>>();

  ordered.forEach((node) => {
    const size = estimateNodeSize(node);
    const fallbackIdx = fallbackIndexMap.get(node.id) ?? 0;
    const anchor =
      standardNodePositions[node.id] ?? {
        x: fallbackStart.x + fallbackStep.x * fallbackIdx,
        y: fallbackStart.y + fallbackStep.y * fallbackIdx,
      };

    const foundOffset =
      microOffsets.find((offset) => {
        const trial = { x: anchor.x + offset.x, y: anchor.y + offset.y, ...size };
        return !placed.some((item) => intersects(trial, item, gap));
      }) ?? null;

    let position = {
      x: anchor.x + (foundOffset?.x ?? 0),
      y: anchor.y + (foundOffset?.y ?? 0),
    };

    if (!foundOffset) {
      // 兜底：保持模板方向不变，逐步向右下平移直到不重叠
      let guard = 0;
      while (
        placed.some((item) => intersects({ x: position.x, y: position.y, ...size }, item, gap)) &&
        guard < 120
      ) {
        position = {
          x: position.x + 120,
          y: position.y + (guard % 3 === 0 ? 80 : 0),
        };
        guard += 1;
      }
    }

    placed.push({ x: position.x, y: position.y, ...size });

    positionedMap.set(node.id, {
      ...node,
      position,
    });
  });

  return nodes.map((node) => positionedMap.get(node.id) ?? node);
}

const WiringNode = ({ data }: NodeProps<WiringNodeData>) => {
  const leftPorts = data.ports.filter((port) => port.side === 'left');
  const rightPorts = data.ports.filter((port) => port.side === 'right');

  const renderPort = (port: PortDefinition) => {
    const tone = port.type === 'i2c_sda' ? '#dfe5ea' : portColors[port.type];
    const isActiveSource = data.activeSourcePortId === port.id;
    const isUsed = data.usedPorts.includes(port.id);
    const isValidTarget = data.validTargets.includes(port.id);
    const dimmed = data.activeSourcePortId !== null && !isActiveSource && !isValidTarget;

    return (
      <PortRow
        key={port.id}
        side={port.side}
        style={{
          borderColor: isActiveSource ? 'rgba(244, 208, 139, 0.62)' : isValidTarget ? 'rgba(93, 214, 155, 0.55)' : undefined,
          background: isActiveSource
            ? 'rgba(244, 208, 139, 0.12)'
            : isValidTarget
            ? 'rgba(77, 201, 137, 0.12)'
            : undefined,
          opacity: dimmed ? 0.42 : isUsed ? 0.58 : 1,
        }}
      >
        {port.side === 'left' && (
          <Handle
            id={handleId(port.id)}
            type="source"
            position={Position.Left}
            style={{
              ...handleBaseStyle,
              left: -9,
              top: '50%',
              background: tone,
              boxShadow: isValidTarget ? '0 0 0 6px rgba(77, 201, 137, 0.18)' : undefined,
              transform: 'translateY(-50%)',
            }}
          />
        )}

        {port.side === 'left' ? <PortDot tone={tone} /> : null}
        <span>{port.label}</span>
        {port.pinOrder ? <PortMeta>{port.pinOrder}</PortMeta> : null}
        {port.side === 'right' ? <PortDot tone={tone} /> : null}

        {port.side === 'right' && (
          <Handle
            id={handleId(port.id)}
            type="source"
            position={Position.Right}
            style={{
              ...handleBaseStyle,
              right: -9,
              top: '50%',
              background: tone,
              boxShadow: isValidTarget ? '0 0 0 6px rgba(77, 201, 137, 0.18)' : undefined,
              transform: 'translateY(-50%)',
            }}
          />
        )}
      </PortRow>
    );
  };

  return (
    <NodeShell>
      <NodeHead>
        <NodeTitle>{data.name}</NodeTitle>
        <NodeHint>{data.hint}</NodeHint>
      </NodeHead>
      <PortColumns>
        <PortColumn>{leftPorts.map(renderPort)}</PortColumn>
        <PortColumn>{rightPorts.map(renderPort)}</PortColumn>
      </PortColumns>
    </NodeShell>
  );
};

const nodeTypes = { wiringNode: WiringNode };
const edgeTypes = { typedWiring: WiringEdge };

const CircuitPage = () => {
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['module', 'circuit'],
    queryFn: () => fetchModuleSnapshot('circuit'),
  });

  const rawComponents = (data?.content.components as ComponentDefinition[] | undefined) ?? fallbackComponents;
  const useStandardCircuitModel = !rawComponents.some((component) => component.id === 'pdb');

  const components = useMemo(
    () =>
      ((useStandardCircuitModel ? fallbackComponents : rawComponents).map(({ id, name, ports }) => ({
        id,
        name,
        ports,
      })) as ComponentDefinition[]),
    [rawComponents, useStandardCircuitModel]
  );
  const legend = useMemo(
    () => (useStandardCircuitModel ? fallbackLegend : ((data?.content.legend as LegendItem[] | undefined) ?? fallbackLegend)),
    [data, useStandardCircuitModel]
  );
  const rules = useMemo(
    () => (useStandardCircuitModel ? fallbackRules : ((data?.content.requiredConnections as RequiredConnection[] | undefined) ?? fallbackRules)),
    [data, useStandardCircuitModel]
  );

  const baseNodes = useMemo(() => applyIndustrialTemplateLayout(buildNodes(components)), [components]);
  const portIndex = useMemo(() => {
    const mapping = new Map<string, { componentId: string; componentName: string; port: PortDefinition }>();
    components.forEach((component) => {
      component.ports.forEach((port) => {
        mapping.set(port.id, { componentId: component.id, componentName: component.name, port });
      });
    });
    return mapping;
  }, [components]);

  const expectedRules = useMemo(() => {
    const mapping = new Map<string, string>();
    rules.forEach(([from, to, text]) => {
      mapping.set(normalizePair(from, to), text);
    });
    return mapping;
  }, [rules]);

  const [edges, setEdges] = useState<Edge[]>([]);
  const [layoutNodes, setLayoutNodes] = useState<Node<WiringNodeData>[]>(baseNodes);
  const [activeSourcePortId, setActiveSourcePortId] = useState<string | null>(null);
  const [guidedSourcePortId, setGuidedSourcePortId] = useState('');
  const [guidedTargetPortId, setGuidedTargetPortId] = useState('');
  const [messages, setMessages] = useState<string[]>(['从一个端口拖到另一个端口，只有符合标准规则的目标才会高亮并吸附。']);

  useEffect(() => {
    setLayoutNodes(baseNodes);
    setEdges([]);
    setActiveSourcePortId(null);
    setGuidedSourcePortId('');
    setGuidedTargetPortId('');
    setMessages(['从一个端口拖到另一个端口，只有符合标准规则的目标才会高亮并吸附。']);
  }, [baseNodes, rules]);

  const usedPorts = useMemo(() => {
    const mapping = new Set<string>();
    edges.forEach((edge) => {
      const sourcePort = portIdFromHandle(edge.sourceHandle);
      const targetPort = portIdFromHandle(edge.targetHandle);
      if (sourcePort) {
        mapping.add(sourcePort);
      }
      if (targetPort) {
        mapping.add(targetPort);
      }
    });
    return mapping;
  }, [edges]);

  const validTargets = useMemo(() => {
    if (!activeSourcePortId || usedPorts.has(activeSourcePortId)) {
      return [];
    }

    const source = portIndex.get(activeSourcePortId);
    if (!source) {
      return [];
    }

    return Array.from(portIndex.entries())
      .filter(([portId, item]) => {
        if (portId === activeSourcePortId) {
          return false;
        }
        if (usedPorts.has(portId)) {
          return false;
        }
        if (item.componentId === source.componentId) {
          return false;
        }
        return expectedRules.has(normalizePair(activeSourcePortId, portId));
      })
      .map(([portId]) => portId);
  }, [activeSourcePortId, expectedRules, portIndex, usedPorts]);

  const guidedSourceOptions = useMemo(
    () =>
      Array.from(portIndex.entries()).filter(([portId, item]) =>
        !usedPorts.has(portId) && Array.from(portIndex.entries()).some(([targetId, target]) =>
          targetId !== portId &&
          target.componentId !== item.componentId &&
          !usedPorts.has(targetId) &&
          expectedRules.has(normalizePair(portId, targetId))
        )
      ),
    [expectedRules, portIndex, usedPorts]
  );

  const guidedTargetOptions = useMemo(() => {
    if (!guidedSourcePortId) {
      return [];
    }
    const source = portIndex.get(guidedSourcePortId);
    if (!source || usedPorts.has(guidedSourcePortId)) {
      return [];
    }
    return Array.from(portIndex.entries()).filter(([targetId, target]) =>
      targetId !== guidedSourcePortId &&
      target.componentId !== source.componentId &&
      !usedPorts.has(targetId) &&
      expectedRules.has(normalizePair(guidedSourcePortId, targetId))
    );
  }, [expectedRules, guidedSourcePortId, portIndex, usedPorts]);

  const displayNodes = useMemo(
    () =>
      layoutNodes.map((node) => ({
        ...node,
        data: {
          ...node.data,
          activeSourcePortId,
          validTargets,
          usedPorts: Array.from(usedPorts),
        },
      })),
    [activeSourcePortId, layoutNodes, usedPorts, validTargets]
  );

  const completion = useMemo(() => {
    const correct = edges.filter((edge) => edge.data?.status === 'correct').length;
    return Math.round((correct / rules.length) * 100);
  }, [edges, rules.length]);

  const onNodesChange = (changes: NodeChange[]) => {
    setLayoutNodes((current) => applyNodeChanges(changes, current));
  };

  const isValidConnection = (connection: Connection) => {
    const sourcePortId = portIdFromHandle(connection.sourceHandle);
    const targetPortId = portIdFromHandle(connection.targetHandle);

    if (!sourcePortId || !targetPortId || sourcePortId === targetPortId) {
      return false;
    }

    if (usedPorts.has(sourcePortId) || usedPorts.has(targetPortId)) {
      return false;
    }

    if (portIndex.get(sourcePortId)?.componentId === portIndex.get(targetPortId)?.componentId) {
      return false;
    }

    return expectedRules.has(normalizePair(sourcePortId, targetPortId));
  };

  const connectPorts = (
    sourcePortId: string,
    targetPortId: string,
    connection?: Connection
  ) => {
    if (!sourcePortId || !targetPortId) {
      return;
    }

    const source = portIndex.get(sourcePortId);
    const target = portIndex.get(targetPortId);
    const ruleText = expectedRules.get(normalizePair(sourcePortId, targetPortId));
    if (!source || !target || !ruleText) {
      return;
    }

    if (
      usedPorts.has(sourcePortId) ||
      usedPorts.has(targetPortId) ||
      source.componentId === target.componentId
    ) {
      return;
    }

    const sourceNodeId = connection?.source ?? source.componentId;
    const targetNodeId = connection?.target ?? target.componentId;

    setEdges((current) => {
      const lane = pickEdgeLane(current, sourceNodeId, targetNodeId);

      const edge: Edge = {
        id: `${sourcePortId}-${targetPortId}`,
        source: sourceNodeId,
        target: targetNodeId,
        sourceHandle: connection?.sourceHandle ?? handleId(sourcePortId),
        targetHandle: connection?.targetHandle ?? handleId(targetPortId),
        type: 'typedWiring',
        animated: false,
        className: 'signal-flow',
        data: { status: 'correct', ruleText, lane, wireType: source.port.type },
        style: {
          stroke: edgeStrokeColors[source.port.type],
          strokeWidth: lane === 0 ? 3.2 : 2.8,
          opacity: lane === 0 ? 0.95 : 0.88,
        },
        zIndex: 3 + Math.abs(lane),
      };

      return [...current, edge];
    });
    setActiveSourcePortId(null);
    setGuidedSourcePortId('');
    setGuidedTargetPortId('');
    setMessages((current) => [
      `连接正确：${source.componentName} ${source.port.label} -> ${target.componentName} ${target.port.label}`,
      ruleText,
      ...current,
    ].slice(0, 10));
  };

  const onConnect = (connection: Connection) => {
    const sourcePortId = portIdFromHandle(connection.sourceHandle);
    const targetPortId = portIdFromHandle(connection.targetHandle);
    if (!sourcePortId || !targetPortId) {
      return;
    }
    connectPorts(sourcePortId, targetPortId, connection);
  };

  const onConnectStart = (_event: unknown, params: { handleId?: string | null }) => {
    setActiveSourcePortId(portIdFromHandle(params.handleId));
  };

  const onConnectEnd = () => {
    setActiveSourcePortId(null);
  };

  const clearConnections = () => {
    setEdges([]);
    setActiveSourcePortId(null);
    setGuidedSourcePortId('');
    setGuidedTargetPortId('');
    setMessages(['已清空全部连线，请重新按 Quad X 标准布线。']);
  };

  const resetLayout = () => {
    setLayoutNodes(baseNodes);
    setMessages((current) => ['节点已恢复到 Quad X 标准布局。', ...current].slice(0, 10));
  };

  if (isLoading) {
    return <LoadingState label="正在加载电路连接训练" />;
  }

  if (isError) {
    return (
      <ErrorState
        description={error instanceof Error ? error.message : '无法加载电路训练数据，请检查连接后重试。'}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <PageShell>
      <PageHeader
        eyebrow="实训模块 / 电路连接"
        title="完成四轴无人机标准布线"
        description="按供电、PWM 和通信链路连接飞控与外围设备。选择端口后，画布会提示符合当前标准的目标。"
        status={
          <Inline wrap>
            <StatusBadge tone={completion === 100 ? 'success' : 'info'}>{completion === 100 ? '规则全部通过' : `完成 ${completion}%`}</StatusBadge>
            {isFetching ? <StatusBadge>同步中</StatusBadge> : null}
          </Inline>
        }
      />

      <WorkspaceLayout asideWidth="340px">
        <WorkPanel surface="inverse">
          <SectionHeader>
            <div>
              <SectionTitle>标准布线画布</SectionTitle>
              <InverseSectionText>拖动节点整理布局，从端口拖线完成连接。页面滚动不会被画布滚轮拦截。</InverseSectionText>
            </div>
            <StatusBadge tone="warning">PX4 Quad X</StatusBadge>
          </SectionHeader>

          <CanvasShell>
            <OrientationOverlay>
              <OrientationBadge placement="front">前 / Front</OrientationBadge>
              <OrientationBadge placement="back">后 / Back</OrientationBadge>
              <OrientationBadge placement="left">左 / Left</OrientationBadge>
              <OrientationBadge placement="right">右 / Right</OrientationBadge>
              <ForwardArrow />
            </OrientationOverlay>
            <ReactFlowProvider>
              <ReactFlow
                nodes={displayNodes}
                edges={edges}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                onConnect={onConnect}
                onConnectStart={onConnectStart}
                onConnectEnd={onConnectEnd}
                onNodesChange={onNodesChange}
                isValidConnection={isValidConnection}
                nodesDraggable
                nodesConnectable
                elementsSelectable={false}
                fitView
                fitViewOptions={{ padding: 0.12 }}
                defaultEdgeOptions={{
                  type: 'typedWiring',
                  animated: false,
                  style: { strokeWidth: 3 },
                  zIndex: 2,
                }}
                connectionMode={ConnectionMode.Loose}
                connectionLineType={ConnectionLineType.SmoothStep}
                snapToGrid={false}
                minZoom={0.35}
                maxZoom={2.2}
                panOnDrag
                zoomOnScroll={false}
                zoomOnPinch
                panOnScroll={false}
                selectionOnDrag={false}
                zoomActivationKeyCode={null}
                zoomOnDoubleClick={false}
                preventScrolling={false}
              >
                <Background color="rgba(103, 143, 175, 0.26)" gap={28} variant={BackgroundVariant.Lines} />
                <Controls showInteractive={false} position="bottom-right" />
              </ReactFlow>
            </ReactFlowProvider>
          </CanvasShell>

          <Stack gap={3} style={{ marginTop: 16 }}>
            <Progress label="规则完成度" value={completion} />
            <Inline wrap>
              <Button variant="secondary" onClick={resetLayout}>
              恢复标准布局
              </Button>
              <Button variant="ghost" onClick={clearConnections}>
                清空连线
              </Button>
            </Inline>
          </Stack>
        </WorkPanel>

        <SideColumn>
          <Panel style={{ padding: 16 }}>
            <SectionHeader>
              <div>
                <SectionTitle>辅助连线</SectionTitle>
                <SectionText>键盘或触屏操作时，可依次选择两个端口完成同一套规则校验。</SectionText>
              </div>
            </SectionHeader>
            <Stack gap={3}>
              <FieldLabel>
                起始端口
                <Select
                  aria-label="辅助连线起始端口"
                  value={guidedSourcePortId}
                  onChange={(event) => {
                    setGuidedSourcePortId(event.target.value);
                    setGuidedTargetPortId('');
                  }}
                >
                  <option value="">请选择未连接端口</option>
                  {guidedSourceOptions.map(([portId, item]) => (
                    <option key={portId} value={portId}>{item.componentName} · {item.port.label}</option>
                  ))}
                </Select>
              </FieldLabel>
              <FieldLabel>
                匹配端口
                <Select
                  aria-label="辅助连线匹配端口"
                  value={guidedTargetPortId}
                  disabled={!guidedSourcePortId}
                  onChange={(event) => setGuidedTargetPortId(event.target.value)}
                >
                  <option value="">请选择符合规则的端口</option>
                  {guidedTargetOptions.map(([portId, item]) => (
                    <option key={portId} value={portId}>{item.componentName} · {item.port.label}</option>
                  ))}
                </Select>
              </FieldLabel>
              <Button
                type="button"
                disabled={!guidedSourcePortId || !guidedTargetPortId}
                onClick={() => connectPorts(guidedSourcePortId, guidedTargetPortId)}
              >
                完成所选连接
              </Button>
            </Stack>
          </Panel>

          <Panel style={{ padding: 16 }}>
            <SectionHeader>
              <div>
                <SectionTitle>接口图例</SectionTitle>
                <SectionText>颜色和文字共同区分接口类型。</SectionText>
              </div>
            </SectionHeader>
            <ScrollPanelBody>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
                {legend.map((item) => (
                  <RuleCard key={item.type}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <PortDot tone={item.type === 'i2c_sda' ? '#dfe5ea' : portColors[item.type]} />
                      <div style={{ fontWeight: 700 }}>{item.label}</div>
                    </div>
                  </RuleCard>
                ))}
              </div>
            </ScrollPanelBody>
          </Panel>

          <Panel surface="subtle" style={{ padding: 16 }}>
            <SectionHeader>
              <div>
                <SectionTitle>当前连接清单</SectionTitle>
                <SectionText>每个端口默认只使用一次，按可见设备和端子名称核对。</SectionText>
              </div>
            </SectionHeader>
            <ScrollPanelBody>
              <div style={{ display: 'grid', gap: 10 }}>
                {rules.map(([from, to, text]) => {
                  const matched = edges.some(
                    (edge) =>
                      edge.data?.status === 'correct' &&
                      normalizePair(portIdFromHandle(edge.sourceHandle), portIdFromHandle(edge.targetHandle)) ===
                        normalizePair(from, to)
                  );

                  return (
                    <RuleCard key={`${from}-${to}`} tabIndex={0}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                        <div style={{ fontWeight: 700 }}>
                          {`${portIndex.get(from)?.componentName ?? from} ${portIndex.get(from)?.port.label ?? ''}`}
                          <span aria-hidden="true"> → </span>
                          {`${portIndex.get(to)?.componentName ?? to} ${portIndex.get(to)?.port.label ?? ''}`}
                        </div>
                        <StatusBadge tone={matched ? 'success' : 'neutral'}>{matched ? '已完成' : '待完成'}</StatusBadge>
                      </div>
                      <div style={{ marginTop: 8, fontSize: 13, lineHeight: 1.65 }}>{text}</div>
                    </RuleCard>
                  );
                })}
              </div>
            </ScrollPanelBody>
          </Panel>

          <Panel style={{ padding: 16 }} aria-live="polite">
            <SectionHeader>
              <div>
                <SectionTitle>操作反馈</SectionTitle>
                <SectionText>最近的连接结果会显示在这里。</SectionText>
              </div>
            </SectionHeader>
            <ScrollPanelBody>
              <div style={{ display: 'grid', gap: 10 }}>
                {messages.map((message) => (
                  <RuleCard key={message}>
                    <div style={{ fontSize: 14, lineHeight: 1.7 }}>{message}</div>
                  </RuleCard>
                ))}
              </div>
            </ScrollPanelBody>
          </Panel>
        </SideColumn>
      </WorkspaceLayout>
    </PageShell>
  );
};

export default CircuitPage;
