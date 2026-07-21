import { useState } from 'react';
import styled from '@emotion/styled';
import {
  ArrowRight,
  BatteryCharging,
  Broadcast,
  Compass,
  Lightning,
  SquaresFour,
  Wrench,
} from '@phosphor-icons/react';
import type { FaultDifficulty, FaultDomain, FaultScenario } from './model';

const domainMeta = {
  power: { label: '供电', Icon: BatteryCharging, color: '#b85f27', tint: '#fff1e6' },
  propulsion: { label: '动力', Icon: Lightning, color: '#236f65', tint: '#e8f4f0' },
  sensor: { label: '传感', Icon: Compass, color: '#286d9c', tint: '#e8f2f8' },
  comms: { label: '通信', Icon: Broadcast, color: '#705294', tint: '#f1ebf7' },
  assembly: { label: '装配', Icon: Wrench, color: '#536873', tint: '#eaf0f2' },
} satisfies Record<
  FaultDomain,
  { label: string; Icon: typeof Lightning; color: string; tint: string }
>;

const difficultyLabels: Record<FaultDifficulty, string> = {
  basic: '初级',
  intermediate: '中级',
  advanced: '高级',
};

const domainOrder: FaultDomain[] = ['power', 'propulsion', 'sensor', 'comms', 'assembly'];

const Library = styled.section`
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};
`;

const LibraryHeader = styled.div`
  display: flex;
  min-width: 0;
  align-items: end;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};

  h2 {
    margin: 0;
    font-size: 18px;
    line-height: 1.3;
  }

  span {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 13px;
  }
`;

const FilterBar = styled.div`
  display: flex;
  max-width: 100%;
  gap: 2px;
  overflow-x: auto;
  padding: 3px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surfaceSubtle};
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const FilterButton = styled.button<{ $active: boolean }>`
  display: inline-flex;
  min-width: max-content;
  min-height: 34px;
  align-items: center;
  gap: 6px;
  padding: 0 11px;
  border: 1px solid ${({ theme, $active }) => ($active ? theme.colors.borderStrong : 'transparent')};
  border-radius: ${({ theme }) => theme.radii.xs};
  background: ${({ theme, $active }) => ($active ? theme.colors.surface : 'transparent')};
  color: ${({ theme, $active }) => ($active ? theme.colors.text : theme.colors.textMuted)};
  font-size: 13px;
  font-weight: ${({ $active }) => ($active ? 700 : 600)};
  cursor: pointer;
  box-shadow: ${({ $active }) => ($active ? '0 1px 4px rgba(28, 52, 70, 0.08)' : 'none')};

  &:hover {
    color: ${({ theme }) => theme.colors.text};
    background: ${({ theme }) => theme.colors.surfaceRaised};
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.focusRing};
    outline-offset: 1px;
  }

  svg {
    width: 16px;
    height: 16px;
  }
`;

const FilterCount = styled.span`
  color: inherit;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 11px;
  opacity: 0.72;
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: ${({ theme }) => theme.spacing[3]};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const ScenarioCard = styled.button<{ $accent: string }>`
  position: relative;
  display: grid;
  min-width: 0;
  min-height: 184px;
  grid-template-rows: auto 1fr auto;
  gap: ${({ theme }) => theme.spacing[3]};
  overflow: hidden;
  padding: 0;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  text-align: left;
  cursor: pointer;
  transition:
    border-color ${({ theme }) => theme.transitions.fast},
    box-shadow ${({ theme }) => theme.transitions.fast};

  &:hover {
    border-color: ${({ $accent }) => $accent};
    box-shadow: ${({ theme }) => theme.shadows.raised};
  }

  &:focus-visible {
    outline: 3px solid ${({ theme }) => theme.colors.focusRing};
    outline-offset: 2px;
  }

  h3 {
    min-height: 42px;
    margin: ${({ theme }) => theme.spacing[2]} 0 0;
    font-size: 16px;
    line-height: 1.35;
  }

  p {
    margin: 0 ${({ theme }) => theme.spacing[4]};
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 13px;
    line-height: 1.55;
  }
`;

const CardIntro = styled.div<{ $tint: string }>`
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ $tint }) => $tint};
`;

const CardTopline = styled.div`
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[2]};
`;

const DomainIdentity = styled.span`
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
`;

