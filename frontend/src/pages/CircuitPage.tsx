import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowCounterClockwise,
  ArrowClockwise,
  ArrowUUpLeft,
  Broadcast,
  Check,
  Circuitry,
  Cpu,
  Cube,
  Fan,
  Graph,
  Lightning,
  Lock,
  PlugsConnected,
  ShieldCheck,
  SquaresFour,
  WarningCircle,
  X,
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
  useStore,
} from 'reactflow';
import 'reactflow/dist/style.css';
import {
  buildCircuitIndex,
  getConnectionPortIds,
  getCircuitProgress,
  isCircuitStageComplete,
  parseCircuitCourse,
  validateConnectionAttempt,
  type CircuitComponent,
  type CircuitConnectionGroup,
  type CircuitCourseContent,
  type CircuitPort,
  type CircuitPortType,
  type CircuitStage,
} from '@/components/circuit/model';
import {
  getHybridObstaclePath,
  type CircuitRouteChannel,
  type RoutingObstacle,
  type RoutingPoint,
} from '@/components/circuit/orthogonalRouting';
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Inline,
  LoadingState,
  Stack,
  StatusBadge,
} from '@/components/ui/primitives';
import { FeedbackBanner, TrainingHeader } from '@/components/workbench';
import { fetchModuleSnapshot } from '@/services/api';
import { TrainingSessionPanel } from '@/features/training/TrainingSessionPanel';
import {
  fromCircuitCheckpoint,
  toCircuitCheckpoint,
} from '@/features/training/modules/circuitBridge';

const Circuit3DView = lazy(() =>
  import('@/components/circuit/Circuit3DView').then((module) => ({ default: module.Circuit3DView }))
);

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

type CircuitPresentationMode = 'topology' | 'digital-twin' | '3d-view';

const PageShell = styled.div`
  min-width: 0;
  height: calc(
    100dvh - ${({ theme }) => theme.sizes.trainingTopbar} - ${({ theme }) => theme.spacing[5]} -
      ${({ theme }) => theme.spacing[5]}
  );
  min-height: 620px;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    height: max(560px, calc(100dvh - 132px));
    min-height: 560px;
  }
`;

const WorkbenchStage = styled.section`
  position: relative;
  height: 100%;
  min-width: 0;
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.md};
  background: #eef4f7;
`;

const GroupTabs = styled.div`
  position: absolute;
  z-index: 5;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 3px;
  padding: 4px;
  border: 1px solid rgba(121, 205, 193, 0.32);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(8, 24, 27, 0.94);
  box-shadow: 0 8px 24px rgba(2, 12, 15, 0.28);
  backdrop-filter: blur(10px);
  scrollbar-width: thin;
`;

const GroupButton = styled.button<{ $active: boolean }>`
  position: relative;
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid ${({ $active }) => ($active ? '#63c7bb' : 'transparent')};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ $active }) => ($active ? 'rgba(53, 132, 123, 0.34)' : 'transparent')};
  color: ${({ $active }) => ($active ? '#9ce7de' : 'rgba(220, 242, 240, 0.68)')};
  cursor: pointer;

  svg {
    width: 18px;
    height: 18px;
  }

  &::after {
    content: attr(data-tooltip);
    position: absolute;
    left: 50%;
    bottom: calc(100% + 8px);
    z-index: 8;
    padding: 5px 8px;
    border: 1px solid rgba(140, 190, 193, 0.32);
    border-radius: 5px;
    background: rgba(6, 19, 23, 0.96);
    color: #eef8f7;
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.28);
    font-size: 10px;
    font-weight: 720;
    line-height: 1;
    white-space: nowrap;
    opacity: 0;
    pointer-events: none;
    transform: translate(-50%, 3px);
    transition: opacity 0.14s ease, transform 0.14s ease;
  }

  &:hover::after,
  &:focus-visible::after {
    opacity: 1;
    transform: translate(-50%, 0);
  }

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

const StageHud = styled.div`
  position: absolute;
  z-index: 5;
  top: 12px;
  left: 12px;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  max-width: min(390px, calc(100% - 76px));
  min-height: 34px;
  padding: 3px 4px;
  border: 1px solid rgba(121, 205, 193, 0.32);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(8, 24, 27, 0.94);
  color: ${({ theme }) => theme.colors.textInverse};
  box-shadow: 0 8px 24px rgba(2, 12, 15, 0.28);
  backdrop-filter: blur(10px);
  transition: all 0.15s ease;

  &:hover {
    background: rgba(10, 31, 35, 0.97);
    box-shadow: 0 10px 28px rgba(2, 12, 15, 0.34);
  }
`;

const StageHudTrigger = styled.button`
  min-width: 0;
  min-height: 28px;
  display: flex;
  flex: 1;
  align-items: center;
  gap: 6px;
  padding: 1px 5px;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  text-align: left;

  & > div:first-of-type {
    min-width: 0;
    flex: 1;
  }

  strong {
    display: block;
    overflow: hidden;
    font-size: 11px;
    line-height: 1.15;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    display: block;
    overflow: hidden;
    color: rgba(220, 242, 240, 0.58);
    font-size: 9px;
    line-height: 1.15;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.focusRing};
    outline-offset: 1px;
  }
`;

const StageTasksDropdown = styled.div`
  position: absolute;
  z-index: 5;
  top: 52px;
  left: 12px;
  width: min(460px, calc(100% - 24px));
  max-height: min(520px, calc(100vh - 120px));
  overflow-y: auto;
  padding: 12px;
  border: 1px solid rgba(18, 44, 53, 0.2);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(245, 249, 250, 0.98);
  box-shadow: 0 12px 32px rgba(16, 39, 48, 0.18);
  backdrop-filter: blur(12px);
`;

const CompactButton = styled(Button)`
  min-height: 28px;
  padding: 0 ${({ theme }) => theme.spacing[2]};
  border-color: rgba(121, 205, 193, 0.28);
  background: rgba(255, 255, 255, 0.08);
  color: rgba(235, 248, 247, 0.88);
  font-size: 10px;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: 40px;
  }
`;

const ToolDock = styled.div`
  position: absolute;
  z-index: 6;
  top: 12px;
  right: 12px;
  display: grid;
  gap: 3px;
  padding: 3px;
  border: 1px solid rgba(18, 44, 53, 0.2);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(245, 249, 250, 0.94);
  box-shadow: 0 8px 24px rgba(16, 39, 48, 0.12);
  backdrop-filter: blur(10px);
`;

const ToolButton = styled(IconButton)<{ $active?: boolean }>`
  width: 34px;
  height: 34px;
  min-height: 34px;
  border-color: ${({ theme, $active }) => ($active ? theme.colors.accent : 'transparent')};
  background: ${({ theme, $active }) => ($active ? theme.colors.accentSubtle : 'transparent')};
  color: ${({ theme, $active }) => ($active ? theme.colors.accent : theme.colors.textMuted)};

  svg {
    width: 17px;
    height: 17px;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 42px;
    height: 42px;
    min-height: 42px;
  }
`;

const ActionDock = styled.div`
  position: absolute;
  z-index: 5;
  right: 54px;
  bottom: 12px;
  display: flex;
  gap: 3px;
  padding: 3px;
  border: 1px solid rgba(18, 44, 53, 0.2);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(245, 249, 250, 0.94);
  box-shadow: 0 8px 24px rgba(16, 39, 48, 0.12);
  backdrop-filter: blur(10px);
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
  gap: ${({ theme }) => theme.spacing[3]};
  margin-top: ${({ theme }) => theme.spacing[5]};
`;

const ChecklistRow = styled.label`
  position: relative;
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  gap: ${({ theme }) => theme.spacing[4]};
  padding: ${({ theme }) => theme.spacing[4]} ${({ theme }) => theme.spacing[5]};
  border: 2px solid ${({ theme }) => theme.colors.border};
  border-radius: 12px;
  background: ${({ theme }) => theme.colors.surface};
  cursor: pointer;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);

  &:hover {
    border-color: ${({ theme }) => theme.colors.accent};
    background: ${({ theme }) => theme.colors.surfaceRaised};
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    transform: translateY(-1px);
  }

  &:has(input:checked) {
    border-color: ${({ theme }) => theme.colors.success};
    background: linear-gradient(135deg, ${({ theme }) => theme.colors.successSubtle} 0%, ${({ theme }) => theme.colors.surface} 100%);
  }

  input {
    width: 24px;
    height: 24px;
    margin: 0;
    border: 2px solid ${({ theme }) => theme.colors.borderStrong};
    border-radius: 6px;
    cursor: pointer;
    appearance: none;
    background: ${({ theme }) => theme.colors.surface};
    transition: all 0.2s ease;
    flex-shrink: 0;

    &:checked {
      border-color: ${({ theme }) => theme.colors.success};
      background: ${({ theme }) => theme.colors.success};
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='20 6 9 17 4 12'%3E%3C/polyline%3E%3C/svg%3E");
      background-position: center;
      background-repeat: no-repeat;
      background-size: 18px;
    }

    &:focus-visible {
      outline: 3px solid ${({ theme }) => theme.colors.focusRing};
      outline-offset: 2px;
    }

    &:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
  }
`;

const ChecklistCopy = styled.span`
  display: grid;
  gap: 6px;

  strong {
    color: ${({ theme }) => theme.colors.text};
    font-size: 15px;
    font-weight: 600;
    line-height: 1.4;
  }

  span {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 13px;
    line-height: 1.6;
  }
`;

const CanvasShell = styled.div<{ $presentation: CircuitPresentationMode }>`
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  border-radius: inherit;
  background: ${({ $presentation }) =>
    $presentation === 'digital-twin'
      ? 'linear-gradient(180deg, #152126 0%, #0d1518 100%)'
      : '#eef4f7'};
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

  .twin-current-flow {
    animation: twin-current-flow 1.1s linear infinite;
  }

  /* 仿真视图依靠元素自身 zIndex 形成“机架 < 线束 < 设备 < 端口”的层级。 */
  ${({ $presentation }) =>
    $presentation === 'digital-twin'
      ? `
    .react-flow__handle {
      z-index: 48 !important;
    }
    .react-flow__edge {
      pointer-events: stroke;
    }
    .react-flow__edge-interaction {
      stroke-width: 20;
    }
  `
      : ''}

  .react-flow__handle-valid,
  .react-flow__handle-connecting {
    box-shadow: none;
  }

  @keyframes signal-flow {
    to {
      stroke-dashoffset: -34;
    }
  }

  @keyframes twin-current-flow {
    to {
      stroke-dashoffset: -28;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .react-flow__edge.signal-flow .react-flow__edge-path,
    .twin-current-flow {
      animation: none;
    }
  }
`;

const PresentationDock = styled.div<{ $twin: boolean }>`
  position: absolute;
  z-index: 4;
  top: 12px;
  left: 50%;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px;
  border: 1px solid
    ${({ theme, $twin }) => ($twin ? 'rgba(146, 207, 199, 0.34)' : theme.colors.borderStrong)};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ $twin }) => ($twin ? 'rgba(8, 24, 27, 0.9)' : 'rgba(255, 255, 255, 0.92)')};
  color: ${({ theme, $twin }) => ($twin ? theme.colors.textInverse : theme.colors.text)};
  box-shadow: 0 8px 24px rgba(7, 20, 24, 0.16);
  transform: translateX(-50%);
  backdrop-filter: blur(10px);

  @media (max-width: 900px) {
    top: 112px;
  }
`;

const OrientationMarker = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0 7px;
  font-size: 10px;
  font-weight: 780;
  white-space: nowrap;
`;

const PresentationSwitch = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 2px;
`;

const PresentationButton = styled.button<{ $active: boolean; $twin: boolean }>`
  position: relative;
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid
    ${({ theme, $active, $twin }) =>
      $active ? ($twin ? '#63c7bb' : theme.colors.accent) : 'transparent'};
  border-radius: ${({ theme }) => theme.radii.xs};
  background: ${({ theme, $active, $twin }) =>
    $active ? ($twin ? 'rgba(53, 132, 123, 0.34)' : theme.colors.accentSubtle) : 'transparent'};
  color: ${({ theme, $active, $twin }) =>
    $active ? ($twin ? '#9ce7de' : theme.colors.accent) : 'inherit'};
  cursor: pointer;

  svg {
    width: 18px;
    height: 18px;
  }

  &::after {
    content: attr(data-tooltip);
    position: absolute;
    top: calc(100% + 8px);
    left: 50%;
    z-index: 8;
    padding: 5px 8px;
    border: 1px solid rgba(140, 190, 193, 0.32);
    border-radius: 5px;
    background: rgba(6, 19, 23, 0.96);
    color: #eef8f7;
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.28);
    font-size: 10px;
    font-weight: 720;
    line-height: 1;
    white-space: nowrap;
    opacity: 0;
    pointer-events: none;
    transform: translate(-50%, -3px);
    transition: opacity 0.14s ease, transform 0.14s ease;
  }

  &:hover::after,
  &:focus-visible::after {
    opacity: 1;
    transform: translate(-50%, 0);
  }

  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.focusRing};
    outline-offset: 2px;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 40px;
    height: 40px;
  }
`;

const TwinLegendPanel = styled.div`
  position: absolute;
  z-index: 5;
  top: 52%;
  left: 14px;
  width: 156px;
  max-width: calc(100% - 24px);
  padding: 7px 8px;
  border: 1px solid rgba(121, 205, 193, 0.3);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(8, 24, 27, 0.92);
  color: ${({ theme }) => theme.colors.textInverse};
  box-shadow: 0 10px 28px rgba(2, 12, 15, 0.28);
  backdrop-filter: blur(12px);
  font-size: 7.5px;
  line-height: 1.2;
  transform: translateY(-50%);

  h4 {
    margin: 0 0 6px;
    color: rgba(220, 242, 240, 0.85);
    font-size: 8.5px;
    font-weight: 700;
  }

  ul {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    color: rgba(220, 242, 240, 0.68);
    white-space: nowrap;
  }

`;

const TwinLegendSwatch = styled.span<{ $color: string }>`
  width: 16px;
  height: 2px;
  border-radius: 2px;
  background: ${({ $color }) => $color};
  box-shadow: 0 0 4px ${({ $color }) => $color}66;
`;

const TwinLegendCode = styled.span`
  margin-left: auto;
  color: rgba(220, 242, 240, 0.48);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 7px;
`;

const FeedbackCloseButton = styled.button`
  position: absolute;
  top: 10px;
  right: 10px;
  padding: 4px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: ${({ theme }) => theme.colors.textMuted};
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: rgba(18, 44, 53, 0.08);
    color: ${({ theme }) => theme.colors.text};
  }

  &:focus-visible {
    outline: 2px solid #1a7fa0;
    outline-offset: 1px;
  }
