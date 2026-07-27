import { useState } from 'react';
import styled from '@emotion/styled';
import {
  ArrowLeft,
  CalendarPlus,
  CheckCircle,
  Clock,
  LockKey,
  PaperPlaneTilt,
  PlusCircle,
  Prohibit,
  UsersThree,
} from '@phosphor-icons/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '@/components/ui/primitives';
import {
  BentoGrid,
  DataList,
  DataRow,
  FormDialog,
  FormError,
  FormField,
  Inline,
  ManagementPanel,
  MetricTile,
  RowActions,
  RowIdentity,
  Stack,
  TeacherAction,
  TeacherInput,
  TeacherPageIntro,
  TeacherShell,
  TeacherTextarea,
} from '@/components/teacher/TeacherPrimitives';
import {
  closeAssignment,
  extendAssignment,
  getTeacherAssignment,
  overrideAssignmentRecipient,
  publishAssignment,
  reopenAssignment,
  syncAssignmentRecipients,
  type TeacherAssignmentDetail,
  type TeacherAssignmentRecipient,
} from '@/services/assignmentApi';
import {
  assignmentAvailabilityLabel,
  assignmentModeLabel,
  assignmentStatusLabel,
  assignmentTone,
  dateTimeLocalToIso,
  formatAssignmentDate,
  toDateTimeLocal,
} from '@/utils/assignments';
import { AssignmentResultsPanel } from './AssignmentResultsPanel';

type DialogState =
  | { type: 'publish' }
  | { type: 'close' }
  | { type: 'reopen' }
  | { type: 'extend' }
  | { type: 'sync' }
  | { type: 'override'; recipient: TeacherAssignmentRecipient }
  | null;

const BackLink = styled(Link)`
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  color: ${({ theme }) => theme.colors.accent};
  font-size: 13px;
  font-weight: 700;
`;

const ContextGrid = styled.dl`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[4]};
  margin: 0;

  div {
    min-width: 0;
    padding: ${({ theme }) => theme.spacing[3]};
    border-radius: ${({ theme }) => theme.radii.lg};
    background: ${({ theme }) => theme.colors.surfaceRaised};
  }

  dt {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 11px;
  }

  dd {
    overflow-wrap: anywhere;
    margin: ${({ theme }) => theme.spacing[2]} 0 0;
    font-size: 13px;
    font-weight: 700;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const ActionStrip = styled(Inline)`
  margin: 0 ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.surface};
  box-shadow: ${({ theme }) => theme.shadows.teacherPanel};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    margin-inline: 0;
    align-items: stretch;

    > * {
      flex: 1 1 150px;
    }
  }
`;

const Notice = styled.div`
  margin: 0 ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.successSubtle};
  color: ${({ theme }) => theme.colors.success};
  font-size: 13px;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    margin-inline: 0;
  }
`;

const Confirmation = styled.div`
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.accentSubtle};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;
  line-height: 1.65;

  strong {
    display: block;
    margin-bottom: ${({ theme }) => theme.spacing[2]};
    color: ${({ theme }) => theme.colors.text};
  }
`;

const StudentPicker = styled.div`
  max-height: 280px;
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  overflow: auto;

  label {
    min-height: 52px;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: ${({ theme }) => theme.spacing[3]};
    padding: ${({ theme }) => theme.spacing[3]};
    border-radius: ${({ theme }) => theme.radii.md};
    background: ${({ theme }) => theme.colors.surfaceRaised};
  }

  input {
    width: 20px;
    height: 20px;
  }

  strong,
  span { display: block; }
  span { margin-top: 2px; color: ${({ theme }) => theme.colors.textMuted}; font-size: 12px; }
`;

const CheckOption = styled.label`
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;

  input {
    width: 20px;
    height: 20px;
  }
