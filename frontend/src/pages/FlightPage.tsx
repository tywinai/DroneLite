import { useEffect, useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  EmptyState,
  ErrorState,
  Inline,
  LoadingState,
  Metric,
  Progress,
  Stack,
  StatusBadge,
} from '@/components/ui/primitives';
import {
  FeedbackBanner,
  PageHeader,
  WorkPanel,
  WorkspaceLayout,
} from '@/components/workbench';
import { fetchModuleSnapshot } from '@/services/api';

type FlightMode = 'idle' | 'armed' | 'flying';
type ManualCheckKey = 'propellers' | 'mode' | 'sensors' | 'controls';

interface Telemetry {
  battery: number;
  altitude: number;
  throttle: number;
  yaw: number;
  pitch: number;
  roll: number;
}

const defaultTelemetry: Telemetry = {
  battery: 92,
  altitude: 0,
  throttle: 0,
  yaw: 0,
  pitch: 0,
  roll: 0,
};

const initialChecks: Record<ManualCheckKey, boolean> = {
  propellers: false,
  mode: false,
  sensors: false,
  controls: false,
};

const Page = styled(Stack)`
  gap: ${({ theme }) => theme.spacing[5]};
`;

const PanelHeading = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  margin-bottom: ${({ theme }) => theme.spacing[4]};

  h2,
  h3 {
    margin: 0;
    font-size: 17px;
  }

  p {
    margin: ${({ theme }) => theme.spacing[1]} 0 0;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 13px;
    line-height: 1.6;
  }