`;

const FeedbackCard = styled.div<{ $twin: boolean }>`
  position: absolute;
  z-index: 5;
  bottom: ${({ $twin }) => ($twin ? '62px' : '12px')};
  left: 12px;
  width: min(380px, calc(100% - 260px));
  padding: ${({ theme }) => theme.spacing[3]};
  padding-right: 40px;
  border: 1px solid rgba(18, 44, 53, 0.18);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(245, 249, 250, 0.94);
  box-shadow: 0 8px 24px rgba(16, 39, 48, 0.12);
  font-size: 12px;
  line-height: 1.45;
  backdrop-filter: blur(10px);

  & > div {
    margin-top: 6px;
    color: ${({ theme }) => theme.colors.textMuted};
  }

  @media (max-width: 760px) {
    width: calc(100% - 24px);
    bottom: ${({ $twin }) => ($twin ? '112px' : '64px')};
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
      width: min(430px, calc(100vw - ${theme.sizes.sidebarCollapsed}));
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
const chassisStyle: Record<
  DeviceKind,
  {
    bg: string;
    border: string;
    text: string;
    sub: string;
    tag: string;
    tagBg: string;
    terminal: 'pad' | 'lead' | 'plug';
  }
> = {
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
  border-radius: ${({ $kind }) =>
    $kind === 'gps' ? '20px 20px 12px 12px' : $kind === 'esc' ? '14px' : '10px'};
  box-shadow:
    0 14px 30px rgba(9, 20, 28, 0.32),
    inset 0 1px 0 rgba(255, 255, 255, 0.07);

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

// ESC 上的电解电容：壳体 + 顶盖绝缘环 + 引脚暗示
const Capacitor = styled.span`
  position: absolute;
  top: -10px;
  right: 16px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background:
    radial-gradient(circle at 38% 30%, rgba(255, 255, 255, 0.22) 0 2px, transparent 3px),
    radial-gradient(circle at 40% 30%, #5a616c, #1c2128 70%);
  border: 1px solid #2a2f36;
  box-shadow:
    0 3px 6px rgba(0, 0, 0, 0.45),
    inset 0 0 0 1px rgba(255, 255, 255, 0.06);

  &::before {
    content: '';
    position: absolute;
    top: 3px;
    left: 50%;
    width: 10px;
    height: 3px;
    border-radius: 1px;
    background: rgba(200, 210, 220, 0.35);
    transform: translateX(-50%);
  }

  &::after {
    content: '';
    position: absolute;
    inset: 6px;
    border-radius: 50%;
    border-top: 2px solid rgba(255, 255, 255, 0.55);
  }
`;

// 接收机 / GPS 的天线：杆 + 球头 + 底座
const Antenna = styled.span`
  position: absolute;
  top: -24px;
  right: 18px;
  width: 3px;
  height: 26px;
  border-radius: 3px;
  background: linear-gradient(180deg, #a8b0bc, #4b515b 70%, #2a3036);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.35);

  &::before {
    content: '';
    position: absolute;
    top: -6px;
    left: -3px;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background:
      radial-gradient(circle at 35% 30%, #f0f3f6, #9aa3ad 70%);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
  }

  &::after {
    content: '';
    position: absolute;
    bottom: -2px;
    left: -3px;
    width: 9px;
    height: 5px;
    border-radius: 2px;
    background: #3a424a;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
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

const PortRow = styled.div<{
  $side: 'left' | 'right';
  $active: boolean;
  $target: boolean;
  $used: boolean;
  $dim: boolean;
}>`
  position: relative;
  min-height: 34px;
  display: flex;
  align-items: center;
  justify-content: ${({ $side }) => ($side === 'left' ? 'flex-start' : 'flex-end')};
  gap: 6px;
  padding: 6px 8px;
  border: 1px solid
    ${({ $active, $target }) =>
      $active
        ? 'rgba(247, 201, 103, 0.78)'
        : $target
          ? 'rgba(89, 207, 146, 0.78)'
          : 'rgba(255, 255, 255, 0.09)'};
  border-radius: 6px;
  background: ${({ $active, $target }) =>
    $active
      ? 'rgba(247, 201, 103, 0.16)'
      : $target
        ? 'rgba(89, 207, 146, 0.16)'
        : 'rgba(0, 0, 0, 0.22)'};
  opacity: ${({ $used, $dim }) => ($dim ? 0.32 : $used ? 0.55 : 1)};
  transition:
    opacity 0.15s ease,
    border-color 0.15s ease,
    background 0.15s ease;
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

const twinFrameGeometry = {
  width: 2360,
  height: 2040,
  x: 20,
  y: -100,
  armLength: 1390,
  armAngle: 40,
} as const;

const twinArmCorridors: Record<Exclude<CircuitRouteChannel, 'bus'>, readonly RoutingPoint[]> = {
  'arm-m1': [
    { x: 650, y: 600 },
    { x: 1600, y: 600 },
    { x: 1760, y: 450 },
  ],
  'arm-m2': [
    { x: 650, y: 1220 },
    { x: 500, y: 1450 },
  ],
  'arm-m3': [
    { x: 1150, y: 600 },
    { x: 650, y: 600 },
    { x: 500, y: 450 },
  ],
  'arm-m4': [
    { x: 1150, y: 1220 },
    { x: 1600, y: 1220 },
    { x: 1760, y: 1450 },
  ],
};

/* 仿真视图机架：扩大整机工位，为完整端口标签与独立线束走廊留出空间。 */
const TwinFrameSurface = styled.div`
  position: relative;
  width: ${twinFrameGeometry.width}px;
  height: ${twinFrameGeometry.height}px;
  overflow: visible;
  border: 2px solid rgba(140, 160, 170, 0.18);
  border-radius: 32px;
  background:
    radial-gradient(ellipse 75% 65% at 50% 48%, rgba(45, 68, 74, 0.32), rgba(8, 18, 22, 0.95) 78%),
    linear-gradient(145deg, #14201f 0%, #0a1214 100%);
  box-shadow:
    inset 0 0 120px rgba(0, 0, 0, 0.55),
    inset 0 0 0 1px rgba(255, 255, 255, 0.04),
    0 28px 52px rgba(0, 0, 0, 0.32);
  pointer-events: none;

  /* 边缘暗角强化深度 */
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: radial-gradient(
      ellipse 85% 80% at 50% 50%,
      transparent 0%,
      rgba(0, 0, 0, 0.25) 82%,
      rgba(0, 0, 0, 0.42) 100%
    );
    pointer-events: none;
  }
`;

/*
 * 仿真视图统一光源：左上45°入射，所有投影朝右下方向。
 * 机臂几何随大画布同步延展，连接四角电机座并为成束布线提供方向基准。
 */
const TwinArm = styled.div<{ $rotate: number }>`
  position: absolute;
  z-index: 0;
  top: 50%;
  left: 50%;
  width: ${twinFrameGeometry.armLength}px;
  height: 108px;
  clip-path: polygon(0 23%, 86% 4%, 100% 15%, 100% 85%, 86% 96%, 0 77%);
  background:
    linear-gradient(180deg, rgba(225, 239, 244, 0.2), transparent 18% 76%, rgba(0, 0, 0, 0.42)),
    repeating-linear-gradient(
      45deg,
      #34464e 0 3px,
      #1d292f 3px 6px,
      #2b3b43 6px 9px,
      #172228 9px 12px
    ),
    #202e35;
  box-shadow:
    12px 16px 26px rgba(0, 0, 0, 0.42),
    inset 0 2px 0 rgba(210, 228, 235, 0.13),
    inset 0 -3px 0 rgba(0, 0, 0, 0.38);
  transform: translateY(-50%) rotate(${({ $rotate }) => $rotate}deg);
  transform-origin: left center;

  /* 中心线束槽 */
  &::before {
    content: '';
    position: absolute;
    top: 50%;
    left: 10%;
    right: 4%;
    height: 14px;
    border-radius: 7px;
    background: linear-gradient(180deg, #060a0c, #28363c 54%, #091014);
    box-shadow:
      inset 0 1px 2px rgba(0, 0, 0, 0.7),
      0 0 0 1px rgba(255, 255, 255, 0.04);
    transform: translateY(-50%);
  }

  /* 铣削孔和根部压条让机臂更接近真实碳板结构。 */
  &::after {
    content: '';
    position: absolute;
    inset: 18px 7% 18px 12%;
    background: repeating-radial-gradient(
      ellipse at 9% 50%,
      rgba(4, 8, 10, 0.78) 0 5px,
      rgba(145, 166, 174, 0.18) 6px,
      transparent 7px 116px
    );
    pointer-events: none;
  }
`;

/* 中心板与机臂交接处的连接件（机臂根部加强） */
const TwinHubJoint = styled.div<{ $rotate: number }>`
  position: absolute;
  z-index: 1;
  top: 50%;
  left: 50%;
  width: 250px;
  height: 84px;
  border: 1px solid rgba(150, 170, 178, 0.35);
  clip-path: polygon(0 18%, 80% 5%, 100% 22%, 100% 78%, 80% 95%, 0 82%);
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.1), transparent 40%),
    linear-gradient(180deg, #3d4e56 0%, #243038 100%);
  box-shadow:
    8px 12px 18px rgba(0, 0, 0, 0.32),
    inset -1px -1px 0 rgba(0, 0, 0, 0.25),
    inset 1px 1px 0 rgba(255, 255, 255, 0.1);
  transform: translateY(-50%) rotate(${({ $rotate }) => $rotate}deg);
  transform-origin: left center;

  &::before,
  &::after {
    content: '';
    position: absolute;
    top: 50%;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    /* 六角螺丝头：中心高光 + 十字槽 */
    background:
      linear-gradient(0deg, rgba(0, 0, 0, 0.4) 48%, transparent 48% 52%, rgba(0, 0, 0, 0.4) 52%),
      linear-gradient(90deg, rgba(0, 0, 0, 0.4) 48%, transparent 48% 52%, rgba(0, 0, 0, 0.4) 52%),
      radial-gradient(circle at 35% 30%, #d8e0e5, #7a868f 70%);
    box-shadow:
      inset -1px -1px 2px rgba(0, 0, 0, 0.35),
      1px 1px 0 rgba(255, 255, 255, 0.15);
    transform: translateY(-50%);
  }

  &::before {
    left: 14px;
  }

  &::after {
    right: 14px;
  }
`;

const TwinCenterPlate = styled.div`
  position: absolute;
  z-index: 2;
  top: 50%;
  left: 50%;
  width: 440px;
  height: 330px;
  border: 1.5px solid rgba(150, 170, 178, 0.45);
  clip-path: polygon(13% 0, 87% 0, 100% 18%, 100% 82%, 87% 100%, 13% 100%, 0 82%, 0 18%);
  background:
    /* 四角螺孔：六角螺丝头+十字槽 */
    radial-gradient(circle at 14% 14%, transparent 0 3px, #34424a 4px 9px, transparent 10px),
    radial-gradient(circle at 86% 14%, transparent 0 3px, #34424a 4px 9px, transparent 10px),
    radial-gradient(circle at 14% 86%, transparent 0 3px, #34424a 4px 9px, transparent 10px),
    radial-gradient(circle at 86% 86%, transparent 0 3px, #34424a 4px 9px, transparent 10px),
    linear-gradient(160deg, #364850 0%, #1c272c 100%);
  box-shadow:
    14px 18px 30px rgba(0, 0, 0, 0.38),
    inset -1px -2px 0 rgba(0, 0, 0, 0.28),
    inset 1px 1px 0 rgba(255, 255, 255, 0.12),
    /* 边缘微高光 */
    inset 0 0 0 1px rgba(255, 255, 255, 0.08);
  transform: translate(-50%, -50%);

  /* 中心堆叠凹槽：强化"设备压在机架上"的立体感 */
  &::before {
    content: '';
    position: absolute;
    top: 50%;
    left: 50%;
    width: 390px;
    height: 430px;
    border-radius: 20px;
    background: radial-gradient(
      ellipse 90% 45% at 50% 50%,
      rgba(0, 0, 0, 0.35) 0%,
      rgba(0, 0, 0, 0.18) 40%,
      transparent 70%
    );
    transform: translate(-50%, -50%);
    filter: blur(8px);
    pointer-events: none;
    z-index: -1;
  }

  /* 螺丝细节层：六角头+十字槽 */
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background:
      /* 左上螺丝 */
      radial-gradient(circle at 14% 14%, #c5cdd2 0 3.5px, transparent 4px),
      linear-gradient(0deg, rgba(0, 0, 0, 0.35) 13.2% 14.8%, transparent 13.2% 14.8%) 14% 14% / 4px 4px,
      linear-gradient(90deg, rgba(0, 0, 0, 0.35) 13.2% 14.8%, transparent 13.2% 14.8%) 14% 14% / 4px 4px,
      /* 右上螺丝 */
      radial-gradient(circle at 86% 14%, #c5cdd2 0 3.5px, transparent 4px),
      linear-gradient(0deg, rgba(0, 0, 0, 0.35) 85.2% 86.8%, transparent 85.2% 86.8%) 86% 14% / 4px 4px,
      linear-gradient(90deg, rgba(0, 0, 0, 0.35) 85.2% 86.8%, transparent 85.2% 86.8%) 86% 14% / 4px 4px,
      /* 左下螺丝 */
      radial-gradient(circle at 14% 86%, #c5cdd2 0 3.5px, transparent 4px),
      linear-gradient(0deg, rgba(0, 0, 0, 0.35) 13.2% 14.8%, transparent 13.2% 14.8%) 14% 86% / 4px 4px,
      linear-gradient(90deg, rgba(0, 0, 0, 0.35) 13.2% 14.8%, transparent 13.2% 14.8%) 14% 86% / 4px 4px,
      /* 右下螺丝 */
      radial-gradient(circle at 86% 86%, #c5cdd2 0 3.5px, transparent 4px),
      linear-gradient(0deg, rgba(0, 0, 0, 0.35) 85.2% 86.8%, transparent 85.2% 86.8%) 86% 86% / 4px 4px,
      linear-gradient(90deg, rgba(0, 0, 0, 0.35) 85.2% 86.8%, transparent 85.2% 86.8%) 86% 86% / 4px 4px;
    background-repeat: no-repeat;
    pointer-events: none;
  }
`;

const TwinFrontLabel = styled.span`
  position: absolute;
  top: 50%;
  left: 50%;
  color: rgba(210, 228, 234, 0.62);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  font-weight: 750;
  letter-spacing: 2px;
  white-space: nowrap;
  text-shadow: 1px 1px 0 rgba(0, 0, 0, 0.35);
  transform: translate(-50%, -50%) translateY(-132px);
  pointer-events: none;
  z-index: 3;
`;


/* 电机方形安装板：承接机臂端头与电机座 */
const TwinMotorMount = styled.div<{ $x: 'left' | 'right'; $y: 'top' | 'bottom' }>`
  position: absolute;
  z-index: 1;
  ${({ $x }) => ($x === 'left' ? 'left: 16px;' : 'right: 16px;')}
  ${({ $y }) => ($y === 'top' ? 'top: 36px;' : 'bottom: 36px;')}
  width: 214px;
  height: 178px;
  border: 1px solid rgba(150, 170, 178, 0.35);
  clip-path: polygon(16% 0, 84% 0, 100% 22%, 100% 78%, 84% 100%, 16% 100%, 0 78%, 0 22%);
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.08), transparent 42%),
    linear-gradient(160deg, #3a4a52 0%, #1e2a30 100%);
  box-shadow:
    10px 14px 20px rgba(0, 0, 0, 0.34),
    inset -1px -1px 0 rgba(0, 0, 0, 0.25),
    inset 1px 1px 0 rgba(255, 255, 255, 0.08);

  &::before {
    content: '';
    position: absolute;
    inset: 12px;
    clip-path: inherit;
    border: 1px solid rgba(170, 190, 198, 0.2);
  }

  /* 四角固定螺丝：六角头+金属高光 */
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background:
      radial-gradient(circle at 16% 16%, #b5bfc5 0 2.5px, transparent 3px),
      linear-gradient(45deg, rgba(255, 255, 255, 0.6) 15.5% 16.5%, transparent 15.5% 16.5%) 16% 16% / 3px 3px,
      radial-gradient(circle at 84% 16%, #b5bfc5 0 2.5px, transparent 3px),
      linear-gradient(45deg, rgba(255, 255, 255, 0.6) 83.5% 84.5%, transparent 83.5% 84.5%) 84% 16% / 3px 3px,
      radial-gradient(circle at 16% 84%, #b5bfc5 0 2.5px, transparent 3px),
      linear-gradient(45deg, rgba(255, 255, 255, 0.6) 15.5% 16.5%, transparent 15.5% 16.5%) 16% 84% / 3px 3px,
      radial-gradient(circle at 84% 84%, #b5bfc5 0 2.5px, transparent 3px),
      linear-gradient(45deg, rgba(255, 255, 255, 0.6) 83.5% 84.5%, transparent 83.5% 84.5%) 84% 84% / 3px 3px;
    background-repeat: no-repeat;
    pointer-events: none;
  }
`;

/* 无桨电机座：压在安装板上，加刻印参数与金属高光 */
const TwinMotorStation = styled.div<{
  $x: 'left' | 'right';
  $y: 'top' | 'bottom';
  $label: string;
  $spin: 'CW' | 'CCW';
  $energized?: boolean;
}>`
  position: absolute;
  z-index: 3;
  ${({ $x }) => ($x === 'left' ? 'left: 39px;' : 'right: 39px;')}
  ${({ $y }) => ($y === 'top' ? 'top: 44px;' : 'bottom: 44px;')}
  width: 154px;
  height: 154px;
  border: 8px solid #40545d;
  border-radius: 50%;
  background:
    radial-gradient(circle at 50% 50%, #f0f4f6 0 5px, #68757c 6px 10px, #172126 11px 18px, transparent 19px),
    repeating-conic-gradient(from 8deg, #52656d 0 7deg, #202d33 7deg 20deg),
    radial-gradient(circle at 50% 50%, #53666e 0 42%, #27363d 43% 70%, #121b20 71% 100%);
  box-shadow:
    10px 12px 22px rgba(0, 0, 0, 0.38),
    inset -1px -2px 0 rgba(0, 0, 0, 0.32),
    inset 1px 1px 0 rgba(255, 255, 255, 0.07),
    ${({ $energized }) =>
      $energized
        ? '0 0 0 2px rgba(91, 213, 160, 0.4), 0 0 16px rgba(91, 213, 160, 0.22)'
        : 'none'};

  /* 四颗安装螺丝：金属高光 */
  &::before {
    content: '';
    position: absolute;
    inset: 12px;
    border-radius: 50%;
    border: 1px solid rgba(180, 195, 202, 0.22);
    background:
      radial-gradient(circle at 20% 20%, #adb9c0 0 2px, transparent 2.5px),
      linear-gradient(135deg, rgba(255, 255, 255, 0.5) 19.5% 20.5%, transparent 19.5% 20.5%) 20% 20% / 2.5px 2.5px,
      radial-gradient(circle at 80% 20%, #adb9c0 0 2px, transparent 2.5px),
      linear-gradient(135deg, rgba(255, 255, 255, 0.5) 79.5% 80.5%, transparent 79.5% 80.5%) 80% 20% / 2.5px 2.5px,
      radial-gradient(circle at 20% 80%, #adb9c0 0 2px, transparent 2.5px),
      linear-gradient(135deg, rgba(255, 255, 255, 0.5) 19.5% 20.5%, transparent 19.5% 20.5%) 20% 80% / 2.5px 2.5px,
      radial-gradient(circle at 80% 80%, #adb9c0 0 2px, transparent 2.5px),
      linear-gradient(135deg, rgba(255, 255, 255, 0.5) 79.5% 80.5%, transparent 79.5% 80.5%) 80% 80% / 2.5px 2.5px;
    background-repeat: no-repeat;
    pointer-events: none;
  }

  /* 电机位号 + 参数刻印 */
  &::after {
    content: '${({ $label }) => $label} · ${({ $spin }) => $spin}\\A2207 2400KV';
    position: absolute;
    left: 50%;
    bottom: -32px;
    padding: 3px 7px;
    border: 1px solid rgba(120, 145, 152, 0.3);
    border-radius: 4px;
    background: rgba(10, 18, 22, 0.92);
    color: rgba(210, 228, 234, 0.88);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.3px;
    line-height: 1.4;
    white-space: pre;
    text-align: center;
    text-shadow: 1px 1px 0 rgba(0, 0, 0, 0.5);
    transform: translateX(-50%);
    box-shadow: 2px 2px 6px rgba(0, 0, 0, 0.35);
  }
`;

/* 设备卡片：统一光源投影 + AO接触阴影 + 高度分层 */
const TwinDevice = styled.div<{ $kind: DeviceKind; $energized: boolean }>`
  position: relative;
  width: ${({ $kind }) =>
    $kind === 'fc'
      ? '400px'
      : $kind === 'pdb'
        ? '360px'
        : $kind === 'power'
          ? '320px'
          : $kind === 'gps'
            ? '300px'
            : $kind === 'receiver'
              ? '280px'
              : $kind === 'esc'
                ? '480px'
                : '280px'};
  overflow: visible;
  border: 2px solid
    ${({ $kind, $energized }) => ($energized ? '#5bd5a0' : chassisStyle[$kind].border)};
  border-radius: ${({ $kind }) =>
    $kind === 'gps' ? '32px 32px 16px 16px' : $kind === 'battery' ? '18px' : '10px'};
  background: ${({ $kind }) => chassisStyle[$kind].bg};
  color: ${({ $kind }) => chassisStyle[$kind].text};
  box-shadow:
    /* 高度分层：GPS最高(28px)、FC/接收机中等(18px)、PDB/ESC最低(12px) */
    ${({ $kind }) =>
      $kind === 'gps'
        ? '16px 28px 42px rgba(0, 0, 0, 0.52), 8px 14px 20px rgba(0, 0, 0, 0.38)'
        : $kind === 'fc' || $kind === 'receiver'
          ? '12px 18px 32px rgba(0, 0, 0, 0.48), 6px 10px 16px rgba(0, 0, 0, 0.32)'
          : '8px 12px 24px rgba(0, 0, 0, 0.44), 4px 6px 12px rgba(0, 0, 0, 0.28)'},
    inset -1px -2px 0 rgba(0, 0, 0, 0.22),
    inset 1px 1px 0 rgba(255, 255, 255, 0.12),
    ${({ $energized }) =>
      $energized
        ? '0 0 0 1px rgba(91, 213, 160, 0.35), 0 0 28px rgba(91, 213, 160, 0.28)'
        : '0 0 0 transparent'};
  transition: box-shadow 0.25s ease, border-color 0.25s ease;

  /* AO环境光遮蔽：底边接触阴影 */
  &::before {
    content: '';
    position: absolute;
    left: 8px;
    right: 8px;
    bottom: -6px;
    height: 8px;
    border-radius: 50%;
    background: radial-gradient(
      ellipse 100% 50% at 50% 50%,
      rgba(0, 0, 0, 0.45) 0%,
      rgba(0, 0, 0, 0.25) 40%,
      transparent 70%
    );
    filter: blur(3px);
    pointer-events: none;
    z-index: -1;
  }

  /* 内边框 */
  &::after {
    content: '';
    position: absolute;
    inset: 7px;
    border: 1px solid rgba(255, 255, 255, 0.07);
    border-radius: inherit;
    pointer-events: none;
  }

  /* PCB 类器件叠网点纹理 + 环氧树脂反光 */
  ${({ $kind }) =>
    $kind === 'pdb' || $kind === 'power' || $kind === 'fc'
      ? `
        background-image:
          radial-gradient(ellipse 60% 40% at 30% 25%, rgba(255, 255, 255, 0.08), transparent 70%),
          radial-gradient(rgba(255,255,255,0.045) 1px, transparent 1px),
          ${chassisStyle[$kind].bg};
        background-size: 100% 100%, 10px 10px, 100% 100%;
      `
      : ''}

  ${({ $kind }) =>
    $kind === 'battery'
      ? `
        /* 电池扎带已在 TwinBatteryCells 里实现 */
      `
      : ''}
`;

const TwinDeviceHead = styled.div`
  position: relative;
  z-index: 2;
  min-height: 56px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 7px;
  padding: 10px 12px 7px;

  strong {
    display: block;
    font-size: 13px;
    letter-spacing: 0.4px;
  }

  small {
    display: block;
    max-width: 170px;
    margin-top: 3px;
    overflow: hidden;
    color: rgba(226, 238, 243, 0.58);
    font-size: 8.5px;
    line-height: 1.3;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const TwinSilkscreen = styled.span`
  flex: 0 0 auto;
  padding: 2px 5px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 4px;
  color: rgba(246, 250, 252, 0.86);
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 8px;
  font-weight: 800;
  letter-spacing: 0.8px;
`;

const TwinHardwareBay = styled.div<{ $kind: DeviceKind }>`
  position: relative;
  z-index: 2;
  height: ${({ $kind }) => ($kind === 'fc' || $kind === 'pdb' ? '50px' : '44px')};
  overflow: hidden;
  margin: 0 11px 6px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 7px;
  background:
    linear-gradient(90deg, rgba(255, 255, 255, 0.035) 1px, transparent 1px),
    linear-gradient(rgba(255, 255, 255, 0.035) 1px, transparent 1px),
    rgba(0, 0, 0, 0.26);
  background-size: 12px 12px;
  box-shadow:
    inset 0 0 18px rgba(0, 0, 0, 0.25),
    0 1px 0 rgba(255, 255, 255, 0.04);
`;

const TwinMicroChip = styled.span<{ $wide?: boolean }>`
  position: absolute;
  top: 50%;
  left: 50%;
  width: ${({ $wide }) => ($wide ? '62px' : '42px')};
  height: ${({ $wide }) => ($wide ? '30px' : '34px')};
  border: 2px solid #66747b;
  border-radius: 4px;
  background:
    radial-gradient(circle at 28% 35%, rgba(255, 255, 255, 0.18) 0 2px, transparent 3px),
    linear-gradient(145deg, #313b41, #151c20);
  box-shadow:
    0 5px 10px rgba(0, 0, 0, 0.32),
    inset 0 0 0 2px rgba(0, 0, 0, 0.35);
  transform: translate(-50%, -50%);

  &::before,
  &::after {
    content: '';
    position: absolute;
    top: 5px;
    bottom: 5px;
    width: 7px;
    background: repeating-linear-gradient(0deg, #aab4b8 0 2px, transparent 2px 5px);
  }

  &::before {
    left: -8px;
  }

  &::after {
    right: -8px;
  }
`;

/* 芯片运算指示：通电时中心闪烁微光 */
const TwinChipActivity = styled.span<{ $energized: boolean }>`
  position: absolute;
  top: 50%;
  left: 50%;
  width: 10px;
  height: 10px;
  border-radius: 2px;
  background: ${({ $energized }) =>
    $energized ? 'rgba(120, 180, 220, 0.5)' : 'rgba(80, 95, 105, 0.35)'};
  box-shadow: ${({ $energized }) =>
    $energized ? '0 0 8px rgba(120, 180, 220, 0.7)' : 'none'};
  transform: translate(-50%, -50%);
  animation: ${({ $energized }) =>
    $energized ? 'twin-chip-pulse 1.2s ease-in-out infinite' : 'none'};

  @keyframes twin-chip-pulse {
    0%,
    100% {
      opacity: 0.6;
    }
    50% {
      opacity: 1;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const TwinLedBank = styled.span<{ $energized: boolean }>`
  position: absolute;
  top: 9px;
  right: 10px;
  display: flex;
  gap: 5px;

  &::before,
  &::after {
    content: '';
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: ${({ $energized }) => ($energized ? '#62e0a7' : '#6a5640')};
    box-shadow: ${({ $energized }) =>
      $energized
        ? '0 0 0 2px rgba(98,224,167,.18), 0 0 10px rgba(98,224,167,.85)'
        : 'inset 0 0 0 1px rgba(0,0,0,.35)'};
    animation: ${({ $energized }) => ($energized ? 'twin-led-breathe 1.8s ease-in-out infinite' : 'none')};
  }

  &::after {
    background: ${({ $energized }) => ($energized ? '#5bb8ed' : '#3d4a52')};
    box-shadow: ${({ $energized }) =>
      $energized
        ? '0 0 0 2px rgba(91,184,237,.16), 0 0 9px rgba(91,184,237,.75)'
        : 'inset 0 0 0 1px rgba(0,0,0,.35)'};
    animation-delay: 0.35s;
  }

  @keyframes twin-led-breathe {
    0%,
    100% {
      filter: brightness(0.85);
      opacity: 0.82;
    }
    50% {
      filter: brightness(1.2);
      opacity: 1;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    &::before,
    &::after {
      animation: none;
    }
  }
`;

const TwinOrientationArrow = styled.span`
  position: absolute;
  top: 8px;
  left: 10px;
  display: grid;
  justify-items: center;
  color: rgba(229, 241, 246, 0.86);
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 17px;
  font-weight: 850;
  line-height: 1;

  small {
    margin-top: 2px;
    font-size: 7px;
    letter-spacing: 0.8px;
  }
`;

const TwinHeatSink = styled.span<{ $energized?: boolean }>`
  position: absolute;
  inset: 8px 11px;
  border-radius: 5px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.18), transparent 30%),
    linear-gradient(90deg, transparent 0 2px, rgba(0, 0, 0, 0.25) 2px 3px),
    repeating-linear-gradient(90deg, #6a737a 0 6px, #2a3036 6px 11px),
    /* 通电发热时加暗红渐变 */
    ${({ $energized }) =>
      $energized
        ? 'radial-gradient(ellipse 60% 50% at 50% 50%, rgba(200, 80, 60, 0.15), transparent 70%)'
        : 'transparent'};
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.12),
    inset 0 -3px 6px rgba(0, 0, 0, 0.28),
    0 6px 12px rgba(0, 0, 0, 0.3);

  &::before {
    content: 'BLHeli_32\\A40A ESC';
    position: absolute;
    left: 6px;
    top: 50%;
    color: rgba(210, 220, 226, 0.42);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 6px;
    font-weight: 800;
    letter-spacing: 0.3px;
    line-height: 1.5;
    white-space: pre;
    text-shadow: 0 1px 0 rgba(0, 0, 0, 0.5);
    transform: translateY(-50%);
  }

  &::after {
    content: 'HS';
    position: absolute;
    right: 5px;
    bottom: 3px;
    color: rgba(200, 210, 216, 0.4);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 7px;
    font-weight: 800;
    letter-spacing: 0.6px;
    text-shadow: 0 1px 0 rgba(0, 0, 0, 0.5);
  }
`;

const TwinCopperBus = styled.span<{ $energized?: boolean }>`
  position: absolute;
  inset: 9px 11px;
  border: 5px solid #c4843c;
  border-radius: 14px;
  background:
    linear-gradient(180deg, rgba(255, 210, 150, 0.18), transparent 40%),
    linear-gradient(145deg, #8a4e1f, #5a3014),
    /* 通电时铜排微亮 */
    ${({ $energized }) =>
      $energized
        ? 'radial-gradient(ellipse 70% 60% at 50% 50%, rgba(225, 160, 80, 0.22), transparent 75%)'
        : 'transparent'};
  box-shadow:
    inset 0 0 0 2px #5f3418,
    0 0 0 2px rgba(225, 153, 77, 0.18),
    inset 1px 1px 0 rgba(255, 220, 170, 0.25),
    inset -1px -1px 0 rgba(0, 0, 0, 0.35),
    ${({ $energized }) => ($energized ? '0 0 12px rgba(225, 153, 77, 0.25)' : 'none')};

  &::before,
  &::after {
    content: '';
    position: absolute;
    top: 50%;
    width: 34px;
    height: 9px;
    border-radius: 2px;
    background: linear-gradient(180deg, #e0a868, #7a451f);
    box-shadow: 1px 1px 2px rgba(0, 0, 0, 0.35);
    transform: translateY(-50%);
  }

  &::before {
    left: -7px;
  }

  &::after {
    right: -7px;
  }
`;

/* 线束扎带环：在PDB铜排两侧绘制黄色扎带 */
const TwinCableTie = styled.span<{ $side: 'left' | 'right' }>`
  position: absolute;
  ${({ $side }) => ($side === 'left' ? 'left: 6px;' : 'right: 6px;')}
  top: 50%;
  width: 8px;
  height: 32px;
  border: 2px solid #d4a83e;
  border-radius: 4px;
  background:
    linear-gradient(180deg, rgba(255, 230, 140, 0.25), transparent 40%),
    linear-gradient(180deg, #e8b84a 0%, #c49235 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 190, 0.35),
    inset 0 -1px 0 rgba(0, 0, 0, 0.28),
    1px 1px 2px rgba(0, 0, 0, 0.25);
  transform: translateY(-50%);

  /* 扎带纹理 */
  &::before {
    content: '';
    position: absolute;
    inset: 2px;
    border-radius: 2px;
    background: repeating-linear-gradient(
      0deg,
      transparent 0 3px,
      rgba(0, 0, 0, 0.15) 3px 4px
    );
  }
`;

const TwinGpsPatch = styled.span`
  position: absolute;
  top: 50%;
  left: 50%;
  width: 78px;
  height: 48px;
  border: 2px solid #c9cbbd;
  border-radius: 10px;
  background:
    /* 陶瓷贴片天线：交叉银浆网格 */
    linear-gradient(90deg, transparent 47%, rgba(90, 95, 88, 0.28) 48% 52%, transparent 53%),
    linear-gradient(0deg, transparent 47%, rgba(90, 95, 88, 0.28) 48% 52%, transparent 53%),
    linear-gradient(145deg, rgba(255, 255, 255, 0.55), transparent 46%),
    linear-gradient(180deg, #f0efe4, #d8d6c4);
  box-shadow:
    0 7px 14px rgba(0, 0, 0, 0.32),
    inset 0 0 0 2px #b2b3a4,
    inset 0 1px 0 rgba(255, 255, 255, 0.55);
  transform: translate(-50%, -50%);

  &::before {
    content: 'PATCH';
    position: absolute;
    left: 50%;
    bottom: 4px;
    color: rgba(70, 78, 72, 0.55);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 7px;
    font-weight: 800;
    letter-spacing: 0.8px;
    transform: translateX(-50%);
  }
`;

/* GPS定位状态LED：搜星时慢闪、定位后常亮 */
const TwinGpsStatusLed = styled.span<{ $energized: boolean }>`
  position: absolute;
  top: 6px;
  right: 6px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: ${({ $energized }) => ($energized ? '#4a9eff' : '#3a4548')};
  box-shadow: ${({ $energized }) =>
    $energized
      ? '0 0 0 2px rgba(74, 158, 255, 0.25), 0 0 10px rgba(74, 158, 255, 0.7), inset 0 0 3px rgba(255, 255, 255, 0.6)'
      : 'inset 0 0 0 1px rgba(0, 0, 0, 0.35)'};
  animation: ${({ $energized }) => ($energized ? 'gps-lock-blink 1.5s ease-in-out infinite' : 'none')};

  @keyframes gps-lock-blink {
    0%,
    100% {
      opacity: 0.4;
    }
    50% {
      opacity: 1;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const TwinBatteryCells = styled.span`
  position: absolute;
  inset: 8px 10px;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;

  /* LiPo 标签：参数 + 警告 */
  &::before {
    content: '⚠ LiPo 4S\\A1500mAh 14.8V\\A100C';
    position: absolute;
    top: -16px;
    left: 6px;
    padding: 3px 6px;
    border: 1.5px solid rgba(220, 60, 60, 0.6);
    border-radius: 4px;
    background:
      linear-gradient(180deg, rgba(255, 80, 80, 0.22), rgba(200, 50, 50, 0.18)),
      rgba(30, 10, 10, 0.85);
    color: rgba(255, 190, 190, 0.95);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 7px;
    font-weight: 800;
    line-height: 1.35;
    letter-spacing: 0.4px;
    white-space: pre;
    text-shadow: 0 0 4px rgba(255, 60, 60, 0.7);
    box-shadow:
      inset 0 0 0 1px rgba(255, 100, 100, 0.25),
      0 6px 10px rgba(0, 0, 0, 0.28);
    z-index: 2;
  }

  /* 4格电池单元 + 横向扎带 */
  &::after {
    content: '';
    grid-column: span 4;
    border-radius: 5px;
    background:
      linear-gradient(180deg, rgba(255, 255, 255, 0.12), transparent 40%),
      linear-gradient(145deg, #3f569e, #15204e);
    box-shadow:
      inset 0 0 0 2px rgba(255, 255, 255, 0.08),
      0 5px 9px rgba(0, 0, 0, 0.24),
      inset 0 0 0 8px rgba(220, 180, 60, 0.75);
  }
`;

const TwinRadioTrace = styled.span`
  position: absolute;
  inset: 10px;
  background:
    radial-gradient(circle at 17% 50%, #d0944a 0 5px, #7a4e20 6px 7px, transparent 8px),
    radial-gradient(circle at 83% 50%, #d0944a 0 5px, #7a4e20 6px 7px, transparent 8px),
    linear-gradient(
      90deg,
      transparent 12%,
      #a26c32 13% 15%,
      transparent 16% 84%,
      #a26c32 85% 87%,
      transparent 88%
    ),
    linear-gradient(180deg, rgba(255, 255, 255, 0.04), transparent 50%);

  &::after {
    content: 'RF';
    position: absolute;
    left: 50%;
    top: 50%;
    color: rgba(210, 180, 120, 0.45);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 8px;
    font-weight: 800;
    letter-spacing: 1px;
    transform: translate(-50%, -50%);
  }
`;

const TwinPowerShunt = styled.span`
  position: absolute;
  top: 50%;
  left: 50%;
  width: 92px;
  height: 24px;
  border: 2px solid #b6c0c3;
  border-radius: 5px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.35), transparent 40%),
    linear-gradient(90deg, #5f676c, #dbe1e3 32% 68%, #5f676c);
  box-shadow:
    0 6px 10px rgba(0, 0, 0, 0.3),
    inset 0 0 0 1px rgba(0, 0, 0, 0.18);
  transform: translate(-50%, -50%);

  &::before,
  &::after {
    content: '';
    position: absolute;
    top: 50%;
    width: 10px;
    height: 10px;
    border: 2px solid #8a9498;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #eef2f3, #7a8488);
    transform: translateY(-50%);
  }

  &::before {
    left: 6px;
  }

  &::after {
    right: 6px;
  }
`;

const TwinConnectionState = styled.div<{ $energized: boolean }>`
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin: 0 10px 5px;
  padding: 4px 7px;
  border: 1px solid
    ${({ $energized }) =>
      $energized ? 'rgba(91, 213, 160, 0.28)' : 'rgba(255, 255, 255, 0.08)'};
  border-radius: 5px;
  background: ${({ $energized }) =>
    $energized ? 'rgba(20, 55, 42, 0.45)' : 'rgba(0, 0, 0, 0.28)'};
  color: rgba(235, 245, 248, 0.78);
  font-size: 9px;

  &::before {
    content: '';
    width: 7px;
    height: 7px;
    flex: 0 0 auto;
    border-radius: 50%;
    background: ${({ $energized }) => ($energized ? '#5ce0a5' : '#dba348')};
    box-shadow: ${({ $energized }) =>
      $energized
        ? '0 0 0 2px rgba(92,224,165,.16), 0 0 11px rgba(92,224,165,.8)'
        : '0 0 0 2px rgba(219,163,72,.12)'};
  }

  span:first-of-type {
    flex: 1;
  }

  span:last-of-type {
    color: rgba(210, 228, 234, 0.55);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 8px;
    letter-spacing: 0.3px;
  }
`;

const twinPortGridInset = 11;

const TwinPortGrid = styled.div`
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
  padding: 9px 11px 11px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
`;

const TwinPortColumn = styled.div`
  display: grid;
  align-content: start;
  gap: 5px;
`;

const TwinPortRow = styled.div<{
  $side: 'left' | 'right';
  $active: boolean;
  $target: boolean;
  $used: boolean;
  $dim: boolean;
  $tone: string;
}>`
  position: relative;
  min-height: 30px;
  display: grid;
  grid-template-columns: ${({ $side }) =>
    $side === 'left'
      ? '18px minmax(0, 1fr) 34px'
      : '34px minmax(0, 1fr) 18px'};
  align-items: center;
  gap: 5px;
  padding: 4px 6px;
  border: 1px solid
    ${({ $active, $target, $used }) =>
      $active
        ? '#efc866'
        : $target
          ? '#65d79b'
          : $used
            ? 'rgba(91, 213, 160, 0.55)'
            : 'rgba(90, 105, 112, 0.35)'};
  border-radius: 4px;
  background: ${({ $active, $target, $used }) =>
    $active
      ? 'linear-gradient(180deg, rgba(255, 230, 150, 0.35), rgba(239, 200, 102, 0.18))'
      : $target
        ? 'linear-gradient(180deg, rgba(140, 235, 185, 0.32), rgba(101, 215, 155, 0.16))'
        : $used
          ? 'linear-gradient(180deg, #e8f4ee, #cfdfe4)'
          : 'linear-gradient(180deg, #eef3f5, #d4dde1)'};
  color: #1a2b34;
  opacity: ${({ $dim }) => ($dim ? 0.28 : 1)};
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.55),
    inset 0 -2px 0 rgba(91, 108, 116, 0.16),
    ${({ $used }) => ($used ? '0 0 0 1px rgba(91, 213, 160, 0.45)' : '0 0 0 transparent')};
  font-size: 9.5px;
  font-weight: 760;
  transition:
    border-color 0.15s ease,
    background 0.15s ease,
    opacity 0.15s ease;

  /* 端口焊点：金色小圆点模拟PCB焊盘 */
  &::before {
    content: '';
    position: absolute;
    ${({ $side }) => ($side === 'left' ? 'left: 18px;' : 'right: 18px;')}
    top: 50%;
    width: 3px;
    height: 3px;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #f5d98a, #c49835 70%);
    box-shadow:
      0 0 0 1px rgba(160, 110, 40, 0.45),
      inset 0 0 1px rgba(255, 255, 255, 0.55);
    transform: translateY(-50%);
  }

  /*
   * React Flow 的真实端点位于设备外轮廓；这段板上引线跨过端口网格的
   * 内边距，避免 SVG 线缆必须从卡片内部穿出后才可见。
   */
  &::after {
    content: '';
    position: absolute;
    ${({ $side }) =>
      $side === 'left'
        ? `left: -${twinPortGridInset}px;`
        : `right: -${twinPortGridInset}px;`}
    top: 50%;
    width: ${twinPortGridInset}px;
    height: 3px;
    border-block: 1px solid rgba(220, 229, 232, 0.82);
    background: ${({ $tone }) => $tone};
    box-sizing: border-box;
    transform: translateY(-50%);
  }

  span[data-port-copy] {
    min-width: 0;
    white-space: nowrap;
    text-align: ${({ $side }) => ($side === 'left' ? 'left' : 'right')};
  }
`;

const TwinPortPin = styled.span`
  min-width: 30px;
  padding: 2px 4px;
  border: 1px solid rgba(67, 84, 92, 0.28);
  border-radius: 3px;
  background: rgba(20, 35, 43, 0.12);
  color: #314650;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 8px;
  font-weight: 800;
  line-height: 1.2;
  text-align: center;
  white-space: nowrap;
`;

type TwinEscDock = 'top' | 'bottom';

const twinEscPortGridInset = 12;

const TwinEscPortGrid = styled.div<{ $dock: TwinEscDock }>`
  position: relative;
  z-index: 4;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  padding: ${({ $dock }) => ($dock === 'top' ? '12px 10px 8px' : '8px 10px 12px')};
  border-${({ $dock }) => ($dock === 'top' ? 'bottom' : 'top')}: 1px solid
    rgba(255, 255, 255, 0.1);
  background: linear-gradient(
    ${({ $dock }) => ($dock === 'top' ? '180deg' : '0deg')},
    rgba(0, 0, 0, 0.22),
    transparent
  );
`;

const TwinEscPortCell = styled.div<{
  $dock: TwinEscDock;
  $active: boolean;
  $target: boolean;
  $used: boolean;
  $dim: boolean;
  $tone: string;
}>`
  position: relative;
  min-width: 0;
  min-height: 54px;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 4px;
  padding: 5px 4px;
  border: 1px solid
    ${({ $active, $target, $used }) =>
      $active
        ? '#efc866'
        : $target
          ? '#65d79b'
          : $used
            ? 'rgba(91, 213, 160, 0.55)'
            : 'rgba(90, 105, 112, 0.35)'};
  border-radius: 5px;
  background: ${({ $active, $target, $used }) =>
    $active
      ? 'linear-gradient(180deg, rgba(255, 230, 150, 0.35), rgba(239, 200, 102, 0.18))'
      : $target
        ? 'linear-gradient(180deg, rgba(140, 235, 185, 0.32), rgba(101, 215, 155, 0.16))'
        : $used
          ? 'linear-gradient(180deg, #e8f4ee, #cfdfe4)'
          : 'linear-gradient(180deg, #eef3f5, #d4dde1)'};
  color: #1a2b34;
  opacity: ${({ $dim }) => ($dim ? 0.28 : 1)};

  &::after {
    content: '';
    position: absolute;
    left: 50%;
    ${({ $dock }) =>
      $dock === 'top'
        ? `top: -${twinEscPortGridInset}px;`
        : `bottom: -${twinEscPortGridInset}px;`}
    width: 3px;
    height: ${twinEscPortGridInset}px;
    border-inline: 1px solid rgba(220, 229, 232, 0.82);
    background: ${({ $tone }) => $tone};
    box-sizing: border-box;
    transform: translateX(-50%);
  }

  > span[data-port-copy] {
    font-size: 9.5px;
    font-weight: 780;
    line-height: 1.2;
    white-space: nowrap;
  }
`;

const TwinEscPortMeta = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
`;

/* JST 式接插件：壳体 + 彩色线芯针 + 锁扣 */
const TwinConnector = styled.span<{ $tone: string; $used: boolean }>`
  position: relative;
  width: 14px;
  height: 18px;
  display: block;
  border: 1.5px solid #4e5a60;
  border-radius: 2px 2px 5px 5px;
  background:
    linear-gradient(${({ $tone }) => $tone}, ${({ $tone }) => $tone}) center 4px / 5px 8px no-repeat,
    linear-gradient(180deg, #f4f7f8 0%, #c8d2d6 55%, #aeb8bc 100%);
  box-shadow:
    inset 0 -4px 0 rgba(55, 66, 72, 0.22),
    inset 0 1px 0 rgba(255, 255, 255, 0.55),
    ${({ $used, $tone }) => ($used ? `0 0 0 1px ${$tone}, 0 0 10px ${$tone}` : 'none')};

  &::before {
    content: '';
    position: absolute;
    top: 1px;
    left: 50%;
    width: 6px;
    height: 3px;
    border-radius: 0 0 2px 2px;
    background: #6a767c;
    transform: translateX(-50%);
  }

  &::after {
    content: '';
    position: absolute;
    bottom: -3px;
    left: 50%;
    width: 4px;
    height: 4px;
    border-radius: 1px;
    background: ${({ $tone }) => $tone};
    box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.25);
    transform: translateX(-50%);
  }
`;

const TaskList = styled.div`
  display: grid;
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
  border: 1px solid
    ${({ theme, $done }) => ($done ? theme.colors.success : theme.colors.borderStrong)};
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
  box-shadow:
    0 0 0 2px #0c1a24,
    inset 0 1px 0 rgba(255, 255, 255, 0.4);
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
  connectedPortCount: number;
  energized: boolean;
}

const handleId = (portId: string) => `port:${portId}`;
const portIdFromHandle = (handle?: string | null) => handle?.replace(/^port:/, '') ?? '';

function balancePorts(ports: CircuitPort[]) {
  if (ports.length <= 4 && new Set(ports.map(({ side }) => side)).size > 1) return ports;
  const split = Math.ceil(ports.length / 2);
  return ports.map((port, index) => ({
    ...port,
    side: index < split ? ('left' as const) : ('right' as const),
  }));
}

function getPortVisualState(data: WiringNodeData, port: CircuitPort) {
  const active = data.activeSourcePortId === port.id;
  const target = data.validTargetIds.has(port.id);
  const used = data.usedPortIds.has(port.id);
  const dim = Boolean(data.focusPortIds && !data.focusPortIds.has(port.id) && !active && !target);
  return { active, target, used, dim };
}

const WiringNode = ({ data }: NodeProps<WiringNodeData>) => {
  const leftPorts = data.ports.filter(({ side }) => side === 'left');
  const rightPorts = data.ports.filter(({ side }) => side === 'right');
  const kind = deviceKind(data.component.id);
  const shape = chassisStyle[kind].terminal;

  const renderPort = (port: CircuitPort) => {
    const { active, target, used, dim } = getPortVisualState(data, port);
    const terminal = <Terminal $tone={wireColors[port.type]} $shape={shape} aria-hidden="true" />;
    return (
      <PortRow
        key={port.id}
        $side={port.side}
        $active={active}
        $target={target}
        $used={used}
        $dim={dim}
      >
        {port.side === 'left' ? (
          <Handle
            id={handleId(port.id)}
            type="source"
            position={Position.Left}
            style={{
              width: 20,
              height: 20,
              left: -10,
              background: wireColors[port.type],
              border: '2px solid #fff',
            }}
          />
        ) : null}
        {port.side === 'left' ? terminal : null}
        <span>{port.label}</span>
        <Pin>{port.pin}</Pin>
        {port.side === 'right' ? terminal : null}
        {port.side === 'right' ? (
          <Handle
            id={handleId(port.id)}
            type="source"
            position={Position.Right}
            style={{
              width: 20,
              height: 20,
              right: -10,
              background: wireColors[port.type],
              border: '2px solid #fff',
            }}
          />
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

// PX4 Quad X 电机映射：前左 CCW=3、前右 CW=1、后左 CW=2、后右 CCW=4
// 中心分层由 FC/PDB 设备卡片自身位置表达，不再叠额外托盘标签，避免遮挡接线
const TwinFrameNode = ({ data }: NodeProps<{ energized?: boolean }>) => {
  const energized = Boolean(data?.energized);
  return (
    <TwinFrameSurface aria-label="Quad X 数字孪生机架（无桨）">
      {[
        -twinFrameGeometry.armAngle,
        twinFrameGeometry.armAngle,
        180 - twinFrameGeometry.armAngle,
        180 + twinFrameGeometry.armAngle,
      ].map((angle) => (
        <TwinArm key={`arm-${angle}`} $rotate={angle} aria-hidden="true" />
      ))}
      {[
        -twinFrameGeometry.armAngle,
        twinFrameGeometry.armAngle,
        180 - twinFrameGeometry.armAngle,
        180 + twinFrameGeometry.armAngle,
      ].map((angle) => (
        <TwinHubJoint key={`hub-${angle}`} $rotate={angle} aria-hidden="true" />
      ))}
      <TwinCenterPlate aria-hidden="true" />
      <TwinFrontLabel>↑ FRONT</TwinFrontLabel>
      <TwinMotorMount $x="left" $y="top" aria-hidden="true" />
      <TwinMotorMount $x="right" $y="top" aria-hidden="true" />
      <TwinMotorMount $x="left" $y="bottom" aria-hidden="true" />
      <TwinMotorMount $x="right" $y="bottom" aria-hidden="true" />
      <TwinMotorStation
        $x="left"
        $y="top"
        $label="M3"
        $spin="CCW"
        $energized={energized}
        aria-hidden="true"
      />
      <TwinMotorStation
        $x="right"
        $y="top"
        $label="M1"
        $spin="CW"
        $energized={energized}
        aria-hidden="true"
      />
      <TwinMotorStation
        $x="left"
        $y="bottom"
        $label="M2"
        $spin="CW"
        $energized={energized}
        aria-hidden="true"
      />
      <TwinMotorStation
        $x="right"
        $y="bottom"
        $label="M4"
        $spin="CCW"
        $energized={energized}
        aria-hidden="true"
      />
    </TwinFrameSurface>
  );
};

function TwinHardwareDetails({ kind, energized }: { kind: DeviceKind; energized: boolean }) {
  return (
    <TwinHardwareBay $kind={kind} aria-hidden="true">
      {kind === 'fc' ? (
        <>
          <TwinOrientationArrow>↑<small>FRONT</small></TwinOrientationArrow>
          <TwinMicroChip $wide />
          <TwinChipActivity $energized={energized} />
          <TwinLedBank $energized={energized} />
        </>
      ) : null}
      {kind === 'pdb' ? (
        <>
          <TwinCopperBus $energized={energized} />
          <TwinCableTie $side="left" />
          <TwinCableTie $side="right" />
          <TwinMicroChip />
          <TwinChipActivity $energized={energized} />
          <TwinLedBank $energized={energized} />
        </>
      ) : null}
      {kind === 'esc' ? (
        <>
          <TwinHeatSink $energized={energized} />
          <TwinLedBank $energized={energized} />
        </>
      ) : null}
      {kind === 'power' ? (
        <>
          <TwinPowerShunt />
          <TwinCableTie $side="left" />
          <TwinLedBank $energized={energized} />
        </>
      ) : null}
      {kind === 'gps' ? (
        <>
          <TwinGpsPatch />
          <TwinGpsStatusLed $energized={energized} />
          <TwinLedBank $energized={energized} />
        </>
      ) : null}
      {kind === 'battery' ? (
        <>
          <TwinBatteryCells />
          <TwinLedBank $energized={energized} />
        </>
      ) : null}
      {kind === 'receiver' ? (
        <>
          <TwinRadioTrace />
          <TwinMicroChip />
          <TwinChipActivity $energized={energized} />
          <TwinLedBank $energized={energized} />
        </>
      ) : null}
    </TwinHardwareBay>
  );
}

const TwinWiringNode = ({ data }: NodeProps<WiringNodeData>) => {
  const leftPorts = data.ports.filter(({ side }) => side === 'left');
  const rightPorts = data.ports.filter(({ side }) => side === 'right');
  const kind = deviceKind(data.component.id);
  const escDock: TwinEscDock | null =
    data.component.id === 'esc1' || data.component.id === 'esc3'
      ? 'bottom'
      : data.component.id === 'esc2' || data.component.id === 'esc4'
        ? 'top'
        : null;
  const stateLabel = data.energized
    ? '运行'
    : data.connectedPortCount === 0
      ? '未接线'
      : data.connectedPortCount === data.ports.length
        ? '待上电'
        : '部分接线';

  const renderPort = (port: CircuitPort) => {
    const { active, target, used, dim } = getPortVisualState(data, port);
    const connector = <TwinConnector $tone={wireColors[port.type]} $used={used} aria-hidden="true" />;
    const pin = <TwinPortPin data-port-pin={port.pin}>{port.pin}</TwinPortPin>;
    return (
      <TwinPortRow
        key={port.id}
        data-port-id={port.id}
        $side={port.side}
        $active={active}
        $target={target}
        $used={used}
        $dim={dim}
        $tone={wireColors[port.type]}
        title={`${port.label} · ${port.pin}`}
      >
        {port.side === 'left' ? (
          <Handle
            id={handleId(port.id)}
            type="source"
            position={Position.Left}
            style={{
              width: 18,
              height: 20,
              left: -(9 + twinPortGridInset),
              background: wireColors[port.type],
              border: '2px solid #dce5e8',
              borderRadius: 4,
            }}
          />
        ) : null}
        {port.side === 'left' ? connector : null}
        {port.side === 'right' ? pin : null}
        <span data-port-copy>{port.label}</span>
        {port.side === 'left' ? pin : null}
        {port.side === 'right' ? connector : null}
        {port.side === 'right' ? (
          <Handle
            id={handleId(port.id)}
            type="source"
            position={Position.Right}
            style={{
              width: 18,
              height: 20,
              right: -(9 + twinPortGridInset),
              background: wireColors[port.type],
              border: '2px solid #dce5e8',
              borderRadius: 4,
            }}
          />
        ) : null}
      </TwinPortRow>
    );
  };

  const renderEscPort = (port: CircuitPort) => {
    if (!escDock) return null;
    const { active, target, used, dim } = getPortVisualState(data, port);
    const tone = wireColors[port.type];
    return (
      <TwinEscPortCell
        key={port.id}
        data-port-id={port.id}
        $dock={escDock}
        $active={active}
        $target={target}
        $used={used}
        $dim={dim}
        $tone={tone}
        title={`${port.label} · ${port.pin}`}
      >
        <Handle
          id={handleId(port.id)}
          type="source"
          position={escDock === 'top' ? Position.Top : Position.Bottom}
          style={{
            width: 22,
            height: 18,
            left: '50%',
            ...(escDock === 'top'
              ? { top: -twinEscPortGridInset }
              : { bottom: -twinEscPortGridInset }),
            background: tone,
            border: '2px solid #dce5e8',
            borderRadius: 4,
          }}
        />
        <span data-port-copy>{port.label}</span>
        <TwinEscPortMeta>
          <TwinConnector $tone={tone} $used={used} aria-hidden="true" />
          <TwinPortPin data-port-pin={port.pin}>{port.pin}</TwinPortPin>
        </TwinEscPortMeta>
      </TwinEscPortCell>
    );
  };

  const escPortGrid = escDock ? (
    <TwinEscPortGrid $dock={escDock}>{data.ports.map(renderEscPort)}</TwinEscPortGrid>
  ) : null;

  return (
    <TwinDevice
      $kind={kind}
      $energized={data.energized}
      aria-label={`${data.component.name}，${stateLabel}`}
      title={data.component.location}
    >
      <ScrewHole $pos="tl" aria-hidden="true" />
      <ScrewHole $pos="tr" aria-hidden="true" />
      <ScrewHole $pos="bl" aria-hidden="true" />
      <ScrewHole $pos="br" aria-hidden="true" />
      {kind === 'esc' ? <Capacitor aria-hidden="true" /> : null}
      {kind === 'receiver' || kind === 'gps' ? <Antenna aria-hidden="true" /> : null}
      {escDock === 'top' ? escPortGrid : null}
      <TwinDeviceHead>
        <div>
          <strong>{data.component.name}</strong>
          <small>{data.component.location}</small>
        </div>
        <TwinSilkscreen>{chassisStyle[kind].tag}</TwinSilkscreen>
      </TwinDeviceHead>
      <TwinHardwareDetails kind={kind} energized={data.energized} />
      <TwinConnectionState $energized={data.energized}>
        <span>{stateLabel}</span>
        <span>{data.connectedPortCount}/{data.ports.length} PORTS</span>
      </TwinConnectionState>
      {escDock ? (
        escDock === 'bottom' ? (
          escPortGrid
        ) : null
      ) : (
        <TwinPortGrid>
          <TwinPortColumn>{leftPorts.map(renderPort)}</TwinPortColumn>
          <TwinPortColumn>{rightPorts.map(renderPort)}</TwinPortColumn>
        </TwinPortGrid>
      )}
    </TwinDevice>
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

// 线缆用多层描边模拟：投影 → 绝缘外皮 → 彩色线芯 → 顶部高光；
// 仿真模式：航电/供电走中心母线，ESC 线束沿 M1–M4 机臂方向布线。
const CircuitEdge = ({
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
  const wireType = (data?.wireType as CircuitPortType | undefined) ?? 'pwm';
  const routeChannel = (data?.routeChannel as CircuitRouteChannel | undefined) ?? 'bus';
  const dim = Boolean(data?.dim);
  const twin = data?.presentationMode === 'digital-twin';
  const energized = Boolean(data?.energized);
  const core = (style?.stroke as string) ?? wireColors[wireType];
  const gauge = wireGauge[wireType] ?? 4;
  const width = dim ? Math.max(2, gauge * 0.6) : gauge;
  const nodeInternals = useStore((state) => state.nodeInternals);
  // React Flow mutates nodeInternals in place while measuring node dimensions.
  // Subscribe to a primitive geometry signature so completed measurements reroute every edge.
  const nodeGeometrySignature = useStore((state) =>
    Array.from(state.nodeInternals.values())
      .map((node) => {
        const position = node.positionAbsolute ?? node.position;
        return `${node.id}:${position.x}:${position.y}:${node.width ?? 0}:${node.height ?? 0}`;
      })
      .join('|')
  );
  const obstacles = useMemo<RoutingObstacle[]>(
    () => {
      // The signature is intentionally consumed to invalidate this calculation after measurement.
      void nodeGeometrySignature;
      return Array.from(nodeInternals.values()).flatMap((node) => {
        if (
          !twin ||
          node.type === 'twinFrame' ||
          !node.width ||
          !node.height
        ) {
          return [];
        }
        const position = node.positionAbsolute ?? node.position;
        return [
          {
            left: position.x,
            top: position.y,
            right: position.x + node.width,
            bottom: position.y + node.height,
          },
        ];
      });
    },
    [nodeGeometrySignature, nodeInternals, twin]
  );
  const sourceAxis =
    sourcePosition === Position.Top || sourcePosition === Position.Bottom
      ? ('vertical' as const)
      : ('horizontal' as const);
  const targetAxis =
    targetPosition === Position.Top || targetPosition === Position.Bottom
      ? ('vertical' as const)
      : ('horizontal' as const);
  const sourceDirection =
    sourcePosition === Position.Left || sourcePosition === Position.Top ? -1 : 1;
  const targetDirection =
    targetPosition === Position.Left || targetPosition === Position.Top ? -1 : 1;
  const path = twin
    ? getHybridObstaclePath({
        source: { x: sourceX, y: sourceY },
        target: { x: targetX, y: targetY },
        sourceDirection,
        targetDirection,
        sourceAxis,
        targetAxis,
        obstacles,
        lane,
        channel: routeChannel,
        preferredXs: [(sourceX + targetX) / 2],
        preferredYs: [(sourceY + targetY) / 2],
        armWaypoints: routeChannel === 'bus' ? undefined : twinArmCorridors[routeChannel],
      })
    : getSmoothStepPath({
        sourceX,
        sourceY,
        targetX,
        targetY,
        sourcePosition,
        targetPosition,
        borderRadius: 18,
        offset: 26 + Math.abs(lane) * 14,
      })[0];
  const opacity = dim ? 0.26 : 1;
  const powerWire = wireType === 'vbat' || wireType === 'power-ground';
  return (
    <g
      style={{
        opacity,
        filter: twin && energized ? `drop-shadow(0 0 6px ${core})` : undefined,
      }}
    >
      {/* 地面投影，让线束浮在机架上方 */}
      {twin ? (
        <path
          d={path}
          fill="none"
          stroke="rgba(0,0,0,0.38)"
          strokeWidth={width + 5}
          strokeLinecap="round"
          strokeLinejoin="round"
          transform="translate(1.5, 2.5)"
          pointerEvents="none"
        />
      ) : null}
      {/* 绝缘外皮 */}
      <path
        d={path}
        fill="none"
        stroke={twin ? '#0a141a' : '#0c1a24'}
        strokeWidth={width + 3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* 彩色线芯：动力线通电发热时叠加微红渐变 */}
      <BaseEdge
        id={id}
        path={path}
        style={{
          ...style,
          stroke: twin && energized && powerWire ? `url(#power-heat-${id})` : core,
          strokeWidth: width,
          opacity: 1,
        }}
      />
      {/* 动力线通电发热渐变定义 */}
      {twin && energized && powerWire ? (
        <defs>
          <linearGradient id={`power-heat-${id}`}>
            <stop offset="0%" stopColor={core} />
            <stop offset="50%" stopColor={core} stopOpacity={0.95}>
              <animate
                attributeName="stop-color"
                values={`${core};#d84848;${core}`}
                dur="2.5s"
                repeatCount="indefinite"
              />
            </stop>
            <stop offset="100%" stopColor={core} />
          </linearGradient>
        </defs>
      ) : null}
      {/* 顶部高光，制造圆柱线缆的立体感 */}
      <path
        d={path}
        fill="none"
        stroke="rgba(255,255,255,0.42)"
        strokeWidth={Math.max(1, width * 0.28)}
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="translate(0,-1)"
        pointerEvents="none"
      />
      {twin && energized ? (
        <path
          className="twin-current-flow"
          d={path}
          fill="none"
          stroke="rgba(255,255,255,0.88)"
          strokeWidth={Math.max(1.5, width * 0.26)}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="5 11"
          pointerEvents="none"
        />
      ) : null}
    </g>
  );
};

const nodeTypes = {
  wiringNode: WiringNode,
  twinWiringNode: TwinWiringNode,
  twinFrame: TwinFrameNode,
};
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
    battery: { x: 640, y: 1160 },
  },
  'final-inspection': { battery: { x: 250, y: 280 }, pdb: { x: 750, y: 280 } },
};

/*
 * 仿真布局：机头朝上。
 * ESC 放在「电机座与中心之间」的机臂中段，完全避开电机位号标签。
 */
const twinStagePositions: Record<string, Record<string, { x: number; y: number }>> = {
  wiring: {
    // 外围航电远离主电母线，与参考图一样保留独立接入走廊。
    gps: { x: 880, y: 30 },
    receiver: { x: 1460, y: 150 },
    // 四路 ESC 位于中心电子舱与电机座之间，线束可直接沿机臂延伸。
    esc3: { x: 320, y: 350 },
    esc1: { x: 1820, y: 350 },
    esc2: { x: 320, y: 1490 },
    esc4: { x: 1820, y: 1490 },
    // 中心电子舱采用展开的三角布局，给完整标签、检修和最短绕障线留出空腔。
    controller: { x: 590, y: 650 },
    pdb: { x: 1410, y: 700 },
    'power-module': { x: 1050, y: 1390 },
    battery: { x: 1070, y: 1740 },
  },
  'final-inspection': stagePositions['final-inspection'],
};

function buildStageNodes(
  course: CircuitCourseContent,
  view: Pick<CircuitStage | CircuitConnectionGroup, 'id' | 'componentIds' | 'connectionIds'>,
  activeSourcePortId: string | null,
  validTargetIds: ReadonlySet<string>,
  usedPortIds: ReadonlySet<string>,
  focusPortIds: ReadonlySet<string> | null,
  presentationMode: CircuitPresentationMode,
  energized: boolean
): Node[] {
  const index = buildCircuitIndex(course);
  const stagePortIds = getConnectionPortIds(course, view.connectionIds);
  const componentNodes = view.componentIds.flatMap((componentId, componentIndex) => {
    const component = index.components.get(componentId);
    if (!component) return [];
    const ports = balancePorts(component.ports.filter(({ id }) => stagePortIds.has(id)));
    const fallbackPosition = {
      x: (componentIndex % 3) * 360 + 40,
      y: Math.floor(componentIndex / 3) * 360 + 60,
    };
    // 仿真视图使用绕障路由，设备本体位于线束上方，端口始终保持可读可点。
    return [
      {
        id: component.id,
        type: presentationMode === 'digital-twin' ? 'twinWiringNode' : 'wiringNode',
        position:
          (presentationMode === 'digital-twin'
            ? twinStagePositions[view.id]?.[component.id]
            : stagePositions[view.id]?.[component.id]) ?? fallbackPosition,
        draggable: presentationMode === 'topology',
        selectable: false,
        zIndex: presentationMode === 'digital-twin' ? 40 : 2,
        data: {
          component,
          ports,
          activeSourcePortId,
          validTargetIds,
          usedPortIds,
          focusPortIds,
          connectedPortCount: ports.filter(({ id }) => usedPortIds.has(id)).length,
          energized,
        },
      },
    ];
  });

  if (presentationMode !== 'digital-twin' || view.id !== 'wiring') return componentNodes;
  return [
    {
      id: 'digital-twin-airframe',
      type: 'twinFrame',
      position: { x: twinFrameGeometry.x, y: twinFrameGeometry.y },
      draggable: false,
      selectable: false,
      connectable: false,
      zIndex: -2,
      data: { energized },
    },
    ...componentNodes,
  ];
}

function buildStageEdges(
  course: CircuitCourseContent,
  view: Pick<CircuitStage | CircuitConnectionGroup, 'connectionIds'>,
  connectedRuleIds: readonly string[],
  focusConnectionIds: ReadonlySet<string> | null,
  presentationMode: CircuitPresentationMode,
  energized: boolean
): Edge[] {
  const index = buildCircuitIndex(course);
  const channelCounts = new Map<string, number>();
  const routeMetadata = new Map<
    string,
    { channel: CircuitRouteChannel; lane: number }
  >();
  for (const connectionId of view.connectionIds) {
    const connection = index.connections.get(connectionId);
    const from = connection ? index.ports.get(connection.fromPortId) : null;
    const to = connection ? index.ports.get(connection.toPortId) : null;
    if (!connection || !from || !to) continue;
    const escComponentId = [from.component.id, to.component.id].find((id) =>
      /^esc[1-4]$/.test(id)
    );
    const channel: CircuitRouteChannel = escComponentId
      ? (`arm-m${escComponentId.slice(3)}` as CircuitRouteChannel)
      : 'bus';
    const bundleKey =
      channel === 'bus'
        ? `bus:${[from.component.id, to.component.id].sort().join(':')}`
        : channel;
    const count = channelCounts.get(bundleKey) ?? 0;
    channelCounts.set(bundleKey, count + 1);
    routeMetadata.set(connectionId, {
      channel,
      lane: count === 0 ? 0 : Math.ceil(count / 2) * (count % 2 === 1 ? 1 : -1),
    });
  }

  return connectedRuleIds.flatMap((ruleId) => {
    if (!view.connectionIds.includes(ruleId)) return [];
    const rule = index.connections.get(ruleId);
    const source = rule ? index.ports.get(rule.fromPortId) : null;
    const target = rule ? index.ports.get(rule.toPortId) : null;
    if (!rule || !source || !target) return [];
    const route = routeMetadata.get(ruleId) ?? { channel: 'bus' as const, lane: 0 };
    const signal = !['vbat', 'regulated-5v', 'power-ground', 'signal-ground'].includes(
      rule.wireType
    );
    const dim = focusConnectionIds !== null && !focusConnectionIds.has(rule.id);
    return [
      {
        id: rule.id,
        source: source.component.id,
        target: target.component.id,
        sourceHandle: handleId(rule.fromPortId),
        targetHandle: handleId(rule.toPortId),
        type: 'circuitEdge',
        className: signal && !dim ? 'signal-flow' : undefined,
        data: {
          lane: route.lane,
          wireType: rule.wireType,
          dim,
          presentationMode,
          energized,
          routeChannel: route.channel,
        },
        style: { stroke: wireColors[rule.wireType] },
        // 仿真视图保持“机架 < 线束 < 设备 < 端口”的层级。
        zIndex:
          presentationMode === 'digital-twin'
            ? dim
              ? 3
              : 12 + Math.abs(route.lane)
            : dim
              ? 1
              : 2 + Math.abs(route.lane),
      },
    ];
  });
}

type FeedbackState = {
  tone: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  explanation: string;
  risk?: string;
};
type CircuitMode = 'safety' | 'wiring' | 'inspection';
type DrawerView = 'tasks' | 'connector' | 'reference';
type OverlayView = DrawerView | 'safety' | 'inspection' | 'result';

function CircuitTraining({
  course,
  isFetching,
}: {
  course: CircuitCourseContent;
  isFetching: boolean;
}) {
  const index = useMemo(() => buildCircuitIndex(course), [course]);
  const safetyStage = course.stages.find(({ id }) => id === 'safety') ?? course.stages[0];
  const wiringStage = course.stages.find(({ id }) => id === 'wiring') ?? course.stages[1];
  const inspectionStage =
    course.stages.find(({ id }) => id === 'final-inspection') ?? course.stages.at(-1)!;
  const [mode, setMode] = useState<CircuitMode>('safety');
  const [presentationMode, setPresentationMode] =
    useState<CircuitPresentationMode>('topology');
  // -1 表示“全部系统”，不聚焦任何子系统；>=0 时聚焦对应 group。
  const [activeGroupIndex, setActiveGroupIndex] = useState(-1);
  const [connectedRuleIds, setConnectedRuleIds] = useState<string[]>([]);
  const [checkedChecklistIds, setCheckedChecklistIds] = useState<string[]>([]);
  const [activeSourcePortId, setActiveSourcePortId] = useState<string | null>(null);
  const [sourcePortId, setSourcePortId] = useState('');
  const [targetPortId, setTargetPortId] = useState('');
  const [drawerView, setDrawerView] = useState<DrawerView | null>(null);
  const [tasksDropdownOpen, setTasksDropdownOpen] = useState(false);
  const [inspectionDialogOpen, setInspectionDialogOpen] = useState(false);
  const [resultDialogDismissed, setResultDialogDismissed] = useState(false);
  const overlayRef = useRef<HTMLElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const connectedSet = useMemo(() => new Set(connectedRuleIds), [connectedRuleIds]);
  const checkedSet = useMemo(() => new Set(checkedChecklistIds), [checkedChecklistIds]);
  const activeStage =
    mode === 'safety' ? safetyStage : mode === 'wiring' ? wiringStage : inspectionStage;
  const interactionView = mode === 'safety' ? wiringStage : activeStage;
  // 三个阶段共享同一张整机图；电池从第一步就在场，最后两条主电线仍由检查阶段门禁。
  const activeView = useMemo(
    () => ({
      id: wiringStage.id,
      title: wiringStage.title,
      componentIds: Array.from(
        new Set([...wiringStage.componentIds, ...inspectionStage.componentIds])
      ),
      connectionIds: Array.from(
        new Set([...wiringStage.connectionIds, ...inspectionStage.connectionIds])
      ),
    }),
    [inspectionStage, wiringStage]
  );
  // 子系统标签只作为聚焦筛选，不再切断电路；activeGroupIndex 为 -1 表示“全部系统”。
  const focusGroup =
    mode === 'wiring' && activeGroupIndex >= 0 ? (course.groups[activeGroupIndex] ?? null) : null;
  const focusConnectionIds = useMemo(
    () => (focusGroup ? new Set(focusGroup.connectionIds) : null),
    [focusGroup]
  );
  const focusPortIds = useMemo(
    () => (focusGroup ? getConnectionPortIds(course, focusGroup.connectionIds) : null),
    [course, focusGroup]
  );
  const activeRules = useMemo(
    () =>
      interactionView.connectionIds.flatMap((id) => {
        const rule = index.connections.get(id);
        return rule ? [rule] : [];
      }),
    [index, interactionView]
  );
  // 右侧任务清单在聚焦某系统时只列该系统任务，否则列出全部。
  const taskRules = useMemo(
    () =>
      (
        focusGroup
          ? focusGroup.connectionIds
          : mode === 'inspection'
            ? activeView.connectionIds
            : interactionView.connectionIds
      ).flatMap((id) => {
        const rule = index.connections.get(id);
        return rule ? [rule] : [];
      }),
    [activeView, focusGroup, index, interactionView, mode]
  );
  const activeChecklist = useMemo(
    () =>
      activeStage.checklistIds.flatMap((id) => {
        const item = index.checklists.get(id);
        return item ? [item] : [];
      }),
    [activeStage, index]
  );
  const stageComplete = isCircuitStageComplete(activeStage, connectedSet, checkedSet);
  const safetyComplete = isCircuitStageComplete(safetyStage, connectedSet, checkedSet);
  const wiringComplete = isCircuitStageComplete(wiringStage, connectedSet, checkedSet);
  const courseComplete =
    isCircuitStageComplete(inspectionStage, connectedSet, checkedSet) &&
    wiringComplete &&
    safetyComplete;

  const trainingStartedAtRef = useRef<number>(Date.now());
  const getTrainingCheckpoint = useCallback(() => {
    const elapsedSeconds = Math.max(
      0,
      Math.round((Date.now() - trainingStartedAtRef.current) / 1000)
    );
    return {
      checkpoint: toCircuitCheckpoint({ connectedRuleIds, checkedChecklistIds }),
      elapsedSeconds,
    };
  }, [connectedRuleIds, checkedChecklistIds]);
  const restoreTrainingCheckpoint = useCallback((checkpoint: unknown) => {
    const restored = fromCircuitCheckpoint(checkpoint);
    setConnectedRuleIds(restored.connectedRuleIds);
    setCheckedChecklistIds(restored.checkedChecklistIds);
  }, []);

  const activeOverlay: OverlayView | null =
    mode === 'safety'
      ? 'safety'
      : courseComplete && !resultDialogDismissed
        ? 'result'
        : inspectionDialogOpen
          ? 'inspection'
          : drawerView;
  const progress = getCircuitProgress(course, connectedSet, checkedSet);
  const checklistReady = activeStage.checklistIds.every((id) => checkedSet.has(id));
  const stagePortIds = useMemo(
    () => getConnectionPortIds(course, interactionView.connectionIds),
    [course, interactionView]
  );
  const usedPortIds = useMemo(
    () =>
      new Set(
        connectedRuleIds.flatMap((id) => {
          const rule = index.connections.get(id);
          return rule ? [rule.fromPortId, rule.toPortId] : [];
        })
      ),
    [connectedRuleIds, index]
  );
  const validTargetIds = useMemo(() => {
    if (!activeSourcePortId || !checklistReady || usedPortIds.has(activeSourcePortId))
      return new Set<string>();
    return new Set(
      activeRules.flatMap((rule) => {
        if (connectedSet.has(rule.id)) return [];
        if (rule.fromPortId === activeSourcePortId) return [rule.toPortId];
        if (rule.toPortId === activeSourcePortId) return [rule.fromPortId];
        return [];
      })
    );
  }, [activeRules, activeSourcePortId, checklistReady, connectedSet, usedPortIds]);
  const baseNodes = useMemo(
    () =>
      buildStageNodes(
        course,
        activeView,
        activeSourcePortId,
        validTargetIds,
        usedPortIds,
        focusPortIds,
        presentationMode,
        courseComplete
      ),
    [
      activeSourcePortId,
      activeView,
      course,
      courseComplete,
      focusPortIds,
      presentationMode,
      usedPortIds,
      validTargetIds,
    ]
  );
  const layoutKey = `${activeView.id}-${presentationMode}`;
  const [layoutState, setLayoutState] = useState<{ key: string; nodes: Node[] }>(() => ({
    key: layoutKey,
    nodes: baseNodes,
  }));
  // React Flow 会在带新 key 的首次挂载时执行 fitView。切换表现模式或阶段时，
  // 若仍传入上一帧的节点，新的物理化节点会在测量完成后超出旧边界并被裁切。
  const layoutNodes = layoutState.key === layoutKey ? layoutState.nodes : baseNodes;
  const edges = useMemo(
    () =>
      buildStageEdges(
        course,
        activeView,
        connectedRuleIds,
        focusConnectionIds,
        presentationMode,
        courseComplete
      ),
    [
      activeView,
      connectedRuleIds,
      course,
      courseComplete,
      focusConnectionIds,
      presentationMode,
    ]
  );

  useEffect(() => {
    setLayoutState({ key: layoutKey, nodes: baseNodes });
  }, [baseNodes, layoutKey]);

  const stagePorts = useMemo(
    () =>
      Array.from(index.ports.entries()).filter(
        ([id]) => stagePortIds.has(id) && !usedPortIds.has(id)
      ),
    [index, stagePortIds, usedPortIds]
  );
  const targetOptions = useMemo(() => {
    const source = index.ports.get(sourcePortId);
    if (!source) return [];
    return stagePorts.filter(
      ([id, entry]) => id !== sourcePortId && entry.component.id !== source.component.id
    );
  }, [index, sourcePortId, stagePorts]);
  const activeLegend = useMemo(() => {
    const types = new Set(
      Array.from(getConnectionPortIds(course, activeView.connectionIds)).flatMap((id) => {
        const entry = index.ports.get(id);
        return entry ? [entry.port.type] : [];
      })
    );
    return course.legend.filter(({ type }) => types.has(type));
  }, [activeView, course, index]);
  const lastRuleId = connectedRuleIds.at(-1);
  const canUndo = Boolean(lastRuleId && interactionView.connectionIds.includes(lastRuleId));
  const checklistLocked =
    mode === 'inspection' && activeRules.some(({ id }) => connectedSet.has(id));
  const phaseProgressLabel =
    activeStage.connectionIds.length > 0
      ? `${activeStage.connectionIds.filter((id) => connectedSet.has(id)).length}/${activeStage.connectionIds.length} 条连接`
      : `${activeStage.checklistIds.filter((id) => checkedSet.has(id)).length}/${activeStage.checklistIds.length} 项检查`;
  const focusConnectionList = focusGroup ? focusGroup.connectionIds : interactionView.connectionIds;
  const viewProgressLabel = `${focusConnectionList.filter((id) => connectedSet.has(id)).length}/${focusConnectionList.length}`;
  const changeMode = (nextMode: CircuitMode) => {
    if (nextMode === 'wiring' && !safetyComplete) return;
    if (nextMode === 'inspection' && !wiringComplete) return;
    setMode(nextMode);
    if (nextMode === 'wiring') setActiveGroupIndex(-1);
    setDrawerView(null);
    setInspectionDialogOpen(nextMode === 'inspection');
    setActiveSourcePortId(null);
    setSourcePortId('');
    setTargetPortId('');
    setFeedback(null);
  };

  const selectGroup = (indexValue: number) => {
    setActiveGroupIndex(indexValue);
    setActiveSourcePortId(null);
    setSourcePortId('');
    setTargetPortId('');
    setFeedback(null);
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
      setFeedback({
        tone: result.reason === 'polarity' ? 'danger' : 'warning',
        title: result.title,
        explanation: result.explanation,
        risk: result.risk,
      });
      return;
    }
    setConnectedRuleIds((current) =>
      current.includes(result.rule.id) ? current : [...current, result.rule.id]
    );
    // 连线成功时不显示反馈弹框，避免干扰操作
    // setFeedback({
    //   tone: 'success',
    //   title: `${result.title} · ${result.rule.instruction}`,
    //   explanation: result.explanation,
    //   risk: result.risk,
    // });
    setActiveSourcePortId(null);
    setSourcePortId('');
    setTargetPortId('');
  };

  const select3dPort = (portId: string) => {
    setActiveSourcePortId((current) => (current === portId ? null : portId));
    setFeedback(null);
  };

  const isValidDrop = (connection: Connection) => {
    const from = portIdFromHandle(connection.sourceHandle);
    const to = portIdFromHandle(connection.targetHandle);
    const source = index.ports.get(from);
    const target = index.ports.get(to);
    return Boolean(
      checklistReady &&
      from &&
      to &&
      from !== to &&
      source &&
      target &&
      source.component.id !== target.component.id &&
      stagePortIds.has(from) &&
      stagePortIds.has(to) &&
      !usedPortIds.has(from) &&
      !usedPortIds.has(to)
    );
  };

  const toggleChecklist = (id: string, checked: boolean) => {
    setCheckedChecklistIds((current) =>
      checked ? [...current, id] : current.filter((item) => item !== id)
    );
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
    setDrawerView(null);
    setInspectionDialogOpen(false);
    setResultDialogDismissed(false);
    setFeedback(null);
  };

  const openDrawer = (view: DrawerView, trigger: HTMLElement) => {
    lastTriggerRef.current = trigger;
    setDrawerView((current) => (current === view ? null : view));
  };

  const closeOverlay = useCallback(() => {
    if (activeOverlay === 'safety') return;
    if (activeOverlay === 'inspection') {
      setInspectionDialogOpen(false);
      setFeedback(null);
    }
    if (activeOverlay === 'result') setResultDialogDismissed(true);
    if (activeOverlay === 'tasks' || activeOverlay === 'connector' || activeOverlay === 'reference')
      setDrawerView(null);
    window.requestAnimationFrame(() => lastTriggerRef.current?.focus());
  }, [activeOverlay]);

  useEffect(() => {
    if (!activeOverlay) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusFrame = window.requestAnimationFrame(() => {
      const focusable = overlayRef.current?.querySelector<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      focusable?.focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (activeOverlay !== 'safety') closeOverlay();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(
        overlayRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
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

  return (
    <PageShell>
      <TrainingHeader
        eyebrow="实训模块 / 电路连接"
        title="电路连接"
        status={
          <Inline wrap>
            {courseComplete ? <StatusBadge tone="success">上电前检查通过</StatusBadge> : null}
            <StatusBadge tone="warning">PX4 Quad X 参考</StatusBadge>
            {isFetching ? <StatusBadge>同步中</StatusBadge> : null}
          </Inline>
        }
        progress={{
          ariaLabel: '电路训练进度',
          label: `${activeStage.shortTitle}：${stageComplete ? '已完成' : phaseProgressLabel}`,
          value: progress,
          detail: `总进度 ${progress}% · ${mode === 'wiring' && focusGroup ? `${focusGroup.shortTitle}系统` : ''}`,
        }}
      />

      <TrainingSessionPanel
        moduleKey="circuit"
        getCheckpoint={getTrainingCheckpoint}
        onRestore={restoreTrainingCheckpoint}
        canSubmit={courseComplete}
      />

      <WorkbenchStage>
        <CanvasShell
          $presentation={presentationMode}
          aria-label={`${activeView.title}${presentationMode === 'digital-twin' ? '数字孪生仿真' : presentationMode === '3d-view' ? '3D视图' : ''}接线画布`}
        >
          {presentationMode === '3d-view' ? (
            <Suspense fallback={<LoadingState label="正在加载 3D 视图…" />}>
              <Circuit3DView
                components={Array.from(index.components.values())}
                connections={Array.from(index.connections.values())}
                connectedRuleIds={connectedSet}
                activeSourcePortId={activeSourcePortId}
                validTargetIds={validTargetIds}
                usedPortIds={usedPortIds}
                connectable={checklistReady && mode !== 'safety'}
                onSelectPort={select3dPort}
                onAttemptConnection={attemptConnection}
              />
            </Suspense>
          ) : (
            <ReactFlowProvider>
              <ReactFlow
              key={layoutKey}
              nodes={layoutNodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={(changes: NodeChange[]) =>
                setLayoutState((current) => ({
                  key: layoutKey,
                  nodes: applyNodeChanges(
                    changes,
                    current.key === layoutKey ? current.nodes : baseNodes
                  ),
                }))
              }
              onConnect={(connection) =>
                attemptConnection(
                  portIdFromHandle(connection.sourceHandle),
                  portIdFromHandle(connection.targetHandle)
                )
              }
              onConnectStart={(_event, params) =>
                setActiveSourcePortId(portIdFromHandle(params.handleId))
              }
              onConnectEnd={() => setActiveSourcePortId(null)}
              isValidConnection={isValidDrop}
              nodesDraggable={presentationMode === 'topology'}
              nodesConnectable={checklistReady && mode !== 'safety'}
              elementsSelectable={false}
              fitView
              fitViewOptions={{ padding: 0.18, maxZoom: 1.1 }}
              connectionMode={ConnectionMode.Loose}
              connectionLineType={
                presentationMode === 'digital-twin'
                  ? ConnectionLineType.Step
                  : ConnectionLineType.SmoothStep
              }
              defaultEdgeOptions={{ type: 'circuitEdge', style: { strokeWidth: 3 } }}
              minZoom={presentationMode === 'digital-twin' ? 0.2 : 0.36}
              maxZoom={1.7}
              zoomOnScroll={false}
              panOnScroll={false}
              preventScrolling={false}
              zoomOnPinch
              panOnDrag
              zoomOnDoubleClick={false}
            >
              <Background
                color={presentationMode === 'digital-twin' ? 'rgba(85, 115, 121, 0.08)' : '#b9cbd6'}
                gap={presentationMode === 'digital-twin' ? 40 : 24}
                size={1}
                variant={BackgroundVariant.Dots}
              />
              <Controls showInteractive={false} position="bottom-right" />
            </ReactFlow>
          </ReactFlowProvider>
          )}

          <StageHud>
            <StageHudTrigger
              type="button"
              aria-label="查看任务列表"
              aria-expanded={tasksDropdownOpen}
              onClick={() => setTasksDropdownOpen(!tasksDropdownOpen)}
            >
              <div>
                <strong>
                  {mode === 'wiring' && focusGroup
                    ? `${activeStage.title} · ${focusGroup.shortTitle}`
                    : activeStage.title}
                </strong>
                <small>
                  {mode === 'wiring' && focusGroup ? focusGroup.objective : activeStage.objective}
                </small>
              </div>
              <StatusBadge tone={stageComplete ? 'success' : 'neutral'}>
                {stageComplete ? '已完成' : phaseProgressLabel}
              </StatusBadge>
            </StageHudTrigger>
            {mode === 'wiring' ? (
              <CompactButton
                type="button"
                variant="secondary"
                disabled={!wiringComplete}
                title={wiringComplete ? '打开上电前检查' : '完成全部断电布线后可用'}
                onClick={(event) => {
                  event.stopPropagation();
                  lastTriggerRef.current = event.currentTarget;
                  changeMode('inspection');
                }}
              >
                {wiringComplete ? <ShieldCheck aria-hidden="true" /> : <Lock aria-hidden="true" />}
                上电前检查
              </CompactButton>
            ) : null}
            {mode === 'inspection' && !courseComplete ? (
              <CompactButton
                type="button"
                variant="secondary"
                onClick={(event) => {
                  event.stopPropagation();
                  lastTriggerRef.current = event.currentTarget;
                  setInspectionDialogOpen(true);
                }}
              >
                {checklistReady ? '查看检查' : '继续检查'}
              </CompactButton>
            ) : null}
          </StageHud>

          {tasksDropdownOpen ? (
            <StageTasksDropdown>
              <h3 style={{ margin: '0 0 12px', fontSize: '14px', fontWeight: 700 }}>
                {activeStage.id === 'wiring'
                  ? focusGroup
                    ? `${focusGroup.title}任务`
                    : '整机布线任务'
                  : '本阶段任务'}
              </h3>
              <p style={{ margin: '0 0 12px', fontSize: '12px', color: '#546e7a' }}>
                {activeStage.id === 'wiring'
                  ? focusGroup
                    ? `${focusGroup.shortTitle}系统 ${viewProgressLabel}，其他系统仍可随时接线。`
                    : `整机 ${viewProgressLabel} 条连接，可按任意顺序自由布线。`
                  : '安全与最终检查是接电操作的强制门禁。'}
              </p>
              <TaskList>
                {taskRules.map((rule) => (
                  <TaskRow key={rule.id}>
                    <TaskState $done={connectedSet.has(rule.id)}>
                      {connectedSet.has(rule.id) ? (
                        <Check size={14} weight="bold" />
                      ) : (
                        <PlugsConnected size={14} />
                      )}
                    </TaskState>
                    <div>
                      <strong>{rule.instruction}</strong>
                    </div>
                  </TaskRow>
                ))}
              </TaskList>
            </StageTasksDropdown>
          ) : null}

          {mode === 'wiring' ? (
            <GroupTabs role="tablist" aria-label="聚焦子系统">
              <GroupButton
                type="button"
                role="tab"
                aria-selected={activeGroupIndex < 0}
                aria-label="全部系统"
                title="全部系统"
                data-tooltip="全部系统"
                $active={activeGroupIndex < 0}
                onClick={() => selectGroup(-1)}
              >
                <SquaresFour weight="bold" aria-hidden="true" />
              </GroupButton>
              {course.groups.map((group, indexValue) => {
                const active = indexValue === activeGroupIndex;
                const GroupIcon = [Lightning, Cpu, Fan, Broadcast][indexValue] ?? Circuitry;
                return (
                  <GroupButton
                    key={group.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={group.shortTitle}
                    title={group.title}
                    data-tooltip={group.shortTitle}
                    $active={active}
                    onClick={() => selectGroup(indexValue)}
                  >
                    <GroupIcon weight="bold" aria-hidden="true" />
                  </GroupButton>
                );
              })}
            </GroupTabs>
          ) : null}

          <PresentationDock $twin={presentationMode !== 'topology'}>
            {presentationMode !== '3d-view' ? (
              <OrientationMarker>
                <span aria-hidden="true">↑</span> 机头 / FRONT
              </OrientationMarker>
            ) : null}
            <PresentationSwitch role="tablist" aria-label="工作台显示模式">
              <PresentationButton
                type="button"
                role="tab"
                $active={presentationMode === 'topology'}
                $twin={false}
                aria-pressed={presentationMode === 'topology'}
                aria-selected={presentationMode === 'topology'}
                aria-label="拓扑视图"
                title="拓扑视图"
                data-tooltip="拓扑视图"
                onClick={() => setPresentationMode('topology')}
              >
                <Graph weight="bold" aria-hidden="true" />
              </PresentationButton>
              <PresentationButton
                type="button"
                role="tab"
                $active={presentationMode === 'digital-twin'}
                $twin
                aria-pressed={presentationMode === 'digital-twin'}
                aria-selected={presentationMode === 'digital-twin'}
                aria-label="仿真视图"
                title="仿真视图"
                data-tooltip="仿真视图"
                onClick={() => setPresentationMode('digital-twin')}
              >
                <Circuitry weight="bold" aria-hidden="true" />
              </PresentationButton>
              <PresentationButton
                type="button"
                role="tab"
                $active={presentationMode === '3d-view'}
                $twin
                aria-pressed={presentationMode === '3d-view'}
                aria-selected={presentationMode === '3d-view'}
                aria-label="3D视图"
                title="3D视图"
                data-tooltip="3D视图"
                onClick={() => setPresentationMode('3d-view')}
              >
                <Cube weight="bold" aria-hidden="true" />
              </PresentationButton>
            </PresentationSwitch>
          </PresentationDock>

          <ToolDock aria-label="电路工作台工具">
            <ToolButton
              type="button"
              variant="ghost"
              $active={drawerView === 'connector'}
              aria-label="端口选择接线"
              title="端口选择接线"
              aria-controls="circuit-workbench-overlay"
              aria-expanded={drawerView === 'connector'}
              onClick={(event) => openDrawer('connector', event.currentTarget)}
            >
              <PlugsConnected weight="bold" aria-hidden="true" />
            </ToolButton>
          </ToolDock>

          <ActionDock aria-label="画布操作">
            <ToolButton
              type="button"
              variant="ghost"
              disabled={!canUndo}
              aria-label="撤销最近连接"
              title="撤销最近连接"
              onClick={() => {
                const removed = connectedRuleIds.at(-1);
                setConnectedRuleIds((current) => current.slice(0, -1));
                setFeedback({
                  tone: 'info',
                  title: '已撤销最近连接',
                  explanation: removed
                    ? (index.connections.get(removed)?.instruction ?? '可重新连接该端口。')
                    : '当前没有可撤销连接。',
                });
              }}
            >
              <ArrowUUpLeft weight="bold" aria-hidden="true" />
            </ToolButton>
            <ToolButton
              type="button"
              variant="ghost"
              aria-label="恢复设备布局"
              title="恢复设备布局"
              onClick={() => setLayoutState({ key: layoutKey, nodes: baseNodes })}
            >
              <ArrowCounterClockwise weight="bold" aria-hidden="true" />
            </ToolButton>
            <ToolButton
              type="button"
              variant="ghost"
              aria-label="重新开始训练"
              title="重新开始训练"
              onClick={restart}
            >
              <ArrowClockwise weight="bold" aria-hidden="true" />
            </ToolButton>
          </ActionDock>

          {presentationMode === 'digital-twin' ? (
            <TwinLegendPanel>
              <h4>线缆类型图例 · {activeLegend.length} 类</h4>
              <ul>
                {activeLegend.map((item) => (
                  <li key={item.type}>
                    <TwinLegendSwatch $color={wireColors[item.type]} />
                    <span>{item.label}</span>
                    <TwinLegendCode>{item.symbol}</TwinLegendCode>
                  </li>
                ))}
              </ul>
            </TwinLegendPanel>
          ) : null}

          {feedback ? (
            <FeedbackCard
              $twin={presentationMode === 'digital-twin'}
              aria-live={feedback.tone === 'danger' ? 'assertive' : 'polite'}
            >
              <FeedbackCloseButton
                type="button"
                aria-label="关闭反馈提示"
                onClick={() => setFeedback(null)}
              >
                <X size={16} weight="bold" />
              </FeedbackCloseButton>
              <StatusBadge tone={feedback.tone}>{feedback.title}</StatusBadge>
              <div>{feedback.explanation}</div>
              {feedback.risk ? (
                <div>
                  <WarningCircle
                    size={16}
                    style={{ verticalAlign: 'text-bottom', marginRight: 5 }}
                  />
                  风险：{feedback.risk}
                </div>
              ) : null}
            </FeedbackCard>
          ) : null}
        </CanvasShell>
      </WorkbenchStage>

      {activeOverlay ? (
        <>
          {activeOverlay === 'safety' ? (
            <OverlayBackdrop as="div" aria-hidden="true" />
          ) : (
            <OverlayBackdrop type="button" aria-label="关闭工作台面板" onClick={closeOverlay} />
          )}
          <OverlaySurface
            ref={overlayRef}
            id="circuit-workbench-overlay"
            $dialog={
              activeOverlay === 'safety' ||
              activeOverlay === 'inspection' ||
              activeOverlay === 'result'
            }
            role="dialog"
            aria-modal="true"
            aria-labelledby="circuit-overlay-title"
          >
            <OverlayHeader>
              <strong id="circuit-overlay-title">
                {activeOverlay === 'safety'
                  ? '安全隔离检查'
                  : activeOverlay === 'inspection'
                    ? '上电前检查'
                    : activeOverlay === 'result'
                      ? '训练完成'
                      : activeOverlay === 'tasks'
                        ? '当前任务'
                        : activeOverlay === 'connector'
                          ? '端口选择接线'
                          : '图例与说明'}
              </strong>
              {activeOverlay !== 'safety' ? (
                <OverlayClose
                  type="button"
                  variant="ghost"
                  aria-label="关闭工作台面板"
                  title="关闭"
                  onClick={closeOverlay}
                >
                  <X weight="bold" aria-hidden="true" />
                </OverlayClose>
              ) : null}
            </OverlayHeader>

            <OverlayBody>
              {activeOverlay === 'safety' || activeOverlay === 'inspection' ? (
                <div>
                  <SectionTitle>{activeStage.title}</SectionTitle>
                  <SectionText>{activeStage.instruction}</SectionText>
                  <Checklist>
                    {activeChecklist.map((item) => (
                      <ChecklistRow key={item.id}>
                        <input
                          type="checkbox"
                          checked={checkedSet.has(item.id)}
                          disabled={checklistLocked}
                          onChange={(event) => toggleChecklist(item.id, event.target.checked)}
                        />
                        <ChecklistCopy>
                          <strong>{item.label}</strong>
                          <span>{item.detail}</span>
                        </ChecklistCopy>
                      </ChecklistRow>
                    ))}
                  </Checklist>
                </div>
              ) : null}

              {activeOverlay === 'tasks' ? (
                <div>
                  <SectionHeader>
                    <div>
                      <SectionTitle>
                        {activeStage.id === 'wiring'
                          ? focusGroup
                            ? `${focusGroup.title}任务`
                            : '整机布线任务'
                          : '本阶段任务'}
                      </SectionTitle>
                      <SectionText>
                        {activeStage.id === 'wiring'
                          ? focusGroup
                            ? `${focusGroup.shortTitle}系统 ${viewProgressLabel}，其他系统仍可随时接线。`
                            : `整机 ${viewProgressLabel} 条连接，可按任意顺序自由布线。`
                          : '安全与最终检查是接电操作的强制门禁。'}
                      </SectionText>
                    </div>
                  </SectionHeader>
                  <TaskList>
                    {taskRules.map((rule) => (
                      <TaskRow key={rule.id}>
                        <TaskState $done={connectedSet.has(rule.id)}>
                          {connectedSet.has(rule.id) ? (
                            <Check size={14} weight="bold" />
                          ) : (
                            <PlugsConnected size={14} />
                          )}
                        </TaskState>
                        <div>
                          <strong>{rule.instruction}</strong>
                          <div style={{ color: '#5e7180', marginTop: 3 }}>{rule.verification}</div>
                        </div>
                      </TaskRow>
                    ))}
                    {activeChecklist.map((item) => (
                      <TaskRow key={item.id}>
                        <TaskState $done={checkedSet.has(item.id)}>
                          {checkedSet.has(item.id) ? (
                            <Check size={14} weight="bold" />
                          ) : (
                            <ShieldCheck size={14} />
                          )}
                        </TaskState>
                        <div>
                          <strong>{item.label}</strong>
                          <div style={{ color: '#5e7180', marginTop: 3 }}>{item.detail}</div>
                        </div>
                      </TaskRow>
                    ))}
                  </TaskList>
                </div>
              ) : null}

              {activeOverlay === 'connector' ? (
                <div>
                  <SectionHeader>
                    <div>
                      <SectionTitle>端口选择接线</SectionTitle>
                      <SectionText>
                        键盘或触屏可选择任意可见目标；错接会解释原因，不会计入进度。
                      </SectionText>
                    </div>
                  </SectionHeader>
                  <Stack gap={3}>
                    <FieldLabel>
                      起始端口
                      <Select
                        aria-label="端口选择起始端口"
                        value={sourcePortId}
                        disabled={!checklistReady}
                        onChange={(event) => {
                          setSourcePortId(event.target.value);
                          setTargetPortId('');
                        }}
                      >
                        <option value="">请选择当前系统端口</option>
                        {stagePorts.map(([id, entry]) => (
                          <option key={id} value={id}>
                            {entry.component.name} · {entry.port.label} [{entry.port.pin}]
                          </option>
                        ))}
                      </Select>
                    </FieldLabel>
                    <FieldLabel>
                      目标端口
                      <Select
                        aria-label="端口选择目标端口"
                        value={targetPortId}
                        disabled={!sourcePortId || !checklistReady}
                        onChange={(event) => setTargetPortId(event.target.value)}
                      >
                        <option value="">请选择另一设备端口</option>
                        {targetOptions.map(([id, entry]) => (
                          <option key={id} value={id}>
                            {entry.component.name} · {entry.port.label} [{entry.port.pin}]
                          </option>
                        ))}
                      </Select>
                    </FieldLabel>
                    <Button
                      type="button"
                      disabled={!sourcePortId || !targetPortId || !checklistReady}
                      onClick={() => attemptConnection(sourcePortId, targetPortId)}
                    >
                      <PlugsConnected size={18} />
                      验证并连接
                    </Button>
                  </Stack>
                </div>
              ) : null}

              {activeOverlay === 'reference' ? (
                <Stack gap={4}>
                  <div>
                    <SectionHeader>
                      <div>
                        <SectionTitle>当前线束图例</SectionTitle>
                        <SectionText>颜色、名称和针脚符号共同识别线路。</SectionText>
                      </div>
                    </SectionHeader>
                    <LegendGrid>
                      {activeLegend.map((item) => (
                        <LegendItem key={item.type}>
                          <WireSwatch $tone={wireColors[item.type]} />
                          <span>
                            <strong>{item.label}</strong>
                            <small>{item.symbol}</small>
                          </span>
                        </LegendItem>
                      ))}
                    </LegendGrid>
                  </div>
                  <div>
                    <SectionTitle>适用边界</SectionTitle>
                    <SectionText>教学参考不能替代具体硬件手册。</SectionText>
                    <SectionText>{course.profile.disclaimer}</SectionText>
                  </div>
                </Stack>
              ) : null}

              {activeOverlay === 'result' ? (
                <Stack gap={4}>
                  <FeedbackBanner tone="success" title="全流程检查完成">
                    全部电气连接与安全检查均已完成。首次真实上电仍须保持无桨，并准备随时断开动力电池。
                  </FeedbackBanner>
                  <CompletionGrid>
                    {course.stages.map((stage) => (
                      <CompletionItem key={stage.id}>
                        <TaskState $done>
                          <Check size={15} weight="bold" />
                        </TaskState>
                        <div>
                          <strong>{stage.title}</strong>
                          <div>{stage.objective}</div>
                        </div>
                      </CompletionItem>
                    ))}
                  </CompletionGrid>
                </Stack>
              ) : null}
            </OverlayBody>

            {activeOverlay === 'safety' ? (
              <OverlayFooter>
                <Button
                  type="button"
                  disabled={!stageComplete}
                  onClick={() => changeMode('wiring')}
                >
                  确认安全状态并开始布线
                </Button>
              </OverlayFooter>
            ) : null}
            {activeOverlay === 'inspection' ? (
              <OverlayFooter>
                <Button type="button" variant="secondary" onClick={() => changeMode('wiring')}>
                  返回布线
                </Button>
                <Button
                  type="button"
                  disabled={!checklistReady}
                  onClick={() => {
                    setFeedback(null);
                    setInspectionDialogOpen(false);
                  }}
                >
                  完成检查并进行最终接电
                </Button>
              </OverlayFooter>
            ) : null}
            {activeOverlay === 'result' ? (
              <OverlayFooter>
                <Button type="button" variant="secondary" onClick={closeOverlay}>
                  关闭查看画布
                </Button>
                <Button type="button" onClick={restart}>
                  重新开始
                </Button>
              </OverlayFooter>
            ) : null}
          </OverlaySurface>
        </>
      ) : null}
    </PageShell>
  );
}

const CircuitPage = () => {
  const query = useQuery({
    queryKey: ['module', 'circuit'],
    queryFn: () => fetchModuleSnapshot('circuit'),
  });
  const course = useMemo(() => parseCircuitCourse(query.data?.content), [query.data?.content]);

  if (query.isLoading) return <LoadingState label="正在加载电路连接训练" />;
  if (query.isError) {
    return (
      <ErrorState
        description={
          query.error instanceof Error
            ? query.error.message
            : '无法加载电路训练数据，请检查连接后重试。'
        }
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (!course) {
    return (
      <EmptyState
        title="电路课程配置无效"
        description="课程端口、阶段或连接引用不完整。请联系教师或管理员检查课程版本。"
        action={<Button onClick={() => void query.refetch()}>重新加载</Button>}
      />
    );
  }
  return <CircuitTraining course={course} isFetching={query.isFetching} />;
};

export default CircuitPage;
