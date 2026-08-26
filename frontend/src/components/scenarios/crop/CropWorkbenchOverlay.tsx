import { type ReactNode } from 'react';
import styled from '@emotion/styled';
import { CheckCircle, ClipboardText, X } from '@phosphor-icons/react';
import { Button, Inline, Metric, Panel, Stack, StatusBadge } from '@/components/ui/primitives';
import { CropMinimap } from './CropMinimap';
import { BriefingPanel } from './BriefingPanel';
import { PreflightPanel } from './PreflightPanel';
import { SummaryPanel } from './SummaryPanel';
import type { CropSummary } from './metrics';
import { SPEED_LEVELS, TANK_CAPACITY_LITERS, flowLitersPerMinute } from './params';
import type { CropRoute } from './route';
import type { CropState } from './state';
import type { CropParams } from './params';

export type CropDrawerView = 'sop' | 'records';
export type CropOverlayView = 'briefing' | 'preflight' | 'summary';

const Backdrop = styled.button`
  position: fixed;
  inset: ${({ theme }) => theme.sizes.trainingTopbar} 0 0;
  z-index: ${({ theme }) => theme.zIndex.drawerBackdrop};
  border: 0;
  background: ${({ theme }) => theme.colors.overlay};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    inset: 0;
  }
`;

const Surface = styled.aside<{ $drawer: boolean }>`
  position: fixed;
  z-index: ${({ theme }) => theme.zIndex.drawer};
  top: ${({ theme }) => theme.sizes.trainingTopbar};
  right: 0;
  bottom: 0;
  display: flex;
  width: min(${({ $drawer }) => ($drawer ? '460px' : '620px')}, calc(100vw - 24px));
  flex-direction: column;
  overflow: hidden;
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  box-shadow: ${({ theme }) => theme.shadows.overlay};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    top: auto;
    right: 0;
    bottom: 0;
    width: 100%;
    max-height: min(760px, calc(100dvh - 76px));
    border-radius: ${({ theme }) => theme.radii.lg} ${({ theme }) => theme.radii.lg} 0 0;
  }
`;

const Header = styled.div`
  display: flex;
  min-height: 62px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  h2 {
    margin: 0;
    font-size: 17px;
  }

  p {
    margin: 4px 0 0;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 12px;
  }
`;

const Body = styled.div`
  min-height: 0;
  flex: 1;
  overflow: auto;
  padding: 16px;
`;

const StageList = styled.ol`
  display: grid;
  gap: 5px;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const Stage = styled.li<{ $active: boolean; $done: boolean }>`
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) auto;
  align-items: center;
  gap: 9px;
  min-height: 44px;
  padding: 7px 9px;
  border: 1px solid ${({ theme, $active }) => ($active ? theme.colors.accent : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, $active }) =>
    $active ? theme.colors.accentSubtle : theme.colors.surfaceRaised};

  > span:first-child {
    display: grid;
    width: 22px;
    height: 22px;
    place-items: center;
    border-radius: 50%;
    background: ${({ theme, $done }) =>
      $done ? theme.colors.successSubtle : theme.colors.surfaceSubtle};
    color: ${({ theme, $done }) => ($done ? theme.colors.success : theme.colors.textMuted)};
    font-size: 11px;
    font-weight: 800;
  }

  strong {
    font-size: 12px;
  }
  small {
    display: block;
    margin-top: 2px;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 11px;
  }
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;

  @media (max-width: 520px) {
    grid-template-columns: 1fr;
  }
`;

const LogList = styled.ol`
  display: grid;
  gap: 6px;
  margin: 0;
  padding-left: 20px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
  line-height: 1.5;
