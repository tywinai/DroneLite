import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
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
import { FeedbackBanner, TrainingHeader, WorkPanel, WorkspaceLayout } from '@/components/workbench';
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

const Page = styled(Stack)`
  gap: ${({ theme }) => theme.spacing[3]};
  min-width: 0;
`;
const Heading = styled.div`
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
const StageOverview = styled.section`
  min-width: 0;
`;
const StageGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(7, minmax(112px, 1fr));
  gap: ${({ theme }) => theme.spacing[2]};
  overflow-x: auto;
  padding-bottom: 2px;
  scrollbar-width: thin;
`;
const StageCard = styled.div<{ $active: boolean; $done: boolean }>`
  min-width: 112px;
  min-height: 48px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: 7px 10px;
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
  font-size: 11px;
  line-height: 1.25;

  strong {
    min-width: 0;
    overflow: hidden;
    color: ${({ theme }) => theme.colors.text};
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    flex: none;
    color: ${({ theme, $active, $done }) =>
      $done ? theme.colors.success : $active ? theme.colors.accent : theme.colors.textMuted};
    font-weight: 700;
    white-space: nowrap;
  }
`;
const Checklist = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
`;
const CheckItem = styled.label`
  min-height: 50px;
  display: flex;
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
const MetricGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[2]};
  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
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
const ResultGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[3]};
  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: 1fr;
  }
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
const stageOrder = Object.keys(stageLabels) as FlightTrainingStage[];
const cameraLabels: Record<FlightCameraMode, string> = {
  follow: '第三人称跟随',
  pilot: '飞手观察',
  down: '垂直向下',
};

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
  const preflightReady =
    Object.values(manualChecks).every(Boolean) && inputNeutral && state.battery >= 30;
  const progress = Math.round((completedStages.size / stageOrder.length) * 100);
  const score = calculateTrainingScore(snapshot.metrics, content, stage === 'completed');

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
  const reset = () => {
    setArmed(false);
    setStage('preflight');
    setCompletedStages(new Set());
    setManualChecks({ propellers: false, mode: false, sensors: false, controls: false });
    resetInput();
    setResetKey((value) => value + 1);
    setLogs(['训练已复位，航迹与指标已清空。']);
  };
  const meanAltitudeError =
    snapshot.metrics.airborneSeconds > 0
      ? snapshot.metrics.altitudeErrorIntegral / snapshot.metrics.airborneSeconds
      : 0;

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
      <StageOverview aria-label="训练阶段概览">
        <StageGrid>
          {stageOrder.map((item, index) => (
            <StageCard key={item} $active={stage === item} $done={completedStages.has(item)}>
              <strong>
                {index + 1}. {stageLabels[item]}
              </strong>
              <span>{completedStages.has(item) ? '完成' : stage === item ? '当前' : '待办'}</span>
            </StageCard>
          ))}
        </StageGrid>
      </StageOverview>
      {state.battery < 30 ? (
        <FeedbackBanner tone={state.battery <= 15 ? 'danger' : 'warning'} title="电量不足">
          {state.battery <= 15
            ? '系统进入保护降落，保持操纵回中。'
            : '电量低于 30%，禁止重新解锁。'}
        </FeedbackBanner>
      ) : null}
      <WorkspaceLayout asideWidth="380px">
        <Stack gap={4}>
          <WorkPanel surface="inverse">
            <Heading>
              <div>
                <h2>三维飞行训练场</h2>
                <p>蓝色高度环为 2 米目标，黄色圆为悬停安全区，白色圆为降落靶。</p>
              </div>
              <StatusBadge tone={state.airborne ? 'success' : armed ? 'warning' : 'neutral'}>
                {state.airborne ? '飞行中' : armed ? '电机已解锁' : '地面待机'}
              </StatusBadge>
            </Heading>
            <Inline wrap style={{ marginBottom: 12 }}>
              {(Object.keys(cameraLabels) as FlightCameraMode[]).map((item) => (
                <Button
                  key={item}
                  type="button"
                  variant={cameraMode === item ? 'primary' : 'secondary'}
                  onClick={() => setCameraMode(item)}
                >
                  {cameraLabels[item]}
                </Button>
              ))}
            </Inline>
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
            <Inline wrap style={{ marginTop: 14 }}>
              <Button
                type="button"
                disabled={!preflightReady || stage !== 'preflight'}
                onClick={arm}
              >
                解锁电机
              </Button>
              <Button type="button" disabled={stage !== 'armed'} onClick={takeoff}>
                开始起飞
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={!armed || stage === 'completed'}
                onClick={() => {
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
                }}
              >
                请求降落
              </Button>
              <Button type="button" variant="secondary" onClick={reset}>
                重置训练
              </Button>
            </Inline>
          </WorkPanel>
          <WorkPanel>
            <Heading>
              <div>
                <h3>控制输入</h3>
                <p>Mode 2 双摇杆支持触摸、鼠标与键盘同步反馈。</p>
              </div>
              <select
                aria-label="飞行辅助模式"
                value={assistMode}
                onChange={(event) => setAssistMode(event.target.value as FlightAssistMode)}
              >
                <option value="altitude-hold">定高辅助</option>
                <option value="attitude">姿态稳定</option>
              </select>
            </Heading>
            <VirtualFlightControls
              input={input}
              disabled={!armed}
              activeKeys={activeKeys}
              onInputChange={(patch) => updateInput(patch, 'touch')}
            />
          </WorkPanel>
          <WorkPanel>
            <Heading>
              <div>
                <h3>实时遥测</h3>
                <p>数据约 10 Hz 刷新，物理核心以固定 60 Hz 运行。</p>
              </div>
            </Heading>
            <MetricGrid aria-live="polite">
              <Metric>
                <strong>{state.position[1].toFixed(2)} m</strong>
                <span>高度</span>
              </Metric>
              <Metric>
                <strong>{state.velocity[1].toFixed(2)} m/s</strong>
                <span>垂直速度</span>
              </Metric>
              <Metric>
                <strong>{Math.hypot(state.velocity[0], state.velocity[2]).toFixed(2)} m/s</strong>
                <span>水平速度</span>
              </Metric>
              <Metric>
                <strong>{degrees(state.yaw).toFixed(0)}°</strong>
                <span>航向</span>
              </Metric>
              <Metric>
                <strong>{degrees(state.pitch).toFixed(1)}°</strong>
                <span>俯仰</span>
              </Metric>
              <Metric>
                <strong>{degrees(state.roll).toFixed(1)}°</strong>
                <span>横滚</span>
              </Metric>
            </MetricGrid>
            <div style={{ marginTop: 14 }}>
              <Progress label="电池余量" value={Math.round(state.battery)} />
            </div>
            <h4>四路相对输出（教学混控）</h4>
            <MotorGrid>
              {motors.map((value, index) => (
                <Motor key={index}>
                  <span>M{index + 1}</span>
                  <strong>{Math.round(value * 100)}%</strong>
                </Motor>
              ))}
            </MotorGrid>
          </WorkPanel>
        </Stack>
        <Stack gap={4}>
          <WorkPanel>
            <Heading>
              <div>
                <h3>当前任务</h3>
                <p>
                  {stage === 'preflight'
                    ? '逐项确认安全条件。'
                    : stage === 'armed'
                      ? '点击开始起飞，缓慢增加油门。'
                      : stage === 'takeoff'
                        ? `上升到 ${content.training.targetAltitude} m。`
                        : stage === 'hover'
                          ? `在目标范围连续稳定 ${content.training.hoverDurationSeconds} 秒。`
                          : stage === 'yaw'
                            ? `偏航到 ${content.training.targetYawDegrees}°，当前误差 ${angleErrorDegrees(state.yaw, content.training.targetYawDegrees).toFixed(0)}°。`
                            : stage === 'landing'
                              ? '回到白色靶标并低速接地。'
                              : '查看训练评分并按建议复训。'}
                </p>
              </div>
            </Heading>
            {stage === 'hover' ? (
              <Progress
                label="稳定悬停计时"
                value={Math.min(
                  100,
                  (snapshot.hoverStableSeconds / content.training.hoverDurationSeconds) * 100
                )}
              />
            ) : null}
          </WorkPanel>
          <WorkPanel>
            <Heading>
              <div>
                <h3>起飞前检查</h3>
                <p>全部通过且操纵量回中后才能解锁。</p>
              </div>
              <StatusBadge tone={preflightReady ? 'success' : 'warning'}>
                {Object.values(manualChecks).filter(Boolean).length}/4
              </StatusBadge>
            </Heading>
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
          </WorkPanel>
          <WorkPanel>
            <Heading>
              <div>
                <h3>训练指标</h3>
                <p>指标来自本次真实仿真过程，不代表成绩已保存。</p>
              </div>
              {stage === 'completed' ? (
                <StatusBadge tone="success">建议得分 {score}</StatusBadge>
              ) : null}
            </Heading>
            <ResultGrid>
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
            </ResultGrid>
            {stage === 'completed' ? (
              <div style={{ marginTop: 14 }}>
                <FeedbackBanner
                  tone={score >= 80 ? 'success' : 'warning'}
                  title={score >= 80 ? '基础训练达标' : '建议复训'}
                >
                  {score >= 80
                    ? '起飞、悬停、偏航和降落流程已完成。'
                    : '重点复习悬停稳定、操纵平滑和低速降落。'}{' '}
                  结果仅用于当前训练，尚未保存到学习档案。
                </FeedbackBanner>
              </div>
            ) : null}
          </WorkPanel>
          <WorkPanel>
            <Heading>
              <h3>最近操作</h3>
            </Heading>
            <ol style={{ margin: 0, paddingLeft: 22, lineHeight: 1.7, fontSize: 13 }}>
              {logs.map((log, index) => (
                <li key={`${log}-${index}`}>{log}</li>
              ))}
            </ol>
          </WorkPanel>
        </Stack>
      </WorkspaceLayout>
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
