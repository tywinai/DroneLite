import styled from '@emotion/styled';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, Lightning } from '@phosphor-icons/react';
import { scenarioDefinitions, type ScenarioDefinition } from '@/components/scenarios/registry';

type Accent = ScenarioDefinition['accent'];

const Page = styled.div`
  display: flex;
  flex-direction: column;
  gap: 22px;
  max-width: ${({ theme }) => theme.sizes.contentMax};
  margin: 0 auto;
  color: ${({ theme }) => theme.lab.text};
`;

const MissionHeader = styled.header`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 24px 28px;
  border: 1px solid rgba(56, 189, 248, 0.22);
  border-radius: 16px;
  background:
    radial-gradient(circle at 88% 20%, rgba(34, 211, 238, 0.14), transparent 46%),
    linear-gradient(135deg, rgba(11, 19, 32, 0.94) 0%, rgba(7, 13, 23, 0.96) 100%);
  box-shadow: 0 20px 48px rgba(2, 6, 14, 0.42);
`;

const Eyebrow = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: #67e8f9;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
`;

const Title = styled.h1`
  margin: 10px 0 8px;
  font-size: clamp(26px, 3vw, 34px);
  line-height: 1.15;
  color: #f8fafc;
`;

const Description = styled.p`
  max-width: 64ch;
  margin: 0;
  color: #94a3b8;
  font-size: 14px;
  line-height: 1.65;
`;

const BadgePill = styled.span<{ $accent?: Accent | 'slate' }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid
    ${({ $accent = 'blue' }) =>
      $accent === 'green'
        ? 'rgba(16, 185, 129, 0.36)'
        : $accent === 'cyan'
          ? 'rgba(34, 211, 238, 0.42)'
          : $accent === 'slate'
            ? 'rgba(148, 163, 184, 0.24)'
            : 'rgba(99, 102, 241, 0.4)'};
  background: ${({ $accent = 'blue' }) =>
    $accent === 'green'
      ? 'rgba(16, 185, 129, 0.14)'
      : $accent === 'cyan'
        ? 'rgba(34, 211, 238, 0.16)'
        : $accent === 'slate'
          ? 'rgba(148, 163, 184, 0.12)'
          : 'rgba(99, 102, 241, 0.16)'};
  color: ${({ $accent = 'blue' }) =>
    $accent === 'green'
      ? '#6ee7b7'
      : $accent === 'cyan'
        ? '#67e8f9'
        : $accent === 'slate'
          ? '#cbd5e1'
          : '#a5b4fc'};
  font-size: 12px;
  font-weight: 700;
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 18px;
`;

const MissionCard = styled.article<{ $accent: Accent }>`
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  border: 1px solid
    ${({ $accent }) =>
      $accent === 'green'
        ? 'rgba(16, 185, 129, 0.3)'
        : $accent === 'cyan'
          ? 'rgba(34, 211, 238, 0.34)'
          : 'rgba(129, 140, 248, 0.3)'};
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(13, 22, 37, 0.96) 0%, rgba(8, 14, 24, 0.98) 100%);
  box-shadow: 0 20px 44px rgba(2, 6, 14, 0.44);
  transition: transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease;

  &:hover {
    transform: translateY(-3px);
    border-color: ${({ $accent }) =>
      $accent === 'green' ? '#34d399' : $accent === 'cyan' ? '#22d3ee' : '#818cf8'};

    img {
      transform: scale(1.06);
    }
  }
`;

const CoverBox = styled.div`
  position: relative;
  height: 176px;
  overflow: hidden;
  background: #070d18;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 360ms cubic-bezier(0.16, 1, 0.3, 1);
  }

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, rgba(7, 13, 24, 0.15) 0%, rgba(8, 14, 24, 0.88) 100%);
  }
`;

const CoverHud = styled.div`
  position: absolute;
  z-index: 2;
  right: 16px;
  bottom: 12px;
  left: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
`;

const IconFrame = styled.div<{ $accent: Accent }>`
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border: 1px solid
    ${({ $accent }) =>
      $accent === 'green'
        ? 'rgba(52, 211, 153, 0.42)'
        : $accent === 'cyan'
          ? 'rgba(34, 211, 238, 0.46)'
          : 'rgba(129, 140, 248, 0.42)'};
  border-radius: 10px;
  background: rgba(7, 13, 24, 0.78);
  color: ${({ $accent }) =>
    $accent === 'green' ? '#6ee7b7' : $accent === 'cyan' ? '#67e8f9' : '#a5b4fc'};
  backdrop-filter: blur(8px);
`;

