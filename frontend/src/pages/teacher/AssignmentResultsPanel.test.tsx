import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@emotion/react';
import { MemoryRouter } from 'react-router-dom';
import { AssignmentResultsPanel } from './AssignmentResultsPanel';
import { theme } from '@/themes/theme';

const getAssignmentResults = vi.fn();

vi.mock('@/services/analyticsApi', () => ({
  getAssignmentResults: (id: string) => getAssignmentResults(id),
}));

function renderPanel(enabled: boolean) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ThemeProvider theme={theme}>
        <QueryClientProvider client={queryClient}>
          <AssignmentResultsPanel assignmentId="assignment-1" enabled={enabled} />
        </QueryClientProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('AssignmentResultsPanel', () => {
  beforeEach(() => {
    getAssignmentResults.mockReset();
  });

  it('shows a draft placeholder and never queries when disabled', () => {
    renderPanel(false);

    expect(screen.getByText('草稿暂无结果')).toBeInTheDocument();
    expect(getAssignmentResults).not.toHaveBeenCalled();
  });

  it('renders the distribution and per-student rows from real results', async () => {
    getAssignmentResults.mockResolvedValue({
      assignmentId: 'assignment-1',
      recipientCount: 3,
      notStarted: 1,
      inProgress: 0,
      submitted: 2,
      passed: 1,
      failed: 1,
      evaluated: 1,
      averageFinalScore: 74,
      passRate: 50,
      students: [
        {
          studentId: 's1',
          name: '张三',
          email: 's1@example.com',
          studentNumber: 'DL001',
          status: 'active',
          attemptCount: 2,
          submittedCount: 1,
          bestAutomaticScore: 88,
          finalScore: 88,
          passed: true,
          durationSeconds: 125,
          hasPublishedEvaluation: true,
        },
        {
          studentId: 's2',
          name: '李四',
          email: 's2@example.com',
          studentNumber: null,
          status: 'active',
          attemptCount: 1,
          submittedCount: 1,
          bestAutomaticScore: 60,
          finalScore: 60,
          passed: false,
          durationSeconds: 40,
          hasPublishedEvaluation: false,
        },
        {
          studentId: 's3',
          name: '王五',
          email: 's3@example.com',
          studentNumber: 'DL003',
          status: 'active',
          attemptCount: 0,
          submittedCount: 0,
          bestAutomaticScore: null,
          finalScore: null,
          passed: false,
          durationSeconds: 0,
          hasPublishedEvaluation: false,
        },
      ],
    });

    renderPanel(true);

    expect(await screen.findByText('张三')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    // State labels appear in both the distribution grid and the per-student
    // badges, so each shows at least twice (one distribution cell + one row).
    expect(screen.getAllByText('已通过').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('未达标').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('未开始').length).toBeGreaterThanOrEqual(2);
    // published evaluation surfaces the final score; unevaluated stays pending.
    expect(screen.getByText('最终 88')).toBeInTheDocument();
    // two students have no published evaluation → two pending badges.
    expect(screen.getAllByText('待评价')).toHaveLength(2);
    expect(getAssignmentResults).toHaveBeenCalledWith('assignment-1');
  });
});
