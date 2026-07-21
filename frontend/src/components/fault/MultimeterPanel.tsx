import styled from '@emotion/styled';
import { Button, Inline, Stack, StatusBadge } from '@/components/ui/primitives';
import type { FaultCourseContent, FaultInstrument, FaultProbe } from './model';
import type { MeasurementResult } from './simulation';

const Shell = styled.div<{ $compact?: boolean }>`
  position: relative;
  display: grid;
  grid-template-columns: ${({ $compact }) =>
    $compact ? 'minmax(0, 1fr)' : 'minmax(230px, 300px) minmax(0, 1fr)'};
  gap: ${({ theme }) => theme.spacing[3]};
  padding: 16px;
  border: 3px solid #20262b;
  border-radius: ${({ theme }) => theme.radii.md};
  background: #e8b94c;
  color: #f5f7f8;
  box-shadow:
    inset 0 0 0 2px rgba(255, 255, 255, 0.2),
    0 12px 28px rgba(20, 28, 33, 0.22);

  &::before,
  &::after {
    position: absolute;
    top: 8px;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #555e62;
    box-shadow: inset 0 0 0 1px #171b1d;
    content: '';
  }

  &::before {
    left: 8px;
  }

  &::after {
    right: 8px;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: 1fr;
  }
`;

const Body = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: 14px;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: #20272c;
  border: 1px solid #0d1114;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
`;

const Lcd = styled.div`
  min-height: 96px;
  padding: 12px 14px;
  border: 6px solid #11171b;
  border-radius: 4px;
  background: #c8d3b5;
  box-shadow:
    inset 0 2px 8px rgba(31, 50, 37, 0.32),
    0 1px 0 rgba(255, 255, 255, 0.1);
  font-family: ${({ theme }) => theme.typography.mono};
  color: #17251d;
`;

const LcdMain = styled.div`
  font-size: 30px;
  line-height: 1.2;
  letter-spacing: 0;
  word-break: break-word;
`;

const LcdSub = styled.div`
  margin-top: 8px;
  color: rgba(23, 37, 29, 0.72);
  font-size: 12px;
  line-height: 1.45;
`;

const ControlDeck = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 154px;
  gap: 14px;
  align-items: center;

  @media (max-width: 760px) {
    grid-template-columns: 1fr;
  }
`;

const Dial = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
`;

const ModeButton = styled.button<{ active: boolean }>`
  min-height: 44px;
  padding: 8px 10px;
  border-radius: 3px;
  border: 1px solid
    ${({ active }) => (active ? '#f3c75c' : 'rgba(255,255,255,0.16)')};
  background: ${({ active }) =>
    active ? 'rgba(232, 185, 76, 0.2)' : 'rgba(255, 255, 255, 0.04)'};
  color: ${({ active }) => (active ? '#ffe7a8' : 'rgba(255,255,255,0.8)')};
  font-size: 12px;
  line-height: 1.35;
  text-align: center;
  cursor: pointer;

  &:hover {
    border-color: #e8b94c;
  }
`;

const RotaryPlate = styled.div`
  position: relative;
  width: 154px;
  height: 154px;
  margin: 0 auto;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 50%;
  background: repeating-conic-gradient(
    from -70deg,
    rgba(232, 185, 76, 0.7) 0deg 1deg,
    transparent 1deg 18deg
  );

  &::after {
    position: absolute;
    inset: 12px;
    border-radius: 50%;
    background: #20272c;
    content: '';
  }
`;

const RotaryKnob = styled.div<{ $angle: number }>`
  position: absolute;
  inset: 28px;
  z-index: 1;
  border: 3px solid #0b0e10;
  border-radius: 50%;
  background: radial-gradient(circle at 38% 32%, #566066 0%, #2a3034 48%, #101416 100%);
  box-shadow:
    inset 0 0 0 5px rgba(255, 255, 255, 0.04),
    0 5px 10px rgba(0, 0, 0, 0.4);
  transform: rotate(${({ $angle }) => $angle}deg);
  transition: transform 180ms ease;

  &::before {
    position: absolute;
    top: 8px;
    left: 50%;
    width: 4px;
    height: 28px;
    border-radius: 2px;
    background: #f1c65b;
    content: '';
    transform: translateX(-50%);
  }
`;

const JackRow = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
`;

const Jack = styled.div<{ live?: boolean; $tone: 'black' | 'red' | 'blue' }>`
  display: grid;
  min-height: 72px;
  place-items: center;
  align-content: center;
  gap: 6px;
  font-size: 11px;
  color: ${({ live }) => (live ? '#ffffff' : 'rgba(255,255,255,0.56)')};

  &::before {
    width: 34px;
    height: 34px;
    border: 7px solid
      ${({ $tone }) => ($tone === 'red' ? '#c8423e' : $tone === 'blue' ? '#477aa3' : '#101316')};
    border-radius: 50%;
    background: #080a0b;
    box-shadow:
      inset 0 0 0 2px #31373a,
      0 0 0 ${({ live }) => (live ? '2px rgba(255, 215, 115, 0.72)' : '1px rgba(255,255,255,0.12)')};
    content: '';
  }
`;

const SideMeta = styled(Stack)`
  gap: ${({ theme }) => theme.spacing[2]};
  padding: 14px;
  border: 1px solid #0d1114;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: #20272c;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06);
`;

const ProbeLabel = styled.div`
  min-height: 42px;
  padding: 8px 10px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 3px;
  background: #151a1e;
  color: rgba(255, 255, 255, 0.78);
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
  const activeIndex = Math.max(
    0,
    instruments.findIndex((item) => item.id === active?.id)
  );
  const dialAngle =
    instruments.length <= 1 ? 0 : -52 + (activeIndex / (instruments.length - 1)) * 104;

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
          <strong style={{ fontSize: 14 }}>DL-880 DIGITAL METER</strong>
          <StatusBadge tone={probe ? (compatible ? 'success' : 'warning') : 'neutral'}>
            {probe ? (compatible ? '表笔已锚定' : '档位可能不兼容') : '表笔空闲'}
          </StatusBadge>
        </Inline>
        <ProbeLabel>{probe ? `TP · ${probe.label}` : 'TP · --'}</ProbeLabel>
        <JackRow aria-hidden="true">
          <Jack $tone="black" live={Boolean(probe)}>COM</Jack>
          <Jack $tone="red" live={Boolean(probe) && instrumentId.includes('vdc')}>VΩ</Jack>
          <Jack $tone="blue" live={Boolean(probe) && instrumentId.includes('cont')}>)))</Jack>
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

        <ControlDeck>
          <div>
            <div style={{ marginBottom: 8, fontSize: 12, opacity: 0.8 }}>FUNCTION / RANGE</div>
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
          <RotaryPlate aria-hidden="true">
            <RotaryKnob $angle={dialAngle} />
          </RotaryPlate>
        </ControlDeck>
      </Body>
    </Shell>
  );
}
