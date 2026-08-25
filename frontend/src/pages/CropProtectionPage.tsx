import { useCallback, useRef, useState } from 'react';
import styled from '@emotion/styled';
import {
  ArrowCounterClockwise,
  ArrowLeft,
  Eye,
  EyeSlash,
  Hand,
  Pause,
  Plant,
  Play,
  Robot,
  Stop,
} from '@phosphor-icons/react';
import { useNavigate } from 'react-router-dom';
import { Button, Inline, Panel, Stack, StatusBadge } from '@/components/ui/primitives';
import { PageHeader } from '@/components/workbench';
import { ScenarioVirtualControls } from '@/components/scenarios/ScenarioVirtualControls';
import type { ScenarioInput } from '@/components/scenarios/model';
import { useScenarioInput } from '@/components/scenarios/useScenarioInput';
import { BriefingPanel } from '@/components/scenarios/crop/BriefingPanel';
import { CropHud } from '@/components/scenarios/crop/CropHud';
import { CropScene3D } from '@/components/scenarios/crop/CropScene3D';
import { PreflightPanel } from '@/components/scenarios/crop/PreflightPanel';
import { SummaryPanel } from '@/components/scenarios/crop/SummaryPanel';
import { useCropSimulation } from '@/components/scenarios/crop/useCropSimulation';

const Page = styled(Stack)`
  max-width: ${({ theme }) => theme.sizes.contentMax};
  margin: 0 auto;
`;

const Work = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 390px;
  gap: 16px;
  align-items: start;

  @media (max-width: 1100px) {
    grid-template-columns: 1fr;
  }
`;

const Scene = styled(Panel)`
  min-height: 580px;
  overflow: hidden;
  padding: 0;
  background: #aac9d0;

  @media (max-width: 768px) {
    min-height: 430px;
  }
`;

const Controls = styled(Panel)`
  padding: 16px;
`;

const activePhases = ['takeoff', 'working', 'returning', 'refilling', 'landing'] as const;

const phaseLabels = {
  briefing: '参数规划',
  preflight: '起飞前检查',
  takeoff: '起飞中',
  working: '作业中',
  returning: '返航中',
  refilling: '加药中',
  landing: '降落中',
  summary: '作业已结束',
} as const;

export default function CropProtectionPage() {
  const navigate = useNavigate();
  const [showHeatmap, setShowHeatmap] = useState(true);
  const actionsRef = useRef<{ spray: () => void; pause: () => void }>({
    spray: () => undefined,
    pause: () => undefined,
  });
  const onSprayToggle = useCallback(() => actionsRef.current.spray(), []);
  const onPauseToggle = useCallback(() => actionsRef.current.pause(), []);
  const controls = useScenarioInput({ enabled: true, onSprayToggle, onPauseToggle });
  const simulation = useCropSimulation(controls.input);
  actionsRef.current = {
    spray: simulation.toggleManualSpray,
    pause: simulation.togglePause,
  };

  const { state } = simulation;
  const active = activePhases.includes(state.phase as (typeof activePhases)[number]);
  const manualEnabled =
    state.phase === 'working' && state.working.mode === 'manual' && !state.paused;
  const { setVirtualInput } = controls;
  const setInput = useCallback((next: ScenarioInput) => setVirtualInput(next), [setVirtualInput]);
  const exit = () => navigate('/scenarios');

  return (
    <Page gap={4}>
      <PageHeader
        eyebrow="实训中心 / 场景模拟"
        title="植保无人机标准作业"
        description="按真实植保 SOP 完成参数规划、起飞前检查、自动或手动作业、低药量返航加药、断点续喷与作业复盘。数据仅保留在当前页面。"
        status={
          <StatusBadge
            tone={state.phase === 'summary' ? 'success' : state.paused ? 'warning' : 'info'}
          >
            <Plant size={15} />
            {state.paused ? '已暂停' : phaseLabels[state.phase]}
          </StatusBadge>
        }
        actions={
          <Button variant="secondary" onClick={exit}>
            <ArrowLeft size={17} />
            退出场景
          </Button>
        }
      />

      <Work>
        <Stack gap={3}>
          <Scene aria-label="植保无人机作业场景">
            <CropScene3D
              state={state}
              doseGrid={simulation.doseGrid}
              route={simulation.route}
              showHeatmap={showHeatmap}
            />
          </Scene>
          <Controls>
            <Stack gap={3}>
              <Inline style={{ justifyContent: 'space-between' }} wrap>
                <div>
                  <strong>场景视图与手动操纵</strong>
                  <p style={{ margin: '5px 0 0', color: '#5e7180', fontSize: 13 }}>
                    自动模式由航线控制器接管；切换手动后可使用键盘或普通按钮等效操纵。
                  </p>
                </div>
                <Button variant="secondary" onClick={() => setShowHeatmap((current) => !current)}>
                  {showHeatmap ? <EyeSlash size={17} /> : <Eye size={17} />}
                  {showHeatmap ? '隐藏剂量热力图' : '显示剂量热力图'}
                </Button>
              </Inline>
              <ScenarioVirtualControls
                input={controls.virtualInput}
                disabled={!manualEnabled}
                onChange={setInput}
              />
            </Stack>
          </Controls>
        </Stack>

        <Stack gap={3}>
          {state.phase === 'briefing' ? (
            <BriefingPanel params={state.params} onConfirm={simulation.confirmParameters} />
          ) : null}
          {state.phase === 'preflight' ? (
            <PreflightPanel onComplete={simulation.completePreflight} />
          ) : null}
          {active ? (
            <>
              <CropHud state={state} summary={simulation.summary} route={simulation.route} />
              <Panel surface="subtle" aria-label="植保作业控制" style={{ padding: 16 }}>
                <Stack gap={2}>
                  <Inline wrap>
                    <Button
                      variant={state.working.mode === 'auto' ? 'primary' : 'secondary'}
                      disabled={state.phase !== 'working'}
                      onClick={() => simulation.setMode('auto')}
                    >
                      <Robot size={17} /> 自动航线
                    </Button>
                    <Button
                      variant={state.working.mode === 'manual' ? 'primary' : 'secondary'}
                      disabled={state.phase !== 'working'}
                      onClick={() => simulation.setMode('manual')}
                    >
                      <Hand size={17} /> 手动作业
                    </Button>
                  </Inline>
                  <Button
                    variant="secondary"
                    disabled={
                      state.phase !== 'working' || state.working.mode !== 'manual' || state.paused
                    }
                    onClick={simulation.toggleManualSpray}
                  >
                    {state.sprayOn ? '关闭手动喷洒' : '开启手动喷洒（空格）'}
                  </Button>
                  <Button variant="secondary" onClick={simulation.togglePause}>
                    {state.paused ? <Play size={17} /> : <Pause size={17} />}
                    {state.paused ? '继续作业（Esc）' : '暂停作业（Esc）'}
                  </Button>
                  <Button
                    variant="danger"
                    disabled={state.phase !== 'working'}
                    onClick={simulation.finishManually}
                  >
                    <Stop size={17} /> 手动结束并返航降落
                  </Button>
                  <Button variant="secondary" onClick={() => simulation.reset()}>
                    <ArrowCounterClockwise size={17} /> 重新规划
                  </Button>
                </Stack>
              </Panel>
            </>
          ) : null}
          {state.phase === 'summary' ? (
            <SummaryPanel
              state={state}
              summary={simulation.summary}
              onReset={() => simulation.reset()}
              onExit={exit}
            />
          ) : null}
        </Stack>
      </Work>
    </Page>
  );
}
