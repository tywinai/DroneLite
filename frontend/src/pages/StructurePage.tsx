import React, { useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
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
  PillTab,
  PillTabs,
  ProgressBar,
  ProgressFill,
  SoftCard,
  SoftGrid,
  StatCard,
  StatGrid,
  StatLabel,
  StatValue,
} from '@/components/sim/Workbench';
import { fetchModuleSnapshot } from '@/services/api';

const ModelStage = styled.div`
  display: grid;
  grid-template-columns: 220px 1fr;
  gap: 18px;

  @media (max-width: 900px) {
    grid-template-columns: 1fr;
  }
`;

const ComponentList = styled.div`
  display: grid;
  gap: 10px;
`;

const ComponentButton = styled.button<{ active: boolean }>`
  text-align: left;
  padding: 14px 16px;
  border-radius: 18px;
  border: 1px solid ${({ active }) => (active ? 'rgba(31, 110, 180, 0.26)' : 'rgba(16, 38, 58, 0.08)')};
  background: ${({ active }) => (active ? 'rgba(238, 245, 251, 0.98)' : 'rgba(255, 255, 255, 0.84)')};
  color: #10263a;
`;

const Blueprint = styled.div`
  min-height: 420px;
  padding: 26px;
  border-radius: 26px;
  background:
    linear-gradient(rgba(129, 171, 202, 0.08) 1px, transparent 1px),
    linear-gradient(90deg, rgba(129, 171, 202, 0.08) 1px, transparent 1px),
    linear-gradient(135deg, #081726 0%, #10253a 60%, #17314a 100%);
  background-size: 24px 24px, 24px 24px, auto;
  border: 1px solid rgba(135, 164, 191, 0.16);
  position: relative;
  overflow: hidden;
`;

const DroneCore = styled.div<{ mode: string }>`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: #e8eef2;
`;

const Body = styled.div<{ mode: string }>`
  position: relative;
  width: ${({ mode }) => (mode === 'systems' ? '340px' : '280px')};
  height: ${({ mode }) => (mode === 'systems' ? '340px' : '280px')};
  transition: all 220ms ease;
`;

const Arm = styled.div<{ rotate: string; mode: string }>`
  position: absolute;
  top: 50%;
  left: 50%;
  width: ${({ mode }) => (mode === 'exploded' ? '176px' : '156px')};
  height: 10px;
  transform: translate(-50%, -50%) rotate(${({ rotate }) => rotate});
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(237, 244, 248, 0.9), rgba(96, 152, 201, 0.8));
  box-shadow: 0 0 18px rgba(102, 163, 212, 0.28);
`;

const Hub = styled.div`
  position: absolute;
  top: 50%;
  left: 50%;
  width: 92px;
  height: 92px;
  transform: translate(-50%, -50%);
  border-radius: 24px;
  background: linear-gradient(135deg, #d3dde6 0%, #9ab8cf 100%);
  box-shadow: 0 20px 32px rgba(4, 17, 28, 0.22);
`;

const Motor = styled.div<{ top: string; left: string; label: string; highlighted: boolean; mode: string }>`
  position: absolute;
  top: ${({ top }) => top};
  left: ${({ left }) => left};
  width: ${({ mode }) => (mode === 'exploded' ? '70px' : '56px')};
  height: ${({ mode }) => (mode === 'exploded' ? '70px' : '56px')};
  transform: translate(-50%, -50%);
  border-radius: 18px;
  display: grid;
  place-items: center;
  background: ${({ highlighted }) => (highlighted ? 'rgba(224, 171, 70, 0.94)' : 'rgba(237, 244, 248, 0.92)')};
  color: ${({ highlighted }) => (highlighted ? '#46300b' : '#10304b')};
  font-size: 12px;
  font-weight: 700;
`;

const DetailList = styled.div`
  display: grid;
  gap: 12px;
`;