`;

function dialogTitle(dialog: DialogState): string {
  if (!dialog) return '';
  if (dialog.type === 'publish') return '确认发布任务';
  if (dialog.type === 'close') return '关闭任务';
  if (dialog.type === 'reopen') return '重开任务';
  if (dialog.type === 'extend') return '全班延期';
  if (dialog.type === 'sync') return '同步新增学生';
  return `调整 ${dialog.recipient.name} 的个人策略`;
}

function submitLabel(dialog: DialogState): string {
  if (!dialog) return '确认';
  if (dialog.type === 'publish') return '冻结并发布';
  if (dialog.type === 'close') return '确认关闭';
  if (dialog.type === 'reopen') return '确认重开';
  if (dialog.type === 'extend') return '确认延期';
  if (dialog.type === 'sync') return '同步所选学生';
  return '保存个人策略';
}

export default function TeacherAssignmentDetailPage() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [reason, setReason] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [extraAttempts, setExtraAttempts] = useState('');
  const [clearOverride, setClearOverride] = useState(false);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [notice, setNotice] = useState('');

  const assignment = useQuery({
    queryKey: ['teacher-assignment', id],
    queryFn: () => getTeacherAssignment(id),
    enabled: Boolean(id),
  });

  const action = useMutation({
    mutationFn: async (): Promise<{ detail: TeacherAssignmentDetail; notice: string }> => {
      if (!dialog) throw new Error('没有待执行的操作。');
      if (dialog.type === 'publish') {
        return { detail: await publishAssignment(id), notice: '任务已发布，课程版本与收件范围已冻结。' };
      }
      if (dialog.type === 'close') {
        return { detail: await closeAssignment(id, reason), notice: '任务已关闭，学生端将显示关闭状态。' };
      }
      if (dialog.type === 'reopen') {
        return {
          detail: await reopenAssignment(id, { reason, ...(dueAt ? { dueAt: dateTimeLocalToIso(dueAt) } : {}) }),
          notice: '任务已重开。',
        };
      }
      if (dialog.type === 'extend') {
        return {
          detail: await extendAssignment(id, { reason, dueAt: dateTimeLocalToIso(dueAt) }),
          notice: '全班截止时间已延后。',
        };
      }
      if (dialog.type === 'sync') {
        if (selectedStudents.length === 0) throw new Error('请至少选择一名学生。');
        const result = await syncAssignmentRecipients(id, { reason, studentIds: selectedStudents });
        return { detail: result.assignment, notice: result.added ? `已新增 ${result.added} 名收件学生。` : '所选学生已在收件范围内。' };
      }
      const dueAtOverride = clearOverride
        ? null
        : dueAt
          ? dateTimeLocalToIso(dueAt)
          : undefined;
      return {
        detail: await overrideAssignmentRecipient(id, dialog.recipient.studentId, {
          reason,
          ...(dueAtOverride !== undefined ? { dueAtOverride } : {}),
          ...(extraAttempts ? { extraAttempts: Number(extraAttempts) } : {}),
        }),
        notice: `${dialog.recipient.name} 的个人策略已更新。`,
      };
    },
    onSuccess: async (result) => {
      queryClient.setQueryData(['teacher-assignment', id], result.detail);
      await queryClient.invalidateQueries({ queryKey: ['teacher-assignments'] });
      setNotice(result.notice);
      setDialog(null);
    },
  });

  const openDialog = (next: Exclude<DialogState, null>) => {
    action.reset();
    setReason('');
    setSelectedStudents([]);
    setClearOverride(false);
    setExtraAttempts('');
    if (next.type === 'extend') {
      const date = new Date(assignment.data?.dueAt ?? Date.now());
      date.setDate(date.getDate() + 1);
      setDueAt(toDateTimeLocal(date));
    } else if (next.type === 'reopen') {
      const date = new Date(Date.now() + 24 * 60 * 60 * 1000);
      setDueAt(toDateTimeLocal(date));
    } else if (next.type === 'override') {
      setDueAt(next.recipient.dueAtOverride ? toDateTimeLocal(next.recipient.dueAtOverride) : '');
    } else {
      setDueAt('');
    }
    setDialog(next);
  };

  if (assignment.isLoading) return <TeacherShell><LoadingState label="正在加载任务详情" /></TeacherShell>;
  if (assignment.isError || !assignment.data) {
    return (
      <TeacherShell>
        <ErrorState
          title="任务详情加载失败"
          description={assignment.error instanceof Error ? assignment.error.message : '未找到该任务。'}
          onRetry={() => void assignment.refetch()}
        />
      </TeacherShell>
    );
  }

  const item = assignment.data;
  const isExpired = new Date(item.dueAt).getTime() <= Date.now();

  return (
    <TeacherShell>
      <TeacherPageIntro
        eyebrow={`${item.moduleLabel.toUpperCase()} / ${assignmentStatusLabel(item.status)}`}
        title={item.title}
        description={`${item.className} · ${assignmentModeLabel(item.mode)} · 及格线 ${item.passScore} 分。发布后固定内容不可编辑，时间与收件策略通过下方动作调整。`}
        actions={<BackLink to="/teacher/tasks"><ArrowLeft size={17} weight="light" aria-hidden="true" />返回任务列表</BackLink>}
      />

      <ActionStrip gap={2} wrap aria-label="任务操作">
        {item.status === 'draft' ? <TeacherAction onClick={() => openDialog({ type: 'publish' })}><PaperPlaneTilt size={17} weight="light" aria-hidden="true" />发布任务</TeacherAction> : null}
        {item.status === 'published' ? <TeacherAction variant="secondary" onClick={() => openDialog({ type: 'extend' })}><CalendarPlus size={17} weight="light" aria-hidden="true" />全班延期</TeacherAction> : null}
        {item.status !== 'draft' && item.eligibleStudents.length > 0 ? <TeacherAction variant="secondary" onClick={() => openDialog({ type: 'sync' })}><PlusCircle size={17} weight="light" aria-hidden="true" />同步学生</TeacherAction> : null}
        {item.status === 'published' ? <TeacherAction variant="ghost" onClick={() => openDialog({ type: 'close' })}><Prohibit size={17} weight="light" aria-hidden="true" />关闭任务</TeacherAction> : null}
        {item.status === 'closed' ? <TeacherAction onClick={() => openDialog({ type: 'reopen' })}><CheckCircle size={17} weight="light" aria-hidden="true" />重开任务</TeacherAction> : null}
      </ActionStrip>

      {notice ? <Notice role="status">{notice}</Notice> : null}

      <BentoGrid>
        <MetricTile icon={<LockKey size={20} weight="light" />} value={assignmentAvailabilityLabel(item.availability)} label="服务端开放状态" span={3} />
        <MetricTile icon={<UsersThree size={20} weight="light" />} value={item.recipientCount} label="收件学生" span={3} />
        <MetricTile icon={<Clock size={20} weight="light" />} value={item.mode === 'practice' ? '不限' : item.maxAttempts ?? 0} label="基础训练次数" span={3} />
        <MetricTile icon={<CalendarPlus size={20} weight="light" />} value={`${item.passScore}%`} label="及格线" span={3} />

        <ManagementPanel title="任务上下文" description="课程内容仅在服务端快照中保存，此处只展示可审计版本元数据。" span={5}>
          <ContextGrid>
            <div><dt>持久状态</dt><dd><StatusBadge tone={assignmentTone(item.availability)}>{assignmentStatusLabel(item.status)}</StatusBadge></dd></div>
            <div><dt>模块与模式</dt><dd>{item.moduleLabel} · {assignmentModeLabel(item.mode)}</dd></div>
            <div><dt>开放时间</dt><dd>{formatAssignmentDate(item.opensAt)}</dd></div>
            <div><dt>任务截止</dt><dd>{formatAssignmentDate(item.dueAt)}</dd></div>
            <div><dt>课程版本</dt><dd>{item.courseVersion ?? '发布时生成'}</dd></div>
            <div><dt>评分版本</dt><dd>{item.scoringVersion ?? '发布时生成'}</dd></div>
          </ContextGrid>
        </ManagementPanel>

        <ManagementPanel title="收件学生" description="移班或停用不会移除历史收件范围；新增学生需要显式同步。" span={7}>
          {item.status === 'draft' ? (
            <EmptyState title="草稿尚未生成收件范围" description="发布时会快照班级内当前启用的学生，并冻结课程与评分版本。" />
          ) : item.recipients.length === 0 ? (
            <EmptyState title="当前没有收件学生" description="该班级发布时没有启用学生，可在学生加入后使用“同步学生”。" />
          ) : (
            <DataList>
              {item.recipients.map((recipient) => (
                <DataRow key={recipient.studentId}>
                  <RowIdentity>
                    <strong>{recipient.name}</strong>
                    <span>{recipient.studentNumber ?? '未设置学号'} · 截止 {formatAssignmentDate(recipient.effectiveDueAt)}{recipient.extraAttempts ? ` · 追加 ${recipient.extraAttempts} 次` : ''}</span>
                  </RowIdentity>
                  <RowActions wrap>
                    <StatusBadge tone={assignmentTone(recipient.availability)}>{assignmentAvailabilityLabel(recipient.availability)}</StatusBadge>
                    {recipient.dueAtOverride ? <StatusBadge tone="info">个人截止</StatusBadge> : null}
                    <TeacherAction variant="ghost" onClick={() => openDialog({ type: 'override', recipient })}>个人策略</TeacherAction>
                  </RowActions>
                </DataRow>
              ))}
            </DataList>
          )}
        </ManagementPanel>

        <AssignmentResultsPanel assignmentId={id} enabled={item.status !== 'draft'} />
      </BentoGrid>

      <FormDialog
        open={Boolean(dialog)}
        title={dialogTitle(dialog)}
        description={dialog?.type === 'publish' ? '此动作会冻结当前课程、评分版本与启用学生范围。' : '操作原因和变更摘要将写入服务端审计记录。'}
        submitLabel={submitLabel(dialog)}
        submitting={action.isLoading}
        submitDisabled={dialog?.type === 'sync' && selectedStudents.length === 0}
        onClose={() => setDialog(null)}
        onSubmit={(event) => { event.preventDefault(); action.mutate(); }}
      >
        {dialog?.type === 'publish' ? (
          <Confirmation><strong>发布后不可编辑固定内容</strong>任务标题、班级、模块、模式、及格线、次数策略和课程版本将保持不变。新增学生不会自动加入。</Confirmation>
        ) : null}
        {dialog?.type === 'sync' ? (
          <StudentPicker aria-label="可同步学生">
            {item.eligibleStudents.map((student) => (
              <label key={student.studentId}>
                <input
                  type="checkbox"
                  checked={selectedStudents.includes(student.studentId)}
                  onChange={(event) => setSelectedStudents((value) => event.target.checked ? [...value, student.studentId] : value.filter((idValue) => idValue !== student.studentId))}
                />
                <span><strong>{student.name}</strong><span>{student.studentNumber ?? student.email}</span></span>
              </label>
            ))}
          </StudentPicker>
        ) : null}
        {dialog?.type === 'extend' || dialog?.type === 'reopen' ? (
          <FormField>{dialog.type === 'extend' ? '新的全班截止时间' : '重开截止时间'}<TeacherInput type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} required={dialog.type === 'extend' || isExpired} /></FormField>
        ) : null}
        {dialog?.type === 'override' ? (
          <Stack gap={3}>
            <FormField>个人截止时间（可选）<TeacherInput type="datetime-local" value={dueAt} onChange={(event) => { setDueAt(event.target.value); setClearOverride(false); }} disabled={clearOverride} /></FormField>
            {dialog.recipient.dueAtOverride ? <CheckOption><input type="checkbox" checked={clearOverride} onChange={(event) => setClearOverride(event.target.checked)} /> 清除现有个人截止时间</CheckOption> : null}
            {item.mode === 'exam' ? <FormField>追加考核次数（可选）<TeacherInput type="number" min={1} value={extraAttempts} onChange={(event) => setExtraAttempts(event.target.value)} /></FormField> : <Confirmation><strong>练习任务不限次数</strong>这里只能设置个人截止时间，不能追加考核次数。</Confirmation>}
          </Stack>
        ) : null}
        {dialog && dialog.type !== 'publish' ? <FormField>操作原因<TeacherTextarea value={reason} onChange={(event) => setReason(event.target.value)} minLength={2} maxLength={240} required /></FormField> : null}
        {dialog?.type === 'sync' && selectedStudents.length === 0 ? <FormError role="alert">请至少选择一名学生。</FormError> : null}
        {action.isError ? <FormError role="alert">{action.error instanceof Error ? action.error.message : '操作失败。'}</FormError> : null}
      </FormDialog>
    </TeacherShell>
  );
}
