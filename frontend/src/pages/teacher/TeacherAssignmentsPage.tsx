import { useMemo, useState } from 'react';
import styled from '@emotion/styled';
import {
  CalendarCheck,
  ClipboardText,
  ClockCountdown,
  PencilSimple,
  Plus,
  UsersThree,
} from '@phosphor-icons/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '@/components/ui/primitives';
import {
  BentoGrid,
  DataList,
  DataRow,
  FormDialog,
  FormError,
  FormField,
  ManagementPanel,
  MetricTile,
  RowActions,
  RowIdentity,
  TeacherAction,
  TeacherInput,
  TeacherPageIntro,
  TeacherPrimaryAction,
  TeacherSelect,
  TeacherShell,
  TeacherToolbar,
} from '@/components/teacher/TeacherPrimitives';
import {
  createAssignmentDraft,
  listTeacherAssignments,
  updateAssignmentDraft,
  type AssignmentMode,
  type AssignmentStatus,
  type TeacherAssignment,
  type TrainingModuleKey,
} from '@/services/assignmentApi';
import { listTeacherClasses } from '@/services/teacherApi';
import {
  assignmentAvailabilityLabel,
  assignmentModeLabel,
  assignmentModules,
  assignmentTone,
  dateTimeLocalToIso,
  formatAssignmentDate,
  toDateTimeLocal,
} from '@/utils/assignments';

type DialogState = { type: 'create' } | { type: 'edit'; assignment: TeacherAssignment } | null;

interface DraftForm {
  title: string;
  classId: string;
  moduleKey: TrainingModuleKey;
  mode: AssignmentMode;
  passScore: string;
  maxAttempts: string;
  opensAt: string;
  dueAt: string;
}

const DetailLink = styled(Link)`
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  padding: 0 ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.accent};
  font-size: 13px;
  font-weight: 720;
`;

const FilterGrid = styled.div`
  width: min(100%, 820px);
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[2]};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 100%;
    grid-template-columns: minmax(0, 1fr);
  }
`;

const FormGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[4]};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

function emptyDraft(classId = ''): DraftForm {
  const opensAt = new Date(Date.now() + 60 * 60 * 1000);
  opensAt.setMinutes(0, 0, 0);
  const dueAt = new Date(opensAt.getTime() + 24 * 60 * 60 * 1000);
  return {
    title: '',
    classId,
    moduleKey: 'structure',
    mode: 'practice',
    passScore: '80',
    maxAttempts: '1',
    opensAt: toDateTimeLocal(opensAt),
    dueAt: toDateTimeLocal(dueAt),
  };
}

