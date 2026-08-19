import { useCallback, useRef } from 'react';
import styled from '@emotion/styled';
import { ArrowLeft, Pause, Play, Plant, ArrowCounterClockwise } from '@phosphor-icons/react';
import { useNavigate } from 'react-router-dom';
import { Button, Inline, Metric, Panel, Stack, StatusBadge } from '@/components/ui/primitives';
import { PageHeader } from '@/components/workbench';
import { ScenarioScene3D } from '@/components/scenarios/ScenarioScene3D';
import { ScenarioVirtualControls } from '@/components/scenarios/ScenarioVirtualControls';
import { useScenarioInput } from '@/components/scenarios/useScenarioInput';
import { useCropProtectionSimulation } from '@/components/scenarios/useScenarioSimulation';
import { getCropMetrics } from '@/components/scenarios/simulation';
import type { ScenarioInput } from '@/components/scenarios/model';

const Page = styled(Stack)`
  max-width: ${({ theme }) => theme.sizes.contentMax};
  margin: 0 auto;
`;
const Work = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 16px;
  @media (max-width: 1000px) {
    grid-template-columns: 1fr;
  }
`;
const Scene = styled(Panel)`
  height: 560px;
  overflow: hidden;
  background: #b8d0d5;
  @media (max-width: 768px) {
    height: 430px;
  }
`;
const Hud = styled(Panel)`
  padding: 20px;
`;
const Controls = styled(Panel)`
  padding: 16px;
`;
const Metrics = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
`;

export default function CropProtectionPage() {
  const navigate = useNavigate();
  const actionsRef = useRef<{ spray: () => void; pause: () => void }>({
    spray: () => undefined,
    pause: () => undefined,
  });
  const onSprayToggle = useCallback(() => actionsRef.current.spray(), []);
  const onPauseToggle = useCallback(() => actionsRef.current.pause(), []);
  const controls = useScenarioInput({ enabled: true, onSprayToggle, onPauseToggle });
  const { input, virtualInput, setVirtualInput } = controls;
  const simulation = useCropProtectionSimulation(input);
  actionsRef.current = { spray: simulation.toggleSpray, pause: simulation.togglePause };
  const togglePause = simulation.togglePause;
  const toggleSpray = simulation.toggleSpray;
  const metrics = getCropMetrics(simulation.state);
  const status =
    simulation.state.phase === 'finished'
      ? '本局结束'
      : simulation.state.phase === 'paused'
        ? '已暂停'
        : simulation.state.phase === 'running'
          ? '作业中'
          : '准备开始';
  const start = () => simulation.start();
  const reset = () => simulation.reset();
  const pauseLabel = simulation.state.phase === 'paused' ? '继续作业' : '暂停作业';
  const setInput = useCallback((next: ScenarioInput) => setVirtualInput(next), [setVirtualInput]);

  return (
    <Page gap={4}>
      <PageHeader
        eyebrow="实训中心 / 场景模拟"
        title="植保模拟"
        description="在农田中完成网格化喷洒作业。资源和结果只保留在当前一局。"
        status={
          <StatusBadge tone={simulation.state.phase === 'finished' ? 'success' : 'info'}>
            <Plant size={15} />
            {status}
          </StatusBadge>
        }
        actions={
          <Button variant="secondary" onClick={() => navigate('/scenarios')}>
            <ArrowLeft size={17} />
            退出场景
          </Button>
        }
      />
      <Work>
        <Stack gap={3}>
          <Scene aria-label="植保模拟三维场景">
            <ScenarioScene3D kind="crop" cropState={simulation.state} />
          </Scene>
          <Controls>
            <ScenarioVirtualControls
              input={virtualInput}
              disabled={simulation.state.phase !== 'running'}
              onChange={setInput}
            />
          </Controls>
        </Stack>
        <Stack gap={3}>
          <Hud aria-label="植保模拟即时状态">
            <Stack gap={3}>
              <Inline style={{ justifyContent: 'space-between' }}>
                <strong>作业状态</strong>
                <StatusBadge tone="neutral">{metrics.coveredPlots}/80 地块</StatusBadge>
              </Inline>
              <Metrics>
                <Metric>
                  <strong>{metrics.coveragePercent}%</strong>
                  <span>覆盖率</span>
                </Metric>
                <Metric>
                  <strong>{metrics.sprayedArea} m²</strong>
                  <span>已喷洒面积</span>
                </Metric>
                <Metric>
                  <strong>{metrics.chemical.toFixed(1)}%</strong>
                  <span>剩余药液</span>
                </Metric>
                <Metric>
                  <strong>{metrics.battery.toFixed(1)}%</strong>
                  <span>电量</span>
                </Metric>
              </Metrics>
              <p style={{ margin: 0, color: '#5e7180', lineHeight: 1.6 }}>
                每块地需要连续喷洒 0.4 秒才会计入覆盖。
              </p>
            </Stack>
          </Hud>
          {simulation.state.phase === 'ready' || simulation.state.phase === 'running' ? (
            <Panel surface="subtle" style={{ padding: 16 }}>
              <Stack gap={2}>
                <Button onClick={start} disabled={simulation.state.phase !== 'ready'}>
                  <Play size={17} />
                  开始作业
                </Button>
                <Button
                  variant="secondary"
                  onClick={toggleSpray}
                  disabled={simulation.state.phase !== 'running'}
                >
                  {simulation.state.sprayOn ? '停止喷洒' : '开始喷洒'}
                </Button>
                <Button
                  variant="secondary"
                  onClick={togglePause}
                  disabled={simulation.state.phase !== 'running'}
                >
                  <Pause size={17} />
                  暂停作业
                </Button>
                <Button variant="secondary" onClick={reset}>
                  <ArrowCounterClockwise size={17} />
                  重新开始
                </Button>
              </Stack>
            </Panel>
          ) : null}
          {simulation.state.phase === 'paused' ? (
            <Panel surface="subtle" role="status" style={{ padding: 16 }}>
              <strong>作业已暂停</strong>
              <p style={{ margin: '8px 0 12px', color: '#5e7180' }}>
                无人机、覆盖累计、药液和电量均已冻结。
              </p>
              <Stack gap={2}>
                <Button onClick={togglePause}>
                  <Play size={17} />
                  {pauseLabel}
                </Button>
                <Button variant="secondary" onClick={reset}>
                  重新开始
                </Button>
                <Button variant="secondary" onClick={() => navigate('/scenarios')}>
                  退出场景
                </Button>
              </Stack>
            </Panel>
          ) : null}
          {simulation.state.phase === 'finished' ? (
            <Panel surface="subtle" role="status" style={{ padding: 16 }}>
              <strong>{metrics.coveragePercent >= 100 ? '作业完成' : '资源耗尽'}</strong>
              <p style={{ margin: '8px 0 12px', color: '#5e7180' }}>本局结果不会写入学习记录。</p>
              <Stack gap={2}>
                <Button onClick={reset}>再来一局</Button>
                <Button variant="secondary" onClick={() => navigate('/scenarios')}>
                  退出场景
                </Button>
              </Stack>
            </Panel>
          ) : null}
        </Stack>
      </Work>
    </Page>
  );
}
