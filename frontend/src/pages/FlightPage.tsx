import React, { useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import {
  Badge,
  Button,
  ButtonRow,
  Hero,
  HeroEyebrow,
  HeroText,
  HeroTitle,
  LayoutGrid,
  PageShell,
  Panel,
  PanelHeader,
  PanelText,
  PanelTitle,
  ProgressBar,
  ProgressFill,
  SoftCard,
  StatCard,
  StatGrid,
  StatLabel,
  StatValue,
} from '@/components/sim/Workbench';
import { fetchModuleSnapshot } from '@/services/api';

const Viewport = styled.div`
  min-height: 430px;
  border-radius: 28px;
  background:
    radial-gradient(circle at 50% 20%, rgba(255, 231, 181, 0.16), transparent 20%),
    linear-gradient(180deg, #0f2234 0%, #18334c 45%, #567763 45%, #6a8d72 100%);
  border: 1px solid rgba(135, 164, 191, 0.16);
  position: relative;
  overflow: hidden;
`;

const Drone = styled.div<{ altitude: number; armed: boolean }>`
  position: absolute;
  left: 50%;
  bottom: ${({ altitude }) => `${52 + altitude * 16}px`};
  transform: translateX(-50%);
  width: 160px;
  height: 60px;
  transition: bottom 180ms ease;
  opacity: ${({ armed }) => (armed ? 1 : 0.72)};
`;

const Rotor = styled.div<{ left: string }>`
  position: absolute;
  top: 0;
  left: ${({ left }) => left};
  width: 42px;
  height: 42px;
  border-radius: 50%;
  border: 2px solid rgba(235, 243, 248, 0.85);
`;

const Body = styled.div`
  position: absolute;
  top: 18px;
  left: 34px;
  width: 92px;
  height: 24px;
  border-radius: 999px;
  background: linear-gradient(90deg, #e5edf3, #97b4cb);
`;

const TelemetryGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
`;

const SliderWrap = styled.label`
  display: grid;
  gap: 8px;
  font-size: 14px;
  color: #18324c;
`;

const Range = styled.input`
  width: 100%;
`;

type FlightMode = 'idle' | 'armed' | 'flying';

const FlightPage: React.FC = () => {
  const { data } = useQuery({
    queryKey: ['module', 'flight'],
    queryFn: () => fetchModuleSnapshot('flight'),
  });
  const telemetry = (data?.content.telemetry as {
    battery: number;
    altitude: number;
    throttle: number;
    yaw: number;
    pitch: number;
    roll: number;
  } | undefined);
  const [mode, setMode] = useState<FlightMode>('idle');
  const [throttle, setThrottle] = useState(telemetry?.throttle ?? 36);
  const [yaw, setYaw] = useState(telemetry?.yaw ?? 0);
  const [pitch, setPitch] = useState(telemetry?.pitch ?? 0);
  const [roll, setRoll] = useState(telemetry?.roll ?? 0);
  const [altitude, setAltitude] = useState(telemetry?.altitude ?? 0);
  const [battery, setBattery] = useState(telemetry?.battery ?? 92);
  const [logs, setLogs] = useState<string[]>(['系统初始化完成，等待解锁。']);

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

  const arm = () => {
    setMode('armed');
    setLogs((prev) => ['电机已解锁，允许起飞。', ...prev].slice(0, 6));
  };

  const takeoff = () => {
    setMode('flying');
    setThrottle((current) => Math.max(current, 58));
    setLogs((prev) => ['已进入飞行状态，开始悬停训练。', ...prev].slice(0, 6));
  };

  const land = () => {
    setMode('armed');
    setAltitude(0);
    setThrottle(36);
    setLogs((prev) => ['已执行降落，机体回到地面。', ...prev].slice(0, 6));
  };

  const reset = () => {
    setMode('idle');
    setThrottle(36);
    setYaw(0);
    setPitch(0);
    setRoll(0);
    setAltitude(0);
    setBattery(92);
    setLogs(['仿真已复位，等待下一次训练。']);
  };

  return (
    <PageShell>
      <Hero>
        <HeroEyebrow>Flight Practice</HeroEyebrow>
        <HeroTitle>把飞行页做成能练姿态的工作台</HeroTitle>
        <HeroText>
          飞行页已经不再是单纯状态占位。现在可以解锁、起飞、降落，并通过油门、偏航、俯仰和横滚滑杆观察
          遥测变化，为后续接入三维飞行器和任务脚本打基础。
        </HeroText>
        <StatGrid>
          <StatCard>
            <StatLabel>飞行状态</StatLabel>
            <StatValue>{mode === 'idle' ? '待机' : mode === 'armed' ? '已解锁' : '飞行中'}</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>高度</StatLabel>
            <StatValue>{altitude.toFixed(1)} m</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>电池</StatLabel>
            <StatValue>{battery.toFixed(0)}%</StatValue>
          </StatCard>
        </StatGrid>
      </Hero>

      <LayoutGrid>
        <Panel tone="dark">
          <PanelHeader>
            <div>
              <PanelTitle>飞行视窗</PanelTitle>
              <PanelText>简化视图先解决状态和遥测闭环，后续再换成真实 3D 场景。</PanelText>
            </div>
            <Badge tone={mode === 'flying' ? 'green' : mode === 'armed' ? 'amber' : 'slate'}>
              {mode === 'flying' ? '悬停训练' : mode === 'armed' ? '待起飞' : '地面待机'}
            </Badge>
          </PanelHeader>
          <Viewport>
            <Drone altitude={altitude} armed={mode !== 'idle'}>
              <Rotor left="0" />
              <Rotor left="118px" />
              <Body />
            </Drone>
          </Viewport>
          <ButtonRow style={{ marginTop: 16 }}>
            <Button onClick={arm} disabled={mode !== 'idle'}>
              解锁电机
            </Button>
            <Button onClick={takeoff} disabled={mode !== 'armed'}>
              起飞
            </Button>
            <Button variant="secondary" onClick={land} disabled={mode !== 'flying'}>
              降落
            </Button>
            <Button variant="secondary" onClick={reset}>
              重置
            </Button>
          </ButtonRow>
          <div style={{ marginTop: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, color: '#d4e0e8' }}>
              <span>电量余量</span>
              <span>{battery.toFixed(0)}%</span>
            </div>
            <ProgressBar>
              <ProgressFill value={battery} tone={battery > 35 ? 'green' : 'red'} />
            </ProgressBar>
          </div>
        </Panel>

        <div style={{ display: 'grid', gap: 20 }}>
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>遥测数据</PanelTitle>
                <PanelText>参数变化与控制输入同步，方便教学讲解姿态与动力关系。</PanelText>
              </div>
            </PanelHeader>
            <TelemetryGrid>
              {[
                ['油门', `${throttle}%`],
                ['偏航', `${yaw}°`],
                ['俯仰', `${pitch}°`],
                ['横滚', `${roll}°`],
                ['垂直速度', `${((throttle - 50) / 15).toFixed(1)} m/s`],
                ['航向', `${(180 + yaw).toFixed(0)}°`],
              ].map(([label, value]) => (
                <SoftCard key={label}>
                  <div style={{ fontSize: 12, color: '#5d7588' }}>{label}</div>
                  <div style={{ marginTop: 8, fontSize: 24, fontWeight: 700 }}>{value}</div>
                </SoftCard>
              ))}
            </TelemetryGrid>
          </Panel>

          <Panel tone="accent">
            <PanelHeader>
              <div>
                <PanelTitle>控制输入</PanelTitle>
                <PanelText>训练先从基础姿态滑杆开始，避免假摇杆但无真实反馈的问题。</PanelText>
              </div>
            </PanelHeader>
            <div style={{ display: 'grid', gap: 14 }}>
              <SliderWrap>
                油门
                <Range type="range" min="0" max="100" value={throttle} onChange={(event) => setThrottle(Number(event.target.value))} />
              </SliderWrap>
              <SliderWrap>
                偏航
                <Range type="range" min="-45" max="45" value={yaw} onChange={(event) => setYaw(Number(event.target.value))} />
              </SliderWrap>
              <SliderWrap>
                俯仰
                <Range type="range" min="-30" max="30" value={pitch} onChange={(event) => setPitch(Number(event.target.value))} />
              </SliderWrap>
              <SliderWrap>
                横滚
                <Range type="range" min="-30" max="30" value={roll} onChange={(event) => setRoll(Number(event.target.value))} />
              </SliderWrap>
            </div>
          </Panel>

          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>飞行日志</PanelTitle>
                <PanelText>保留最近 6 条事件，后续可扩展到任务评分。</PanelText>
              </div>
            </PanelHeader>
            <div style={{ display: 'grid', gap: 10 }}>
              {logs.map((log) => (
                <SoftCard key={log}>
                  <div style={{ fontSize: 14, lineHeight: 1.7 }}>{log}</div>
                </SoftCard>
              ))}
            </div>
          </Panel>
        </div>
      </LayoutGrid>
    </PageShell>
  );
};

export default FlightPage;