const structureComponents = [
  {
    id: 'frame',
    name: '机架',
    type: '结构主体',
    status: '完好',
    weight: '280 g',
    role: '承载所有动力、控制与载荷部件，决定布局和重心。',
    notes: ['X 型碳纤机架', '450 mm 轴距', '预留 PDB 与飞控安装孔位'],
    layer: '结构层',
    risk: 8,
  },
  {
    id: 'motor',
    name: '电机组',
    type: '动力输出',
    status: '额定',
    weight: '120 g x4',
    role: '将电能转化为推力，与桨叶和电调形成动力闭环。',
    notes: ['2212 无刷电机', '双顺双逆布局', '对应四个机臂端点'],
    layer: '动力层',
    risk: 15,
  },
  {
    id: 'controller',
    name: '飞控',
    type: '控制核心',
    status: '在线',
    weight: '45 g',
    role: '接收姿态与遥控数据，计算混控后输出到电调。',
    notes: ['STM32F4 控制板', '支持 IMU/GPS', '中层减震安装'],
    layer: '控制层',
    risk: 12,
  },
  {
    id: 'battery',
    name: '电池',
    type: '供电子系统',
    status: '满电',
    weight: '320 g',
    role: '提供主供电，并通过电源模块稳压给飞控和外围设备。',
    notes: ['3S 4000mAh', 'XT60 主电源接口', '建议中轴下方安装'],
    layer: '电源层',
    risk: 18,
  },
  {
    id: 'payload',
    name: '相机云台',
    type: '任务载荷',
    status: '待装',
    weight: '180 g',
    role: '提供图像采集和稳定输出，对续航与重心有明显影响。',
    notes: ['三轴云台', '减震挂载', '需重新平衡机体'],
    layer: '载荷层',
    risk: 9,
  },
];

const layerTips: Record<string, string[]> = {
  exploded: ['更适合讲解部件位置', '能快速识别动力与供电布局', '适合新手第一次熟悉机体'],
  assembled: ['贴近真实装机状态', '便于检查重心与安装顺序', '适合课前整机复核'],
  systems: ['按结构、动力、控制、电源分层', '适合讲授系统协同关系', '适合教师投屏演示'],
};

