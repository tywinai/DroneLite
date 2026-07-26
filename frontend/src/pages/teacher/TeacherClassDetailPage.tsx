import { useMemo, useState } from 'react';
import styled from '@emotion/styled';
import {
  ArrowLeft,
  ArrowSquareOut,
  FileCsv,
  Key,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Power,
  UserSwitch,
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
  ManagementPanel,
  RowActions,
  RowIdentity,
  TeacherAction,
  TeacherInput,
  TeacherPageIntro,
  TeacherPrimaryAction,
  TeacherSelect,
  TeacherShell,
  TeacherTextarea,
  TeacherToolbar,
} from '@/components/teacher/TeacherPrimitives';
import {
  createClassStudent,
  getTeacherClass,
  importClassStudents,
  listClassStudents,
  listTeacherClasses,
  resetManagedStudentPassword,
  updateManagedStudent,
  type ManagedStudent,
  type StudentImportResult,
} from '@/services/teacherApi';

type StudentDialog =
  | { type: 'create' }
  | { type: 'edit'; student: ManagedStudent }
  | { type: 'move'; student: ManagedStudent }
  | { type: 'status'; student: ManagedStudent }
  | { type: 'reset'; student: ManagedStudent }
  | null;

const BackLink = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;
  font-weight: 700;
`;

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

const ToolbarControls = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    align-items: stretch;
    flex-direction: column;
  }
`;

const StudentMeta = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[2]};
  margin-top: ${({ theme }) => theme.spacing[2]};
`;

const ImportDrop = styled.label`
  min-height: 148px;
  display: grid;
  place-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[5]};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surfaceSubtle};
  color: ${({ theme }) => theme.colors.textMuted};
  box-shadow: inset 0 0 0 1px ${({ theme }) => theme.colors.teacherLine};
  text-align: center;
  cursor: pointer;

  input { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); }
  strong { color: ${({ theme }) => theme.colors.text}; }
`;

const ResultSummary = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[2]};
`;

const ResultRows = styled.div`
  max-height: 220px;
  overflow: auto;
  display: grid;
  gap: ${({ theme }) => theme.spacing[1]};

  > div {
    display: grid;
    grid-template-columns: 54px 76px minmax(0, 1fr);
    gap: ${({ theme }) => theme.spacing[2]};
    padding: ${({ theme }) => theme.spacing[2]};
    border-radius: ${({ theme }) => theme.radii.sm};
    background: ${({ theme }) => theme.colors.surfaceRaised};
    font-size: 12px;
  }
`;

const downloadCsvTemplate = () => {
  const csv = '\uFEFFname,email,studentNumber,temporaryPassword\n';
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = '学生导入模板.csv';
  anchor.click();
  URL.revokeObjectURL(url);
};

