import { useCallback } from 'react';
import styled from '@emotion/styled';
import { ArrowLeft, ArrowCounterClockwise, Play, Trophy } from '@phosphor-icons/react';
import { useNavigate } from 'react-router-dom';
import { Button, Inline, Metric, Panel, Stack, StatusBadge } from '@/components/ui/primitives';
import { PageHeader } from '@/components/workbench';
import { ScenarioScene3D } from '@/components/scenarios/ScenarioScene3D';
import { ScenarioVirtualControls } from '@/components/scenarios/ScenarioVirtualControls';
import { useScenarioInput } from '@/components/scenarios/useScenarioInput';
import { useFootballSimulation } from '@/components/scenarios/useScenarioSimulation';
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
  background: #9dbfc9;
  @media (max-width: 768px) {
    height: 430px;
  }
`;
const Hud = styled(Panel)`
  padding: 20px;
`;
const formatTime = (seconds: number) => {
  const totalSeconds = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0')}:${(totalSeconds % 60).toString().padStart(2, '0')}`;
};

export default function DroneFootballPage() {
  const navigate = useNavigate();
  const controls = useScenarioInput({ enabled: true });
  const { input, virtualInput, setVirtualInput } = controls;
  const simulation = useFootballSimulation(input);
  const setVirtual = useCallback((next: ScenarioInput) => setVirtualInput(next), [setVirtualInput]);
  const status =
    simulation.state.phase === 'finished'
      ? simulation.state.result === 'win'
        ? '胜利'
        : simulation.state.result === 'lose'
          ? '失败'
          : '平局'
      : simulation.state.phase === 'ready'
        ? '准备开始'
        : simulation.state.phase === 'countdown'
          ? '开球准备'
          : '比赛进行中';
  return (
    <Page gap={4}>
      <PageHeader
        eyebrow="实训中心 / 场景模拟"
        title="无人机足球"
        description="三分钟连续计时，对阵基础 AI。接触足球即可推动，不设置额外踢球键。"
        status={
          <StatusBadge tone={simulation.state.phase === 'finished' ? 'success' : 'info'}>
            <Trophy size={15} />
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
          <Scene aria-label="无人机足球三维场景">
            <ScenarioScene3D kind="football" footballState={simulation.state} />
          </Scene>
          <Panel style={{ padding: 16 }}>
            <ScenarioVirtualControls
              input={virtualInput}
              disabled={simulation.state.phase !== 'running'}
              onChange={setVirtual}
            />
          </Panel>
        </Stack>
        <Stack gap={3}>
          <Hud aria-label="无人机足球即时状态">
            <Stack gap={3}>
              <Inline style={{ justifyContent: 'space-between' }}>
                <strong>当前比分</strong>
                <StatusBadge tone="neutral">
                  {simulation.state.phase === 'countdown'
                    ? `开球倒计时 ${Math.ceil(simulation.state.kickoffSeconds)}`
                    : '标准 AI'}
                </StatusBadge>
              </Inline>
              <Inline style={{ justifyContent: 'space-around' }}>
                <Metric>
                  <strong>{simulation.state.playerScore}</strong>
                  <span>玩家</span>
                </Metric>
                <strong style={{ fontSize: 24 }}>:</strong>
                <Metric>
                  <strong>{simulation.state.opponentScore}</strong>
                  <span>AI</span>
                </Metric>
              </Inline>
              <Metric>
                <strong>{formatTime(simulation.state.remainingSeconds)}</strong>
                <span>比赛时间</span>
              </Metric>
              <p style={{ margin: 0, color: '#5e7180', lineHeight: 1.6 }}>
                比赛连续计时，进球复位倒计时也计入比赛时间。
              </p>
            </Stack>
          </Hud>
          <Panel surface="subtle" style={{ padding: 16 }}>
            <Stack gap={2}>
              <Button
                onClick={() => simulation.start()}
                disabled={simulation.state.phase !== 'ready'}
              >
                <Play size={17} />
                开始比赛
              </Button>
              <Button variant="secondary" onClick={() => simulation.reset()}>
                <ArrowCounterClockwise size={17} />
                重新开始
              </Button>
            </Stack>
          </Panel>
          {simulation.state.phase === 'finished' ? (
            <Panel surface="subtle" role="status" style={{ padding: 16 }}>
              <strong>{status}</strong>
              <p style={{ margin: '8px 0 0', color: '#5e7180' }}>
                本局比分 {simulation.state.playerScore} : {simulation.state.opponentScore}
                ，结果不会写入学习记录。
              </p>
              <Inline style={{ marginTop: 12 }}>
                <Button onClick={() => simulation.reset()}>再来一局</Button>
                <Button variant="secondary" onClick={() => navigate('/scenarios')}>
                  退出场景
                </Button>
              </Inline>
            </Panel>
          ) : null}
        </Stack>
      </Work>
    </Page>
  );
}
