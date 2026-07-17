import { useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  EmptyState,
  ErrorState,
  Inline,
  LoadingState,
  Stack,
  StatusBadge,
} from '@/components/ui/primitives';
import {
  FeedbackBanner,
  TrainingHeader,
  WorkPanel,
  WorkspaceLayout,
} from '@/components/workbench';
import {
  buildProbeIndex,
  getDefaultScenario,
  parseFaultCourse,
  type FaultProbe,
  type FaultScenario,
} from '@/components/fault/model';
import { fetchModuleSnapshot } from '@/services/api';

const Page = styled(Stack)`
  gap: ${({ theme }) => theme.spacing[4]};
`;

const PanelHeading = styled.div`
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

const SymptomList = styled.ul`
  margin: 0;
  padding-left: 20px;
  color: inherit;
  font-size: 14px;
  line-height: 1.9;
`;

const MeasureGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: ${({ theme }) => theme.spacing[3]};
`;

const MeasureButton = styled.button<{ tested: boolean }>`
  min-height: 132px;
  padding: ${({ theme }) => theme.spacing[3]};
  border: 1px solid
    ${({ theme, tested }) => (tested ? theme.colors.success : theme.colors.borderStrong)};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, tested }) =>
    tested ? theme.colors.successSubtle : theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  text-align: left;
  cursor: pointer;
  transition:
    border-color ${({ theme }) => theme.transitions.fast},
    background-color ${({ theme }) => theme.transitions.fast};

  &:hover {
    border-color: ${({ theme }) => theme.colors.accent};
  }
`;

const MeasurementResult = styled.div`
  margin-top: ${({ theme }) => theme.spacing[2]};
  color: ${({ theme }) => theme.colors.text};
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 13px;
  line-height: 1.6;
`;

const CauseList = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
`;

const CauseOption = styled.label<{ selected: boolean }>`
  min-height: 52px;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[3]};
  border: 1px solid
    ${({ theme, selected }) => (selected ? theme.colors.accent : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, selected }) =>
    selected ? theme.colors.accentSubtle : theme.colors.surface};
  cursor: pointer;

  input {
    width: 18px;
    height: 18px;
    margin: 0;
    accent-color: ${({ theme }) => theme.colors.accent};
  }