const StructurePage: React.FC = () => {
  const [selectedId, setSelectedId] = useState('frame');
  const [viewMode, setViewMode] = useState<'exploded' | 'assembled' | 'systems'>('exploded');
  const { data } = useQuery({
    queryKey: ['module', 'structure'],
    queryFn: () => fetchModuleSnapshot('structure'),
  });
  const components = ((data?.content.components as typeof structureComponents | undefined) ?? structureComponents);
  const selected = useMemo(
    () => components.find((item) => item.id === selectedId) ?? components[0],
    [components, selectedId]
  );

  return (
    <PageShell>
      <Hero>
        <HeroEyebrow>Structure Cognition</HeroEyebrow>
        <HeroTitle>从部件视角理解整机系统</HeroTitle>
        <HeroText>
          这一页不再只是“3D 区域”占位，而是把部件信息、系统层次和观察模式收在一个页面里，
          方便教学演示，也方便学生自己反复切换视角理解整机组成。
        </HeroText>
        <StatGrid>
          <StatCard>
            <StatLabel>部件数量</StatLabel>
            <StatValue>{components.length}</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>当前视角</StatLabel>
            <StatValue>{viewMode === 'exploded' ? '拆解' : viewMode === 'assembled' ? '整机' : '分层'}</StatValue>
          </StatCard>
          <StatCard>
            <StatLabel>选中部件</StatLabel>
            <StatValue>{selected.name}</StatValue>
          </StatCard>
        </StatGrid>
      </Hero>

      <LayoutGrid>
        <Panel tone="dark">
          <PanelHeader>
            <div>
              <PanelTitle>机体蓝图</PanelTitle>
              <PanelText>切换视图时，布局会同步提示更适合的教学场景。</PanelText>
            </div>
            <Badge tone="amber">{selected.layer}</Badge>
          </PanelHeader>
          <PillTabs style={{ marginBottom: 16 }}>
            <PillTab active={viewMode === 'exploded'} onClick={() => setViewMode('exploded')}>
              拆解视图
            </PillTab>
            <PillTab active={viewMode === 'assembled'} onClick={() => setViewMode('assembled')}>
              整机视图
            </PillTab>
            <PillTab active={viewMode === 'systems'} onClick={() => setViewMode('systems')}>
              系统分层
            </PillTab>
          </PillTabs>
          <ModelStage>
            <Blueprint>
              <DroneCore mode={viewMode}>
                <Body mode={viewMode}>
                  <Arm rotate="0deg" mode={viewMode} />
                  <Arm rotate="90deg" mode={viewMode} />
                  <Arm rotate="45deg" mode={viewMode} />
                  <Arm rotate="-45deg" mode={viewMode} />
                  <Hub />
                  <Motor top="16%" left="16%" label="M1" highlighted={selected.id === 'motor'} mode={viewMode}>
                    M1
                  </Motor>
                  <Motor top="16%" left="84%" label="M2" highlighted={selected.id === 'motor'} mode={viewMode}>
                    M2
                  </Motor>
                  <Motor top="84%" left="16%" label="M4" highlighted={selected.id === 'motor'} mode={viewMode}>
                    M4
                  </Motor>
                  <Motor top="84%" left="84%" label="M3" highlighted={selected.id === 'motor'} mode={viewMode}>
                    M3
                  </Motor>
                </Body>
              </DroneCore>
            </Blueprint>
            <DetailList>
              {layerTips[viewMode].map((tip) => (
                <SoftCard key={tip}>
                  <Badge tone="slate">观察提示</Badge>
                  <div style={{ marginTop: 10, lineHeight: 1.7 }}>{tip}</div>
                </SoftCard>
              ))}
              <SoftCard>
                <Badge tone="green">风险关注</Badge>
                <div style={{ marginTop: 12, fontSize: 14, color: '#446176' }}>部件装配/维护敏感度</div>
                <div style={{ marginTop: 8, fontSize: 26, fontWeight: 700 }}>{selected.risk}/20</div>
                <ProgressBar style={{ marginTop: 10 }}>
                  <ProgressFill value={selected.risk * 5} tone="amber" />
                </ProgressBar>
              </SoftCard>
            </DetailList>
          </ModelStage>
        </Panel>

        <div style={{ display: 'grid', gap: 20 }}>
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>部件列表</PanelTitle>
                <PanelText>点击任一部件查看其在整机中的角色。</PanelText>
              </div>
            </PanelHeader>
            <ComponentList>
              {components.map((item) => (
                <ComponentButton
                  key={item.id}
                  active={item.id === selected.id}
                  onClick={() => setSelectedId(item.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>{item.name}</div>
                      <div style={{ marginTop: 4, fontSize: 13, color: '#5d7588' }}>{item.type}</div>
                    </div>
                    <Badge tone={item.status === '待装' ? 'amber' : 'green'}>{item.status}</Badge>
                  </div>
                </ComponentButton>
              ))}
            </ComponentList>
          </Panel>

          <Panel tone="accent">
            <PanelHeader>
              <div>
                <PanelTitle>{selected.name}</PanelTitle>
                <PanelText>{selected.role}</PanelText>
              </div>
              <Badge tone="blue">{selected.weight}</Badge>
            </PanelHeader>
            <SoftGrid>
              {selected.notes.map((note) => (
                <SoftCard key={note}>
                  <div style={{ fontSize: 14, lineHeight: 1.7 }}>{note}</div>
                </SoftCard>
              ))}
            </SoftGrid>
          </Panel>
        </div>
      </LayoutGrid>
    </PageShell>
  );
};

export default StructurePage;
