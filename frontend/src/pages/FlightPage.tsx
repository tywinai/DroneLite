import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import {
  AirplaneLanding,
  AirplaneTakeoff,
  ArrowClockwise,
  ArrowDown,
  CameraRotate,
  CaretDown,
  ChartLine,
  ClipboardText,
  ListChecks,
  LockOpen,
  PersonSimple,
  Trophy,
  X,
} from '@phosphor-icons/react';
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Inline,
  LoadingState,
  Metric,
  Progress,
  Stack,
  StatusBadge,
} from '@/components/ui/primitives';
import { FeedbackBanner, TrainingHeader } from '@/components/workbench';
import { fetchModuleSnapshot } from '@/services/api';
import {
  parseFlightTrainingContent,
  type FlightAssistMode,
  type FlightCameraMode,
  type FlightTrainingContent,
  type FlightTrainingStage,
} from '@/components/flight/model';
import { VirtualFlightControls } from '@/components/flight/VirtualFlightControls';
import { useFlightInput } from '@/components/flight/useFlightInput';
import { useFlightSimulation } from '@/components/flight/useFlightSimulation';
import {
  advanceTrainingStage,
  angleErrorDegrees,
  calculateTrainingScore,
  degrees,
  mixMotorOutputs,
} from '@/components/flight/simulation';

const FlightScene3D = lazy(() =>
  import('@/components/flight/FlightScene3D').then((module) => ({ default: module.FlightScene3D }))
);

type ManualCheckKey = 'propellers' | 'mode' | 'sensors' | 'controls';
type DrawerView = 'mission' | 'records';
type OverlayView = DrawerView | 'preflight' | 'result';

const Page = styled.div`
  min-width: 0;
  height: calc(
    100dvh - ${({ theme }) => theme.sizes.trainingTopbar} - ${({ theme }) => theme.spacing[5]} -
      ${({ theme }) => theme.spacing[5]}
  );
  min-height: 650px;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    height: max(620px, calc(100dvh - 188px));
    min-height: 620px;
  }
`;

const FlightWorkbench = styled.section`
  position: relative;
  height: 100%;
  min-width: 0;
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.surfaceInverse};
`;

const HudSurface = styled.div`
  border: 1px solid rgba(222, 236, 244, 0.2);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(8, 24, 35, 0.84);
  color: ${({ theme }) => theme.colors.textInverse};
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
  backdrop-filter: blur(10px);
`;

const FlightMonitor = styled(HudSurface)`
  position: absolute;
  z-index: 7;
  top: 12px;
  left: 12px;
  display: grid;
  width: min(1040px, calc(100% - 24px));
  min-height: 48px;
  min-width: 0;
  grid-template-columns: minmax(150px, 1fr) minmax(340px, 1.35fr);
  align-items: center;
  gap: 6px;
  padding: 4px 6px 7px;

  strong {
    display: block;
    overflow: hidden;
    font-size: 13px;
    line-height: 1.25;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  p {
    overflow: hidden;
    margin: 2px 0 0;
    color: rgba(243, 247, 249, 0.7);
    font-size: 10px;
    line-height: 1.25;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @media (max-width: 1120px) {
    grid-template-columns: minmax(126px, 0.8fr) minmax(300px, 1.4fr);
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: calc(100% - 124px);
    min-height: 46px;
    grid-template-columns: minmax(54px, 0.6fr) minmax(0, 2fr);
    gap: 2px;
    padding: 3px 4px 6px;

    p {
      display: none;
    }

    strong {
      font-size: 10px;
    }
  }
`;

const MissionStatus = styled(StatusBadge)`
  flex: none;
  min-height: 28px;
  padding: 0 7px;
  font-size: 10px;
  white-space: nowrap;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    display: none;
  }
`;

const MonitorStageLong = styled.span`
  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    display: none;
  }
`;

const MonitorStageShort = styled.span`
  display: none;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    display: inline;
  }
`;

const MissionSegment = styled.div`
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 4px;

  > div {
    min-width: 0;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    padding: 0 3px;
  }
`;

const MissionMenuArea = styled.div`
  position: relative;
  min-width: 0;
`;

const MissionMenuButton = styled.button`
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;

  > div {
    min-width: 0;
  }

  svg {
    flex: none;
    color: rgba(243, 247, 249, 0.6);
    transition: transform ${({ theme }) => theme.transitions.fast};
  }

  &[aria-expanded='true'] svg {
    transform: rotate(180deg);
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.focusRing};
    outline-offset: 3px;
    border-radius: ${({ theme }) => theme.radii.xs};
  }
`;

const MissionMenu = styled.div`
  position: absolute;
  z-index: 12;
  top: calc(100% + 13px);
  left: -5px;
  display: grid;
  width: min(250px, calc(100vw - 48px));
  gap: 3px;
  padding: 4px;
  border: 1px solid rgba(222, 236, 244, 0.24);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(8, 24, 35, 0.92);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.28);
  backdrop-filter: blur(12px);
`;

const MissionMenuItem = styled.button`
  display: grid;
  min-height: 42px;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 9px;
  padding: 6px 8px;
  border: 0;
  border-radius: ${({ theme }) => theme.radii.xs};
  background: transparent;
  color: ${({ theme }) => theme.colors.textInverse};
  text-align: left;
  cursor: pointer;

  svg {
    color: rgba(243, 247, 249, 0.68);
  }

  span {
    display: block;
    overflow: hidden;
    font-size: 11px;
    font-weight: 750;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    display: block;
    overflow: hidden;
    margin-top: 2px;
    color: rgba(243, 247, 249, 0.52);
    font-size: 9px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &:hover,
  &:focus-visible {
    outline: none;
    background: rgba(243, 247, 249, 0.12);
  }
`;

