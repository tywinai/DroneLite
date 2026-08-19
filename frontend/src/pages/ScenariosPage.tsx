import styled from '@emotion/styled';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import { Button, Inline, Panel, Stack, StatusBadge } from '@/components/ui/primitives';
import { PageHeader } from '@/components/workbench';
import { scenarioDefinitions } from '@/components/scenarios/registry';

const Page = styled(Stack)`
  max-width: ${({ theme }) => theme.sizes.contentMax};
  margin: 0 auto;
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: ${({ theme }) => theme.spacing[4]};
`;

const Card = styled(Panel)`
  min-height: 270px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: ${({ theme }) => theme.spacing[5]};
`;

const IconFrame = styled.div<{ $accent: 'green' | 'blue' }>`
  width: 56px;
  height: 56px;
  display: grid;
  place-items: center;
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme, $accent }) =>
    $accent === 'green' ? theme.colors.successSubtle : theme.colors.accentSubtle};
  color: ${({ theme, $accent }) =>
    $accent === 'green' ? theme.colors.success : theme.colors.accent};
`;

export default function ScenariosPage() {
  const navigate = useNavigate();
  return (
    <Page gap={5}>
      <PageHeader
        eyebrow="实训中心 / 场景模拟"
        title="场景模拟"
        description="选择一个应用场景直接开始体验。场景结果只在当前页面保留，不计入训练成绩。"
        status={<StatusBadge tone="info">即时体验</StatusBadge>}
      />
      <Grid aria-label="可用模拟场景">
        {scenarioDefinitions.map((scenario) => {
          const Icon = scenario.icon;
          return (
            <Card key={scenario.id}>
              <Stack gap={4}>
                <IconFrame $accent={scenario.accent}>
                  <Icon size={30} weight="duotone" aria-hidden="true" />
                </IconFrame>
                <div>
                  <h2 style={{ margin: 0, fontSize: 22 }}>{scenario.title}</h2>
                  <p
                    style={{
                      margin: '10px 0 0',
                      color: 'var(--scenario-muted, #5e7180)',
                      lineHeight: 1.65,
                    }}
                  >
                    {scenario.summary}
                  </p>
                </div>
              </Stack>
              <Inline style={{ justifyContent: 'space-between' }}>
                <StatusBadge tone="neutral">无需任务</StatusBadge>
                <Button onClick={() => navigate(scenario.path)}>
                  开始体验 <ArrowRight size={18} aria-hidden="true" />
                </Button>
              </Inline>
            </Card>
          );
        })}
      </Grid>
    </Page>
  );
}