`;

const Viewport = styled.div`
  position: relative;
  min-height: 430px;
  overflow: hidden;
  border: 1px solid rgba(225, 236, 243, 0.16);
  border-radius: ${({ theme }) => theme.radii.md};
  background:
    linear-gradient(180deg, #153149 0%, #315973 58%, #607b63 58%, #718b70 100%);

  &::after {
    position: absolute;
    right: 0;
    bottom: 18%;
    left: 0;
    height: 2px;
    background: rgba(236, 244, 248, 0.5);
    content: '';
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: 340px;
  }
`;

const HorizonLabel = styled.div`
  position: absolute;
  top: ${({ theme }) => theme.spacing[3]};
  left: ${({ theme }) => theme.spacing[3]};
  color: ${({ theme }) => theme.colors.textInverse};
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 12px;
`;

const Drone = styled.div<{
  altitude: number;
  armed: boolean;
  pitch: number;
  roll: number;
}>`
  position: absolute;
  bottom: ${({ altitude }) => `${54 + altitude * 16}px`};
  left: 50%;
  width: 180px;
  height: 180px;
  opacity: ${({ armed }) => (armed ? 1 : 0.68)};
  transform: translateX(-50%) rotate(${({ roll }) => roll * 0.45}deg)
    skewX(${({ pitch }) => pitch * 0.12}deg);
  transition:
    bottom ${({ theme }) => theme.transitions.normal},
    opacity ${({ theme }) => theme.transitions.normal},
    transform ${({ theme }) => theme.transitions.normal};
`;

const DroneArm = styled.div<{ rotate: number }>`
  position: absolute;
  top: 50%;
  left: 50%;
  width: 150px;
  height: 9px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: #e2ebf0;
  transform: translate(-50%, -50%) rotate(${({ rotate }) => rotate}deg);
`;

const Rotor = styled.div<{ top: string; left: string }>`
  position: absolute;
  top: ${({ top }) => top};
  left: ${({ left }) => left};
  z-index: 2;
  width: 44px;
  height: 44px;
  border: 3px solid rgba(239, 246, 249, 0.88);
  border-radius: 50%;
  transform: translate(-50%, -50%);
`;

const DroneCore = styled.div<{ yaw: number }>`
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 3;
  width: 54px;
  height: 54px;
  display: grid;
  place-items: center;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: #a8bfce;
  color: #102333;
  font-size: 17px;
  font-weight: 800;
  transform: translate(-50%, -50%) rotate(${({ yaw }) => yaw}deg);
  transition: transform ${({ theme }) => theme.transitions.normal};
`;

const MetricGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[3]};

  > div {
    border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

const Checklist = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
`;

const CheckItem = styled.label<{ blocked?: boolean }>`
  min-height: 52px;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[3]};
  border: 1px solid
    ${({ theme, blocked }) => (blocked ? theme.colors.danger : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, blocked }) =>
    blocked ? theme.colors.dangerSubtle : theme.colors.surface};

  input {
    width: 18px;
    height: 18px;
    margin: 0;
    accent-color: ${({ theme }) => theme.colors.accent};
  }
`;

const SliderWrap = styled.label`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  color: ${({ theme }) => theme.colors.text};
  font-size: 14px;

  span {
    display: flex;
    justify-content: space-between;
    gap: ${({ theme }) => theme.spacing[3]};
  }

  output {
    font-family: ${({ theme }) => theme.typography.mono};
    font-weight: 700;
  }
`;

const Range = styled.input`
  width: 100%;
  min-height: 32px;
  accent-color: ${({ theme }) => theme.colors.accent};

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

const LogList = styled.ol`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  margin: 0;
  padding-left: 22px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;
  line-height: 1.6;
`;

const manualCheckLabels: Array<{ key: ManualCheckKey; label: string }> = [
  { key: 'propellers', label: '桨叶安装牢固，起飞区域内无人员和杂物' },
  { key: 'mode', label: '飞行模式已切换为定点/姿态稳定模式' },
  { key: 'sensors', label: '定位、姿态和指南针状态正常' },
  { key: 'controls', label: '油门最低，偏航、俯仰和横滚回中' },
];

function readTelemetry(value: unknown): Telemetry | null {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const telemetry = value as Partial<Telemetry>;
  const keys: Array<keyof Telemetry> = [
    'battery',
    'altitude',
    'throttle',
    'yaw',
    'pitch',
    'roll',
  ];
  if (!keys.every((key) => typeof telemetry[key] === 'number')) {
    return null;
  }

  return telemetry as Telemetry;
}

function modeLabel(mode: FlightMode): string {
  if (mode === 'armed') {
    return '已解锁';
  }
  if (mode === 'flying') {
    return '飞行中';
  }
  return '地面待机';
}

export default function FlightPage() {
  const { data, error, isError, isFetching, isLoading, refetch } = useQuery({
    queryKey: ['module', 'flight'],
    queryFn: () => fetchModuleSnapshot('flight'),
  });
  const telemetry = useMemo(() => readTelemetry(data?.content.telemetry), [data]);
  const [mode, setMode] = useState<FlightMode>('idle');
  const [throttle, setThrottle] = useState(defaultTelemetry.throttle);
  const [yaw, setYaw] = useState(defaultTelemetry.yaw);
  const [pitch, setPitch] = useState(defaultTelemetry.pitch);
  const [roll, setRoll] = useState(defaultTelemetry.roll);
  const [altitude, setAltitude] = useState(defaultTelemetry.altitude);
  const [battery, setBattery] = useState(defaultTelemetry.battery);
  const [checks, setChecks] = useState(initialChecks);
  const [logs, setLogs] = useState<string[]>(['系统初始化完成，等待起飞前检查。']);

  useEffect(() => {
    if (!telemetry) {
      return;
    }

    setThrottle(telemetry.throttle);
    setYaw(telemetry.yaw);
    setPitch(telemetry.pitch);
    setRoll(telemetry.roll);
    setAltitude(telemetry.altitude);
    setBattery(telemetry.battery);
  }, [telemetry]);

  useEffect(() => {
    if (mode !== 'flying') {
      return;
    }

    const timer = window.setInterval(() => {
      setAltitude((current) => Math.max(0, Math.min(12, current + (throttle - 50) / 60)));
      setBattery((current) => Math.max(0, current - 0.4));
    }, 400);

    return () => window.clearInterval(timer);
  }, [mode, throttle]);

  useEffect(() => {
    if (mode !== 'flying' || battery > 15) {
      return;
    }

    setMode('armed');
    setAltitude(0);
    setThrottle(0);
    setLogs((current) => ['电量达到临界值，系统已执行保护降落。', ...current].slice(0, 6));
  }, [battery, mode]);

  const controlsNeutral = throttle <= 5;
  const completedChecks =
    Object.entries(checks).filter(([key, value]) => value && (key !== 'controls' || controlsNeutral)).length +
    (battery >= 30 ? 1 : 0);
  const preflightReady = completedChecks === manualCheckLabels.length + 1 && controlsNeutral;
  const lowBattery = battery < 30;
  const criticalBattery = battery <= 15;
  const controlsEnabled = mode !== 'idle';
  const verticalSpeed = mode === 'flying' ? (throttle - 50) / 15 : 0;

  const arm = () => {
    if (!preflightReady || lowBattery || mode !== 'idle') {
      return;
    }
    setMode('armed');
    setLogs((current) => ['起飞前检查通过，电机已解锁。', ...current].slice(0, 6));
  };

  const takeoff = () => {
    if (mode !== 'armed' || lowBattery) {
      return;
    }
    setMode('flying');
    setThrottle((current) => Math.max(current, 58));
    setLogs((current) => ['已进入飞行状态，开始悬停训练。', ...current].slice(0, 6));
  };

  const land = () => {
    if (mode !== 'flying') {
      return;
    }
    setMode('armed');
    setAltitude(0);
    setThrottle(0);
    setLogs((current) => ['已执行降落，机体回到地面。', ...current].slice(0, 6));
  };

  const reset = () => {
    const next = telemetry ?? defaultTelemetry;
    setMode('idle');
    setThrottle(next.throttle);
    setYaw(next.yaw);
    setPitch(next.pitch);
    setRoll(next.roll);
    setAltitude(next.altitude);
    setBattery(next.battery);
    setChecks(initialChecks);
    setLogs(['仿真已复位，请重新完成起飞前检查。']);
  };

  return (
    <Page>
      <PageHeader
        title="飞行仿真：完成起飞前检查与悬停训练"
        description="依次完成安全检查、解锁、起飞、姿态控制和降落。任何阻断项未通过时，系统不会允许解锁。"
        status={
          <StatusBadge
            tone={
              isFetching && data
                ? 'info'
                : criticalBattery
                  ? 'danger'
                  : mode === 'flying'
                    ? 'success'
                    : mode === 'armed'
                      ? 'warning'
                      : 'neutral'
            }
          >
            {isFetching && data ? '正在同步' : modeLabel(mode)}
          </StatusBadge>
        }
      />

      {isLoading ? <LoadingState label="正在加载飞行仿真模块" /> : null}
      {isError ? (
        <ErrorState
          description={error instanceof Error ? error.message : '无法读取飞行仿真数据。'}
          onRetry={() => void refetch()}
        />
      ) : null}
      {!isLoading && !isError && !telemetry ? (
        <EmptyState
          title="暂无飞行场景数据"
          description="当前训练场景缺少遥测初始值，请稍后重新加载。"
        />
      ) : null}

      {!isLoading && !isError && telemetry ? (
        <>
          {lowBattery ? (
            <FeedbackBanner tone={criticalBattery ? 'danger' : 'warning'} title="电量不足">
              {criticalBattery
                ? '电池已达到保护阈值，禁止继续起飞；飞行中会自动执行保护降落。'
                : '当前电量低于 30%，无法解锁或起飞。请更换电池后重新检查。'}
            </FeedbackBanner>
          ) : null}

          <WorkspaceLayout asideWidth="360px">
            <Stack gap={4}>
              <WorkPanel surface="inverse">
                <PanelHeading>
                  <div>
                    <h2>飞行视窗</h2>
                    <p>姿态与高度会随控制输入变化，机头箭头显示当前偏航方向。</p>
                  </div>
                  <StatusBadge tone={mode === 'flying' ? 'success' : mode === 'armed' ? 'warning' : 'neutral'}>
                    {modeLabel(mode)}
                  </StatusBadge>
                </PanelHeading>
                <Viewport aria-label="Quad X 飞行姿态视窗">
                  <HorizonLabel>ALT {altitude.toFixed(1)} m</HorizonLabel>
                  <Drone
                    altitude={altitude}
                    armed={mode !== 'idle'}
                    pitch={pitch}
                    roll={roll}
                  >
                    <DroneArm rotate={45} />
                    <DroneArm rotate={-45} />
                    <Rotor top="18%" left="82%" />
                    <Rotor top="82%" left="18%" />
                    <Rotor top="18%" left="18%" />
                    <Rotor top="82%" left="82%" />
                    <DroneCore yaw={yaw}>↑</DroneCore>
                  </Drone>
                </Viewport>
                <Inline wrap style={{ marginTop: 16 }}>
                  <Button type="button" disabled={mode !== 'idle' || !preflightReady || lowBattery} onClick={arm}>
                    解锁电机
                  </Button>
                  <Button type="button" disabled={mode !== 'armed' || lowBattery} onClick={takeoff}>
                    起飞
                  </Button>
                  <Button type="button" variant="secondary" disabled={mode !== 'flying'} onClick={land}>
                    降落
                  </Button>
                  <Button type="button" variant="secondary" onClick={reset}>
                    重置训练
                  </Button>
                </Inline>
                <div style={{ marginTop: 16 }}>
                  <Progress label="电量余量" value={Math.round(battery)} />
                </div>
              </WorkPanel>

              <WorkPanel>
                <PanelHeading>
                  <div>
                    <h2>遥测数据</h2>
                    <p>地面待机时垂直速度保持为 0，避免将控制输入误当成实际运动。</p>
                  </div>
                </PanelHeading>
                <MetricGrid aria-live="polite">
                  <Metric><strong>{throttle}%</strong><span>油门</span></Metric>
                  <Metric><strong>{altitude.toFixed(1)} m</strong><span>高度</span></Metric>
                  <Metric><strong>{verticalSpeed.toFixed(1)} m/s</strong><span>垂直速度</span></Metric>
                  <Metric><strong>{yaw}°</strong><span>偏航</span></Metric>
                  <Metric><strong>{pitch}°</strong><span>俯仰</span></Metric>
                  <Metric><strong>{roll}°</strong><span>横滚</span></Metric>
                </MetricGrid>
              </WorkPanel>
            </Stack>

            <Stack gap={4}>
              <WorkPanel>
                <PanelHeading>
                  <div>
                    <h3>起飞前检查</h3>
                    <p>完成全部 5 项后才能解锁。电池项由遥测自动判断。</p>
                  </div>
                  <StatusBadge tone={preflightReady ? 'success' : lowBattery ? 'danger' : 'warning'}>
                    {completedChecks}/5
                  </StatusBadge>
                </PanelHeading>
                <Checklist>
                  <CheckItem blocked={lowBattery}>
                    <input type="checkbox" checked={!lowBattery} disabled readOnly />
                    <span>电池电量不低于 30%（当前 {battery.toFixed(0)}%）</span>
                  </CheckItem>
                  {manualCheckLabels.map((item) => (
                    <CheckItem key={item.key}>
                      <input
                        type="checkbox"
                        checked={checks[item.key]}
                        disabled={mode !== 'idle'}
                        onChange={(event) => {
                          if (item.key === 'controls' && event.target.checked) {
                            setThrottle(0);
                          }
                          setChecks((current) => ({ ...current, [item.key]: event.target.checked }));
                        }}
                      />
                      <span>{item.label}</span>
                    </CheckItem>
                  ))}
                </Checklist>
              </WorkPanel>

              <WorkPanel>
                <PanelHeading>
                  <div>
                    <h3>控制输入</h3>
                    <p>解锁后开放控制；滑杆同时显示范围与当前值。</p>
                  </div>
                </PanelHeading>
                <Stack gap={4}>
                  <SliderWrap>
                    <span><span>油门（0–100%）</span><output>{throttle}%</output></span>
                    <Range aria-label="油门" type="range" min="0" max="100" value={throttle} disabled={!controlsEnabled} onChange={(event) => setThrottle(Number(event.target.value))} />
                  </SliderWrap>
                  <SliderWrap>
                    <span><span>偏航（-45°–45°）</span><output>{yaw}°</output></span>
                    <Range aria-label="偏航" type="range" min="-45" max="45" value={yaw} disabled={!controlsEnabled} onChange={(event) => setYaw(Number(event.target.value))} />
                  </SliderWrap>
                  <SliderWrap>
                    <span><span>俯仰（-30°–30°）</span><output>{pitch}°</output></span>
                    <Range aria-label="俯仰" type="range" min="-30" max="30" value={pitch} disabled={!controlsEnabled} onChange={(event) => setPitch(Number(event.target.value))} />
                  </SliderWrap>
                  <SliderWrap>
                    <span><span>横滚（-30°–30°）</span><output>{roll}°</output></span>
                    <Range aria-label="横滚" type="range" min="-30" max="30" value={roll} disabled={!controlsEnabled} onChange={(event) => setRoll(Number(event.target.value))} />
                  </SliderWrap>
                </Stack>
              </WorkPanel>

              <WorkPanel>
                <PanelHeading>
                  <h3>最近操作</h3>
                </PanelHeading>
                <LogList aria-live="polite">
                  {logs.map((log, index) => (
                    <li key={`${log}-${index}`}>{log}</li>
                  ))}
                </LogList>
              </WorkPanel>
            </Stack>
          </WorkspaceLayout>

          {!preflightReady && !lowBattery && mode === 'idle' ? (
            <FeedbackBanner tone="info" title="下一步">
              逐项完成起飞前检查。全部通过后，“解锁电机”按钮才会启用。
            </FeedbackBanner>
          ) : null}
          {preflightReady && mode === 'idle' ? (
            <FeedbackBanner tone="success" title="检查通过">
              起飞区域和系统状态已确认，可以解锁电机并继续训练。
            </FeedbackBanner>
          ) : null}
        </>
      ) : null}
    </Page>
  );
}
