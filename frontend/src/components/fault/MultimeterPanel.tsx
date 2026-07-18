import styled from '@emotion/styled';
import { Button, Inline, Stack, StatusBadge } from '@/components/ui/primitives';
import type { FaultCourseContent, FaultInstrument, FaultProbe } from './model';
import type { MeasurementResult } from './simulation';

const Shell = styled.div<{ $compact?: boolean }>`
  display: grid;
  grid-template-columns: ${({ $compact }) =>
    $compact ? 'minmax(0, 1fr)' : 'minmax(220px, 280px) minmax(0, 1fr)'};
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[3]};
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.md};
  background: linear-gradient(165deg, #2b3540 0%, #1a222b 48%, #121820 100%);
  color: ${({ theme }) => theme.colors.textInverse};
  box-shadow: ${({ theme }) => theme.shadows.raised};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: 1fr;
  }
`;

const Body = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
`;

const Lcd = styled.div`
  min-height: 88px;
  padding: 12px 14px;
  border-radius: 10px;
  background: linear-gradient(180deg, #0d1f18 0%, #07140f 100%);
  border: 2px solid #1f3d32;
  box-shadow: inset 0 0 0 1px rgba(120, 220, 170, 0.12);
  font-family: ${({ theme }) => theme.typography.mono};
  color: #7dffa8;
`;

const LcdMain = styled.div`
  font-size: clamp(22px, 2.4vw, 28px);
  line-height: 1.2;
  letter-spacing: 0.04em;
  word-break: break-word;
`;

const LcdSub = styled.div`
  margin-top: 8px;
  color: rgba(125, 255, 168, 0.72);
  font-size: 12px;
  line-height: 1.45;
`;

const Dial = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
`;

const ModeButton = styled.button<{ active: boolean }>`
  min-height: 44px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid
    ${({ active }) => (active ? 'rgba(125, 255, 168, 0.7)' : 'rgba(255,255,255,0.14)')};
  background: ${({ active }) =>
    active ? 'rgba(125, 255, 168, 0.16)' : 'rgba(255, 255, 255, 0.04)'};
  color: ${({ active }) => (active ? '#d9ffe8' : 'rgba(255,255,255,0.82)')};
  font-size: 12px;
  line-height: 1.35;
  text-align: left;
  cursor: pointer;

  &:hover {
    border-color: rgba(125, 255, 168, 0.45);
  }
`;

const JackRow = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
`;

const Jack = styled.div<{ live?: boolean }>`
  min-height: 42px;
  border-radius: 999px;
  border: 1px dashed
    ${({ live }) => (live ? 'rgba(125, 255, 168, 0.55)' : 'rgba(255,255,255,0.16)')};
  display: grid;
  place-items: center;
  font-size: 11px;
  color: ${({ live }) => (live ? '#b8ffd2' : 'rgba(255,255,255,0.55)')};
  background: ${({ live }) => (live ? 'rgba(125,255,168,0.08)' : 'transparent')};
`;

const SideMeta = styled(Stack)`
  gap: ${({ theme }) => theme.spacing[2]};
`;

const Note = styled.p`
  margin: 0;
  color: rgba(255, 255, 255, 0.68);
  font-size: 12px;
  line-height: 1.5;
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
  return pool.length > 0 ? pool : compatible.length > 0 ? compatible : course.instruments;
}

function shortModeLabel(instrument: FaultInstrument): string {
  if (instrument.id === 'dmm-vdc') return 'V⎓ 直流电压';
  if (instrument.id === 'dmm-cont') return '))) 通断';
  if (instrument.id === 'usb-host') return 'USB 识别';
  if (instrument.id === 'prearm-view') return '预飞状态';
  return instrument.label;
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
  compact,
}: {
  course: FaultCourseContent;
  probe: FaultProbe | null;
  instrumentId: string;
  onInstrumentChange: (instrumentId: string) => void;
  onMeasure: () => void;
  disabled?: boolean;
  lastResult?: MeasurementResult | null;
  availableInstrumentIds?: string[];
  compact?: boolean;
}) {
  const instruments = resolveInstruments(course, probe, availableInstrumentIds);
  const compatible = probe ? probe.compatibleInstrumentIds.includes(instrumentId) : true;
  const active = instruments.find((item) => item.id === instrumentId) ?? instruments[0];

  const lcdMain = lastResult
    ? lastResult.ok
      ? lastResult.numeric != null && lastResult.unit
        ? `${lastResult.numeric.toFixed(1)} ${lastResult.unit}`
        : lastResult.valueText
      : '----'
    : '0.0';

  const lcdSub = lastResult
    ? lastResult.ok
      ? lastResult.valueText
      : lastResult.warning || '档位/测点不匹配，未给出有效读数。'
    : probe
      ? `就绪 · ${probe.label}`
      : '等待选择测点';

  return (
    <Shell aria-label="虚拟万用表" $compact={compact}>
      <SideMeta>
        <Inline style={{ justifyContent: 'space-between', width: '100%' }}>
          <strong style={{ fontSize: 14 }}>教学数字万用表</strong>
          <StatusBadge tone={probe ? (compatible ? 'success' : 'warning') : 'neutral'}>
            {probe ? (compatible ? '表笔已锚定' : '档位可能不兼容') : '表笔空闲'}
          </StatusBadge>
        </Inline>
        <Note>
          {probe
            ? `当前测点：${probe.label}。选择档位后测量；错误档位只给教学提示，不泄露真值。`
            : '先在系统框图 / 3D / 列表选择测点，再把虚拟表笔落到端子上。'}
        </Note>
        <JackRow aria-hidden="true">
          <Jack live={Boolean(probe)}>COM</Jack>
          <Jack live={Boolean(probe) && instrumentId.includes('vdc')}>VΩ</Jack>
          <Jack live={Boolean(probe) && instrumentId.includes('cont')}>))) </Jack>
        </JackRow>
        <Button
          type="button"
          disabled={!probe || disabled}
          onClick={onMeasure}
          aria-label="执行测量"
          style={{ minHeight: 44 }}
        >
          执行测量
        </Button>
      </SideMeta>

      <Body>
        <Lcd>
          <LcdMain role="status" aria-live="polite">
            {lcdMain}
          </LcdMain>
          <LcdSub>{lcdSub}</LcdSub>
        </Lcd>

        <div>
          <div style={{ marginBottom: 8, fontSize: 12, opacity: 0.8 }}>档位选择</div>
          <Dial role="radiogroup" aria-label="仪表档位">
            {instruments.map((instrument) => {
              const activeMode = instrument.id === (active?.id ?? instrumentId);
              return (
                <ModeButton
                  key={instrument.id}
                  type="button"
                  role="radio"
                  aria-checked={activeMode}
                  active={activeMode}
                  onClick={() => onInstrumentChange(instrument.id)}
                >
                  {shortModeLabel(instrument)}
                </ModeButton>
              );
            })}
          </Dial>
        </div>
      </Body>
    </Shell>
  );
}
