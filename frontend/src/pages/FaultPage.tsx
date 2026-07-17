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
import { fetchModuleSnapshot } from '@/services/api';

interface CauseOption {
  id: string;
  label: string;
}

interface MeasurementMeta {
  label: string;
  instruction: string;
}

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

const measurementMeta: Record<string, MeasurementMeta> = {
  battery: {
    label: '电池输出端',
    instruction: '使用直流电压档，测量电池主电源接口。',
  },
  input: {
    label: '电源模块输入端',
    instruction: '沿主供电链路测量电源模块输入端。',
  },
  regulator: {
    label: '电源模块 5V 输出端',
    instruction: '切换到低压直流档，测量稳压输出。',
  },
  esc: {
    label: '电调供电端',
    instruction: '确认动力支路是否得到主电源供电。',
  },
  usb: {
    label: 'USB 替代供电',
    instruction: '断开桨叶后接入 USB，观察飞控是否被识别。',
  },
};

function readFindings(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
  );
}

function isCauseOption(value: unknown): value is CauseOption {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const option = value as Partial<CauseOption>;
  return typeof option.id === 'string' && typeof option.label === 'string';
}

function readCauses(value: unknown): CauseOption[] {
  return Array.isArray(value) ? value.filter(isCauseOption) : [];
}

function getHint(checkedCount: number, requiredCount: number): string {
  if (checkedCount === 0) {
    return '先从电源入口开始，沿供电链路由上游向下游测量。';
  }
  if (checkedCount < 2) {
    return '记录当前读数，并比较相邻测点是否出现明显变化。';
  }
  if (checkedCount < requiredCount) {
    return '继续补充上游、下游和替代供电路径的证据，不要只凭单个读数下结论。';
  }
  return '证据已基本齐全。逐项核对哪个候选原因能够同时解释全部测量结果。';
}

export default function FaultPage() {
  const { data, error, isError, isFetching, isLoading, refetch } = useQuery({
    queryKey: ['module', 'fault'],
    queryFn: () => fetchModuleSnapshot('fault'),
  });
  const findings = useMemo(
    () => readFindings(data?.content.findings),
    [data?.content.findings]
  );
  const causes = useMemo(() => readCauses(data?.content.causes), [data?.content.causes]);
  const answer = typeof data?.content.correctCause === 'string' ? data.content.correctCause : '';
  const measurementEntries = useMemo(() => Object.entries(findings), [findings]);
  const requiredEvidenceCount = Math.min(4, measurementEntries.length);
  const [checked, setChecked] = useState<string[]>([]);
  const [selectedCause, setSelectedCause] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const progress = measurementEntries.length
    ? Math.round((checked.length / measurementEntries.length) * 100)
    : 0;
  const result = submitted ? (selectedCause === answer ? 'correct' : 'wrong') : null;
  const canSubmit =
    Boolean(selectedCause) && checked.length >= requiredEvidenceCount && requiredEvidenceCount > 0;

  const measure = (id: string) => {
    setChecked((current) => (current.includes(id) ? current : [...current, id]));
    setSubmitted(false);
  };

  const resetCase = () => {
    setChecked([]);
    setSelectedCause('');
    setSubmitted(false);
  };

  return (
    <Page>
      <TrainingHeader
        eyebrow="实训模块 / 故障诊断"
        title="故障诊断：建立飞控不上电的证据链"
        meta="观察现象 · 测量供电链路 · 依据证据判断原因"
        status={
          <StatusBadge tone={isFetching && data ? 'info' : result === 'correct' ? 'success' : 'neutral'}>
            {isFetching && data
              ? '正在同步'
              : result === 'correct'
                ? '诊断完成'
                : `已测 ${checked.length}/${measurementEntries.length}`}
          </StatusBadge>
        }
        progress={!isLoading && !isError && measurementEntries.length > 0 ? {
          ariaLabel: '诊断进度',
          label: `当前：${result === 'correct' ? '诊断完成' : '证据测量'}`,
          value: progress,
          detail: `已测 ${checked.length}/${measurementEntries.length} · ${progress}%`,
        } : undefined}
      />

      {isLoading ? <LoadingState label="正在加载故障诊断案例" /> : null}
      {isError ? (
        <ErrorState
          description={error instanceof Error ? error.message : '无法读取故障诊断案例。'}
          onRetry={() => void refetch()}
        />
      ) : null}
      {!isLoading && !isError && (measurementEntries.length === 0 || causes.length === 0 || !answer) ? (
        <EmptyState
          title="诊断案例尚未配置"
          description="当前案例缺少测点或候选原因，请稍后重新加载。"
        />
      ) : null}

      {!isLoading && !isError && measurementEntries.length > 0 && causes.length > 0 && answer ? (
        <>
          <WorkspaceLayout asideWidth="360px">
            <Stack gap={4}>
              <WorkPanel surface="inverse">
                <PanelHeading>
                  <h2>可观察现象</h2>
                  <p>案例开始时只提供现场现象，测量值需要由你逐项获取。</p>
                </PanelHeading>
                <SymptomList>
                  <li>无人机接入主电源后，飞控指示灯不亮。</li>
                  <li>系统无法完成解锁，遥控器没有明显响应。</li>
                  <li>电调可以听到上电提示音，但飞控没有启动迹象。</li>
                </SymptomList>
              </WorkPanel>

              <WorkPanel>
                <PanelHeading>
                  <h2>测量记录</h2>
                  <p>每次测量会揭示一个读数。建议按电源入口到控制端的顺序排查。</p>
                </PanelHeading>
                <MeasureGrid>
                  {measurementEntries.map(([id, finding]) => {
                    const tested = checked.includes(id);
                    const meta = measurementMeta[id] ?? {
                      label: id,
                      instruction: '按课程要求执行该测点测量。',
                    };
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
                          <strong>{meta.label}</strong>
                          <StatusBadge tone={tested ? 'success' : 'neutral'}>
                            {tested ? '已记录' : '待测量'}
                          </StatusBadge>
                        </Inline>
                        <div style={{ marginTop: 8, fontSize: 13, lineHeight: 1.6 }}>
                          {tested ? '点击可复核读数' : meta.instruction}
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
                {getHint(checked.length, requiredEvidenceCount)}
              </FeedbackBanner>
            </Stack>
          </WorkspaceLayout>

          {result === 'correct' ? (
            <FeedbackBanner tone="success" title="诊断正确">
              你已用主电输入、稳压输出和替代供电结果完成排除。下一步可进入维修方案讨论。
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
