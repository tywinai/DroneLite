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

describe('LearningPage', () => {
  beforeEach(() => fetchSummaryMock.mockReset());

  it('renders query data and a retraining action', async () => {
    fetchSummaryMock.mockResolvedValue({
      summary: { completed: 2, total: 5, average: 86, duration: 14.5 },
      modules: [
        ['结构认知', 80, '需要复习部件层级'],
        ['学习中心', 100, '复盘入口不应计入训练进度'],
      ],
      records: [['2026-07-15', '结构认知', '86 分', '部件识别正确']],
      suggestions: ['重新练习结构认知。'],
    });
    renderLearning();

    expect(await screen.findByText('复盘实训结果')).toBeInTheDocument();
    expect(screen.getAllByText('80%').length).toBeGreaterThan(0);
    expect(screen.queryByText('复盘入口不应计入训练进度')).not.toBeInTheDocument();
    expect(screen.getByText('86 分')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '重新练习结构认知' })).toBeInTheDocument();
  });

  it('shows an empty state without static scores', async () => {
    fetchSummaryMock.mockResolvedValue({
      summary: { completed: 0, total: 5, average: 0, duration: 0 },
      modules: [], records: [], suggestions: [],
    });
    renderLearning();

    expect(await screen.findByText('还没有模块进度')).toBeInTheDocument();
    expect(screen.getByText('尚无练习记录')).toBeInTheDocument();
    expect(screen.queryByText('95 分')).not.toBeInTheDocument();
  });

  it('shows an error and retries the query', async () => {
    const user = userEvent.setup();
    fetchSummaryMock.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({
      summary: { completed: 0, total: 5, average: 0, duration: 0 },
      modules: [], records: [], suggestions: [],
    });
    renderLearning();

    await user.click(await screen.findByRole('button', { name: '重新加载' }));
    expect(fetchSummaryMock).toHaveBeenCalledTimes(2);
    expect(await screen.findByText('复盘实训结果')).toBeInTheDocument();
  });
});
