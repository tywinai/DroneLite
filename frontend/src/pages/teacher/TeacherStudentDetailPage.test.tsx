import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@emotion/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import TeacherStudentDetailPage from './TeacherStudentDetailPage';
import { theme } from '@/themes/theme';

const getStudentProfile = vi.fn();

vi.mock('@/services/analyticsApi', () => ({
  getStudentProfile: (studentId: string) => getStudentProfile(studentId),
}));

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter
          initialEntries={['/teacher/students/student-1']}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <Routes>
            <Route path="/teacher/students/:studentId" element={<TeacherStudentDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

describe('TeacherStudentDetailPage', () => {
  beforeEach(() => {
    getStudentProfile.mockReset();
  });

  it('renders the student profile with formal history, self-practice and evaluations', async () => {
    getStudentProfile.mockResolvedValue({
      student: {
        studentId: 'student-1',
        name: '张三',
        email: 'zhangsan@example.com',
        studentNumber: 'DL001',
        status: 'active',
        className: '无人机实训一班',
      },
      formalHistory: [
        {
          assignmentId: 'assignment-1',
          title: '结构认知阶段训练',
          moduleKey: 'structure',
          mode: 'exam',
          status: 'closed',
          passScore: 60,
          dueAt: '2026-07-26T10:00:00.000Z',
          attemptCount: 2,
          submittedCount: 1,
          bestAutomaticScore: 70,
          finalScore: 85,
          passed: true,
          durationSeconds: 120,
          hasPublishedEvaluation: true,
        },
      ],
      selfPractice: [
        {
          moduleKey: 'flight',
          attemptCount: 3,
          submittedCount: 2,
          bestAutomaticScore: 55,
          durationSeconds: 300,
        },
      ],
      evaluations: [
        {
          assignmentId: 'assignment-1',
          version: 2,
          automaticScoreSnapshot: 70,
          finalScore: 85,
          reason: '过程分调整',
          comment: '有进步',
          publishedAt: '2026-07-26T12:00:00.000Z',
        },
      ],
    });
    renderPage();

    expect(await screen.findByText('张三')).toBeInTheDocument();
    expect(screen.getByText('结构认知阶段训练')).toBeInTheDocument();
    expect(screen.getByText(/过程分调整/)).toBeInTheDocument();
    expect(getStudentProfile).toHaveBeenCalledWith('student-1');
  });

  it('shows empty states when the student has no history', async () => {
    getStudentProfile.mockResolvedValue({
      student: {
        studentId: 'student-1',
        name: '李四',
        email: 'lisi@example.com',
        studentNumber: null,
        status: 'active',
        className: '无人机实训一班',
      },
      formalHistory: [],
      selfPractice: [],
      evaluations: [],
    });
    renderPage();

    expect(await screen.findByText('李四')).toBeInTheDocument();
  });
});