export default function TeacherAssignmentsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AssignmentStatus | ''>('');
  const [moduleKey, setModuleKey] = useState<TrainingModuleKey | ''>('');
  const [classId, setClassId] = useState('');
  const [dialog, setDialog] = useState<DialogState>(null);
  const [form, setForm] = useState<DraftForm>(() => emptyDraft());

  const classes = useQuery({ queryKey: ['teacher-classes'], queryFn: listTeacherClasses });
  const assignments = useQuery({
    queryKey: ['teacher-assignments', { status, moduleKey, classId }],
    queryFn: () =>
      listTeacherAssignments({
        status: status || undefined,
        moduleKey: moduleKey || undefined,
        classId: classId || undefined,
      }),
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!dialog) throw new Error('没有需要保存的任务。');
      const input = {
        title: form.title,
        classId: form.classId,
        moduleKey: form.moduleKey,
        mode: form.mode,
        passScore: Number(form.passScore),
        maxAttempts: form.mode === 'practice' ? null : Number(form.maxAttempts),
        opensAt: dateTimeLocalToIso(form.opensAt),
        dueAt: dateTimeLocalToIso(form.dueAt),
      };
      return dialog.type === 'create'
        ? createAssignmentDraft(input)
        : updateAssignmentDraft(dialog.assignment.id, input);
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ['teacher-assignments'] });
      const wasCreate = dialog?.type === 'create';
      setDialog(null);
      if (wasCreate) navigate(`/teacher/tasks/${result.id}`);
    },
  });

  const items = useMemo(() => assignments.data ?? [], [assignments.data]);
  const metrics = useMemo(
    () => ({
      drafts: items.filter((item) => item.status === 'draft').length,
      active: items.filter((item) => item.availability === 'open').length,
      dueSoon: items.filter((item) => item.availability === 'scheduled').length,
      recipients: items.reduce((total, item) => total + item.recipientCount, 0),
    }),
    [items]
  );

  const openCreate = () => {
    save.reset();
    const firstActiveClass = classes.data?.find((item) => item.status === 'active')?.id ?? '';
    setForm(emptyDraft(firstActiveClass));
    setDialog({ type: 'create' });
  };

  const openEdit = (assignment: TeacherAssignment) => {
    save.reset();
    setForm({
      title: assignment.title,
      classId: assignment.classId,
      moduleKey: assignment.moduleKey,
      mode: assignment.mode,
      passScore: String(assignment.passScore),
      maxAttempts: String(assignment.maxAttempts ?? 1),
      opensAt: toDateTimeLocal(assignment.opensAt),
      dueAt: toDateTimeLocal(assignment.dueAt),
    });
    setDialog({ type: 'edit', assignment });
  };

  return (
    <TeacherShell>
      <TeacherPageIntro
        eyebrow="ASSIGNMENT CONTROL"
        title="把课程内容，变成可追踪的教学任务。"
        description="每项任务只绑定一个训练模块。发布时冻结课程版本与学生范围，后续时间和个人策略均通过审计动作调整。"
        actions={
          <TeacherPrimaryAction
            onClick={openCreate}
            disabled={!classes.data?.some((item) => item.status === 'active')}
          >
            <Plus size={18} weight="light" aria-hidden="true" />创建任务
          </TeacherPrimaryAction>
        }
      />

      <BentoGrid>
        <MetricTile icon={<ClipboardText size={20} weight="light" />} value={metrics.drafts} label="待发布草稿" span={3} />
        <MetricTile icon={<CalendarCheck size={20} weight="light" />} value={metrics.active} label="进行中任务" span={3} />
        <MetricTile icon={<ClockCountdown size={20} weight="light" />} value={metrics.dueSoon} label="待开放任务" span={3} />
        <MetricTile icon={<UsersThree size={20} weight="light" />} value={metrics.recipients} label="当前收件范围" span={3} />

        <ManagementPanel
          title="教学任务"
          description="状态和开放性由服务端时间统一判定，达到截止时间即进入已截止。"
        >
          <TeacherToolbar>
            <FilterGrid aria-label="任务筛选">
              <TeacherSelect aria-label="按状态筛选" value={status} onChange={(event) => setStatus(event.target.value as AssignmentStatus | '')}>
                <option value="">全部持久状态</option>
                <option value="draft">草稿</option>
                <option value="published">已发布</option>
                <option value="closed">已关闭</option>
              </TeacherSelect>
              <TeacherSelect aria-label="按模块筛选" value={moduleKey} onChange={(event) => setModuleKey(event.target.value as TrainingModuleKey | '')}>
                <option value="">全部训练模块</option>
                {assignmentModules.map((module) => <option key={module.key} value={module.key}>{module.label}</option>)}
              </TeacherSelect>
              <TeacherSelect aria-label="按班级筛选" value={classId} onChange={(event) => setClassId(event.target.value)}>
                <option value="">全部班级</option>
                {(classes.data ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </TeacherSelect>
            </FilterGrid>
            <StatusBadge>{items.length} 项</StatusBadge>
          </TeacherToolbar>

          {assignments.isLoading ? <LoadingState label="正在加载教学任务" /> : null}
          {assignments.isError ? (
            <ErrorState
              title="任务加载失败"
              description={assignments.error instanceof Error ? assignments.error.message : '请稍后重试。'}
              onRetry={() => void assignments.refetch()}
            />
          ) : null}
          {assignments.isSuccess && items.length === 0 ? (
            <EmptyState
              title="当前筛选下没有任务"
              description="创建草稿后，可在详情页确认课程快照和收件学生，再正式发布。"
              action={classes.data?.some((item) => item.status === 'active') ? <TeacherAction onClick={openCreate}>创建第一个任务</TeacherAction> : undefined}
            />
          ) : null}
          {assignments.isSuccess && items.length > 0 ? (
            <DataList>
              {items.map((item) => (
                <DataRow key={item.id}>
                  <RowIdentity>
                    <strong>{item.title}</strong>
                    <span>{item.className} · {item.moduleLabel} · {assignmentModeLabel(item.mode)} · 截止 {formatAssignmentDate(item.dueAt)}</span>
                  </RowIdentity>
                  <RowActions wrap>
                    <StatusBadge tone={assignmentTone(item.availability)}>{assignmentAvailabilityLabel(item.availability)}</StatusBadge>
                    <StatusBadge>{item.recipientCount} 人</StatusBadge>
                    {item.status === 'draft' ? (
                      <TeacherAction variant="ghost" onClick={() => openEdit(item)}>
                        <PencilSimple size={16} weight="light" aria-hidden="true" />编辑
                      </TeacherAction>
                    ) : null}
                    <DetailLink to={`/teacher/tasks/${item.id}`}>管理任务</DetailLink>
                  </RowActions>
                </DataRow>
              ))}
            </DataList>
          ) : null}
        </ManagementPanel>
      </BentoGrid>

      <FormDialog
        open={Boolean(dialog)}
        title={dialog?.type === 'edit' ? '编辑任务草稿' : '创建单模块任务'}
        description="正式发布后，标题、班级、模块、模式、课程版本和评分版本将冻结。"
        submitLabel={dialog?.type === 'edit' ? '保存草稿' : '创建草稿'}
        submitting={save.isLoading}
        onClose={() => setDialog(null)}
        onSubmit={(event) => { event.preventDefault(); save.mutate(); }}
      >
        <FormField>任务标题<TeacherInput value={form.title} onChange={(event) => setForm((value) => ({ ...value, title: event.target.value }))} minLength={2} maxLength={120} required /></FormField>
        <FormGrid>
          <FormField>
            教学班级
            <TeacherSelect value={form.classId} onChange={(event) => setForm((value) => ({ ...value, classId: event.target.value }))} required>
              <option value="">请选择启用班级</option>
              {(classes.data ?? []).filter((item) => item.status === 'active').map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </TeacherSelect>
          </FormField>
          <FormField>
            训练模块
            <TeacherSelect value={form.moduleKey} onChange={(event) => setForm((value) => ({ ...value, moduleKey: event.target.value as TrainingModuleKey }))}>
              {assignmentModules.map((module) => <option key={module.key} value={module.key}>{module.label}</option>)}
            </TeacherSelect>
          </FormField>
          <FormField>
            任务模式
            <TeacherSelect value={form.mode} onChange={(event) => setForm((value) => ({ ...value, mode: event.target.value as AssignmentMode }))}>
              <option value="practice">练习 · 不限次数</option>
              <option value="exam">考核 · 限定次数</option>
            </TeacherSelect>
          </FormField>
          <FormField>及格线<TeacherInput type="number" min={0} max={100} value={form.passScore} onChange={(event) => setForm((value) => ({ ...value, passScore: event.target.value }))} required /></FormField>
          {form.mode === 'exam' ? <FormField>考核次数<TeacherInput type="number" min={1} value={form.maxAttempts} onChange={(event) => setForm((value) => ({ ...value, maxAttempts: event.target.value }))} required /></FormField> : null}
          <FormField>开放时间<TeacherInput type="datetime-local" value={form.opensAt} onChange={(event) => setForm((value) => ({ ...value, opensAt: event.target.value }))} required /></FormField>
          <FormField>截止时间<TeacherInput type="datetime-local" value={form.dueAt} onChange={(event) => setForm((value) => ({ ...value, dueAt: event.target.value }))} required /></FormField>
        </FormGrid>
        {save.isError ? <FormError role="alert">{save.error instanceof Error ? save.error.message : '保存失败。'}</FormError> : null}
      </FormDialog>
    </TeacherShell>
  );
}