`;

const phases: Array<{ key: CropState['phase']; label: string; detail: string }> = [
  { key: 'briefing', label: '参数规划', detail: '喷幅、重叠、流量、速度和高度' },
  { key: 'preflight', label: '起飞前检查', detail: '设备、药液、定位、航线与作业区' },
  { key: 'takeoff', label: '起飞爬升', detail: '自动爬升至设定作业高度' },
  { key: 'working', label: '田间作业', detail: '自动航线或手动控制喷洒' },
  { key: 'returning', label: '返航', detail: '低药量/低电量或结束后返航' },
  { key: 'refilling', label: '地头加药', detail: '补充药液后从断点续喷' },
  { key: 'landing', label: '降落', detail: '返航点安全降落' },
  { key: 'summary', label: '作业总结', detail: '覆盖、剂量质量与复训建议' },
];

const phaseOrder = phases.map((item) => item.key);

function OverlayFrame({
  title,
  subtitle,
  children,
  onClose,
  drawer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  onClose: () => void;
  drawer: boolean;
}) {
  return (
    <>
      <Backdrop type="button" aria-label="关闭植保工作台面板" onClick={onClose} />
      <Surface $drawer={drawer} role="dialog" aria-modal="true" aria-label={title}>
        <Header>
          <div>
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </div>
          <Button variant="ghost" aria-label={`关闭${title}`} onClick={onClose}>
            <X size={19} />
          </Button>
        </Header>
        <Body>{children}</Body>
      </Surface>
    </>
  );
}

export function CropWorkbenchOverlay({
  drawerView,
  overlayView,
  state,
  summary,
  route,
  doseGrid,
  logs,
  params,
  onClose,
  onOpenOverlay,
  onConfirmParameters,
  onCompletePreflight,
  onReset,
  onExit,
}: {
  drawerView: CropDrawerView | null;
  overlayView: CropOverlayView | null;
  state: CropState;
  summary: CropSummary;
  route: CropRoute;
  doseGrid: Float32Array;
  logs: string[];
  params: CropParams;
  onClose: () => void;
  onOpenOverlay: (view: CropOverlayView) => void;
  onConfirmParameters: (params: CropParams) => void;
  onCompletePreflight: () => void;
  onReset: () => void;
  onExit: () => void;
}) {
  if (overlayView === 'briefing') {
    return (
      <OverlayFrame
        title="任务参数规划"
        subtitle="确认作业参数后进入起飞前检查"
        onClose={onClose}
        drawer={false}
      >
        <BriefingPanel params={params} onConfirm={onConfirmParameters} />
      </OverlayFrame>
    );
  }
  if (overlayView === 'preflight') {
    return (
      <OverlayFrame
        title="起飞前检查"
        subtitle="逐项确认安全条件，未完成时禁止解锁起飞"
        onClose={onClose}
        drawer={false}
      >
        <PreflightPanel onComplete={onCompletePreflight} />
      </OverlayFrame>
    );
  }
  if (overlayView === 'summary') {
    return (
      <OverlayFrame
        title="本次作业结果"
        subtitle="本次结果仅用于当前页面的教学复盘"
        onClose={onClose}
        drawer={false}
      >
        <SummaryPanel state={state} summary={summary} onReset={onReset} onExit={onExit} />
      </OverlayFrame>
    );
  }
  if (!drawerView) return null;

  if (drawerView === 'sop') {
    const current = phaseOrder.indexOf(state.phase);
    return (
      <OverlayFrame title="植保 SOP" subtitle="标准作业阶段与当前安全状态" onClose={onClose} drawer>
        <Stack gap={4}>
          <Panel surface="subtle" style={{ padding: 14 }}>
            <Inline gap={2}>
              <ClipboardText size={20} />
              <div>
                <strong>当前阶段：{phases[current]?.label ?? '作业总结'}</strong>
                <p style={{ margin: '5px 0 0', color: '#5e7180', fontSize: 12 }}>
                  {state.returnPurpose === 'refill'
                    ? `低药量返航，断点位于第 ${(state.resumePoint?.waypointIndex ?? 0) + 1} 个航点。`
                    : state.returnPurpose === 'land'
                      ? '已请求结束作业，正在返航降落。'
                      : state.phase === 'refilling'
                        ? `地头加药剩余 ${Math.ceil(state.refillSecondsRemaining)} 秒。`
                        : '按照标准顺序完成当前操作。'}
                </p>
              </div>
            </Inline>
          </Panel>
          <StageList aria-label="植保标准作业阶段">
            {phases.map((item, index) => {
              const done = index < current || (state.phase === 'summary' && item.key !== 'summary');
              const active = item.key === state.phase;
              return (
                <Stage key={item.key} $active={active} $done={done}>
                  <span>{done ? <CheckCircle size={15} /> : index + 1}</span>
                  <div>
                    <strong>{item.label}</strong>
                    <small>{item.detail}</small>
                  </div>
                  {active ? <StatusBadge tone="info">当前</StatusBadge> : null}
                </Stage>
              );
            })}
          </StageList>
          {state.phase === 'briefing' ? (
            <Button onClick={() => onOpenOverlay('briefing')}>打开参数规划</Button>
          ) : null}
          {state.phase === 'preflight' ? (
            <Button onClick={() => onOpenOverlay('preflight')}>继续起飞前检查</Button>
          ) : null}
          {state.phase === 'summary' ? (
            <Button onClick={() => onOpenOverlay('summary')}>打开作业总结</Button>
          ) : null}
        </Stack>
      </OverlayFrame>
    );
  }

  const speed = Math.hypot(state.drone.velocity.x, state.drone.velocity.z);
  return (
    <OverlayFrame
      title="作业数据与记录"
      subtitle="实时质量、资源状态、二维态势与操作日志"
      onClose={onClose}
      drawer
    >
      <Stack gap={4}>
        <CropMinimap state={state} doseGrid={doseGrid} route={route} />
        <Grid aria-label="植保作业数据">
          <Metric>
            <strong>{(summary.coverageRatio * 100).toFixed(1)}%</strong>
            <span>达标覆盖率</span>
          </Metric>
          <Metric>
            <strong>{summary.treatedSquareMeters.toFixed(0)} m²</strong>
            <span>已达标面积</span>
          </Metric>
          <Metric>
            <strong>
              {state.tankLiters.toFixed(2)} / {TANK_CAPACITY_LITERS.toFixed(1)} L
            </strong>
            <span>余药 / 药箱</span>
          </Metric>
          <Metric>
            <strong>{state.battery.toFixed(1)}%</strong>
            <span>电池电量</span>
          </Metric>
          <Metric>
            <strong>{summary.actualLitersPerAcre.toFixed(2)} L/亩</strong>
            <span>实时亩用量</span>
          </Metric>
          <Metric>
            <strong>{speed.toFixed(1)} m/s</strong>
            <span>当前地速</span>
          </Metric>
          <Metric>
            <strong>{(summary.coefficientOfVariation * 100).toFixed(1)}%</strong>
            <span>剂量 CV</span>
          </Metric>
          <Metric>
            <strong>{summary.refillCount} 次</strong>
            <span>中途加药</span>
          </Metric>
        </Grid>
        <Panel surface="subtle" style={{ padding: 14 }}>
          <strong>当前参数</strong>
          <p style={{ margin: '8px 0 0', color: '#5e7180', fontSize: 12, lineHeight: 1.7 }}>
            喷幅 {params.swath.toFixed(1)} m · 航带间距 {route.spacing.toFixed(2)} m · 流量{' '}
            {flowLitersPerMinute(params).toFixed(2)} L/min · 航速{' '}
            {SPEED_LEVELS[params.speedLevel].metersPerSecond.toFixed(1)} m/s · 高度{' '}
            {params.altitude.toFixed(1)} m
          </p>
        </Panel>
        <div>
          <strong>最近操作</strong>
          {logs.length ? (
            <LogList style={{ marginTop: 9 }}>
              {logs.map((log, index) => (
                <li key={`${log}-${index}`}>{log}</li>
              ))}
            </LogList>
          ) : (
            <p style={{ color: '#5e7180', fontSize: 12 }}>暂无操作记录</p>
          )}
        </div>
      </Stack>
    </OverlayFrame>
  );
}
