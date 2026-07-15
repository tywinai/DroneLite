import React, { useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import {
  Badge,
  Button,
  ButtonRow,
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
  StatCard,
  StatGrid,
  StatLabel,
  StatValue,
} from '@/components/sim/Workbench';
import { fetchModuleSnapshot } from '@/services/api';

const MeasureGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
`;

const MeasureButton = styled.button<{ tested: boolean }>`
  padding: 14px;
  border-radius: 18px;
  text-align: left;
  border: 1px solid ${({ tested }) => (tested ? 'rgba(27, 138, 102, 0.24)' : 'rgba(16, 38, 58, 0.08)')};
  background: ${({ tested }) => (tested ? 'rgba(234, 248, 243, 0.96)' : 'rgba(255, 255, 255, 0.9)')};
`;

const findings = {
  battery: '11.4 V，电池端正常。',
  input: '主电输入 11.3 V，进入电源模块前正常。',
  regulator: '稳压输出 0.0 V，控制链路未得到 5V。',
  esc: 'ESC 供电存在，但飞控无 5V 输出。',
  usb: 'USB 接入后飞控可枚举，说明核心板不一定损坏。',
};

const correctCause = 'power-module';

const FaultPage: React.FC = () => {
  const { data } = useQuery({
    queryKey: ['module', 'fault'],
    queryFn: () => fetchModuleSnapshot('fault'),
  });
  const dynamicFindings = ((data?.content.findings as typeof findings | undefined) ?? findings);
  const dynamicCauses =
    ((data?.content.causes as Array<{ id: string; label: string }> | undefined) ?? [
      { id: 'battery-pack', label: '电池损坏或压降严重' },
      { id: 'power-module', label: '电源模块稳压级失效' },
      { id: 'controller', label: '飞控板本体损坏' },
      { id: 'receiver', label: '接收机短路拖垮 5V 总线' },
    ]);
  const answer = (data?.content.correctCause as string | undefined) ?? correctCause;
  const [checked, setChecked] = useState<string[]>([]);
  const [selectedCause, setSelectedCause] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const progress = Math.round((checked.length / Object.keys(dynamicFindings).length) * 100);
  const result = useMemo(() => {
    if (!submitted) {
      return null;
    }

    if (selectedCause === answer) {
      return 'correct';
    }

    return 'wrong';
  }, [answer, selectedCause, submitted]);

  const checkPoint = (id: keyof typeof findings) => {
    if (checked.includes(id)) {
      return;
    }
    setChecked((prev) => [...prev, id]);
  };

  return (
    <PageShell>
      <Hero>
        <HeroEyebrow>Fault Diagnosis</HeroEyebrow>
        <HeroTitle>让排故流程变得有依据</HeroTitle>
        <HeroText>
          当前案例聚焦“飞控不上电”。学生可以按测点逐步获取数据，再选择故障根因。这样故障页不再只是静态文案，
          而是具备最基本的测量、分析和提交闭环。
        </HeroText>
        <StatGrid>
          <StatCard>
            <StatLabel>场景难度</StatLabel>
            <StatValue>中级</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>测点覆盖</StatLabel>
            <StatValue>{progress}%</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>当前结论</StatLabel>
            <StatValue>{submitted ? (result === 'correct' ? '已定位' : '待修正') : '待提交'}</StatValue>
          </StatCard>
        </StatGrid>
      </Hero>

      <LayoutGrid>
        <Panel tone="dark">
          <PanelHeader>
            <div>
              <PanelTitle>故障现象</PanelTitle>
              <PanelText>无人机上电后飞控无指示灯，无法解锁，但电池电压看起来正常。</PanelText>
            </div>
            <Badge tone="red">供电异常</Badge>
          </PanelHeader>
          <SoftCard style={{ background: 'rgba(255,255,255,0.06)', color: '#edf4f7' }}>
            <div style={{ fontSize: 15, lineHeight: 1.8 }}>
              观察到的症状:
              <br />
              1. 电池端电压正常。
              <br />
              2. 飞控 5V 不存在。
              <br />
              3. USB 接入后设备可被识别。
            </div>
          </SoftCard>
          <div style={{ marginTop: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, color: '#d4e0e8' }}>
              <span>测量进度</span>
              <span>{progress}%</span>
            </div>
            <ProgressBar>
              <ProgressFill value={progress} tone="amber" />
            </ProgressBar>
          </div>
          <MeasureGrid style={{ marginTop: 18 }}>
            {Object.entries(dynamicFindings).map(([id, text]) => {
              const tested = checked.includes(id);
              return (
                <MeasureButton key={id} tested={tested} onClick={() => checkPoint(id as keyof typeof findings)}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ fontWeight: 700 }}>{id}</div>
                    <Badge tone={tested ? 'green' : 'slate'}>{tested ? '已测' : '未测'}</Badge>
                  </div>
                  <div style={{ marginTop: 8, fontSize: 13, color: tested ? '#1f5f45' : '#5d7588' }}>
                    {tested ? text : '点击执行测量'}
                  </div>
                </MeasureButton>
              );
            })}
          </MeasureGrid>
        </Panel>

        <div style={{ display: 'grid', gap: 20 }}>
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>可能原因</PanelTitle>
                <PanelText>测完关键点后再给结论，避免纯猜测式答题。</PanelText>
              </div>
            </PanelHeader>
            <div style={{ display: 'grid', gap: 10 }}>
              {dynamicCauses.map(({ id: value, label }) => (
                <label
                  key={value}
                  style={{
                    display: 'flex',
                    gap: 10,
                    padding: '14px 16px',
                    borderRadius: 18,
                    border: '1px solid rgba(16, 38, 58, 0.08)',
                    background: 'rgba(255,255,255,0.88)',
                  }}
                >
                  <input
                    type="radio"
                    checked={selectedCause === value}
                    onChange={() => setSelectedCause(value)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            <ButtonRow style={{ marginTop: 16 }}>
              <Button
                onClick={() => setSubmitted(true)}
                disabled={!selectedCause || checked.length < 2}
              >
                提交诊断
              </Button>
            </ButtonRow>
            {submitted ? (
              <SoftCard style={{ marginTop: 16 }}>
                <Badge tone={result === 'correct' ? 'green' : 'red'}>
                  {result === 'correct' ? '诊断正确' : '诊断偏差'}
                </Badge>
                <div style={{ marginTop: 12, fontSize: 14, lineHeight: 1.8 }}>
                  {result === 'correct'
                    ? '根据“电池正常、主输入正常、稳压输出为 0、USB 可识别”可以判断问题位于电源模块稳压级。'
                    : '当前结论和测量值不一致。重点检查“稳压输出 0V、USB 正常”这两个线索。'}
                </div>
              </SoftCard>
            ) : null}
          </Panel>

          <Panel tone="accent">
            <PanelHeader>
              <div>
                <PanelTitle>推理提示</PanelTitle>
                <PanelText>页面不直接给答案，但会把诊断逻辑说清楚。</PanelText>
              </div>
            </PanelHeader>
            <div style={{ display: 'grid', gap: 10 }}>
              <SoftCard>
                电池端正常，说明主电源不是首要嫌疑。
              </SoftCard>
              <SoftCard>
                USB 能识别飞控，说明飞控 MCU 不是完全失效。
              </SoftCard>
              <SoftCard>
                5V 输出丢失，优先怀疑稳压链路或电源模块本身。
              </SoftCard>
            </div>
          </Panel>
        </div>
      </LayoutGrid>
    </PageShell>
  );
};

export default FaultPage;
