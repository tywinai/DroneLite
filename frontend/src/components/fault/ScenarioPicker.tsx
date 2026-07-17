import styled from '@emotion/styled';
import { Inline, Stack, StatusBadge } from '@/components/ui/primitives';
import { WorkPanel } from '@/components/workbench';
import type { FaultDifficulty, FaultDomain, FaultScenario } from './model';
// Workbench scenario library entry

const domainLabels: Record<FaultDomain, string> = {
  power: '供电',
  propulsion: '动力',
  sensor: '传感',
  comms: '通信',
  assembly: '装配',
};

const difficultyLabels: Record<FaultDifficulty, string> = {
  basic: '初级',
  intermediate: '中级',
  advanced: '高级',
};

const difficultyTone: Record<FaultDifficulty, 'info' | 'warning' | 'danger'> = {
  basic: 'info',
  intermediate: 'warning',
  advanced: 'danger',
};

const domainOrder: FaultDomain[] = ['power', 'propulsion', 'sensor', 'comms', 'assembly'];

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: ${({ theme }) => theme.spacing[3]};
`;

const ScenarioCard = styled.button`
  display: flex;
  min-height: 148px;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[4]};
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  text-align: left;
  cursor: pointer;
  transition:
    border-color ${({ theme }) => theme.transitions.fast},
    background-color ${({ theme }) => theme.transitions.fast};

  &:hover {
    border-color: ${({ theme }) => theme.colors.accent};
    background: ${({ theme }) => theme.colors.surfaceRaised};
  }

  h3 {
    margin: 0;
    font-size: 16px;
    line-height: 1.35;
  }

  p {
    margin: 0;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 13px;
    line-height: 1.6;
  }
`;

const Cta = styled.span`
  margin-top: auto;
  color: ${({ theme }) => theme.colors.accent};
  font-size: 13px;
  font-weight: 650;
`;

const SectionTitle = styled.h2`
  margin: 0 0 ${({ theme }) => theme.spacing[3]};
  font-size: 15px;
`;

export function ScenarioPicker({
  scenarios,
  onSelect,
}: {
  scenarios: FaultScenario[];
  onSelect: (scenarioId: string) => void;
}) {
  const grouped = domainOrder
    .map((domain) => ({
      domain,
      items: scenarios.filter((scenario) => scenario.domain === domain),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <WorkPanel>
      <Stack gap={4}>
        <div>
          <h2 style={{ margin: 0, fontSize: 17 }}>案例库</h2>
          <p style={{ margin: '8px 0 0', color: 'inherit', fontSize: 13, lineHeight: 1.6, opacity: 0.78 }}>
            选择一个故障案例进入高级诊断工作台。练习模式侧重证据链与闭环验证。
          </p>
        </div>

        {grouped.map(({ domain, items }) => (
          <section key={domain} aria-label={`${domainLabels[domain]}案例`}>
            <SectionTitle>
              {domainLabels[domain]}
              <span style={{ marginLeft: 8, fontWeight: 500, opacity: 0.65 }}>（{items.length}）</span>
            </SectionTitle>
            <Grid>
              {items.map((scenario) => (
                <ScenarioCard
                  key={scenario.id}
                  type="button"
                  aria-label={`选择案例：${scenario.title}`}
                  onClick={() => onSelect(scenario.id)}
                >
                  <Inline wrap style={{ width: '100%', justifyContent: 'space-between' }}>
                    <StatusBadge tone="neutral">{domainLabels[scenario.domain]}</StatusBadge>
                    <StatusBadge tone={difficultyTone[scenario.difficulty]}>
                      {difficultyLabels[scenario.difficulty]}
                    </StatusBadge>
                  </Inline>
                  <h3>{scenario.title}</h3>
                  <p>{scenario.summary}</p>
                  <Cta>进入诊断</Cta>
                </ScenarioCard>
              ))}
            </Grid>
          </section>
        ))}
      </Stack>
    </WorkPanel>
  );
}
