import { useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { Button, Metric, Panel, Stack } from '@/components/ui/primitives';
import {
  ALTITUDE_OPTIONS,
  FLOW_LEVELS,
  OVERLAP_OPTIONS,
  SPEED_LEVELS,
  SWATH_OPTIONS,
  litersPerAcre,
  plannedRefillCount,
  tankCoverageAcres,
  type AltitudeOption,
  type CropParams,
  type FlowLevel,
  type OverlapOption,
  type SpeedLevel,
  type SwathOption,
} from './params';

const FieldGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;

  @media (max-width: 620px) {
    grid-template-columns: 1fr;
  }
`;

const Field = styled.label`
  display: grid;
  gap: 6px;
  color: ${({ theme }) => theme.lab.textMuted};
  font-size: 13px;

  select {
    min-height: 44px;
    padding: 0 12px;
    border: 1px solid rgba(148, 163, 184, 0.28);
    border-radius: ${({ theme }) => theme.radii.sm};
    background: rgba(15, 25, 41, 0.86);
    color: #f1f5f9;
    font: inherit;

    option {
      background: #0e1726;
      color: #f1f5f9;
    }
  }
`;

const Metrics = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;

  @media (max-width: 620px) {
    grid-template-columns: 1fr;
  }
`;

export function BriefingPanel({
  params,
  onConfirm,
}: {
  params: CropParams;
  onConfirm: (params: CropParams) => void;
}) {
  const [draft, setDraft] = useState(params);
  useEffect(() => setDraft(params), [params]);

  return (
    <Panel aria-labelledby="crop-briefing-title" style={{ padding: 20 }}>
      <Stack gap={4}>
        <div>
          <h2 id="crop-briefing-title" style={{ margin: 0, fontSize: 20 }}>
            1. 任务简报与作业参数
          </h2>
          <p style={{ margin: '8px 0 0', color: '#94a3b8', lineHeight: 1.65 }}>
            田块 800 m²（约 1.2
            亩），规划蛇形航线。先根据药液、航速和航线间距核对剂量，再进入起飞前检查。
          </p>
        </div>
        <FieldGrid>
          <Field>
            喷幅
            <select
              aria-label="喷幅"
              value={draft.swath}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  swath: Number(event.target.value) as SwathOption,
                }))
              }
            >
              {SWATH_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {value.toFixed(1)} m
                </option>
              ))}
            </select>
          </Field>
          <Field>
            航带重叠率
            <select
              aria-label="航带重叠率"
              value={draft.overlap}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  overlap: Number(event.target.value) as OverlapOption,
                }))
              }
            >
              {OVERLAP_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {(value * 100).toFixed(0)}%
                </option>
              ))}
            </select>
          </Field>
          <Field>
            流量档位
            <select
              aria-label="流量档位"
              value={draft.flowLevel}
              onChange={(event) =>
                setDraft((current) => ({ ...current, flowLevel: event.target.value as FlowLevel }))
              }
            >
              {(Object.entries(FLOW_LEVELS) as [FlowLevel, (typeof FLOW_LEVELS)[FlowLevel]][]).map(
                ([key, value]) => (
                  <option key={key} value={key}>
                    {value.label}档 · {value.litersPerMinute.toFixed(2)} L/min
                  </option>
                )
              )}
            </select>
          </Field>
          <Field>
            飞行速度
            <select
              aria-label="飞行速度"
              value={draft.speedLevel}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  speedLevel: event.target.value as SpeedLevel,
                }))
              }
            >
              {(
                Object.entries(SPEED_LEVELS) as [SpeedLevel, (typeof SPEED_LEVELS)[SpeedLevel]][]
              ).map(([key, value]) => (
                <option key={key} value={key}>
                  {value.label} · {value.metersPerSecond.toFixed(1)} m/s
                </option>
              ))}
            </select>
          </Field>
          <Field>
            作业高度
            <select
              aria-label="作业高度"
              value={draft.altitude}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  altitude: Number(event.target.value) as AltitudeOption,
                }))
              }
            >
              {ALTITUDE_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {value.toFixed(1)} m
                </option>
              ))}
            </select>
          </Field>
        </FieldGrid>
        <Metrics aria-label="参数测算结果">
          <Metric>
            <strong>{litersPerAcre(draft).toFixed(2)} L/亩</strong>
            <span>理论亩用量（按航线间距）</span>
          </Metric>
          <Metric>
            <strong>{tankCoverageAcres(draft).toFixed(2)} 亩</strong>
            <span>单箱可作业面积</span>
          </Metric>
          <Metric>
            <strong>{plannedRefillCount(draft)} 次</strong>
            <span>预计中途加药</span>
          </Metric>
        </Metrics>
        <p style={{ margin: 0, color: '#94a3b8', fontSize: 13 }}>
          亩用量 = 流量 × 666.67 ÷（速度 × 喷幅 ×（1 − 重叠率）× 60）。
        </p>
        <Button onClick={() => onConfirm(draft)}>确认参数，进入起飞前检查</Button>
      </Stack>
    </Panel>
  );
}
