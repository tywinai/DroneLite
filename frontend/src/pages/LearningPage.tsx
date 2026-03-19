import {
  Badge,
  Hero,
  HeroEyebrow,
  HeroText,
  HeroTitle,
  LayoutGrid,
  PageShell,
  Panel,
  PanelHeader,
  PanelText,
  PanelTitle,
  ProgressBar,
  ProgressFill,
  SoftCard,
  SoftGrid,
  StatCard,
  StatGrid,
  StatLabel,
  StatValue,
} from '@/components/sim/Workbench';
import { useQuery } from '@tanstack/react-query';
import { fetchLearningSummary } from '@/services/api';

const summary = {
  completed: 4,
  total: 6,
  average: 86,
  duration: 14.5,
};

const modules = [
  ['结构认知', 100, '已掌握基础部件层级'],
  ['电路连接', 82, '还需补强供电与信号链差异'],
  ['装配实训', 76, '工艺顺序基本完成，但稳定性还不够'],
  ['故障诊断', 90, '能够利用测点做出正确推理'],
  ['飞行仿真', 48, '刚开始，建议先练油门和悬停'],
  ['学习中心', 100, '已具备复盘基础数据'],
];

const records = [
  ['2026-03-17', '结构认知', '95 分', '视图切换与部件理解完整'],
  ['2026-03-17', '电路连接', '84 分', '少接了一条 GPS 到飞控链路'],
  ['2026-03-16', '装配实训', '78 分', '电调与飞控安装顺序出错一次'],
  ['2026-03-16', '故障诊断', '90 分', '定位到稳压级问题，推理完整'],
];

const suggestions = [
  '优先重复飞行仿真中的悬停训练，把油门控制稳定在 55% 左右。',
  '电路连接模块可以再做一轮，只看供电链路，强化主电与 5V 稳压的区别。',
  '装配模块建议在 3 分钟内完成全流程，减少顺序性错误。',
];

const LearningPage: React.FC = () => {
  const { data } = useQuery({
    queryKey: ['learning-summary'],
    queryFn: fetchLearningSummary,
  });
  const learningSummary = data?.summary ?? summary;
  const learningModules = data?.modules ?? modules;
  const learningRecords = data?.records ?? records;
  const learningSuggestions = data?.suggestions ?? suggestions;
  const completion = Math.round((learningSummary.completed / learningSummary.total) * 100);

  return (
    <PageShell>
      <Hero>
        <HeroEyebrow>Learning Center</HeroEyebrow>
        <HeroTitle>把实验结果汇总成能复盘的数据</HeroTitle>
        <HeroText>
          学习中心不再只是静态卡片，而是把每个模块的完成率、最近记录和下一步建议集中展示。
          后续接后端后，这一页可以直接接入学生真实实验档案。
        </HeroText>
        <StatGrid>
          <StatCard>
            <StatLabel>完成率</StatLabel>
            <StatValue>{completion}%</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>平均成绩</StatLabel>
            <StatValue>{learningSummary.average}</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>累计时长</StatLabel>
            <StatValue>{learningSummary.duration} h</StatValue>
          </StatCard>
        </StatGrid>
      </Hero>

      <LayoutGrid>
        <div style={{ display: 'grid', gap: 20 }}>
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>模块进度</PanelTitle>
                <PanelText>每个实验板块现在都能从结果页看到自己的成熟度。</PanelText>
              </div>
            </PanelHeader>
            <SoftGrid>
              {learningModules.map(([name, value, text]) => (
                <SoftCard key={name}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ fontWeight: 700 }}>{name}</div>
                    <Badge tone={Number(value) >= 85 ? 'green' : Number(value) >= 60 ? 'amber' : 'red'}>
                      {value}%
                    </Badge>
                  </div>
                  <div style={{ marginTop: 10, fontSize: 13, lineHeight: 1.7, color: '#597184' }}>{text}</div>
                  <ProgressBar style={{ marginTop: 12 }}>
                    <ProgressFill value={Number(value)} tone={Number(value) >= 85 ? 'green' : Number(value) >= 60 ? 'amber' : 'red'} />
                  </ProgressBar>
                </SoftCard>
              ))}
            </SoftGrid>
          </Panel>

          <Panel tone="accent">
            <PanelHeader>
              <div>
                <PanelTitle>学习建议</PanelTitle>
                <PanelText>根据当前模块表现给出下一轮练习方向。</PanelText>
              </div>
            </PanelHeader>
            <div style={{ display: 'grid', gap: 12 }}>
              {learningSuggestions.map((item) => (
                <SoftCard key={item}>
                  <div style={{ fontSize: 14, lineHeight: 1.8 }}>{item}</div>
                </SoftCard>
              ))}
            </div>
          </Panel>
        </div>

        <Panel>
          <PanelHeader>
            <div>
              <PanelTitle>最近实验记录</PanelTitle>
              <PanelText>保留最近几次练习的得分和简短反馈。</PanelText>
            </div>
          </PanelHeader>
          <div style={{ display: 'grid', gap: 12 }}>
            {learningRecords.map(([date, module, score, note]) => (
              <SoftCard key={`${date}-${module}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>{module}</div>
                    <div style={{ marginTop: 4, fontSize: 13, color: '#5d7588' }}>{date}</div>
                  </div>
                  <Badge tone="blue">{score}</Badge>
                </div>
                <div style={{ marginTop: 10, fontSize: 14, lineHeight: 1.7, color: '#4e697d' }}>{note}</div>
              </SoftCard>
            ))}
          </div>
        </Panel>
      </LayoutGrid>
    </PageShell>
  );
};

export default LearningPage;