const MissionCode = styled.span`
  padding: 4px 8px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 6px;
  background: rgba(7, 13, 24, 0.74);
  color: #cbd5e1;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.12em;
`;

const CardBody = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: space-between;
  gap: 18px;
  padding: 18px 22px 22px;
`;

const CardTitle = styled.h2`
  margin: 0;
  font-size: 21px;
  color: #f8fafc;
`;

const CardSummary = styled.p`
  margin: 8px 0 0;
  color: #94a3b8;
  font-size: 13px;
  line-height: 1.68;
`;

const SpecRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 14px;
`;

const SpecTag = styled.span`
  padding: 4px 8px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 6px;
  background: rgba(6, 12, 22, 0.72);
  color: #cbd5e1;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 10px;
`;

const CardFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 14px;
  border-top: 1px solid rgba(148, 163, 184, 0.14);
`;

const LaunchButton = styled.button<{ $accent: Accent }>`
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 16px;
  border: 1px solid
    ${({ $accent }) =>
      $accent === 'green'
        ? 'rgba(52, 211, 153, 0.52)'
        : $accent === 'cyan'
          ? 'rgba(34, 211, 238, 0.56)'
          : 'rgba(129, 140, 248, 0.52)'};
  border-radius: 9px;
  background: ${({ $accent }) =>
    $accent === 'green'
      ? 'linear-gradient(135deg, #059669 0%, #0d9488 100%)'
      : $accent === 'cyan'
        ? 'linear-gradient(135deg, #0891b2 0%, #0284c7 100%)'
        : 'linear-gradient(135deg, #4f46e5 0%, #2563eb 100%)'};
  color: #f8fafc;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: transform 140ms ease, filter 140ms ease;

  &:hover {
    transform: translateY(-1px);
    filter: brightness(1.08);
  }
`;

const scenarioSpecs: Record<string, { code: string; specs: string[] }> = {
  'crop-protection': {
    code: 'SIM-OPS // 01',
    specs: ['T50 植保机', '实时喷幅覆盖', '断点续喷 SOP'],
  },
  surveying: {
    code: 'SIM-OPS // 02',
    specs: ['M350 RTK · P1/L2', 'RTK 固定解 · 6 GCP', '实时高程点云 · GSD'],
  },
  'drone-football': {
    code: 'SIM-OPS // 03',
    specs: ['3 分钟连续计时', '球笼碰撞物理', 'AI 对抗演练'],
  },
};

export default function ScenariosPage() {
  const navigate = useNavigate();

  return (
    <Page>
      <MissionHeader>
        <div>
          <Eyebrow>
            <Compass size={14} weight="bold" aria-hidden="true" />
            实训中心 / 场景模拟 · FIELD SIMULATOR
          </Eyebrow>
          <Title id="page-title" tabIndex={-1}>
            场景模拟
          </Title>
          <Description>
            选择一个应用场景直接进入沉浸式三维演练。场景结果只在当前页面保留，不计入训练成绩。
          </Description>
        </div>
        <BadgePill $accent="cyan">
          <Lightning size={13} weight="fill" aria-hidden="true" />
          即时体验
        </BadgePill>
      </MissionHeader>

      <Grid aria-label="可用模拟场景">
        {scenarioDefinitions.map((scenario) => {
          const Icon = scenario.icon;
          const meta = scenarioSpecs[scenario.id] ?? { code: 'SIM-OPS', specs: ['三维实景演练'] };
          return (
            <MissionCard key={scenario.id} $accent={scenario.accent}>
              <CoverBox>
                <img src={scenario.previewImage} alt="" aria-hidden="true" />
                <CoverHud>
                  <IconFrame $accent={scenario.accent}>
                    <Icon size={22} weight="duotone" aria-hidden="true" />
                  </IconFrame>
                  <MissionCode>{meta.code}</MissionCode>
                </CoverHud>
              </CoverBox>

              <CardBody>
                <div>
                  <CardTitle>{scenario.title}</CardTitle>
                  <CardSummary>{scenario.summary}</CardSummary>
                  <SpecRow>
                    {meta.specs.map((spec) => (
                      <SpecTag key={spec}>{spec}</SpecTag>
                    ))}
                  </SpecRow>
                </div>

                <CardFooter>
                  <BadgePill $accent="slate">无需任务</BadgePill>
                  <LaunchButton $accent={scenario.accent} onClick={() => navigate(scenario.path)}>
                    开始体验 <ArrowRight size={17} weight="bold" aria-hidden="true" />
                  </LaunchButton>
                </CardFooter>
              </CardBody>
            </MissionCard>
          );
        })}
      </Grid>
    </Page>
  );
}