`;

function getProbeInstruction(probe: FaultProbe): string {
  switch (probe.kind) {
    case 'voltage-dc':
      return '使用直流电压档，测量该供电测点。';
    case 'usb-enum':
      return '断开桨叶后接入 USB，观察飞控是否被识别。';
    case 'continuity':
      return '使用通断档检查该信号或供电通路。';
    case 'prearm-flag':
      return '查看地面站预飞/解锁相关状态标志。';
    case 'motor-spin':
      return '在拆桨安全条件下观察电机转向与转动。';
    case 'rf-link':
      return '检查遥控或图传链路状态。';
    case 'sensor-status':
      return '查看传感器健康或校准状态。';
    default:
      return '按课程要求执行该测点测量。';
  }
}

function getHint(checkedCount: number, requiredCount: number, ladder: string[]): string {
  if (ladder.length === 0) {
    if (checkedCount === 0) {
      return '先从电源入口开始，沿供电链路由上游向下游测量。';
    }
    if (checkedCount < requiredCount) {
      return '继续补充关键测点证据，不要只凭单个读数下结论。';
    }
    return '证据已基本齐全。逐项核对哪个候选原因能够同时解释全部测量结果。';
  }

  if (checkedCount <= 0) {
    return ladder[0];
  }
  if (checkedCount < requiredCount) {
    const index = Math.min(checkedCount, ladder.length - 1);
    return ladder[index];
  }
  return ladder[ladder.length - 1];
}

function resolveMeasurementText(scenario: FaultScenario, probeId: string): string {
  const reference = scenario.referenceMeasurements?.[probeId];
  if (reference) {
    return reference;
  }
  return '该测点读数待仿真内核计算。当前案例尚未提供参考测量值。';
}

export default function FaultPage() {
  const { data, error, isError, isFetching, isLoading, refetch } = useQuery({
    queryKey: ['module', 'fault'],
    queryFn: () => fetchModuleSnapshot('fault'),
  });

  const course = useMemo(
    () => (data ? parseFaultCourse(data.content) : null),
    [data]
  );
  const scenario = useMemo(
    () => (course ? getDefaultScenario(course) : undefined),
    [course]
  );
  const probeIndex = useMemo(
    () => (course ? buildProbeIndex(course) : new Map<string, FaultProbe>()),
    [course]
  );

  const measurementEntries = useMemo(() => {
    if (!scenario) {
      return [] as Array<{ id: string; probe: FaultProbe; result: string }>;
    }
    return scenario.visibleProbeIds.flatMap((id) => {
      const probe = probeIndex.get(id);
      if (!probe) {
        return [];
      }
      return [
        {
          id,
          probe,
          result: resolveMeasurementText(scenario, id),
        },
      ];
    });
  }, [probeIndex, scenario]);

  const causes = scenario?.causeOptions ?? [];
  const answer = scenario?.correctCauseIds[0] ?? '';
  const requiredEvidenceCount = scenario
    ? Math.min(scenario.requiredProbeIds.length || 4, measurementEntries.length)
    : 0;

  const [checked, setChecked] = useState<string[]>([]);
  const [selectedCause, setSelectedCause] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const progress = measurementEntries.length
    ? Math.round((checked.length / measurementEntries.length) * 100)
    : 0;
  const result = submitted ? (selectedCause === answer ? 'correct' : 'wrong') : null;
  const canSubmit =
    Boolean(selectedCause) && checked.length >= requiredEvidenceCount && requiredEvidenceCount > 0;
  const parseFailed = Boolean(data) && !course;
  const hasCase = Boolean(course && scenario && measurementEntries.length > 0 && causes.length > 0 && answer);

  const measure = (id: string) => {
    setChecked((current) => (current.includes(id) ? current : [...current, id]));
    setSubmitted(false);
  };

  const resetCase = () => {
    setChecked([]);
    setSelectedCause('');
    setSubmitted(false);
  };

  const title = scenario
    ? `故障诊断：${scenario.title}`
    : '故障诊断：建立飞控不上电的证据链';

  return (
    <Page>
      <TrainingHeader
        eyebrow="实训模块 / 故障诊断"
        title={title}
        meta={
          scenario
            ? `${scenario.summary} · 观察现象 · 测量取证 · 依据证据判断原因`
            : '观察现象 · 测量供电链路 · 依据证据判断原因'
        }
        status={
          <StatusBadge tone={isFetching && data ? 'info' : result === 'correct' ? 'success' : 'neutral'}>
            {isFetching && data
              ? '正在同步'
              : result === 'correct'
                ? '诊断完成'
                : `已测 ${checked.length}/${measurementEntries.length}`}
          </StatusBadge>
        }
        progress={
          !isLoading && !isError && !parseFailed && measurementEntries.length > 0
            ? {
                ariaLabel: '诊断进度',
                label: `当前：${result === 'correct' ? '诊断完成' : '证据测量'}`,
                value: progress,
                detail: `已测 ${checked.length}/${measurementEntries.length} · ${progress}%`,
              }
            : undefined
        }
      />

      {isLoading ? <LoadingState label="正在加载故障诊断案例" /> : null}
      {isError ? (
        <ErrorState
          description={error instanceof Error ? error.message : '无法读取故障诊断案例。'}
          onRetry={() => void refetch()}
        />
      ) : null}
      {!isLoading && !isError && parseFailed ? (
        <EmptyState
          title="故障课程配置无效"
          description="服务端返回的 faultCourse 缺少关键字段或引用关系错误，请修复内容后重新加载。"
        />
      ) : null}
      {!isLoading && !isError && !parseFailed && !hasCase ? (
        <EmptyState
          title="诊断案例尚未配置"
          description="当前案例缺少测点或候选原因，请稍后重新加载。"
        />
      ) : null}

      {!isLoading && !isError && hasCase && scenario ? (
        <>
          <WorkspaceLayout asideWidth="360px">
            <Stack gap={4}>
              <WorkPanel surface="inverse">
                <PanelHeading>
                  <h2>可观察现象</h2>
                  <p>案例开始时只提供现场现象，测量值需要由你逐项获取。</p>
                </PanelHeading>
                <SymptomList>
                  {scenario.symptoms.map((symptom) => (
                    <li key={symptom}>{symptom}</li>
                  ))}
                </SymptomList>
              </WorkPanel>

              <WorkPanel>
                <PanelHeading>
                  <h2>测量记录</h2>
                  <p>每次测量会揭示一个读数。建议按电源入口到控制端的顺序排查。</p>
                </PanelHeading>
                <MeasureGrid>
                  {measurementEntries.map(({ id, probe, result: finding }) => {
                    const tested = checked.includes(id);
                    return (
                      <MeasureButton
                        key={id}
                        type="button"
                        tested={tested}
                        aria-expanded={tested}
                        aria-controls={`measurement-${id}`}
                        onClick={() => measure(id)}
                      >
                        <Inline style={{ justifyContent: 'space-between' }}>
                          <strong>{probe.label}</strong>
                          <StatusBadge tone={tested ? 'success' : 'neutral'}>
                            {tested ? '已记录' : '待测量'}
                          </StatusBadge>
                        </Inline>
                        <div style={{ marginTop: 8, fontSize: 13, lineHeight: 1.6 }}>
                          {tested ? '点击可复核读数' : getProbeInstruction(probe)}
                        </div>
                        {tested ? (
                          <MeasurementResult id={`measurement-${id}`} role="status">
                            {finding}
                          </MeasurementResult>
                        ) : null}
                      </MeasureButton>
                    );
                  })}
                </MeasureGrid>
              </WorkPanel>
            </Stack>

            <Stack gap={4}>
              <WorkPanel>
                <PanelHeading>
                  <h3>诊断结论</h3>
                  <p>至少完成 {requiredEvidenceCount} 个测点后，才能提交诊断。</p>
                </PanelHeading>
                <CauseList>
                  {causes.map((cause) => (
                    <CauseOption key={cause.id} selected={selectedCause === cause.id}>
                      <input
                        type="radio"
                        name="fault-cause"
                        value={cause.id}
                        checked={selectedCause === cause.id}
                        onChange={() => {
                          setSelectedCause(cause.id);
                          setSubmitted(false);
                        }}
                      />
                      <span>{cause.label}</span>
                    </CauseOption>
                  ))}
                </CauseList>
                <Inline wrap style={{ marginTop: 16 }}>
                  <Button type="button" disabled={!canSubmit} onClick={() => setSubmitted(true)}>
                    提交诊断
                  </Button>
                  <Button type="button" variant="secondary" onClick={resetCase}>
                    重新开始
                  </Button>
                </Inline>
              </WorkPanel>

              <FeedbackBanner tone="info" title="推理提示">
                {getHint(checked.length, requiredEvidenceCount, scenario.hintLadder)}
              </FeedbackBanner>
            </Stack>
          </WorkspaceLayout>

          {result === 'correct' ? (
            <FeedbackBanner tone="success" title="诊断正确">
              你已用关键测点证据完成排除。下一步可进入维修方案讨论。
            </FeedbackBanner>
          ) : null}
          {result === 'wrong' ? (
            <FeedbackBanner tone="danger" title="诊断需要修正">
              当前结论还不能同时解释全部读数。重新比较相邻测点的变化位置，再调整结论。
            </FeedbackBanner>
          ) : null}
        </>
      ) : null}
    </Page>
  );
}
