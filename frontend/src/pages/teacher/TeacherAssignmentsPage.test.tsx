import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@emotion/react';
import { MemoryRouter } from 'react-router-dom';
import TeacherAssignmentsPage from './TeacherAssignmentsPage';
import { theme } from '@/themes/theme';

const listTeacherAssignments = vi.fn();
const createAssignmentDraft = vi.fn();
const updateAssignmentDraft = vi.fn();
const listTeacherClasses = vi.fn();

vi.mock('@/services/assignmentApi', () => ({
  listTeacherAssignments: (filters: unknown) => listTeacherAssignments(filters),
  createAssignmentDraft: (input: unknown) => createAssignmentDraft(input),
  updateAssignmentDraft: (id: string, input: unknown) => updateAssignmentDraft(id, input),
}));

vi.mock('@/services/teacherApi', () => ({
  listTeacherClasses: () => listTeacherClasses(),
}));

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <TeacherAssignmentsPage />
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

const assignment = {
  id: 'assignment-1',
  teacherId: 'teacher-1',
  classId: 'class-1',
  className: '无人机实训一班',
  classStatus: 'active' as const,
  title: '结构认知阶段训练',
  moduleKey: 'structure' as const,
  moduleLabel: '结构认知',
  mode: 'practice' as const,
  status: 'draft' as const,
  availability: 'draft' as const,
  passScore: 80,
  maxAttempts: null,
  opensAt: '2026-07-26T08:00:00.000Z',
  dueAt: '2026-07-27T08:00:00.000Z',
  courseVersion: null,
  scoringVersion: null,
  publishedAt: null,
  closedAt: null,
  recipientCount: 0,
  createdAt: '2026-07-26T00:00:00.000Z',
  updatedAt: '2026-07-26T00:00:00.000Z',
};

describe('TeacherAssignmentsPage', () => {
  beforeEach(() => {
    listTeacherAssignments.mockReset();
    createAssignmentDraft.mockReset();
    updateAssignmentDraft.mockReset();
    listTeacherClasses.mockReset();
    listTeacherAssignments.mockResolvedValue([assignment]);
    listTeacherClasses.mockResolvedValue([
      {
        id: 'class-1',
        name: '无人机实训一班',
        teacherId: 'teacher-1',
        status: 'active',
        activeStudentCount: 28,
        totalStudentCount: 28,
        createdAt: assignment.createdAt,
        updatedAt: assignment.updatedAt,
      },
    ]);
  });

  it('renders persisted tasks with service-derived state and filters', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('结构认知阶段训练')).toBeInTheDocument();
    expect(screen.getAllByText('草稿')).toHaveLength(2);
    expect(screen.getByRole('link', { name: '管理任务' })).toHaveAttribute(
      'href',
      '/teacher/tasks/assignment-1'
    );
    await user.selectOptions(screen.getByLabelText('按状态筛选'), 'published');
    await waitFor(() =>
      expect(listTeacherAssignments).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'published' })
      )
    );
  });

  it('creates a practice draft without a fake attempt limit', async () => {
    const user = userEvent.setup();
    createAssignmentDraft.mockResolvedValue({ ...assignment, recipients: [], eligibleStudents: [] });
    renderPage();

    await screen.findByText('结构认知阶段训练');
    await user.click(screen.getByRole('button', { name: /创建任务/ }));
    const dialog = screen.getByRole('dialog', { name: '创建单模块任务' });
    await user.type(within(dialog).getByLabelText('任务标题'), '第一周结构训练');
    await user.click(within(dialog).getByRole('button', { name: '创建草稿' }));

    await waitFor(() =>
      expect(createAssignmentDraft).toHaveBeenCalledWith(
        expect.objectContaining({
          title: '第一周结构训练',
          classId: 'class-1',
          mode: 'practice',
          maxAttempts: null,
        })
      )
    );
  });
});
