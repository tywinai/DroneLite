import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@emotion/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import StudentAssignmentPage from './StudentAssignmentPage';
import { theme } from '@/themes/theme';

const getStudentAssignment = vi.fn();
vi.mock('@/services/assignmentApi', () => ({
  getStudentAssignment: (id: string) => getStudentAssignment(id),
}));

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/assignments/assignment-1']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes><Route path="/assignments/:assignmentId" element={<StudentAssignmentPage />} /></Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

describe('StudentAssignmentPage', () => {
  beforeEach(() => {
    getStudentAssignment.mockReset();
    getStudentAssignment.mockResolvedValue({
      id: 'assignment-1',
      title: '结构认知阶段训练',
      classId: 'class-1',
      className: '无人机实训一班',
      moduleKey: 'structure',
      moduleLabel: '结构认知',
      mode: 'practice',
      status: 'published',
      availability: 'open',
      passScore: 80,
      maxAttempts: null,
      extraAttempts: 0,
      allowedAttempts: null,
      opensAt: '2026-07-26T08:00:00.000Z',
      dueAt: '2026-07-27T08:00:00.000Z',
      dueAtOverride: null,
      effectiveDueAt: '2026-07-27T08:00:00.000Z',
      courseVersion: '2026.07.3',
      scoringVersion: 'structure-assignment-v1',
      publishedAt: '2026-07-26T01:00:00.000Z',
      closedAt: null,
      updatedAt: '2026-07-26T01:00:00.000Z',
      trainingAvailable: false,
    });
  });

  it('shows the authoritative task but no fake formal start or submission action', async () => {
    renderPage();

    expect(await screen.findByText('结构认知阶段训练')).toBeInTheDocument();
    expect(screen.getByText('训练记录接入中')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /开始|提交|保存/ })).not.toBeInTheDocument();
    expect(screen.getByText('不限次数')).toBeInTheDocument();
  });
});
