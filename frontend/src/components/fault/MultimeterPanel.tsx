import styled from '@emotion/styled';
import { Button, Inline, Stack, StatusBadge } from '@/components/ui/primitives';
import type { FaultCourseContent, FaultInstrument, FaultProbe } from './model';
import type { MeasurementResult } from './simulation';

const Shell = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
`;

const Select = styled.select`
  min-height: 40px;
  min-width: 180px;
  padding: 0 12px;
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
`;

const Note = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;
  line-height: 1.5;
`;

const Readout = styled.div`
  min-height: 52px;
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surfaceInverse};
  color: ${({ theme }) => theme.colors.textInverse};
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 13px;
  line-height: 1.6;
`;

function resolveInstruments(
  course: FaultCourseContent,
  probe: FaultProbe | null,
  availableIds?: string[]
): FaultInstrument[] {
  const pool =
    availableIds && availableIds.length > 0
      ? course.instruments.filter((item) => availableIds.includes(item.id))
      : course.instruments;

  if (!probe) {
    return pool.length > 0 ? pool : course.instruments;
  }

  const compatible = pool.filter((item) => probe.compatibleInstrumentIds.includes(item.id));
  // Always allow choosing any available instrument so wrong-range teaching feedback can fire.
  return pool.length > 0 ? pool : compatible.length > 0 ? compatible : course.instruments;
}

export function MultimeterPanel({
  course,
  probe,
  instrumentId,
  onInstrumentChange,
  onMeasure,
  disabled,
  lastResult,
  availableInstrumentIds,
}: {
  course: FaultCourseContent;
  probe: FaultProbe | null;
  instrumentId: string;
  onInstrumentChange: (instrumentId: string) => void;
  onMeasure: () => void;
  disabled?: boolean;
  lastResult?: MeasurementResult | null;
  availableInstrumentIds?: string[];
}) {
  const instruments = resolveInstruments(course, probe, availableInstrumentIds);
  const compatible = probe ? probe.compatibleInstrumentIds.includes(instrumentId) : true;

  return (
    <Shell aria-label="虚拟仪表">
      <Stack gap={2}>
        <Inline style={{ justifyContent: 'space-between', width: '100%' }}>
          <strong>虚拟仪表</strong>
          <StatusBadge tone={probe ? 'info' : 'neutral'}>
            {probe ? `测点：${probe.label}` : '未选择测点'}
          </StatusBadge>
        </Inline>
        <Note>
          {probe
            ? '选择档位后点击「测量」，结果写入证据本。错误档位会给出教学提示，不提供结论性数值。'
            : '先在系统图、3D 或列表中选择测点，再执行测量。'}
        </Note>
      </Stack>

      <Inline wrap style={{ gap: 12, alignItems: 'center' }}>
        <label>
          <span style={{ marginRight: 8, fontSize: 13 }}>档位</span>
          <Select
            aria-label="仪表档位"
            value={instrumentId}
            onChange={(event) => onInstrumentChange(event.target.value)}
          >
            {instruments.map((instrument) => (
              <option key={instrument.id} value={instrument.id}>
                {instrument.label}
              </option>
            ))}
          </Select>
        </label>
        <Button
          type="button"
          disabled={!probe || disabled}
          onClick={onMeasure}
          aria-label="执行测量"
        >
          测量
        </Button>
      </Inline>

      {probe && !compatible ? (
        <Note role="status">当前档位与测点可能不兼容；仍可测量以获得教学反馈。</Note>
      ) : null}

      <Readout role="status" aria-live="polite">
        {lastResult
          ? lastResult.ok
            ? lastResult.valueText
            : lastResult.warning || '测量未成功。'
          : '读数区：完成测量后显示结果。'}
      </Readout>
    </Shell>
  );
}
