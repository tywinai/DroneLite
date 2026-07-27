import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@emotion/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import TeacherAssignmentDetailPage from './TeacherAssignmentDetailPage';
import { theme } from '@/themes/theme';

const getTeacherAssignment = vi.fn();
const publishAssignment = vi.fn();

vi.mock('@/services/assignmentApi', () => ({
  getTeacherAssignment: (id: string) => getTeacherAssignment(id),
  publishAssignment: (id: string) => publishAssignment(id),
  closeAssignment: vi.fn(),
  reopenAssignment: vi.fn(),
  extendAssignment: vi.fn(),
  syncAssignmentRecipients: vi.fn(),
  overrideAssignmentRecipient: vi.fn(),
}));

const getAssignmentResults = vi.fn();

vi.mock('@/services/analyticsApi', () => ({
  getAssignmentResults: (id: string) => getAssignmentResults(id),
}));

const detail = {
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
  recipients: [],
  eligibleStudents: [],
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/teacher/tasks/assignment-1']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/teacher/tasks/:id" element={<TeacherAssignmentDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

describe('TeacherAssignmentDetailPage', () => {
  beforeEach(() => {
    getTeacherAssignment.mockReset();
    publishAssignment.mockReset();
    getAssignmentResults.mockReset();
    getTeacherAssignment.mockResolvedValue(detail);
    getAssignmentResults.mockResolvedValue({
      assignmentId: 'assignment-1',
      recipientCount: 0,
      notStarted: 0,
      inProgress: 0,
      submitted: 0,
      passed: 0,
      failed: 0,
      evaluated: 0,
      averageFinalScore: null,
      passRate: null,
      students: [],
    });
  });

  it('requires explicit confirmation before publishing the frozen snapshot', async () => {
    const user = userEvent.setup();
    publishAssignment.mockResolvedValue({
      ...detail,
      status: 'published',
      availability: 'open',
      courseVersion: '2026.07.3',
      scoringVersion: 'structure-assignment-v1',
      publishedAt: '2026-07-26T01:00:00.000Z',
    });
    renderPage();

    await user.click(await screen.findByRole('button', { name: /发布任务/ }));
    const dialog = screen.getByRole('dialog', { name: '确认发布任务' });
    expect(within(dialog).getByText('发布后不可编辑固定内容')).toBeInTheDocument();
    expect(publishAssignment).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: '冻结并发布' }));

    await waitFor(() => expect(publishAssignment).toHaveBeenCalledWith('assignment-1'));
  });
});
