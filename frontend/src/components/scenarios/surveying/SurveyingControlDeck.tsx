import styled from '@emotion/styled';
import { Camera, Hand, Pause, Play, Robot, Stop } from '@phosphor-icons/react';
import { Button, Inline, Panel, Stack } from '@/components/ui/primitives';
import { ScenarioVirtualControls } from '@/components/scenarios/ScenarioVirtualControls';
import type { ScenarioInput } from '@/components/scenarios/model';
import type { SurveyWorkingMode } from './params';
import type { SurveyState } from './simulation';

const Deck = styled(Panel)`
  position: absolute;
  z-index: 9;
  right: 12px;
  bottom: 12px;
  left: 12px;
  padding: 10px 12px;
  border: 1px solid rgba(56, 189, 248, 0.26);
  background: rgba(8, 17, 30, 0.88);
  color: #f1f5f9;
  box-shadow: 0 10px 28px rgba(2, 6, 14, 0.36);
  backdrop-filter: blur(12px);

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
    color: rgba(203, 213, 225, 0.72);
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
  border-top: 1px solid rgba(148, 163, 184, 0.16);

  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
`;

const ManualControls = styled.div`
  padding: 8px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 8px;
  background: rgba(15, 25, 41, 0.72);

  > div {
    width: min(100%, 340px);
  }
`;

export function SurveyingControlDeck({
  state,
  input,
  onInputChange,
  onModeChange,
  onTogglePause,
  onManualCapture,
  onFinish,
  onOpenCurrent,
}: {
  state: SurveyState;
  input: ScenarioInput;
  onInputChange: (input: ScenarioInput) => void;
  onModeChange: (mode: SurveyWorkingMode) => void;
  onTogglePause: () => void;
  onManualCapture: () => void;
  onFinish: () => void;
  onOpenCurrent: () => void;
}) {
  const working = state.phase === 'working';
  const manual = working && state.workingMode === 'manual';
  const canOperate = working && !state.paused;

  const copy =
    state.phase === 'briefing'
      ? '先选择载荷模式（正射 P1 / 倾斜五向 / 激光雷达 L2），配置航高、重叠度与仿地飞行。'
      : state.phase === 'preflight'
        ? '逐项确认 D-RTK 2 基站固定解、6 处 GCP 像控点与载荷标定后解锁起飞。'
        : state.phase === 'working'
          ? manual
            ? 'W/A/S/D 或摇杆移动，Q/E 转向；空格或快门采集，彩色点表示已扫区域。'
            : '青线=完整计划航线；彩色点=已扫描部分。全航线飞完后点云才完整，可手动补飞。'
          : state.phase === 'summary'
            ? '任务已完成，可查看空三加密与检查点精度（RMSE）复盘报告。'
            : '无人机正在执行测绘自动飞行阶段。';

  return (
    <Deck aria-label="测绘作业控制甲板">
      <Inline style={{ justifyContent: 'space-between', alignItems: 'flex-start' }} wrap>
        <Copy>
          <strong>{manual ? '手动驾驶' : '自动航线'} · 当前阶段操作</strong>
          <p>{copy}</p>
        </Copy>
        <ActionRow>
          {working ? (
            <>
              <Button
                variant={state.workingMode === 'auto' ? 'primary' : 'secondary'}
                onClick={() => onModeChange('auto')}
              >
                <Robot size={16} /> 自动航线
              </Button>
              <Button
                variant={state.workingMode === 'manual' ? 'primary' : 'secondary'}
                onClick={() => onModeChange('manual')}
              >
                <Hand size={16} /> 手动驾驶
              </Button>
              <Button variant="secondary" onClick={onTogglePause}>
                {state.paused ? <Play size={16} /> : <Pause size={16} />}
                {state.paused ? '继续采集' : '暂停采集'}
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
            <Button variant="primary" disabled={!canOperate} onClick={onManualCapture}>
              <Camera size={16} />
              {state.params.payload === 'lidar' ? '手动激光扫频（空格）' : '手动触发快门（空格）'}
            </Button>
            <span style={{ color: 'rgba(203, 213, 225, 0.65)', fontSize: 10 }}>
              进入画面覆盖区会自动采集；快门可额外补采，只有覆盖到 GCP 才增加观测次数。
            </span>
          </Stack>
        </ManualDeck>
      ) : null}
    </Deck>
  );
}