const MissionActions = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: 6px;
`;

const HudProgress = styled.div`
  position: absolute;
  right: 6px;
  bottom: 3px;
  left: 6px;
  height: 3px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(243, 247, 249, 0.14);

  span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: ${({ theme }) => theme.colors.accent};
    transition: width ${({ theme }) => theme.transitions.normal};
  }
`;

const TelemetryStrip = styled.div`
  display: grid;
  min-width: 0;
  grid-template-columns: repeat(6, minmax(52px, 1fr));
  align-self: stretch;
  align-items: center;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
`;

const HudMetric = styled.div`
  min-width: 0;
  padding: 3px 6px;
  border-left: 1px solid rgba(222, 236, 244, 0.12);
  text-align: center;

  output {
    display: block;
    overflow: hidden;
    color: ${({ theme }) => theme.colors.textInverse};
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 12px;
    font-weight: 800;
    line-height: 1.2;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  > span {
    display: block;
    overflow: hidden;
    margin-top: 2px;
    color: rgba(243, 247, 249, 0.56);
    font-size: 9px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    padding: 2px;

    output {
      font-size: 9px;
    }

    > span {
      margin-top: 1px;
      font-size: 7px;
    }
  }
`;

const InstrumentTrack = styled.div`
  height: 3px;
  margin: 3px 2px 0;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(243, 247, 249, 0.12);
`;

const InstrumentFill = styled.span<{ $warning?: boolean }>`
  display: block;
  height: 100%;
  border-radius: inherit;
  background: ${({ theme, $warning }) => ($warning ? theme.colors.warning : theme.colors.accent)};
  transition: width ${({ theme }) => theme.transitions.normal};
`;

const AttitudeMetric = styled(HudMetric)`
  display: grid;
  place-items: center;
  padding: 1px 4px;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    display: none;
  }
`;

const AttitudeDial = styled.div`
  position: relative;
  width: 34px;
  height: 34px;
  overflow: hidden;
  border: 1px solid rgba(222, 236, 244, 0.46);
  border-radius: 50%;
  background: rgba(8, 24, 35, 0.72);
  box-shadow: inset 0 0 0 2px rgba(8, 24, 35, 0.45);
`;

const AttitudeWorld = styled.span<{ $pitch: number; $roll: number }>`
  position: absolute;
  inset: -45%;
  background: linear-gradient(
    to bottom,
    rgba(71, 139, 176, 0.92) 0 49.5%,
    rgba(243, 247, 249, 0.82) 49.5% 50.5%,
    rgba(117, 93, 61, 0.92) 50.5% 100%
  );
  transform: translateY(${({ $pitch }) => `${$pitch}px`}) rotate(${({ $roll }) => `${-$roll}deg`});
  transition: transform ${({ theme }) => theme.transitions.fast};
`;

const AttitudeAircraft = styled.span`
  position: absolute;
  top: 50%;
  left: 50%;
  width: 22px;
  height: 6px;
  transform: translate(-50%, -50%);
  border-bottom: 2px solid rgba(255, 224, 146, 0.96);

  &::after {
    position: absolute;
    top: 3px;
    left: 50%;
    width: 4px;
    height: 4px;
    transform: translateX(-50%);
    border: 2px solid rgba(255, 224, 146, 0.96);
    border-top: 0;
    content: '';
  }
`;

const Dock = styled.div`
  display: grid;
  gap: 3px;
  padding: 3px;
  border: 1px solid rgba(222, 236, 244, 0.2);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(8, 24, 35, 0.84);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
  backdrop-filter: blur(10px);
`;

const ControlDock = styled.div`
  position: absolute;
  z-index: 8;
  right: 12px;
  bottom: 12px;
  display: grid;
  grid-template-columns: auto auto;
  gap: 4px;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    top: 12px;
    bottom: auto;
    grid-template-columns: repeat(2, 48px);
    align-items: start;
  }
`;

const CameraDock = styled(Dock)`
  grid-template-columns: repeat(3, 36px);

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: 1fr;
  }
`;

const ResetDock = styled(Dock)`
  grid-template-columns: 36px;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: 1fr;
  }
`;

const DockButton = styled(IconButton)<{ $active?: boolean }>`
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

const ControlDeck = styled.div`
  position: absolute;
  right: 12px;
  bottom: 12px;
  left: 12px;
  z-index: 7;
  min-width: 0;
`;

const AssistControl = styled.label`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px;
  border: 1px solid rgba(222, 236, 244, 0.18);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(8, 24, 35, 0.82);
  color: rgba(243, 247, 249, 0.62);
  font-size: 10px;
  backdrop-filter: blur(8px);

  select {
    min-height: 28px;
    border-color: rgba(222, 236, 244, 0.24);
    background: rgba(243, 247, 249, 0.1);
    color: ${({ theme }) => theme.colors.textInverse};
    font-size: 11px;
  }
`;

const MissionAssistControl = styled(AssistControl)`
  min-height: 38px;
  justify-content: space-between;
  padding: 5px 8px;
  background: rgba(243, 247, 249, 0.08);

  > span {
    color: rgba(243, 247, 249, 0.72);
    font-size: 10px;
    font-weight: 750;
  }
`;