export default function TeacherClassDetailPage() {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const classQuery = useQuery({ queryKey: ['teacher-class', id], queryFn: () => getTeacherClass(id), enabled: Boolean(id) });
  const roster = useQuery({ queryKey: ['teacher-class-students', id], queryFn: () => listClassStudents(id), enabled: Boolean(id) });
  const classes = useQuery({ queryKey: ['teacher-classes'], queryFn: listTeacherClasses });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [dialog, setDialog] = useState<StudentDialog>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [studentNumber, setStudentNumber] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [targetClassId, setTargetClassId] = useState('');
  const [reason, setReason] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [csv, setCsv] = useState('');
  const [csvName, setCsvName] = useState('');
  const [fileError, setFileError] = useState('');

  const saveStudent = useMutation({
    mutationFn: async () => {
      if (!dialog) throw new Error('没有需要保存的学生。');
      if (dialog.type === 'create') {
        return createClassStudent(id, { name, email, studentNumber, temporaryPassword });
      }
      if (dialog.type === 'edit') {
        return updateManagedStudent(dialog.student.id, { name, email, studentNumber: studentNumber || null });
      }
      if (dialog.type === 'move') {
        return updateManagedStudent(dialog.student.id, { classId: targetClassId, reason });
      }
      if (dialog.type === 'status') {
        return updateManagedStudent(dialog.student.id, {
          status: dialog.student.status === 'active' ? 'inactive' : 'active',
          reason,
        });
      }
      return resetManagedStudentPassword(dialog.student.id, { temporaryPassword, reason });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['teacher-class-students', id] }),
        queryClient.invalidateQueries({ queryKey: ['teacher-class', id] }),
        queryClient.invalidateQueries({ queryKey: ['teacher-classes'] }),
      ]);
      setDialog(null);
    },
  });

  const importStudents = useMutation({
    mutationFn: () => importClassStudents(id, csv),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['teacher-class-students', id] }),
        queryClient.invalidateQueries({ queryKey: ['teacher-class', id] }),
        queryClient.invalidateQueries({ queryKey: ['teacher-classes'] }),
      ]);
    },
  });

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return (roster.data ?? []).filter((student) => {
      const matchesKeyword = [student.name, student.email, student.studentNumber ?? '']
        .some((value) => value.toLowerCase().includes(keyword));
      return matchesKeyword && (statusFilter === 'all' || student.status === statusFilter);
    });
  }, [roster.data, search, statusFilter]);

  const openDialog = (state: Exclude<StudentDialog, null>) => {
    saveStudent.reset();
    const student = state.type === 'create' ? null : state.student;
    setName(student?.name ?? '');
    setEmail(student?.email ?? '');
    setStudentNumber(student?.studentNumber ?? '');
    setTemporaryPassword('');
    setTargetClassId(student?.classId ?? id);
    setReason('');
    setDialog(state);
  };

  const openImport = () => {
    importStudents.reset();
    setCsv('');
    setCsvName('');
    setFileError('');
    setImportOpen(true);
  };

  const classItem = classQuery.data;
  const activeTargets = (classes.data ?? []).filter((item) => item.status === 'active' && item.id !== id);
  const importResult = importStudents.data as StudentImportResult | undefined;

  if (classQuery.isLoading || roster.isLoading || classes.isLoading) {
    return <TeacherShell><LoadingState label="正在加载班级名册" /></TeacherShell>;
  }

  if (classQuery.isError || roster.isError || classes.isError || !classItem) {
    const error = classQuery.error ?? roster.error ?? classes.error;
    return (
      <TeacherShell>
        <ErrorState
          title="班级名册加载失败"
          description={error instanceof Error ? error.message : '未找到该班级或暂时无法加载。'}
          onRetry={() => {
            void classQuery.refetch();
            void roster.refetch();
            void classes.refetch();
          }}
        />
      </TeacherShell>
    );
  }

  return (
    <TeacherShell>
      <div style={{ padding: '12px 24px 0' }}>
        <BackLink to="/teacher/classes"><ArrowLeft size={16} aria-hidden="true" />返回班级列表</BackLink>
      </div>
      <TeacherPageIntro
        eyebrow={classItem.status === 'active' ? 'ACTIVE CLASS' : 'ARCHIVED CLASS'}
        title={classItem.name}
        description={`当前 ${classItem.activeStudentCount} 名启用学生，共保留 ${classItem.totalStudentCount} 个学生账号。停用与移班不会删除历史。`}
        actions={
          <>
            <TeacherAction variant="secondary" onClick={openImport} disabled={classItem.status !== 'active'}>
              <FileCsv size={18} weight="light" aria-hidden="true" />批量导入
            </TeacherAction>
            <TeacherPrimaryAction onClick={() => openDialog({ type: 'create' })} disabled={classItem.status !== 'active'}>
              <Plus size={18} weight="light" aria-hidden="true" />新增学生
            </TeacherPrimaryAction>
          </>
        }
      />

      <BentoGrid>
        <ManagementPanel
          title="学生名册"
          description="搜索姓名、邮箱或学号，并维护学生当前班级和登录状态。"
        >
          <TeacherToolbar>
            <SearchBox>
              <MagnifyingGlass size={18} weight="light" aria-hidden="true" />
              <TeacherInput value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索学生" aria-label="搜索学生" />
            </SearchBox>
            <ToolbarControls>
              <TeacherSelect value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} aria-label="按账号状态筛选">
                <option value="all">全部状态</option>
                <option value="active">仅启用</option>
                <option value="inactive">仅停用</option>
              </TeacherSelect>
              <StatusBadge>{filtered.length} 名学生</StatusBadge>
            </ToolbarControls>
          </TeacherToolbar>

          {filtered.length === 0 ? (
            <EmptyState
              title={search || statusFilter !== 'all' ? '没有匹配的学生' : '班级名册还是空的'}
              description={search || statusFilter !== 'all' ? '调整筛选条件后重试。' : '手动新增学生，或使用 CSV 一次导入多个账号。'}
            />
          ) : (
            <DataList>
              {filtered.map((student) => (
                <DataRow key={student.id}>
                  <RowIdentity>
                    <strong>{student.name}</strong>
                    <span>{student.email}{student.studentNumber ? ` · 学号 ${student.studentNumber}` : ' · 未填写学号'}</span>
                    <StudentMeta>
                      <StatusBadge tone={student.status === 'active' ? 'success' : 'danger'}>{student.status === 'active' ? '启用' : '已停用'}</StatusBadge>
                      {student.passwordResetRequired ? <StatusBadge tone="warning">待修改密码</StatusBadge> : null}
                    </StudentMeta>
                  </RowIdentity>
                  <RowActions wrap>
                    <TeacherAction variant="ghost" onClick={() => openDialog({ type: 'edit', student })}><PencilSimple size={16} weight="light" aria-hidden="true" />编辑</TeacherAction>
                    <TeacherAction variant="ghost" onClick={() => openDialog({ type: 'move', student })} disabled={activeTargets.length === 0}><UserSwitch size={16} weight="light" aria-hidden="true" />移班</TeacherAction>
                    <TeacherAction variant="ghost" onClick={() => openDialog({ type: 'reset', student })}><Key size={16} weight="light" aria-hidden="true" />重置密码</TeacherAction>
                    <TeacherAction
                      variant="ghost"
                      onClick={() => openDialog({ type: 'status', student })}
                      disabled={classItem.status === 'archived' && student.status === 'inactive'}
                      title={classItem.status === 'archived' && student.status === 'inactive' ? '恢复班级后才能启用学生' : undefined}
                    >
                      <Power size={16} weight="light" aria-hidden="true" />{student.status === 'active' ? '停用' : '启用'}
                    </TeacherAction>
                  </RowActions>
                </DataRow>
              ))}
            </DataList>
          )}
        </ManagementPanel>
      </BentoGrid>

      <FormDialog
        open={Boolean(dialog)}
        title={dialog?.type === 'create' ? '新增学生账号' : dialog?.type === 'edit' ? '编辑学生资料' : dialog?.type === 'move' ? '调整学生班级' : dialog?.type === 'reset' ? '重置学生密码' : dialog?.student.status === 'active' ? '停用学生账号' : '启用学生账号'}
        description={dialog?.type === 'create' || dialog?.type === 'reset' ? '临时密码不会写入日志或审计，学生下次登录必须修改。' : '身份和状态变更会持久化并写入审计记录。'}
        submitLabel={dialog?.type === 'create' ? '创建账号' : dialog?.type === 'edit' ? '保存资料' : dialog?.type === 'move' ? '确认移班' : dialog?.type === 'reset' ? '确认重置' : dialog?.student.status === 'active' ? '确认停用' : '确认启用'}
        submitting={saveStudent.isLoading}
        onClose={() => setDialog(null)}
        onSubmit={(event) => { event.preventDefault(); saveStudent.mutate(); }}
      >
        {dialog?.type === 'create' || dialog?.type === 'edit' ? (
          <>
            <FormField>姓名<TeacherInput value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={80} required /></FormField>
            <FormField>邮箱<TeacherInput value={email} onChange={(event) => setEmail(event.target.value)} type="email" required /></FormField>
            <FormField>学号（可选）<TeacherInput value={studentNumber} onChange={(event) => setStudentNumber(event.target.value)} maxLength={40} /></FormField>
            {dialog.type === 'create' ? <FormField>临时密码<TeacherInput value={temporaryPassword} onChange={(event) => setTemporaryPassword(event.target.value)} type="password" minLength={8} maxLength={128} autoComplete="new-password" required /></FormField> : null}
          </>
        ) : null}
        {dialog?.type === 'move' ? (
          <FormField>
            目标班级
            <TeacherSelect value={targetClassId} onChange={(event) => setTargetClassId(event.target.value)} required>
              <option value="">请选择启用班级</option>
              {activeTargets.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </TeacherSelect>
          </FormField>
        ) : null}
        {dialog?.type === 'reset' ? <FormField>新的临时密码<TeacherInput value={temporaryPassword} onChange={(event) => setTemporaryPassword(event.target.value)} type="password" minLength={8} maxLength={128} autoComplete="new-password" required /></FormField> : null}
        {dialog && ['move', 'status', 'reset'].includes(dialog.type) ? <FormField>操作原因<TeacherTextarea value={reason} onChange={(event) => setReason(event.target.value)} minLength={2} maxLength={240} required /></FormField> : null}
        {saveStudent.isError ? <FormError role="alert">{saveStudent.error instanceof Error ? saveStudent.error.message : '保存失败。'}</FormError> : null}
      </FormDialog>

      <FormDialog
        open={importOpen}
        title="批量导入学生"
        description="固定表头：name,email,studentNumber,temporaryPassword；单次最多 1000 行、256 KB。合法行独立写入，失败行不会覆盖已有账号。"
        submitLabel="开始导入"
        submitting={importStudents.isLoading}
        onClose={() => setImportOpen(false)}
        onSubmit={(event) => {
          event.preventDefault();
          if (!csv) {
            setFileError('请先选择需要导入的 CSV 文件。');
            return;
          }
          importStudents.mutate();
        }}
      >
        <TeacherAction type="button" variant="secondary" onClick={downloadCsvTemplate}>
          <ArrowSquareOut size={17} weight="light" aria-hidden="true" />下载 CSV 模板
        </TeacherAction>
        <ImportDrop>
          <FileCsv size={34} weight="light" aria-hidden="true" />
          <strong>{csvName || '选择 CSV 文件'}</strong>
          <span>{csvName ? '已读取，可开始导入。' : '支持 UTF-8 CSV，不接受 XLSX 文件。'}</span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              setFileError('');
              importStudents.reset();
              if (!file) return;
              if (file.size > 262_144) {
                setCsv('');
                setCsvName(file.name);
                setFileError('CSV 文件不能超过 256 KB。');
                return;
              }
              setCsv(await file.text());
              setCsvName(file.name);
            }}
          />
        </ImportDrop>
        {fileError ? <FormError role="alert">{fileError}</FormError> : null}
        {importStudents.isError ? <FormError role="alert">{importStudents.error instanceof Error ? importStudents.error.message : '导入失败。'}</FormError> : null}
        {importResult ? (
          <>
            <ResultSummary>
              <StatusBadge tone="success">成功 {importResult.created} 行</StatusBadge>
              <StatusBadge tone={importResult.failed ? 'danger' : 'neutral'}>失败 {importResult.failed} 行</StatusBadge>
            </ResultSummary>
            <ResultRows aria-label="导入结果明细">
              {importResult.rows.map((row) => (
                <div key={row.row}>
                  <span>第 {row.row} 行</span>
                  <StatusBadge tone={row.status === 'created' ? 'success' : 'danger'}>{row.status === 'created' ? '成功' : '失败'}</StatusBadge>
                  <span>{row.message}</span>
                </div>
              ))}
            </ResultRows>
          </>
        ) : null}
      </FormDialog>
    </TeacherShell>
  );
}
