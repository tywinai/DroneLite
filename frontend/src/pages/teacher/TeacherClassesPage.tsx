import { useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { Archive, MagnifyingGlass, PencilSimple, Plus, UsersThree } from '@phosphor-icons/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '@/components/ui/primitives';
import {
  BentoGrid,
  DataList,
  DataRow,
  FormDialog,
  FormError,
  FormField,
  ManagementPanel,
  RowActions,
  RowIdentity,
  TeacherAction,
  TeacherInput,
  TeacherPageIntro,
  TeacherPrimaryAction,
  TeacherShell,
  TeacherTextarea,
  TeacherToolbar,
} from '@/components/teacher/TeacherPrimitives';
import {
  createTeacherClass,
  listTeacherClasses,
  updateTeacherClass,
  type TeacherClass,
} from '@/services/teacherApi';

type DialogState =
  | { type: 'create' }
  | { type: 'rename'; classItem: TeacherClass }
  | { type: 'status'; classItem: TeacherClass }
  | null;

const SearchBox = styled.label`
  min-width: min(100%, 320px);
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  padding-left: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.surfaceSubtle};
  color: ${({ theme }) => theme.colors.textMuted};

  input { background: transparent; box-shadow: none; }
`;

const ClassLink = styled(Link)`
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: 0 ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.accent};
  font-size: 13px;
  font-weight: 700;
`;

export default function TeacherClassesPage() {
  const queryClient = useQueryClient();
  const classes = useQuery({ queryKey: ['teacher-classes'], queryFn: listTeacherClasses });
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<DialogState>(null);
  const [name, setName] = useState('');
  const [reason, setReason] = useState('');

  const save = useMutation({
    mutationFn: async () => {
      if (!dialog) throw new Error('没有需要保存的班级。');
      if (dialog.type === 'create') return createTeacherClass(name);
      if (dialog.type === 'rename') return updateTeacherClass(dialog.classItem.id, { name });
      const nextStatus = dialog.classItem.status === 'active' ? 'archived' : 'active';
      return updateTeacherClass(dialog.classItem.id, { status: nextStatus, reason });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['teacher-classes'] });
      setDialog(null);
    },
  });

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return (classes.data ?? []).filter((item) => item.name.toLowerCase().includes(keyword));
  }, [classes.data, search]);

  const openDialog = (state: Exclude<DialogState, null>) => {
    save.reset();
    setName(state.type === 'rename' ? state.classItem.name : '');
    setReason('');
    setDialog(state);
  };

  return (
    <TeacherShell>
      <TeacherPageIntro
        eyebrow="ROSTER FOUNDATION"
        title="班级清晰，教学才真正可管理。"
        description="创建教学班级、维护当前规模并保留归档历史。班级名称在你的教师账号内保持唯一。"
        actions={
          <TeacherPrimaryAction onClick={() => openDialog({ type: 'create' })}>
            <Plus size={18} weight="light" aria-hidden="true" />创建班级
          </TeacherPrimaryAction>
        }
      />
      <BentoGrid>
        <ManagementPanel
          title="全部教学班级"
          description="启用班级可新增学生；归档班级只保留和查看历史名册。"
        >
          <TeacherToolbar>
            <SearchBox>
              <MagnifyingGlass size={18} weight="light" aria-hidden="true" />
              <TeacherInput
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="搜索班级名称"
                aria-label="搜索班级名称"
              />
            </SearchBox>
            <StatusBadge>{filtered.length} 个班级</StatusBadge>
          </TeacherToolbar>

          {classes.isLoading ? <LoadingState label="正在加载班级" /> : null}
          {classes.isError ? (
            <ErrorState
              description={classes.error instanceof Error ? classes.error.message : '请稍后重试。'}
              onRetry={() => void classes.refetch()}
            />
          ) : null}
          {classes.isSuccess && filtered.length === 0 ? (
            <EmptyState
              title={search ? '没有匹配的班级' : '还没有班级'}
              description={search ? '换一个关键词试试。' : '创建班级后即可维护学生账号。'}
              action={search ? undefined : <TeacherAction onClick={() => openDialog({ type: 'create' })}>创建第一个班级</TeacherAction>}
            />
          ) : null}
          {classes.isSuccess && filtered.length > 0 ? (
            <DataList>
              {filtered.map((item) => (
                <DataRow key={item.id}>
                  <RowIdentity>
                    <strong>{item.name}</strong>
                    <span>{item.activeStudentCount} 名启用学生 · {item.totalStudentCount} 个学生账号</span>
                  </RowIdentity>
                  <RowActions wrap>
                    <StatusBadge tone={item.status === 'active' ? 'success' : 'neutral'}>
                      {item.status === 'active' ? '启用' : '已归档'}
                    </StatusBadge>
                    <ClassLink to={`/teacher/classes/${item.id}`}>
                      <UsersThree size={17} weight="light" aria-hidden="true" />名册
                    </ClassLink>
                    <TeacherAction variant="ghost" onClick={() => openDialog({ type: 'rename', classItem: item })}>
                      <PencilSimple size={17} weight="light" aria-hidden="true" />重命名
                    </TeacherAction>
                    <TeacherAction variant="ghost" onClick={() => openDialog({ type: 'status', classItem: item })}>
                      <Archive size={17} weight="light" aria-hidden="true" />
                      {item.status === 'active' ? '归档' : '恢复'}
                    </TeacherAction>
                  </RowActions>
                </DataRow>
              ))}
            </DataList>
          ) : null}
        </ManagementPanel>
      </BentoGrid>

      <FormDialog
        open={Boolean(dialog)}
        title={dialog?.type === 'create' ? '创建教学班级' : dialog?.type === 'rename' ? '重命名班级' : dialog?.classItem.status === 'active' ? '归档班级' : '恢复班级'}
        description={dialog?.type === 'status' ? '状态变更会写入审计记录，不会删除学生或历史数据。' : '班级名称需在你的教师账号内保持唯一。'}
        submitLabel={dialog?.type === 'create' ? '创建班级' : dialog?.type === 'rename' ? '保存名称' : dialog?.classItem.status === 'active' ? '确认归档' : '确认恢复'}
        submitting={save.isLoading}
        onClose={() => setDialog(null)}
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        {dialog?.type === 'create' || dialog?.type === 'rename' ? (
          <FormField>
            班级名称
            <TeacherInput value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={80} autoFocus required />
          </FormField>
        ) : (
          <FormField>
            变更原因
            <TeacherTextarea value={reason} onChange={(event) => setReason(event.target.value)} minLength={2} maxLength={240} placeholder="例如：本学期课程已结束" required />
          </FormField>
        )}
        {save.isError ? <FormError role="alert">{save.error instanceof Error ? save.error.message : '保存失败。'}</FormError> : null}
      </FormDialog>
    </TeacherShell>
  );
}