const DesktopLandingAction = styled(Button)`
  min-height: 34px;
  padding: 0 12px;
  border-color: ${({ theme }) => theme.colors.warning};
  background: ${({ theme }) => theme.colors.warning};
  color: ${({ theme }) => theme.colors.text};
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;

  &:hover:not(:disabled) {
    border-color: ${({ theme }) => theme.colors.warning};
    background: ${({ theme }) => theme.colors.warning};
    filter: brightness(0.96);
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    display: none;
  }
`;

const MobileActionDock = styled.div`
  position: absolute;
  z-index: 8;
  bottom: 328px;
  left: 50%;
  display: none;
  transform: translateX(-50%);

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    display: block;
  }
`;

const PrimaryAction = styled(Button)`
  min-width: 154px;
  min-height: 38px;
  padding: 0 ${({ theme }) => theme.spacing[4]};
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.25);
  font-size: 12px;
  white-space: nowrap;
`;

const MonitorAction = styled(PrimaryAction)`
  min-width: 88px;
  min-height: 30px;
  gap: 5px;
  padding: 0 8px;
  box-shadow: none;
  font-size: 10px;

  svg {
    flex: none;
    font-size: 15px;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    display: none;
  }
`;

const AlertCard = styled(HudSurface)`
  position: absolute;
  z-index: 8;
  bottom: 362px;
  left: 50%;
  width: min(460px, calc(100% - 260px));
  padding: 8px 10px;
  transform: translateX(-50%);
  font-size: 11px;
  line-height: 1.4;
  text-align: center;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    bottom: 370px;
    width: calc(100% - 24px);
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
      width: min(620px, calc(100vw - 32px));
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

const SectionTitle = styled.h2`
  margin: 0;
  font-size: 18px;
`;

const SectionText = styled.p`
  margin: ${({ theme }) => theme.spacing[1]} 0 0;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;
  line-height: 1.55;
`;

const MutedText = styled.span`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
`;

const Checklist = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
`;

const CheckItem = styled.label`
  display: flex;
  min-height: 50px;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[3]};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surface};

  input {
    width: 18px;
    height: 18px;
    margin: 0;
    accent-color: ${({ theme }) => theme.colors.accent};
  }
`;

const StageList = styled.ol`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  margin: 0;
  padding: 0;
  list-style: none;
`;

const StageItem = styled.li<{ $active: boolean; $done: boolean }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[3]};
  border: 1px solid
    ${({ theme, $active, $done }) =>
      $done ? theme.colors.success : $active ? theme.colors.accent : theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, $active, $done }) =>
    $done
      ? theme.colors.successSubtle
      : $active
        ? theme.colors.accentSubtle
        : theme.colors.surface};

  span {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 12px;
    font-weight: 700;
  }
`;

const MetricGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[2]};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

const DrawerAttitudeGrid = styled(MetricGrid)`
  display: none;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    display: grid;
  }
`;

const MotorGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
`;

const Motor = styled.div`
  padding: 10px;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surfaceSubtle};
  text-align: center;
  font-size: 12px;

  strong {
    display: block;
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 16px;
  }
`;

const LogList = styled.ol`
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
  line-height: 1.55;
`;

const checks: Array<{ key: ManualCheckKey; label: string }> = [
  { key: 'propellers', label: '桨叶安装牢固，起飞区域内无人员和杂物' },
  { key: 'mode', label: '飞行模式已确认，当前使用教学定高辅助' },
  { key: 'sensors', label: '姿态、定位和指南针状态正常' },
  { key: 'controls', label: '油门最低，偏航、俯仰和横滚回中' },
];

const stageLabels: Record<FlightTrainingStage, string> = {
  preflight: '起飞前检查',
  armed: '已解锁',
  takeoff: '起飞',
  hover: '定高悬停',
  yaw: '偏航 90°',
  landing: '精准降落',
  completed: '训练完成',
};

const monitorStageLabels: Record<FlightTrainingStage, string> = {
  preflight: '检查',
  armed: '解锁',
  takeoff: '起飞',
  hover: '悬停',
  yaw: '偏航',
  landing: '降落',
  completed: '完成',
};

const stageOrder = Object.keys(stageLabels) as FlightTrainingStage[];

const cameraLabels: Record<FlightCameraMode, string> = {
  follow: '第三人称跟随',
  pilot: '飞手观察',
  down: '垂直向下',
};

const cameraIcons = {
  follow: CameraRotate,
  pilot: PersonSimple,
  down: ArrowDown,
} as const;

