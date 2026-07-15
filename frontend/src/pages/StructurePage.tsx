import { useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import {
  EmptyState,
  ErrorState,
  Inline,
  LoadingState,
  Stack,
  StatusBadge,
} from '@/components/ui/primitives';
import {
  FeedbackBanner,
  PageHeader,
  WorkPanel,
  WorkspaceLayout,
} from '@/components/workbench';
import { fetchModuleSnapshot } from '@/services/api';

type ViewMode = 'exploded' | 'assembled' | 'systems';

interface StructureComponent {
  id: string;
  name: string;
  type: string;
  status: string;
  weight: string;
  role: string;
  notes: string[];
  layer: string;
}

const Page = styled(Stack)`
  gap: ${({ theme }) => theme.spacing[5]};
`;

const PanelHeading = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  margin-bottom: ${({ theme }) => theme.spacing[4]};

  h2,
  h3 {
    margin: 0;
    font-size: 17px;
  }

  p {
    margin: ${({ theme }) => theme.spacing[1]} 0 0;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 13px;
    line-height: 1.6;
  }
`;

const ViewTabs = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing[2]};
  margin-bottom: ${({ theme }) => theme.spacing[4]};
  overflow-x: auto;
`;

const ViewTab = styled.button<{ selected: boolean }>`
  min-height: 44px;
  flex: 0 0 auto;
  padding: 0 ${({ theme }) => theme.spacing[3]};
  border: 1px solid
    ${({ theme, selected }) => (selected ? theme.colors.accent : theme.colors.borderStrong)};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, selected }) =>
    selected ? theme.colors.accentSubtle : theme.colors.surface};
  color: ${({ theme, selected }) => (selected ? theme.colors.accent : theme.colors.text)};
  font-weight: 650;
  cursor: pointer;
`;

const Blueprint = styled.div`
  position: relative;
  min-height: 430px;
  overflow: hidden;
  border: 1px solid rgba(225, 236, 243, 0.16);
  border-radius: ${({ theme }) => theme.radii.md};
  background:
    linear-gradient(rgba(129, 171, 202, 0.1) 1px, transparent 1px),
    linear-gradient(90deg, rgba(129, 171, 202, 0.1) 1px, transparent 1px),
    ${({ theme }) => theme.colors.surfaceInverse};
  background-size: 24px 24px;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: 360px;
  }
`;

const FrontMarker = styled.div`
  position: absolute;
  top: ${({ theme }) => theme.spacing[3]};
  left: 50%;
  color: ${({ theme }) => theme.colors.textInverse};
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  transform: translateX(-50%);
`;

const DroneBody = styled.div<{ mode: ViewMode }>`
  position: absolute;
  top: 52%;
  left: 50%;
  width: ${({ mode }) => (mode === 'exploded' ? '330px' : '292px')};
  height: ${({ mode }) => (mode === 'exploded' ? '330px' : '292px')};
  max-width: 78vw;
  max-height: 78vw;
  transform: translate(-50%, -50%);
  transition:
    width ${({ theme }) => theme.transitions.normal},
    height ${({ theme }) => theme.transitions.normal};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 260px;
    height: 260px;
  }
`;

const Arm = styled.div<{ rotate: number; highlighted: boolean }>`
  position: absolute;
  top: 50%;
  left: 50%;
  width: 88%;
  height: 12px;
  border: 2px solid
    ${({ theme, highlighted }) => (highlighted ? theme.colors.warning : '#92afc4')};
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ highlighted }) =>
    highlighted ? 'rgba(224, 171, 70, 0.22)' : 'rgba(225, 236, 243, 0.14)'};
  transform: translate(-50%, -50%) rotate(${({ rotate }) => rotate}deg);
`;

const Hub = styled.div<{ highlighted: boolean }>`
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 2;
  width: 86px;
  height: 86px;
  display: grid;
  place-items: center;
  border: 3px solid
    ${({ theme, highlighted }) => (highlighted ? theme.colors.warning : '#dce7ee')};
  border-radius: ${({ theme }) => theme.radii.md};
  background: #8daec4;
  color: #102333;
  font-size: 11px;
  font-weight: 800;
  transform: translate(-50%, -50%);
`;

const Motor = styled.div<{ top: string; left: string; highlighted: boolean }>`
  position: absolute;
  top: ${({ top }) => top};
  left: ${({ left }) => left};
  z-index: 3;
  width: 54px;
  height: 54px;
  display: grid;
  place-items: center;
  border: 3px solid
    ${({ theme, highlighted }) => (highlighted ? theme.colors.warning : '#dce7ee')};
  border-radius: 50%;
  background: ${({ highlighted }) => (highlighted ? '#f0c66d' : '#edf3f6')};
  color: #102333;
  font-size: 12px;
  font-weight: 800;
  transform: translate(-50%, -50%);
`;

const ModulePart = styled.div<{
  top: string;
  left: string;
  highlighted: boolean;
}>`
  position: absolute;
  top: ${({ top }) => top};
  left: ${({ left }) => left};
  z-index: 4;
  min-width: 58px;
  padding: 6px 8px;
  border: 2px solid
    ${({ theme, highlighted }) => (highlighted ? theme.colors.warning : '#8daec4')};
  border-radius: ${({ theme }) => theme.radii.xs};
  background: ${({ highlighted }) => (highlighted ? '#f0c66d' : '#19374d')};
  color: ${({ highlighted }) => (highlighted ? '#3b2a0a' : '#edf3f6')};
  font-size: 11px;
  font-weight: 700;
  text-align: center;
  transform: translate(-50%, -50%);
`;

const ComponentList = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
`;

const ComponentButton = styled.button<{ selected: boolean }>`
  min-height: 64px;
  padding: ${({ theme }) => theme.spacing[3]};
  border: 1px solid
    ${({ theme, selected }) => (selected ? theme.colors.accent : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, selected }) =>
    selected ? theme.colors.accentSubtle : theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  text-align: left;
  cursor: pointer;
  transition:
    background-color ${({ theme }) => theme.transitions.fast},
    border-color ${({ theme }) => theme.transitions.fast};

  &:hover {
    border-color: ${({ theme }) => theme.colors.accent};
  }
`;

const DetailList = styled.ul`
  margin: ${({ theme }) => theme.spacing[3]} 0 0;
  padding-left: 20px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 14px;
  line-height: 1.8;
`;

const viewLabels: Record<ViewMode, string> = {
  exploded: '拆解视图',
  assembled: '整机视图',
  systems: '系统分层',
};

const viewTips: Record<ViewMode, string> = {
  exploded: '观察各部件在机架上的相对位置，并核对前后方向。',
  assembled: '检查载荷、电池与飞控是否围绕中轴布置。',
  systems: '从结构、动力、控制、电源和载荷五个层级理解协同关系。',
};

function isStructureComponent(value: unknown): value is StructureComponent {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const item = value as Partial<StructureComponent>;
  return (
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.type === 'string' &&
    typeof item.status === 'string' &&
    typeof item.weight === 'string' &&
    typeof item.role === 'string' &&
    typeof item.layer === 'string' &&
    Array.isArray(item.notes) &&
    item.notes.every((note) => typeof note === 'string')
  );
}

function readComponents(value: unknown): StructureComponent[] {
  return Array.isArray(value) ? value.filter(isStructureComponent) : [];
}

export default function StructurePage() {
  const [selectedId, setSelectedId] = useState('frame');
  const [viewMode, setViewMode] = useState<ViewMode>('exploded');
  const { data, error, isError, isFetching, isLoading, refetch } = useQuery({
    queryKey: ['module', 'structure'],
    queryFn: () => fetchModuleSnapshot('structure'),
  });
  const components = useMemo(
    () => readComponents(data?.content.components),
    [data?.content.components]
  );
  const selected = useMemo(
    () => components.find((item) => item.id === selectedId) ?? components[0],
    [components, selectedId]
  );

  return (
    <Page>
      <PageHeader
        title="结构认知：识别机体部件与系统层级"
        description="以机头方向为基准核对 Quad X 电机编号，理解结构、动力、控制、电源与载荷部件的安装关系。"
        status={
          <StatusBadge tone={isFetching && data ? 'info' : 'neutral'}>
            {isFetching && data ? '正在同步' : selected ? `当前：${selected.name}` : '待观察'}
          </StatusBadge>
        }
      />

      {isLoading ? <LoadingState label="正在加载结构认知模块" /> : null}
      {isError ? (
        <ErrorState
          description={error instanceof Error ? error.message : '无法读取结构认知数据。'}
          onRetry={() => void refetch()}
        />
      ) : null}
      {!isLoading && !isError && components.length === 0 ? (
        <EmptyState
          title="暂无部件资料"
          description="课程内容尚未配置，请稍后重新加载或联系任课教师。"
        />
      ) : null}

      {!isLoading && !isError && selected ? (
        <>
          <WorkspaceLayout asideWidth="340px">
            <WorkPanel surface="inverse">
              <PanelHeading>
                <div>
                  <h2>机体结构图</h2>
                  <p>{viewTips[viewMode]}</p>
                </div>
                <StatusBadge tone="warning">{selected.layer}</StatusBadge>
              </PanelHeading>

              <ViewTabs role="tablist" aria-label="结构视图">
                {(Object.keys(viewLabels) as ViewMode[]).map((mode) => (
                  <ViewTab
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={viewMode === mode}
                    selected={viewMode === mode}
                    onClick={() => setViewMode(mode)}
                  >
                    {viewLabels[mode]}
                  </ViewTab>
                ))}
              </ViewTabs>

              <Blueprint aria-label="Quad X 机体结构示意图">
                <FrontMarker>机头方向 ↑</FrontMarker>
                <DroneBody mode={viewMode}>
                  <Arm rotate={45} highlighted={selected.id === 'frame'} />
                  <Arm rotate={-45} highlighted={selected.id === 'frame'} />
                  <Hub highlighted={selected.id === 'controller'}>飞控</Hub>
                  <Motor top="10%" left="90%" highlighted={selected.id === 'motor'}>
                    M1
                  </Motor>
                  <Motor top="90%" left="10%" highlighted={selected.id === 'motor'}>
                    M2
                  </Motor>
                  <Motor top="10%" left="10%" highlighted={selected.id === 'motor'}>
                    M3
                  </Motor>
                  <Motor top="90%" left="90%" highlighted={selected.id === 'motor'}>
                    M4
                  </Motor>
                  <ModulePart top="68%" left="50%" highlighted={selected.id === 'battery'}>
                    电池
                  </ModulePart>
                  <ModulePart top="31%" left="50%" highlighted={selected.id === 'payload'}>
                    云台
                  </ModulePart>
                </DroneBody>
              </Blueprint>
            </WorkPanel>

            <Stack gap={4}>
              <WorkPanel>
                <PanelHeading>
                  <div>
                    <h2>部件目录</h2>
                    <p>选择部件后，在结构图中查看对应位置。</p>
                  </div>
                </PanelHeading>
                <ComponentList>
                  {components.map((item) => (
                    <ComponentButton
                      key={item.id}
                      type="button"
                      selected={item.id === selected.id}
                      aria-pressed={item.id === selected.id}
                      onClick={() => setSelectedId(item.id)}
                    >
                      <Inline style={{ justifyContent: 'space-between' }}>
                        <div>
                          <strong>{item.name}</strong>
                          <div style={{ marginTop: 4, fontSize: 13 }}>{item.type}</div>
                        </div>
                        <StatusBadge tone={item.status === '待装' ? 'warning' : 'neutral'}>
                          参考：{item.status}
                        </StatusBadge>
                      </Inline>
                    </ComponentButton>
                  ))}
                </ComponentList>
              </WorkPanel>

              <WorkPanel>
                <PanelHeading>
                  <div>
                    <h3>{selected.name}</h3>
                    <p>{selected.role}</p>
                  </div>
                  <StatusBadge tone="info">{selected.weight}</StatusBadge>
                </PanelHeading>
                <DetailList>
                  {selected.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </DetailList>
              </WorkPanel>
            </Stack>
          </WorkspaceLayout>

          <FeedbackBanner tone="info" title="完成标准">
            能指出机头方向，说明前右 M1、后左 M2、前左 M3、后右 M4 的位置，并说出当前部件所属系统层级。
          </FeedbackBanner>
        </>
      ) : null}
    </Page>
  );
}
