import styled from '@emotion/styled';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useStore } from '@/store';
import { moduleNavItems } from '@/components/Layout/navigation';
import { fetchDashboard } from '@/services/api';
import {
  Badge,
  Button,
  ButtonRow,
  Hero,
  HeroEyebrow,
  HeroText,
  HeroTitle,
  PageShell,
  Panel,
  PanelHeader,
  PanelText,
  PanelTitle,
  SoftCard,
  SoftGrid,
  StatCard,
  StatGrid,
  StatLabel,
  StatValue,
} from '@/components/sim/Workbench';

const ModuleButton = styled.button`
  width: 100%;
  text-align: left;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
`;

const CardTitle = styled.div`
  margin: 8px 0 6px;
  font-size: 18px;
  font-weight: 700;
  color: #10263a;
`;

const CardText = styled.div`
  font-size: 14px;
  line-height: 1.7;
  color: #5d7588;
`;

const FeatureList = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
`;

const FeatureCard = styled(SoftCard)`
  min-height: 160px;
`;

const features = [
  ['实验导向', '按“认知 - 连接 - 装配 - 排故 - 飞行 - 复盘”串起教学流程。'],
  ['过程可见', '每个模块都有阶段状态、即时反馈和下一步建议。'],
  ['UI 重构', '从占位式页面切到统一工作台风格，适合继续深挖功能。'],
  ['继续扩展', '后续可以直接接入 3D 模型、评分 API、教学配置和作业记录。'],
];

export default function HomePage() {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useStore();
  const { data } = useQuery({
    queryKey: ['dashboard'],
    queryFn: fetchDashboard,
    enabled: isAuthenticated,
  });

  const modules = data?.modules ?? moduleNavItems.map((item) => ({
    key: item.key,
    title: item.label,
    description: item.description,
    progress: 0,
  }));

  return (
    <PageShell>
      <Hero>
        <HeroEyebrow>Unmanned Aerial System Lab</HeroEyebrow>
        <HeroTitle>无人机虚拟仿真实训平台</HeroTitle>
        <HeroText>
          当前版本已经收拢为一个统一的教学工作台。你可以从结构认知开始，也可以直接进入装配、电路、
          故障诊断和飞行训练，整个流程围绕“理解系统、完成操作、得到反馈”展开。
        </HeroText>
        <StatGrid>
          <StatCard>
            <StatLabel>实验板块</StatLabel>
            <StatValue>6</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>当前状态</StatLabel>
            <StatValue>可用</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>推荐入口</StatLabel>
            <StatValue>结构认知</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>登录身份</StatLabel>
            <StatValue>{isAuthenticated ? user?.name ?? '学员' : '访客'}</StatValue>
          </StatCard>
        </StatGrid>
        <ButtonRow style={{ marginTop: 22 }}>
          <Button onClick={() => navigate(isAuthenticated ? '/structure' : '/login')}>
            {isAuthenticated ? '进入实验工作台' : '登录并开始'}
          </Button>
          <Button variant="secondary" onClick={() => navigate('/learning')}>
            先看学习中心
          </Button>
        </ButtonRow>
      </Hero>

      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>实验模块</PanelTitle>
            <PanelText>每个模块都改成了可操作的面板，而不是单纯占位内容。</PanelText>
          </div>
          <Badge tone="blue">新版工作台</Badge>
        </PanelHeader>
        <SoftGrid>
          {modules.map((item) => (
            <ModuleButton key={item.key} onClick={() => navigate(`/${item.key}`)}>
              <SoftCard>
                <Badge tone="slate">{`进度 ${item.progress}%`}</Badge>
                <CardTitle>{item.title}</CardTitle>
                <CardText>{item.description}</CardText>
              </SoftCard>
            </ModuleButton>
          ))}
        </SoftGrid>
      </Panel>

      <Panel tone="accent">
        <PanelHeader>
          <div>
            <PanelTitle>这次重构解决了什么</PanelTitle>
            <PanelText>先把最影响可用性的部分做扎实，再继续补后端和高保真仿真。</PanelText>
          </div>
        </PanelHeader>
        <FeatureList>
          {features.map(([title, text]) => (
            <FeatureCard key={title}>
              <Badge tone="amber">{title}</Badge>
              <CardTitle>{title}</CardTitle>
              <CardText>{text}</CardText>
            </FeatureCard>
          ))}
        </FeatureList>
      </Panel>
    </PageShell>
  );
}
