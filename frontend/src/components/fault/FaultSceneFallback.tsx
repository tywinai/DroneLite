import styled from '@emotion/styled';
import { ArrowRight, CheckCircle, Crosshair } from '@phosphor-icons/react';
import type { FaultCourseContent, FaultProbeKind, FaultScenario } from './model';
import { getProbe } from './model';

const kindLabels: Record<FaultProbeKind, string> = {
  'voltage-dc': '直流电压',
  continuity: '通断检测',
  'usb-enum': 'USB 识别',
  'prearm-flag': '预飞状态',
  'motor-spin': '电机状态',
  'rf-link': '射频链路',
  'sensor-status': '传感状态',
};

const Shell = styled.section`
  display: grid;
  height: 100%;
  min-width: 0;
  grid-template-rows: auto auto minmax(0, 1fr);
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surface};
`;

const Summary = styled.div`
  display: flex;
  min-width: 0;
  min-height: 48px;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: 0 ${({ theme }) => theme.spacing[4]};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  strong {
    font-size: 14px;
  }

  span {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 12px;
  }
`;

const ColumnHeader = styled.div`
  display: grid;
  min-height: 36px;
  grid-template-columns: minmax(210px, 1.4fr) minmax(150px, 0.9fr) 120px 82px 24px;
  gap: ${({ theme }) => theme.spacing[3]};
  align-items: center;
  padding: 0 ${({ theme }) => theme.spacing[4]};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.surfaceSubtle};
  color: ${({ theme }) => theme.colors.textSubtle};
  font-size: 11px;
  font-weight: 700;

  @media (max-width: 760px) {
    display: none;
  }
`;

const List = styled.div`
  min-height: 0;
  overflow: auto;
`;

const Item = styled.button<{ $selected: boolean; $measured: boolean }>`
  display: grid;
  width: 100%;
  min-height: 68px;
  grid-template-columns: minmax(210px, 1.4fr) minmax(150px, 0.9fr) 120px 82px 24px;
  gap: ${({ theme }) => theme.spacing[3]};
  align-items: center;
  padding: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[4]};
  border: 0;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme, $selected, $measured }) =>
    $selected
      ? theme.colors.accentSubtle
      : $measured
        ? theme.colors.successSubtle
        : theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  text-align: left;
  cursor: pointer;
  transition: background-color ${({ theme }) => theme.transitions.fast};

  &:last-of-type {
    border-bottom: 0;
  }

  &:hover {
    background: ${({ theme, $selected, $measured }) =>
      $selected
        ? theme.colors.accentSubtle
        : $measured
          ? theme.colors.successSubtle
          : theme.colors.surfaceRaised};
  }

  &:focus-visible {
    position: relative;
    z-index: 1;
    outline: 3px solid ${({ theme }) => theme.colors.focusRing};
    outline-offset: -3px;
  }

  @media (max-width: 760px) {
    min-height: 78px;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      'identity status'
      'metadata arrow';
    gap: 6px ${({ theme }) => theme.spacing[2]};
    padding: ${({ theme }) => theme.spacing[3]};
  }
`;

const Identity = styled.span`
  display: flex;
  min-width: 0;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};

  strong {
    min-width: 0;
    overflow: hidden;
    font-size: 14px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @media (max-width: 760px) {
    grid-area: identity;
  }
`;

const ProbeCode = styled.span`
  display: inline-flex;
  min-width: 44px;
  min-height: 28px;
  flex: 0 0 44px;
  align-items: center;
  justify-content: center;
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.xs};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.textMuted};
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 11px;
  font-weight: 700;
`;

const NodeLabel = styled.span`
  min-width: 0;
  overflow: hidden;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;

  @media (max-width: 760px) {
    display: none;
  }
`;

const KindLabel = styled.span`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;

  @media (max-width: 760px) {
    grid-area: metadata;
    padding-left: 56px;

    &::after {
      margin-left: 8px;
      color: ${({ theme }) => theme.colors.textSubtle};
      content: attr(data-node);
    }
  }
`;

const State = styled.span<{ $selected: boolean; $measured: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: ${({ theme, $selected, $measured }) =>
    $selected ? theme.colors.accent : $measured ? theme.colors.success : theme.colors.textMuted};
  font-size: 12px;
  font-weight: 700;

  svg {
    width: 16px;
    height: 16px;
  }

  @media (max-width: 760px) {
    grid-area: status;
  }
`;

const RowArrow = styled(ArrowRight)`
  width: 17px;
  height: 17px;
  color: ${({ theme }) => theme.colors.accent};

  @media (max-width: 760px) {
    grid-area: arrow;
  }
`;

export function FaultSceneFallback({
  course,
  scenario,
  selectedProbeId,
  measuredProbeIds,
  onSelectProbe,
}: {
  course: FaultCourseContent;
  scenario: FaultScenario;
  selectedProbeId: string | null;
  measuredProbeIds: string[];
  onSelectProbe: (probeId: string) => void;
}) {
  const measuredCount = scenario.visibleProbeIds.filter((probeId) =>
    measuredProbeIds.includes(probeId)
  ).length;

  return (
    <Shell aria-label="测点列表">
      <Summary>
        <strong>测点矩阵</strong>
        <span>
          已测 {measuredCount}/{scenario.visibleProbeIds.length}
        </span>
      </Summary>
      <ColumnHeader aria-hidden="true">
        <span>测点</span>
        <span>所属模块</span>
        <span>测量类型</span>
        <span>状态</span>
        <span />
      </ColumnHeader>
      <List>
        {scenario.visibleProbeIds.map((probeId, index) => {
          const probe = getProbe(course, probeId);
          if (!probe) return null;
          const node = course.systems.find((system) => system.id === probe.nodeId);
          const selected = selectedProbeId === probeId;
          const measured = measuredProbeIds.includes(probeId);
          return (
            <Item
              key={probeId}
              type="button"
              $selected={selected}
              $measured={measured}
              aria-pressed={selected}
              aria-label={`选择测点 ${probe.label}`}
              onClick={() => onSelectProbe(probeId)}
            >
              <Identity>
                <ProbeCode>TP{String(index + 1).padStart(2, '0')}</ProbeCode>
                <strong>{probe.label}</strong>
              </Identity>
              <NodeLabel>{node?.label ?? probe.nodeId}</NodeLabel>
              <KindLabel data-node={node?.label ?? probe.nodeId}>{kindLabels[probe.kind]}</KindLabel>
              <State $selected={selected} $measured={measured}>
                {selected ? (
                  <Crosshair weight="bold" aria-hidden="true" />
                ) : measured ? (
                  <CheckCircle weight="fill" aria-hidden="true" />
                ) : null}
                {selected ? '已选' : measured ? '已测' : '待测'}
              </State>
              <RowArrow weight="bold" aria-hidden="true" />
            </Item>
          );
        })}
      </List>
    </Shell>
  );
}
