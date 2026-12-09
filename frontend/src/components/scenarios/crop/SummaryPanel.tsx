import styled from '@emotion/styled';
import { Button, Metric, Panel, Stack, StatusBadge } from '@/components/ui/primitives';
import { GRID_CELL_COUNT, PLOT_COUNT } from './params';
import { buildAdvice, type CropSummary } from './metrics';
import type { CropState } from './state';

const Metrics = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 2px 14px;

  @media (max-width: 720px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

const reasonLabels: Record<NonNullable<CropState['endReason']>, string> = {
  'coverage-complete': '规划航线完成并安全降落',
  'manual-finish': '手动结束并安全降落',
  'battery-exhausted': '电池耗尽，异常结束',
  'tank-exhausted-no-refill': '药箱耗尽且无法加药，异常结束',
};

const formatDuration = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.round(seconds % 60);
  return `${minutes}分${remainder.toString().padStart(2, '0')}秒`;
};

export function SummaryPanel({
  state,
  summary,
  onReset,
  onExit,
}: {
  state: CropState;
  summary: CropSummary;
  onReset: () => void;
  onExit: () => void;
}) {
  const advice = buildAdvice(summary, state.params);
  const compliantPlots = Math.round(summary.coverageRatio * PLOT_COUNT);
  const reason = state.endReason ? reasonLabels[state.endReason] : '作业结束';

  return (
    <Panel aria-labelledby="crop-summary-title" style={{ padding: 20 }}>
      <Stack gap={4}>
        <div>
          <StatusBadge tone={state.endReason === 'coverage-complete' ? 'success' : 'warning'}>
            {reason}
          </StatusBadge>
          <h2 id="crop-summary-title" style={{ margin: '10px 0 0', fontSize: 22 }}>
            4. 作业总结
          </h2>
          <p style={{ margin: '8px 0 0', color: '#94a3b8' }}>
            结果仅用于本次教学复盘，不写入训练进度或学习记录。
          </p>
        </div>
        <Metrics aria-label="植保作业总结指标">
          <Metric>
            <strong>{(summary.coverageRatio * 100).toFixed(1)}%</strong>
            <span>达标覆盖率</span>
          </Metric>
          <Metric>
            <strong>
              {summary.compliantCells}/{GRID_CELL_COUNT}
            </strong>
            <span>
              达标网格（约 {compliantPlots}/{PLOT_COUNT} 地块）
            </span>
          </Metric>
          <Metric>
            <strong>{(summary.overSprayRatio * 100).toFixed(1)}%</strong>
            <span>重喷率</span>
          </Metric>
          <Metric>
            <strong>{(summary.missedRatio * 100).toFixed(1)}%</strong>
            <span>漏喷/未施药率</span>
          </Metric>
          <Metric>
            <strong>{summary.totalSprayedLiters.toFixed(3)} L</strong>
            <span>总泵出药量</span>
          </Metric>
          <Metric>
            <strong>{summary.actualLitersPerAcre.toFixed(2)} L/亩</strong>
            <span>实际亩用量</span>
          </Metric>
          <Metric>
            <strong>{summary.treatedSquareMeters.toFixed(0)} m²</strong>
            <span>达标作业面积</span>
          </Metric>
          <Metric>
            <strong>{formatDuration(summary.elapsedSeconds)}</strong>
            <span>全流程时长</span>
          </Metric>
          <Metric>
            <strong>{summary.averageSpeed.toFixed(2)} m/s</strong>
            <span>平均作业速度</span>
          </Metric>
          <Metric>
            <strong>{summary.refillCount} 次</strong>
            <span>中途加药</span>
          </Metric>
          <Metric>
            <strong>{(summary.coefficientOfVariation * 100).toFixed(1)}%</strong>
            <span>剂量均匀性 CV</span>
          </Metric>
          <Metric>
            <strong>{(summary.driftLossRatio * 100).toFixed(1)}%</strong>
            <span>飘移与出界损失</span>
          </Metric>
        </Metrics>
        <div>
          <h3 style={{ margin: '0 0 10px', fontSize: 16 }}>专家复盘建议</h3>
          <Stack gap={2}>
            {advice.map((item) => (
              <div
                key={item.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: 8,
                  border:
                    item.severity === 'good'
                      ? '1px solid rgba(16, 185, 129, 0.36)'
                      : item.severity === 'bad'
                        ? '1px solid rgba(244, 63, 94, 0.36)'
                        : '1px solid rgba(245, 158, 11, 0.36)',
                  background:
                    item.severity === 'good'
                      ? 'rgba(16, 185, 129, 0.12)'
                      : item.severity === 'bad'
                        ? 'rgba(244, 63, 94, 0.12)'
                        : 'rgba(245, 158, 11, 0.12)',
                  color:
                    item.severity === 'good'
                      ? '#a7f3d0'
                      : item.severity === 'bad'
                        ? '#fda4af'
                        : '#fcd34d',
                  lineHeight: 1.55,
                }}
              >
                {item.text}
              </div>
            ))}
          </Stack>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Button onClick={onReset}>重新规划作业</Button>
          <Button variant="secondary" onClick={onExit}>
            退出场景
          </Button>
        </div>
      </Stack>
    </Panel>
  );
}
