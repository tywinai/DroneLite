import styled from '@emotion/styled';
import { ChartLine, ClipboardText, Hand, MapTrifold, Robot, X } from '@phosphor-icons/react';
import { Button, StatusBadge } from '@/components/ui/primitives';
import { PAYLOAD_META, type SurveyPhase } from './params';
import type { SurveyRoute } from './route';
import type { SurveyState, SurveySummary } from './simulation';

const Surface = styled.div`
  position: absolute;
  z-index: 8;
  top: 12px;
  right: 12px;
  left: 12px;
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(195px, 0.9fr) minmax(0, 1.85fr) auto;
  align-items: stretch;
  gap: 8px;
  padding: 6px 8px 10px;
  border: 1px solid rgba(56, 189, 248, 0.28);
  border-radius: 10px;
  background: rgba(8, 17, 30, 0.88);
  color: #f1f5f9;
  box-shadow: 0 10px 28px rgba(2, 6, 14, 0.36);
  backdrop-filter: blur(12px);

  @media (max-width: 980px) {
    grid-template-columns: minmax(150px, 0.8fr) minmax(0, 1.4fr);

    > :last-child {
      grid-column: 1 / -1;
    }
  }

  @media (max-width: 768px) {
    top: 8px;
    right: 8px;
    left: 8px;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 4px;
    padding: 4px 5px 8px;
  }
`;

const Mission = styled.div`
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 8px;

  > div {
    min-width: 0;
  }

  strong,
  p {
    display: block;
    overflow: hidden;
    margin: 0;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  strong {
    font-size: 13px;
  }

  p {
    margin-top: 3px;
    color: rgba(226, 232, 240, 0.72);
    font-size: 10px;
  }

  svg {
    flex: none;
    color: #22d3ee;
  }
`;

const Telemetry = styled.div`
  display: grid;
  min-width: 0;
  grid-template-columns: repeat(6, minmax(56px, 1fr));
  align-items: center;

  @media (max-width: 768px) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
`;

const TelemetryItem = styled.div<{ $hideMobile?: boolean; $accent?: boolean }>`
  min-width: 0;
  padding: 2px 7px;
  border-left: 1px solid rgba(148, 163, 184, 0.16);
  text-align: center;

  output {
    display: block;
    overflow: hidden;
    color: ${({ $accent }) => ($accent ? '#34d399' : '#f8fafc')};
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 12px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    display: block;
    overflow: hidden;
    margin-top: 2px;
    color: rgba(148, 163, 184, 0.84);
    font-size: 9px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @media (max-width: 768px) {
    padding: 2px;
    ${({ $hideMobile }) => ($hideMobile ? 'display: none;' : '')}

    output {
      font-size: 9px;
    }

    span {
      font-size: 7px;
    }
  }
`;

const Actions = styled.div`
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: flex-end;
  gap: 5px;

  button {
    min-height: 32px;
    padding: 0 9px;
    color: #e2e8f0;
    font-size: 10px;
    white-space: nowrap;

    &:hover:not(:disabled) {
      background: rgba(34, 211, 238, 0.14);
      color: #f8fafc;
    }
  }

  @media (max-width: 768px) {
    button {
      width: 32px;
      padding: 0;

      span {
        display: none;
      }
    }
  }
`;

const Progress = styled.div`
  position: absolute;
  right: 8px;
  bottom: 4px;
  left: 8px;
  height: 3px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.18);

  span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(90deg, #06b6d4 0%, #22d3ee 65%, #34d399 100%);
    transition: width 180ms ease;
  }
`;

const phaseLabels: Record<SurveyPhase, string> = {
  briefing: '航线与参数规划',
  preflight: 'RTK 与像控自检',
  takeoff: '起飞与 IMU 初始化',
  working: '外业测绘采集',
  returning: '自动返航中',
  landing: '精准降落',
  summary: '空三与精度复盘',
};

const phaseShort: Record<SurveyPhase, string> = {
  briefing: '规划',
  preflight: '自检',
  takeoff: '起飞',
  working: '采集中',
  returning: '返航',
  landing: '降落',
  summary: '复盘',
};

