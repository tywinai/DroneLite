import styled from '@emotion/styled';
import { Inline, Metric, Panel, Stack, StatusBadge } from '@/components/ui/primitives';
import type { CropSummary } from './metrics';
import { FLOW_LEVELS, SPEED_LEVELS, TANK_CAPACITY_LITERS, flowLitersPerMinute } from './params';
import type { CropRoute } from './route';
import type { CropState } from './state';

const Metrics = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px 14px;
`;

const phaseLabels: Record<CropState['phase'], string> = {
  briefing: '任务简报',
  preflight: '起飞前检查',
  takeoff: '起飞爬升',
  working: '田间作业',
  returning: '返航',
  refilling: '地头加药',
  landing: '降落',
  summary: '作业总结',
};

export function CropHud({
  state,
  summary,
  route,
}: {
  state: CropState;
  summary: CropSummary;
  route: CropRoute;
}) {
  const tankRatio = state.tankLiters / TANK_CAPACITY_LITERS;
  const speed = Math.hypot(state.drone.velocity.x, state.drone.velocity.z);
  const passIndex = route.waypoints[state.working.waypointIndex]?.passIndex ?? route.passCount - 1;
  const activePerAcre = state.sprayOn
    ? (flowLitersPerMinute(state.params) * 666.67) /
      (Math.max(0.01, speed) * state.params.swath * (1 - state.params.overlap) * 60)
    : summary.actualLitersPerAcre;
  const notice =
    state.phase === 'returning'
      ? state.returnPurpose === 'refill'
        ? '低药量触发返航，喷洒已关闭，准备地头加药。'
        : '低电量或作业结束，喷洒已关闭并返航降落。'
      : state.phase === 'refilling'
        ? `正在加药，约 ${Math.ceil(state.refillSecondsRemaining)} 秒后断点续喷。`
        : state.paused
          ? '作业已暂停；仿真、药液与电量消耗均已冻结。'
          : state.phase === 'working' && state.working.mode === 'manual'
            ? '手动作业：WASD 平移、Q/E 转向、空格切换喷洒。'
            : '自动作业：控制器按规划航线执行，并在转弯与返航时自动关喷。';

  return (
    <Panel aria-label="植保作业即时状态" style={{ padding: 18 }}>
      <Stack gap={3}>
        <Inline style={{ justifyContent: 'space-between' }} wrap>
          <strong>作业 HUD</strong>
          <Inline gap={2} wrap>
            <StatusBadge tone={state.paused ? 'warning' : 'info'}>
              {phaseLabels[state.phase]}
            </StatusBadge>
            <StatusBadge tone={state.working.mode === 'auto' ? 'success' : 'warning'}>
              {state.working.mode === 'auto' ? '自动' : '手动'}
            </StatusBadge>
            <StatusBadge tone={state.sprayOn ? 'success' : 'neutral'}>
              {state.sprayOn ? '喷洒开启' : '喷洒关闭'}
            </StatusBadge>
          </Inline>
        </Inline>
        <Metrics>
          <Metric>
            <strong>{(summary.coverageRatio * 100).toFixed(1)}%</strong>
            <span>达标覆盖率</span>
          </Metric>
          <Metric>
            <strong>{summary.treatedSquareMeters.toFixed(0)} m²</strong>
            <span>已达标面积</span>
          </Metric>
          <Metric>
            <strong>{state.tankLiters.toFixed(2)} L</strong>
            <span>余药 {(tankRatio * 100).toFixed(0)}%</span>
          </Metric>
          <Metric>
            <strong>{state.battery.toFixed(1)}%</strong>
            <span>电池电量</span>
          </Metric>
          <Metric>
            <strong>{state.altitude.toFixed(1)} m</strong>
            <span>实际高度</span>
          </Metric>
          <Metric>
            <strong>{speed.toFixed(1)} m/s</strong>
            <span>
              地速（规划 {SPEED_LEVELS[state.params.speedLevel].metersPerSecond.toFixed(1)}）
            </span>
          </Metric>
          <Metric>
            <strong>
              {Math.min(route.passCount, passIndex + 1)}/{route.passCount}
            </strong>
            <span>当前航带</span>
          </Metric>
          <Metric>
            <strong>{activePerAcre.toFixed(2)} L/亩</strong>
            <span>实时亩用量 · {FLOW_LEVELS[state.params.flowLevel].label}流量</span>
          </Metric>
        </Metrics>
        <p role="status" style={{ margin: 0, color: '#5e7180', lineHeight: 1.55 }}>
          {notice}
        </p>
      </Stack>
    </Panel>
  );
}
