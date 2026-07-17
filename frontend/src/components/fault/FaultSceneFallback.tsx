import styled from '@emotion/styled';
import { StatusBadge } from '@/components/ui/primitives';
import type { FaultCourseContent, FaultScenario } from './model';
import { getProbe } from './model';

const List = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: ${({ theme }) => theme.spacing[2]};
`;

const Item = styled.button<{ selected: boolean; measured: boolean }>`
  min-height: 72px;
  padding: ${({ theme }) => theme.spacing[3]};
  border: 1px solid
    ${({ theme, selected, measured }) =>
      selected ? theme.colors.accent : measured ? theme.colors.success : theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, selected, measured }) =>
    selected ? theme.colors.accentSubtle : measured ? theme.colors.successSubtle : theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  text-align: left;
  cursor: pointer;

  strong {
    display: block;
    margin-bottom: 6px;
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
  return (
    <List aria-label="测点列表">
      {scenario.visibleProbeIds.map((probeId) => {
        const probe = getProbe(course, probeId);
        if (!probe) return null;
        const selected = selectedProbeId === probeId;
        const measured = measuredProbeIds.includes(probeId);
        return (
          <Item
            key={probeId}
            type="button"
            selected={selected}
            measured={measured}
            aria-pressed={selected}
            aria-label={`选择测点 ${probe.label}`}
            onClick={() => onSelectProbe(probeId)}
          >
            <strong>{probe.label}</strong>
            <StatusBadge tone={measured ? 'success' : selected ? 'info' : 'neutral'}>
              {measured ? '已测' : selected ? '已选' : '可选'}
            </StatusBadge>
          </Item>
        );
      })}
    </List>
  );
}
