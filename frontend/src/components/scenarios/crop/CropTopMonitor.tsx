import styled from '@emotion/styled';
import { ChartLine, ClipboardText, Hand, Plant, Robot, X } from '@phosphor-icons/react';
import { Button, StatusBadge } from '@/components/ui/primitives';
import type { CropSummary } from './metrics';
import { TANK_CAPACITY_LITERS } from './params';
import type { CropRoute } from './route';
import type { CropState } from './state';

const Surface = styled.div`
  position: absolute;
  z-index: 8;
  top: 12px;
  right: 12px;
  left: 12px;
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(190px, 0.85fr) minmax(0, 1.8fr) auto;
  align-items: stretch;
  gap: 8px;
  padding: 6px 8px 10px;
  border: 1px solid rgba(222, 236, 244, 0.2);
  border-radius: 10px;
  background: rgba(8, 24, 35, 0.86);
  color: #f3f7f9;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
  backdrop-filter: blur(10px);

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
    color: rgba(243, 247, 249, 0.68);
    font-size: 10px;
  }

  svg {
    flex: none;
    color: #75d3c2;
  }
`;

const Telemetry = styled.div`
  display: grid;
  min-width: 0;
  grid-template-columns: repeat(6, minmax(55px, 1fr));
  align-items: center;

  @media (max-width: 768px) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
`;

const TelemetryItem = styled.div<{ $hideMobile?: boolean }>`
  min-width: 0;
  padding: 2px 7px;
  border-left: 1px solid rgba(222, 236, 244, 0.12);
  text-align: center;

  output {
    display: block;
    overflow: hidden;
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 12px;
    font-weight: 800;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    display: block;
    overflow: hidden;
    margin-top: 2px;
    color: rgba(243, 247, 249, 0.56);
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
    font-size: 10px;
    white-space: nowrap;
  }

  @media (max-width: 768px) {
    button {
      width: 32px;
      min-height: 32px;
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
  background: rgba(243, 247, 249, 0.14);

  span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: #70d1b9;
    transition: width 180ms ease;
  }
`;

const phaseLabels: Record<CropState['phase'], string> = {
  briefing: '任务简报',
  preflight: '起飞前检查',
  takeoff: '起飞爬升',
  working: '田间作业',
  returning: '返航中',
  refilling: '地头加药',
  landing: '降落',
  summary: '作业总结',
};

const phaseShortLabels: Record<CropState['phase'], string> = {
  briefing: '简报',
  preflight: '检查',
  takeoff: '起飞',
  working: '作业',
  returning: '返航',
  refilling: '加药',
  landing: '降落',
  summary: '总结',
};

const progressFor = (state: CropState, summary: CropSummary, route: CropRoute) => {
  if (state.phase === 'briefing') return 0;
  if (state.phase === 'preflight') return 8;
  if (state.phase === 'takeoff')
    return Math.min(20, 8 + (state.altitude / state.params.altitude) * 12);
  if (state.phase === 'working' || state.phase === 'returning' || state.phase === 'refilling') {
    return Math.min(92, 20 + summary.coverageRatio * 72);
  }
  return route.passCount > 0 ? 100 : 0;
};

export function CropTopMonitor({
  state,
  summary,
  route,
  onOpenSop,
  onOpenRecords,
  onOpenCurrent,
  onExit,
}: {
  state: CropState;
  summary: CropSummary;
  route: CropRoute;
  onOpenSop: () => void;
  onOpenRecords: () => void;
  onOpenCurrent: () => void;
  onExit: () => void;
}) {
  const speed = Math.hypot(state.drone.velocity.x, state.drone.velocity.z);
  const passIndex = route.waypoints[state.working.waypointIndex]?.passIndex ?? 0;
  const actionLabel =
    state.phase === 'briefing'
      ? '配置参数'
      : state.phase === 'preflight'
        ? '继续检查'
        : state.phase === 'summary'
          ? '查看总结'
          : state.phase === 'working' && state.paused
            ? '继续作业'
            : state.phase === 'working'
              ? '暂停作业'
              : state.phase === 'refilling'
                ? '加药中'
                : state.phase === 'returning'
                  ? '返航中'
                  : state.phase === 'landing'
                    ? '降落中'
                    : '起飞中';

  return (
    <Surface aria-label="植保任务与关键遥测">
      <Mission>
        <Plant size={20} weight="duotone" aria-hidden="true" />
        <div>
          <strong>{phaseLabels[state.phase]} · 植保标准作业</strong>
          <p>
            <span className="desktop-only">{actionLabel} · </span>
            {state.returnPurpose === 'refill'
              ? '低药量返航，准备断点续喷'
              : state.returnPurpose === 'land'
                ? '结束作业，返航降落'
                : state.phase === 'working'
                  ? '沿规划航带保持安全喷幅'
                  : '按标准 SOP 逐阶段完成'}
          </p>
        </div>
        <StatusBadge
          tone={state.paused ? 'warning' : state.phase === 'summary' ? 'success' : 'info'}
        >
          {state.paused ? '已暂停' : phaseShortLabels[state.phase]}
        </StatusBadge>
      </Mission>
      <Telemetry aria-label="植保关键遥测">
        <TelemetryItem>
          <output>{(summary.coverageRatio * 100).toFixed(1)}%</output>
          <span>达标覆盖</span>
        </TelemetryItem>
        <TelemetryItem>
          <output>{state.tankLiters.toFixed(2)} L</output>
          <span>余药 / {TANK_CAPACITY_LITERS.toFixed(1)} L</span>
        </TelemetryItem>
        <TelemetryItem>
          <output>{state.battery.toFixed(0)}%</output>
          <span>电量</span>
        </TelemetryItem>
        <TelemetryItem>
          <output>{state.altitude.toFixed(1)} m</output>
          <span>高度</span>
        </TelemetryItem>
        <TelemetryItem $hideMobile>
          <output>{speed.toFixed(1)} m/s</output>
          <span>地速</span>
        </TelemetryItem>
        <TelemetryItem>
          <output>
            {Math.min(route.passCount, passIndex + 1)}/{route.passCount}
          </output>
          <span>当前航带</span>
        </TelemetryItem>
      </Telemetry>
      <Actions>
        <Button variant="ghost" title="查看当前阶段主动作" onClick={onOpenCurrent}>
          {state.working.mode === 'auto' ? <Robot size={15} /> : <Hand size={15} />}
          <span>{actionLabel}</span>
        </Button>
        <Button variant="ghost" aria-label="打开植保 SOP" title="打开植保 SOP" onClick={onOpenSop}>
          <ClipboardText size={17} />
          <span>SOP</span>
        </Button>
        <Button
          variant="ghost"
          aria-label="打开作业数据"
          title="打开作业数据"
          onClick={onOpenRecords}
        >
          <ChartLine size={17} />
          <span>数据</span>
        </Button>
        <Button variant="ghost" aria-label="退出植保场景" title="退出场景" onClick={onExit}>
          <X size={17} />
          <span>退出</span>
        </Button>
      </Actions>
      <Progress aria-hidden="true">
        <span style={{ width: `${progressFor(state, summary, route)}%` }} />
      </Progress>
    </Surface>
  );
}
