import styled from '@emotion/styled';
import { Hand, Pause, Play, Robot, Stop } from '@phosphor-icons/react';
import { Button, Inline, Panel, Stack } from '@/components/ui/primitives';
import { ScenarioVirtualControls } from '@/components/scenarios/ScenarioVirtualControls';
import type { ScenarioInput } from '@/components/scenarios/model';
import type { CropState, WorkingMode } from './state';

const Deck = styled(Panel)`
  position: absolute;
  z-index: 9;
  right: 12px;
  bottom: 12px;
  left: 12px;
  padding: 10px 12px;
  border: 1px solid rgba(222, 236, 244, 0.2);
  background: rgba(8, 24, 35, 0.86);
  color: #f3f7f9;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
  backdrop-filter: blur(10px);

  @media (max-width: 768px) {
    right: 8px;
    bottom: 8px;
    left: 8px;
    padding: 8px;
  }
`;

const Copy = styled.div`
  min-width: 0;
  flex: 1;

  strong,
  p {
    display: block;
    margin: 0;
  }

  strong {
    font-size: 12px;
  }

  p {
    margin-top: 3px;
    overflow: hidden;
    color: rgba(243, 247, 249, 0.62);
    font-size: 10px;
    line-height: 1.45;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const ActionRow = styled(Inline)`
  flex-wrap: wrap;

  button {
    min-height: 36px;
    padding: 0 11px;
    font-size: 11px;
  }
`;

const ManualDeck = styled.div`
  display: grid;
  grid-template-columns: minmax(260px, 1fr) auto;
  align-items: center;
  gap: 12px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(222, 236, 244, 0.14);

  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
`;

const ManualControls = styled.div`
  padding: 8px;
  border: 1px solid rgba(222, 236, 244, 0.15);
  border-radius: 8px;
  background: rgba(243, 247, 249, 0.06);

  > div {
    transform: scale(0.72);
    transform-origin: left center;
    width: 320px;
    margin: -30px 0 -28px;
  }

  @media (max-width: 768px) {
    overflow: hidden;
    > div {
      width: 290px;
      transform: scale(0.6);
      margin: -36px 0 -38px;
    }
  }
`;

export function CropControlDeck({
  state,
  input,
  onInputChange,
  onModeChange,
  onTogglePause,
  onToggleSpray,
  onFinish,
  onOpenCurrent,
}: {
  state: CropState;
  input: ScenarioInput;
  onInputChange: (input: ScenarioInput) => void;
  onModeChange: (mode: WorkingMode) => void;
  onTogglePause: () => void;
  onToggleSpray: () => void;
  onFinish: () => void;
  onOpenCurrent: () => void;
}) {
  const working = state.phase === 'working';
  const manual = working && state.working.mode === 'manual';
  const canOperate = working && !state.paused;
  const copy =
    state.phase === 'briefing'
      ? '先完成喷幅、重叠率、流量、速度和高度规划。'
      : state.phase === 'preflight'
        ? '逐项完成安全检查后才会解锁起飞。'
        : state.phase === 'working'
          ? manual
            ? '手动作业：WASD / 摇杆控制方向，Q/E 转向，空格控制喷洒。'
            : '自动航线作业：系统沿蛇形航带喷洒，低药量时自动返航加药。'
          : state.phase === 'refilling'
            ? '地头加药完成后，将从断点恢复，不重复统计已完成航段。'
            : '飞行器正在执行植保 SOP 自动阶段。';

  return (
    <Deck aria-label="植保作业操作甲板">
      <Inline style={{ justifyContent: 'space-between', alignItems: 'flex-start' }} wrap>
        <Copy>
          <strong>{manual ? '手动操纵' : '自动航线'} · 当前阶段操作</strong>
          <p>{copy}</p>
        </Copy>
        <ActionRow>
          {working ? (
            <>
              <Button
                variant={state.working.mode === 'auto' ? 'primary' : 'secondary'}
                onClick={() => onModeChange('auto')}
              >
                <Robot size={16} /> 自动航线
              </Button>
              <Button
                variant={state.working.mode === 'manual' ? 'primary' : 'secondary'}
                onClick={() => onModeChange('manual')}
              >
                <Hand size={16} /> 手动作业
              </Button>
              <Button variant="secondary" onClick={onTogglePause}>
                {state.paused ? <Play size={16} /> : <Pause size={16} />}
                {state.paused ? '继续作业' : '暂停作业'}
              </Button>
              <Button variant="danger" onClick={onFinish}>
                <Stop size={16} /> 结束并返航
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={onOpenCurrent}>
              查看当前操作
            </Button>
          )}
        </ActionRow>
      </Inline>
      {manual ? (
        <ManualDeck>
          <ManualControls>
            <ScenarioVirtualControls
              input={input}
              disabled={!canOperate}
              onChange={onInputChange}
            />
          </ManualControls>
          <Stack gap={2}>
            <Button
              variant={state.sprayOn ? 'primary' : 'secondary'}
              disabled={!canOperate}
              onClick={onToggleSpray}
            >
              {state.sprayOn ? '关闭手动喷洒' : '开启手动喷洒（空格）'}
            </Button>
            <span style={{ color: 'rgba(243,247,249,.58)', fontSize: 10 }}>
              暂停时会自动关闭喷洒并冻结仿真。
            </span>
          </Stack>
        </ManualDeck>
      ) : null}
    </Deck>
  );
}
