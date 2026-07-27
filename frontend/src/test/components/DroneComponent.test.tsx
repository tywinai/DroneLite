import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import LearningPage from '@/pages/LearningPage';
import { fetchLearningSummary } from '@/services/api';
import { theme } from '@/themes/theme';

vi.mock('@/services/api', () => ({ fetchLearningSummary: vi.fn() }));

const fetchSummaryMock = vi.mocked(fetchLearningSummary);

function renderLearning() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme}>
          <LearningPage />
        </ThemeProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

const emptySummary = {
  summary: { practicedModules: 0, totalModules: 5, averageBestScore: null, totalDurationSeconds: 0 },
  modules: [],
  recentRecords: [],
};

describe('LearningPage', () => {
  beforeEach(() => {
    fetchSummaryMock.mockReset();
  });

  it('renders real self-practice figures and a retraining action', async () => {
    fetchSummaryMock.mockResolvedValue({
      summary: {
        practicedModules: 2,
        totalModules: 5,
        averageBestScore: 86,
        totalDurationSeconds: 3600,
      },
      modules: [
        {
          moduleKey: 'structure',
          label: '结构认知',
          attemptCount: 3,
          submittedCount: 2,
          bestAutomaticScore: 92,
          durationSeconds: 1800,
        },
        {
          moduleKey: 'flight',
          label: '飞行仿真',
          attemptCount: 1,
          submittedCount: 1,
          bestAutomaticScore: 80,
          durationSeconds: 1800,
        },
      ],
      recentRecords: [
        {
          attemptId: 'attempt-1',
          moduleKey: 'structure',
          label: '结构认知',
          automaticScore: 92,
          submittedAt: '2026-07-22T02:00:00.000Z',
        },
      ],
    });
    renderLearning();

    expect(await screen.findByText('复盘实训结果')).toBeInTheDocument();
    // practiced 2 of 5 → 40%.
    expect(screen.getByText('40%')).toBeInTheDocument();
    expect(screen.getByText('86')).toBeInTheDocument();
    expect(screen.getByText('练习 3 次 · 已提交 2 次')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '重新练习结构认知' })).toBeInTheDocument();
  });

  it('shows empty states when there is no practice data', async () => {
    fetchSummaryMock.mockResolvedValue(emptySummary);
    renderLearning();

    expect(await screen.findByText('还没有练习记录')).toBeInTheDocument();
    expect(screen.getByText('尚无练习记录')).toBeInTheDocument();
    // no fabricated score placeholder leaks through.
    expect(screen.queryByText('95 分')).not.toBeInTheDocument();
  });

  it('shows an error and retries the query', async () => {
    const user = userEvent.setup();
    fetchSummaryMock.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(emptySummary);
    renderLearning();

    await user.click(await screen.findByRole('button', { name: '重新加载' }));
    expect(fetchSummaryMock).toHaveBeenCalledTimes(2);
    expect(await screen.findByText('复盘实训结果')).toBeInTheDocument();
  });
});