function computeBarProgress(state: SurveyState, summary: SurveySummary, route: SurveyRoute): number {
  if (state.phase === 'briefing') return 0;
  if (state.phase === 'preflight') return 10;
  if (state.phase === 'takeoff') return 20;
  if (state.phase === 'working') {
    const wpRatio = route.waypoints.length > 0 ? state.waypointIndex / route.waypoints.length : 0;
    return Math.min(92, 20 + Math.max(summary.coverageRatio, wpRatio) * 72);
  }
  if (state.phase === 'returning' || state.phase === 'landing') return 95;
  return 100;
}

export function SurveyingTopMonitor({
  state,
  summary,
  route,
  onOpenSop,
  onOpenRecords,
  onOpenCurrent,
  onExit,
}: {
  state: SurveyState;
  summary: SurveySummary;
  route: SurveyRoute;
  onOpenSop: () => void;
  onOpenRecords: () => void;
  onOpenCurrent: () => void;
  onExit: () => void;
}) {
  const payloadInfo = PAYLOAD_META[state.params.payload];
  const actionLabel =
    state.phase === 'briefing'
      ? '配置航线'
      : state.phase === 'preflight'
        ? '外业自检'
        : state.phase === 'summary'
          ? '查看成果'
          : state.phase === 'working' && state.paused
            ? '继续采集'
            : state.phase === 'working'
              ? '暂停采集'
              : phaseShort[state.phase];

  return (
    <Surface aria-label="无人机测绘任务与遥测状态">
      <Mission>
        <MapTrifold size={20} weight="duotone" aria-hidden="true" />
        <div>
          <strong>{phaseLabels[state.phase]} · {payloadInfo.name}</strong>
          <p>{payloadInfo.sensor}</p>
        </div>
        <StatusBadge
          tone={state.paused ? 'warning' : state.phase === 'summary' ? 'success' : 'info'}
        >
          {state.paused ? '已暂停' : phaseShort[state.phase]}
        </StatusBadge>
      </Mission>

      <Telemetry aria-label="测绘关键遥测">
        <TelemetryItem $accent={state.rtkStatus === 'FIX'}>
          <output>
            {state.rtkStatus} · {state.satellites}星
          </output>
          <span>RTK 差分状态</span>
        </TelemetryItem>
        <TelemetryItem>
          <output>{(summary.coverageRatio * 100).toFixed(1)}%</output>
          <span>测区覆盖</span>
        </TelemetryItem>
        <TelemetryItem>
          <output>{summary.gsdCm.toFixed(2)} cm</output>
          <span>地面分辨率 GSD</span>
        </TelemetryItem>
        <TelemetryItem>
          <output>
            {summary.lockedGcps}/{summary.totalGcps}
          </output>
          <span>GCP 像控锁定</span>
        </TelemetryItem>
        <TelemetryItem $hideMobile>
          <output>
            {state.params.payload === 'lidar'
              ? `${(state.pointCount / 1000).toFixed(1)}k`
              : `${state.captureCount} 张`}
          </output>
          <span>{state.params.payload === 'lidar' ? '仿真采样点' : '有效航片'}</span>
        </TelemetryItem>
        <TelemetryItem>
          <output>{state.drone.y.toFixed(1)} m</output>
          <span>航高 / 电量 {state.battery.toFixed(0)}%</span>
        </TelemetryItem>
      </Telemetry>

      <Actions>
        <Button variant="ghost" onClick={onOpenCurrent} title="查看当前阶段主操作">
          {state.workingMode === 'auto' ? <Robot size={15} /> : <Hand size={15} />}
          <span>{actionLabel}</span>
        </Button>
        <Button variant="ghost" aria-label="打开测绘 SOP" title="打开测绘 SOP" onClick={onOpenSop}>
          <ClipboardText size={17} />
          <span>SOP</span>
        </Button>
        <Button variant="ghost" aria-label="打开采集数据" title="打开采集数据" onClick={onOpenRecords}>
          <ChartLine size={17} />
          <span>数据</span>
        </Button>
        <Button variant="ghost" aria-label="退出测绘场景" title="退出测绘场景" onClick={onExit}>
          <X size={17} />
          <span>退出</span>
        </Button>
      </Actions>

      <Progress aria-hidden="true">
        <span style={{ width: `${computeBarProgress(state, summary, route)}%` }} />
      </Progress>
    </Surface>
  );
}