const DomainIcon = styled.span<{ $accent: string }>`
  display: grid;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  place-items: center;
  border: 1px solid ${({ $accent }) => $accent};
  border-radius: ${({ theme }) => theme.radii.xs};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ $accent }) => $accent};

  svg {
    width: 18px;
    height: 18px;
  }
`;

const DomainLabel = styled.span<{ $accent: string }>`
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
  color: ${({ $accent }) => $accent};
  font-size: 12px;
  font-weight: 700;

`;

const Difficulty = styled.span<{ $difficulty: FaultDifficulty }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
  font-weight: 650;

  &::before {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: ${({ theme, $difficulty }) =>
      $difficulty === 'basic'
        ? theme.colors.success
        : $difficulty === 'intermediate'
          ? theme.colors.warning
          : theme.colors.danger};
    content: '';
  }
`;

const CardFooter = styled.div`
  display: flex;
  min-width: 0;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  margin: 0 ${({ theme }) => theme.spacing[4]} ${({ theme }) => theme.spacing[3]};
  padding-top: ${({ theme }) => theme.spacing[2]};
  border-top: 1px solid ${({ theme }) => theme.colors.border};
  color: ${({ theme }) => theme.colors.textSubtle};
  font-size: 11px;

  span {
    white-space: nowrap;
  }

  svg {
    width: 17px;
    height: 17px;
    margin-left: auto;
    color: ${({ theme }) => theme.colors.accent};
  }
`;

type DomainFilter = 'all' | FaultDomain;

export function ScenarioPicker({
  scenarios,
  onSelect,
}: {
  scenarios: FaultScenario[];
  onSelect: (scenarioId: string) => void;
}) {
  const [filter, setFilter] = useState<DomainFilter>('all');
  const visibleScenarios =
    filter === 'all' ? scenarios : scenarios.filter((scenario) => scenario.domain === filter);
  const filters = [
    { id: 'all' as const, label: '全部', count: scenarios.length, Icon: SquaresFour },
    ...domainOrder
      .map((domain) => ({
        id: domain,
        label: domainMeta[domain].label,
        count: scenarios.filter((scenario) => scenario.domain === domain).length,
        Icon: domainMeta[domain].Icon,
      }))
      .filter((item) => item.count > 0),
  ];

  return (
    <Library aria-label="故障诊断案例库">
      <LibraryHeader>
        <h2>诊断案例</h2>
        <span>{scenarios.length} 个可用案例</span>
      </LibraryHeader>

      <FilterBar role="tablist" aria-label="案例领域筛选">
        {filters.map((item) => (
          <FilterButton
            key={item.id}
            type="button"
            role="tab"
            aria-selected={filter === item.id}
            $active={filter === item.id}
            onClick={() => setFilter(item.id)}
          >
            <item.Icon weight="bold" aria-hidden="true" />
            {item.label}
            <FilterCount>{item.count}</FilterCount>
          </FilterButton>
        ))}
      </FilterBar>

      <Grid>
        {visibleScenarios.map((scenario) => {
          const meta = domainMeta[scenario.domain];
          const Icon = meta.Icon;
          return (
            <ScenarioCard
              key={scenario.id}
              type="button"
              $accent={meta.color}
              aria-label={`选择案例：${scenario.title}`}
              onClick={() => onSelect(scenario.id)}
            >
              <CardIntro $tint={meta.tint}>
                <CardTopline>
                  <DomainIdentity>
                    <DomainIcon $accent={meta.color}>
                      <Icon weight="bold" aria-hidden="true" />
                    </DomainIcon>
                    <DomainLabel $accent={meta.color}>{meta.label}</DomainLabel>
                  </DomainIdentity>
                  <Difficulty $difficulty={scenario.difficulty}>
                    {difficultyLabels[scenario.difficulty]}
                  </Difficulty>
                </CardTopline>
                <h3>{scenario.title}</h3>
              </CardIntro>
              <p>{scenario.summary}</p>
              <CardFooter>
                <span>现象 {scenario.symptoms.length}</span>
                <span>测点 {scenario.visibleProbeIds.length}</span>
                <span>关键 {scenario.requiredProbeIds.length}</span>
                <ArrowRight weight="bold" aria-hidden="true" />
              </CardFooter>
            </ScenarioCard>
          );
        })}
      </Grid>
    </Library>
  );
}