function TrainingWorkspace({ content }: { content: FlightTrainingContent }) {
  const [stage, setStage] = useState<FlightTrainingStage>('preflight');
  const [completedStages, setCompletedStages] = useState<Set<FlightTrainingStage>>(new Set());
  const [manualChecks, setManualChecks] = useState<Record<ManualCheckKey, boolean>>({
    propellers: false,
    mode: false,
    sensors: false,
    controls: false,
  });
  const [armed, setArmed] = useState(false);
  const [assistMode, setAssistMode] = useState<FlightAssistMode>(content.profile.recommendedMode);
  const [cameraMode, setCameraMode] = useState<FlightCameraMode>('follow');
  const [resetKey, setResetKey] = useState(0);
  const [drawerView, setDrawerView] = useState<DrawerView | null>(null);
  const [missionMenuOpen, setMissionMenuOpen] = useState(false);
  const [preflightDialogOpen, setPreflightDialogOpen] = useState(true);
  const [resultDialogDismissed, setResultDialogDismissed] = useState(false);
  const overlayRef = useRef<HTMLElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const missionMenuRef = useRef<HTMLDivElement>(null);
  const missionMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const [logs, setLogs] = useState<string[]>(['训练配置已加载，等待起飞前检查。']);
  const { input, source, activeKeys, updateInput, resetInput } = useFlightInput();
  const { snapshot, stateRef } = useFlightSimulation({
    content,
    input,
    armed,
    mode: assistMode,
    resetKey,
  });
  const state = snapshot.state;
  const motors = useMemo(() => mixMotorOutputs(input), [input]);
  const inputNeutral =
    input.throttle <= 0.05 &&
    Math.abs(input.roll) + Math.abs(input.pitch) + Math.abs(input.yaw) <= 0.05;
  const completedCheckCount = Object.values(manualChecks).filter(Boolean).length;
  const preflightReady =
    completedCheckCount === checks.length && inputNeutral && state.battery >= 30;
  const progress = Math.round((completedStages.size / stageOrder.length) * 100);
  const score = calculateTrainingScore(snapshot.metrics, content, stage === 'completed');
  const hasProgress =
    completedStages.size > 0 ||
    armed ||
    completedCheckCount > 0 ||
    !inputNeutral ||
    stage !== 'preflight';
  const activeOverlay: OverlayView | null =
    stage === 'completed' && !resultDialogDismissed
      ? 'result'
      : preflightDialogOpen
        ? 'preflight'
        : drawerView;

  useEffect(() => {
    if (stage === 'preflight' || stage === 'completed') return;
    const next = advanceTrainingStage(stage, state, content, snapshot.hoverStableSeconds);
    if (next === stage) return;
    setCompletedStages((current) => new Set(current).add(stage));
    setStage(next);
    setLogs((current) =>
      [`${stageLabels[stage]}完成，进入${stageLabels[next]}。`, ...current].slice(0, 7)
    );
    if (next === 'hover') updateInput({ throttle: content.physics.hoverThrottle }, 'touch');
    if (next === 'landing')
      updateInput(
        { throttle: Math.max(0, content.physics.hoverThrottle - 0.24), roll: 0, pitch: 0, yaw: 0 },
        'touch'
      );
    if (next === 'completed') {
      setArmed(false);
      setCompletedStages((current) => new Set(current).add('completed'));
      setResultDialogDismissed(false);
    }
  }, [content, snapshot.hoverStableSeconds, stage, state, updateInput]);

  useEffect(() => {
    if (armed && state.battery <= 15 && stage !== 'landing' && stage !== 'completed') {
      setStage('landing');
      updateInput(
        { throttle: Math.max(0, content.physics.hoverThrottle - 0.28), roll: 0, pitch: 0, yaw: 0 },
        'touch'
      );
      setLogs((current) => ['电量达到保护阈值，切换为保护降落。', ...current].slice(0, 7));
    }
  }, [armed, content.physics.hoverThrottle, stage, state.battery, updateInput]);

  const arm = () => {
    if (!preflightReady) return;
    setArmed(true);
    setStage('armed');
    setCompletedStages(new Set(['preflight']));
    updateInput({ throttle: 0 }, 'touch');
    setLogs((current) => ['起飞前检查通过，电机已解锁。', ...current].slice(0, 7));
  };

  const takeoff = () => {
    if (stage !== 'armed') return;
    setStage('takeoff');
    updateInput({ throttle: Math.min(1, content.physics.hoverThrottle + 0.22) }, 'touch');
    setLogs((current) => ['开始起飞：缓慢增加油门并观察高度。', ...current].slice(0, 7));
  };

  const requestLanding = () => {
    if (!armed || stage === 'completed' || stage === 'landing') return;
    setStage('landing');
    updateInput(
      {
        throttle: Math.max(0, content.physics.hoverThrottle - 0.25),
        roll: 0,
        pitch: 0,
        yaw: 0,
      },
      'touch'
    );
    setLogs((current) => ['已请求降落，操纵量回中并降低油门。', ...current].slice(0, 7));
  };

  const reset = () => {
    if (hasProgress && !window.confirm('确定要重置飞行训练吗？当前阶段、航迹和指标将被清除。')) {
      return;
    }
    setArmed(false);
    setStage('preflight');
    setCompletedStages(new Set());
    setManualChecks({ propellers: false, mode: false, sensors: false, controls: false });
    resetInput();
    setResetKey((value) => value + 1);
    setDrawerView(null);
    setPreflightDialogOpen(true);
    setResultDialogDismissed(false);
    setLogs(['训练已复位，航迹与指标已清空。']);
  };

  const openDrawer = (view: DrawerView, trigger: HTMLElement) => {
    lastTriggerRef.current = trigger;
    setPreflightDialogOpen(false);
    setDrawerView((current) => (current === view ? null : view));
  };

  const openDrawerFromMissionMenu = (view: DrawerView) => {
    const trigger = missionMenuTriggerRef.current;
    if (!trigger) return;
    setMissionMenuOpen(false);
    openDrawer(view, trigger);
  };

  const openPreflight = (trigger?: HTMLElement) => {
    if (trigger) lastTriggerRef.current = trigger;
    setDrawerView(null);
    setPreflightDialogOpen(true);
  };

  const closeOverlay = useCallback(() => {
    if (activeOverlay === 'result') setResultDialogDismissed(true);
    if (activeOverlay === 'preflight') setPreflightDialogOpen(false);
    if (activeOverlay === 'mission' || activeOverlay === 'records') {
      setDrawerView(null);
    }
    window.requestAnimationFrame(() => lastTriggerRef.current?.focus());
  }, [activeOverlay]);

  useEffect(() => {
    if (!activeOverlay) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const frame = window.requestAnimationFrame(() => {
      overlayRef.current
        ?.querySelector<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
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
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [activeOverlay, closeOverlay]);

  useEffect(() => {
    if (!missionMenuOpen) return;
    const closeMenu = (event: PointerEvent) => {
      if (!missionMenuRef.current?.contains(event.target as Node)) setMissionMenuOpen(false);
    };
    const closeMenuOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMissionMenuOpen(false);
      missionMenuTriggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', closeMenu);
    window.addEventListener('keydown', closeMenuOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      window.removeEventListener('keydown', closeMenuOnEscape);
    };
  }, [missionMenuOpen]);

  const currentTask =
    stage === 'preflight'
      ? '逐项确认安全条件，操纵回中后解锁。'
      : stage === 'armed'
        ? '开始起飞，缓慢增加油门。'
        : stage === 'takeoff'
          ? `上升到 ${content.training.targetAltitude} m。`
          : stage === 'hover'
            ? `在目标范围稳定 ${content.training.hoverDurationSeconds} 秒。`
            : stage === 'yaw'
              ? `偏航到 ${content.training.targetYawDegrees}°，当前误差 ${angleErrorDegrees(state.yaw, content.training.targetYawDegrees).toFixed(0)}°。`
              : stage === 'landing'
                ? '回到白色靶标并低速接地。'
                : '训练完成，可查看评分与复训建议。';

  const hoverProgress =
    stage === 'hover'
      ? Math.min(100, (snapshot.hoverStableSeconds / content.training.hoverDurationSeconds) * 100)
      : progress;

  const normalizedHeading = (degrees(state.yaw) + 360) % 360;
  const headingCardinal = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][
    Math.round(normalizedHeading / 45) % 8
  ];
  const verticalDirection = state.velocity[1] > 0.02 ? '↑' : state.velocity[1] < -0.02 ? '↓' : '—';
  const altitudeScale = Math.max(content.training.targetAltitude + 0.5, 2.5);
  const altitudeGauge = Math.min(100, Math.max(0, (state.position[1] / altitudeScale) * 100));
  const pitchDegrees = degrees(state.pitch);
  const rollDegrees = degrees(state.roll);
  const attitudePitchOffset = Math.max(-8, Math.min(8, pitchDegrees * 0.35));

  const meanAltitudeError =
    snapshot.metrics.airborneSeconds > 0
      ? snapshot.metrics.altitudeErrorIntegral / snapshot.metrics.airborneSeconds
      : 0;

  const renderPrimaryAction = (compact = false) => {
    const Action = compact ? MonitorAction : PrimaryAction;
    if (stage === 'preflight' && !preflightReady) {
      return (
        <Action
          type="button"
          aria-label={`起飞前检查 ${completedCheckCount}/${checks.length}`}
          title="打开起飞前安全检查"
          onClick={(event) => openPreflight(event.currentTarget)}
        >
          {compact ? <ListChecks weight="bold" aria-hidden="true" /> : null}
          {compact ? '检查' : '起飞前检查'} {completedCheckCount}/{checks.length}
        </Action>
      );
    }
    if (stage === 'preflight') {
      return (
        <Action type="button" aria-label="解锁电机" title="解锁电机" onClick={arm}>
          {compact ? <LockOpen weight="bold" aria-hidden="true" /> : null}
          {compact ? '解锁' : '解锁电机'}
        </Action>
      );
    }
    if (stage === 'armed') {
      return (
        <Action type="button" aria-label="开始起飞" title="开始起飞" onClick={takeoff}>
          {compact ? <AirplaneTakeoff weight="bold" aria-hidden="true" /> : null}
          {compact ? '起飞' : '开始起飞'}
        </Action>
      );
    }
    if (stage === 'takeoff' || stage === 'hover' || stage === 'yaw') {
      if (compact) return null;
      return (
        <Action type="button" variant="secondary" onClick={requestLanding}>
          请求降落
        </Action>
      );
    }
    if (stage === 'landing') {
      return (
        <Action type="button" variant="secondary" aria-label="正在降落" disabled>
          {compact ? <AirplaneLanding weight="bold" aria-hidden="true" /> : null}
          {compact ? '降落中' : '正在降落'}
        </Action>
      );
    }
    return (
      <Action
        type="button"
        aria-label="查看训练结果"
        title="查看训练结果"
        onClick={() => setResultDialogDismissed(false)}
      >
        {compact ? <Trophy weight="bold" aria-hidden="true" /> : null}
        {compact ? '结果' : '查看训练结果'}
      </Action>
    );
  };

  return (
    <Page>
      <TrainingHeader
        eyebrow="实训模块 / 飞行仿真"
        title="Quad X 基础起飞与悬停训练"
        meta={`${content.profile.estimatedMinutes} 分钟 · 检查、起飞、2 米悬停、偏航与精准降落`}
        status={
          <Inline wrap>
            <StatusBadge tone={stage === 'completed' ? 'success' : armed ? 'warning' : 'info'}>
              {stageLabels[stage]}
            </StatusBadge>
            <StatusBadge>
              {source === 'touch' ? '页面控制' : source === 'keyboard' ? '键盘' : 'Gamepad'}
            </StatusBadge>
          </Inline>
        }
        progress={{
          ariaLabel: '飞行训练进度',
          label: `当前：${stageLabels[stage]}`,
          value: progress,
          detail: `${completedStages.size}/${stageOrder.length} 阶段 · ${progress}%`,
        }}
      />

      <FlightWorkbench aria-label="飞行仿真主工作台">
        <Suspense fallback={<LoadingState label="正在加载三维飞行训练场" />}>
          <FlightScene3D
            stateRef={stateRef}
            state={state}
            trail={snapshot.trail}
            cameraMode={cameraMode}
            content={content}
            motorOutputs={motors}
          />
        </Suspense>

        <FlightMonitor aria-label="飞行任务与关键遥测">
          <MissionSegment>
            <MissionMenuArea ref={missionMenuRef}>
              <MissionMenuButton
                ref={missionMenuTriggerRef}
                type="button"
                aria-label="任务与数据菜单"
                aria-haspopup="dialog"
                aria-expanded={missionMenuOpen}
                aria-controls="flight-mission-menu"
                onClick={() => setMissionMenuOpen((open) => !open)}
              >
                <div>
                  <strong>
                    <MonitorStageLong>{stageLabels[stage]}</MonitorStageLong>
                    <MonitorStageShort>{monitorStageLabels[stage]}</MonitorStageShort>
                  </strong>
                  <p>{currentTask}</p>
                </div>
                <CaretDown weight="bold" aria-hidden="true" />
              </MissionMenuButton>
              {missionMenuOpen ? (
                <MissionMenu id="flight-mission-menu" role="group" aria-label="任务与数据快捷菜单">
                  <MissionMenuItem
                    type="button"
                    onClick={() => openDrawerFromMissionMenu('mission')}
                  >
                    <ClipboardText weight="bold" aria-hidden="true" />
                    <div>
                      <span>任务与阶段</span>
                      <small>{stageLabels[stage]} · 查看完整训练流程</small>
                    </div>
                  </MissionMenuItem>
                  <MissionMenuItem
                    type="button"
                    onClick={() => openDrawerFromMissionMenu('records')}
                  >
                    <ChartLine weight="bold" aria-hidden="true" />
                    <div>
                      <span>飞行数据与记录</span>
                      <small>动力输出、训练指标与操作日志</small>
                    </div>
                  </MissionMenuItem>
                  <MissionAssistControl>
                    <span>飞行辅助</span>
                    <select
                      aria-label="飞行辅助模式"
                      value={assistMode}
                      onChange={(event) => setAssistMode(event.target.value as FlightAssistMode)}
                    >
                      <option value="altitude-hold">定高辅助</option>
                      <option value="attitude">姿态稳定</option>
                    </select>
                  </MissionAssistControl>
                </MissionMenu>
              ) : null}
            </MissionMenuArea>
            <MissionActions>
              <MissionStatus tone={state.airborne ? 'success' : armed ? 'warning' : 'neutral'}>
                {state.airborne ? '飞行中' : armed ? '已解锁' : '地面'}
              </MissionStatus>
              {renderPrimaryAction(true)}
            </MissionActions>
          </MissionSegment>

          <TelemetryStrip>
            <AttitudeMetric
              aria-label={`姿态仪表：俯仰 ${pitchDegrees.toFixed(1)} 度，横滚 ${rollDegrees.toFixed(1)} 度`}
              title={`俯仰 ${pitchDegrees.toFixed(1)}° · 横滚 ${rollDegrees.toFixed(1)}°`}
            >
              <AttitudeDial aria-hidden="true">
                <AttitudeWorld $pitch={attitudePitchOffset} $roll={rollDegrees} />
                <AttitudeAircraft />
              </AttitudeDial>
              <span>姿态</span>
            </AttitudeMetric>
            <HudMetric>
              <output>{state.position[1].toFixed(2)} m</output>
              <span>高度 · 目标 {content.training.targetAltitude} m</span>
              <InstrumentTrack aria-hidden="true">
                <InstrumentFill style={{ width: `${altitudeGauge}%` }} />
              </InstrumentTrack>
            </HudMetric>
            <HudMetric>
              <output>
                {verticalDirection} {Math.abs(state.velocity[1]).toFixed(2)}
              </output>
              <span>升降 m/s</span>
            </HudMetric>
            <HudMetric>
              <output>{Math.hypot(state.velocity[0], state.velocity[2]).toFixed(2)}</output>
              <span>水平 m/s</span>
            </HudMetric>
            <HudMetric>
              <output>{normalizedHeading.toFixed(0)}°</output>
              <span>{headingCardinal} · 航向</span>
            </HudMetric>
            <HudMetric>
              <output>{Math.round(state.battery)}%</output>
              <span>电池</span>
              <InstrumentTrack aria-hidden="true">
                <InstrumentFill
                  $warning={state.battery < 30}
                  style={{ width: `${Math.max(0, state.battery)}%` }}
                />
              </InstrumentTrack>
            </HudMetric>
          </TelemetryStrip>

          <HudProgress aria-hidden="true">
            <span style={{ width: `${hoverProgress}%` }} />
          </HudProgress>
        </FlightMonitor>

        <ControlDock aria-label="飞行视角与工具">
          <CameraDock aria-label="飞行相机视角">
            {(Object.keys(cameraLabels) as FlightCameraMode[]).map((item) => {
              const Icon = cameraIcons[item];
              return (
                <DockButton
                  key={item}
                  type="button"
                  variant="ghost"
                  $active={cameraMode === item}
                  aria-label={cameraLabels[item]}
                  title={cameraLabels[item]}
                  aria-pressed={cameraMode === item}
                  onClick={() => setCameraMode(item)}
                >
                  <Icon weight="bold" aria-hidden="true" />
                </DockButton>
              );
            })}
          </CameraDock>

          <ResetDock aria-label="飞行训练操作">
            <DockButton
              type="button"
              variant="ghost"
              aria-label="重置飞行训练"
              title="重置飞行训练"
              disabled={!hasProgress}
              onClick={reset}
            >
              <ArrowClockwise weight="bold" aria-hidden="true" />
            </DockButton>
          </ResetDock>
        </ControlDock>

        <ControlDeck aria-label="飞行控制输入">
          <VirtualFlightControls
            variant="hud"
            input={input}
            disabled={!armed}
            activeKeys={activeKeys}
            onInputChange={(patch) => updateInput(patch, 'touch')}
            centerAccessory={
              armed && stage !== 'landing' && stage !== 'completed' ? (
                <DesktopLandingAction type="button" onClick={requestLanding}>
                  请求降落
                </DesktopLandingAction>
              ) : undefined
            }
          />
        </ControlDeck>

        <MobileActionDock>{renderPrimaryAction()}</MobileActionDock>

        {state.battery < 30 ? (
          <AlertCard aria-live={state.battery <= 15 ? 'assertive' : 'polite'}>
            <StatusBadge tone={state.battery <= 15 ? 'danger' : 'warning'}>电量不足</StatusBadge>{' '}
            {state.battery <= 15
              ? '系统进入保护降落，保持操纵回中。'
              : '电量低于 30%，禁止重新解锁。'}
          </AlertCard>
        ) : null}
      </FlightWorkbench>

      {activeOverlay ? (
        <>
          <OverlayBackdrop type="button" aria-label="关闭飞行工作台面板" onClick={closeOverlay} />
          <OverlaySurface
            ref={overlayRef}
            id="flight-workbench-overlay"
            $dialog={activeOverlay === 'preflight' || activeOverlay === 'result'}
            role="dialog"
            aria-modal="true"
            aria-labelledby="flight-overlay-title"
          >
            <OverlayHeader>
              <strong id="flight-overlay-title">
                {activeOverlay === 'preflight'
                  ? '起飞前安全检查'
                  : activeOverlay === 'mission'
                    ? '训练任务与阶段'
                    : activeOverlay === 'records'
                      ? '飞行数据与记录'
                      : '训练结果'}
              </strong>
              <OverlayClose
                type="button"
                variant="ghost"
                aria-label="关闭飞行工作台面板"
                title="关闭"
                onClick={closeOverlay}
              >
                <X weight="bold" aria-hidden="true" />
              </OverlayClose>
            </OverlayHeader>

            <OverlayBody>
              {activeOverlay === 'preflight' ? (
                <Stack gap={4}>
                  <div>
                    <SectionTitle>任务简报</SectionTitle>
                    <SectionText>
                      完成四项安全确认并保持操纵回中后，才能解锁电机进入训练场。
                    </SectionText>
                  </div>
                  <Inline wrap style={{ justifyContent: 'space-between' }}>
                    <StatusBadge tone={preflightReady ? 'success' : 'warning'}>
                      {completedCheckCount}/{checks.length} 项完成
                    </StatusBadge>
                    <MutedText>电池 {Math.round(state.battery)}%</MutedText>
                  </Inline>
                  <Checklist>
                    {checks.map((item) => (
                      <CheckItem key={item.key}>
                        <input
                          type="checkbox"
                          checked={manualChecks[item.key]}
                          disabled={stage !== 'preflight'}
                          onChange={(event) => {
                            if (item.key === 'controls' && event.target.checked) resetInput();
                            setManualChecks((current) => ({
                              ...current,
                              [item.key]: event.target.checked,
                            }));
                          }}
                        />
                        <span>{item.label}</span>
                      </CheckItem>
                    ))}
                  </Checklist>
                  {!inputNeutral ? (
                    <FeedbackBanner tone="warning" title="操纵量未回中">
                      将油门降至最低，并释放偏航、俯仰和横滚输入。
                    </FeedbackBanner>
                  ) : null}
                </Stack>
              ) : null}

              {activeOverlay === 'mission' ? (
                <Stack gap={4}>
                  <div>
                    <SectionTitle>当前任务</SectionTitle>
                    <SectionText>{currentTask}</SectionText>
                  </div>
                  {stage === 'hover' ? (
                    <Progress label="稳定悬停计时" value={hoverProgress} />
                  ) : null}
                  <StageList>
                    {stageOrder.map((item, index) => {
                      const done = completedStages.has(item);
                      const active = stage === item;
                      return (
                        <StageItem
                          key={item}
                          $active={active}
                          $done={done}
                          aria-current={active ? 'step' : undefined}
                        >
                          <strong>
                            {index + 1}. {stageLabels[item]}
                          </strong>
                          <span>{done ? '完成' : active ? '当前' : '待执行'}</span>
                        </StageItem>
                      );
                    })}
                  </StageList>
                </Stack>
              ) : null}

              {activeOverlay === 'records' ? (
                <Stack gap={4}>
                  <div>
                    <SectionTitle>动力与训练</SectionTitle>
                    <SectionText>
                      桌面顶部使用人工地平仪显示姿态；此处保留移动端姿态读数和教学混控输出。
                    </SectionText>
                  </div>
                  <DrawerAttitudeGrid>
                    <Metric>
                      <strong>{pitchDegrees.toFixed(1)}°</strong>
                      <span>俯仰</span>
                    </Metric>
                    <Metric>
                      <strong>{rollDegrees.toFixed(1)}°</strong>
                      <span>横滚</span>
                    </Metric>
                  </DrawerAttitudeGrid>
                  <div>
                    <strong>四路相对输出（教学混控）</strong>
                    <MotorGrid style={{ marginTop: 10 }}>
                      {motors.map((value, index) => (
                        <Motor key={index}>
                          <span>M{index + 1}</span>
                          <strong>{Math.round(value * 100)}%</strong>
                        </Motor>
                      ))}
                    </MotorGrid>
                  </div>
                  <div>
                    <SectionTitle>训练指标</SectionTitle>
                    <SectionText>指标来自本次仿真过程，暂未保存到学习档案。</SectionText>
                  </div>
                  <MetricGrid>
                    <Metric>
                      <strong>{meanAltitudeError.toFixed(2)} m</strong>
                      <span>平均高度误差</span>
                    </Metric>
                    <Metric>
                      <strong>{snapshot.metrics.maxHorizontalDrift.toFixed(2)} m</strong>
                      <span>最大漂移</span>
                    </Metric>
                    <Metric>
                      <strong>{snapshot.metrics.landingSpeed.toFixed(2)} m/s</strong>
                      <span>接地速度</span>
                    </Metric>
                  </MetricGrid>
                  <div>
                    <strong>最近操作</strong>
                    <LogList style={{ marginTop: 10 }}>
                      {logs.map((log, index) => (
                        <LogItem key={`${log}-${index}`}>{log}</LogItem>
                      ))}
                    </LogList>
                  </div>
                </Stack>
              ) : null}

              {activeOverlay === 'result' ? (
                <Stack gap={4}>
                  <FeedbackBanner
                    tone={score >= 80 ? 'success' : 'warning'}
                    title={score >= 80 ? `基础训练达标 · ${score} 分` : `建议复训 · ${score} 分`}
                  >
                    {score >= 80
                      ? '起飞、悬停、偏航和降落流程已完成。'
                      : '重点复习悬停稳定、操纵平滑和低速降落。'}{' '}
                    结果仅用于当前训练，尚未保存到学习档案。
                  </FeedbackBanner>
                  <MetricGrid>
                    <Metric>
                      <strong>{meanAltitudeError.toFixed(2)} m</strong>
                      <span>平均高度误差</span>
                    </Metric>
                    <Metric>
                      <strong>{snapshot.metrics.maxHorizontalDrift.toFixed(2)} m</strong>
                      <span>最大漂移</span>
                    </Metric>
                    <Metric>
                      <strong>{snapshot.metrics.landingSpeed.toFixed(2)} m/s</strong>
                      <span>接地速度</span>
                    </Metric>
                  </MetricGrid>
                </Stack>
              ) : null}
            </OverlayBody>

            {activeOverlay === 'preflight' ? (
              <OverlayFooter>
                <Button type="button" variant="secondary" onClick={closeOverlay}>
                  关闭查看训练场
                </Button>
                <Button
                  type="button"
                  disabled={!preflightReady}
                  onClick={() => {
                    closeOverlay();
                    arm();
                  }}
                >
                  检查完成并解锁
                </Button>
              </OverlayFooter>
            ) : null}

            {activeOverlay === 'result' ? (
              <OverlayFooter>
                <Button type="button" variant="secondary" onClick={closeOverlay}>
                  关闭查看场景
                </Button>
                <Button type="button" onClick={reset}>
                  重新开始
                </Button>
              </OverlayFooter>
            ) : null}

            {(activeOverlay === 'mission' || activeOverlay === 'records') &&
            armed &&
            stage !== 'landing' &&
            stage !== 'completed' ? (
              <OverlayFooter>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    requestLanding();
                    closeOverlay();
                  }}
                >
                  请求降落
                </Button>
              </OverlayFooter>
            ) : null}
          </OverlaySurface>
        </>
      ) : null}
    </Page>
  );
}

export default function FlightPage() {
  const query = useQuery({
    queryKey: ['module', 'flight'],
    queryFn: () => fetchModuleSnapshot('flight'),
  });
  const content = useMemo(() => parseFlightTrainingContent(query.data?.content), [query.data]);

  if (query.isLoading) return <LoadingState label="正在加载飞行仿真模块" />;
  if (query.isError)
    return (
      <ErrorState
        description={query.error instanceof Error ? query.error.message : '无法读取飞行仿真数据。'}
        onRetry={() => void query.refetch()}
      />
    );
  if (!content)
    return (
      <EmptyState
        title="飞行训练配置不可用"
        description="当前场景缺少有效的动力学或训练参数，请联系课程维护人员。"
      />
    );

  return <TrainingWorkspace content={content} />;
}
