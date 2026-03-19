import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@emotion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import LearningPage from '@/pages/LearningPage';
import { theme } from '@/themes/theme';

vi.mock('@/services/api', () => ({
  fetchLearningSummary: vi.fn().mockResolvedValue({
    summary: { completed: 4, total: 6, average: 86, duration: 14.5 },
    modules: [],
    records: [],
    suggestions: [],
  }),
}));

describe('LearningPage', () => {
  it('renders learning summary and recent records', () => {
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme}>
          <LearningPage />
        </ThemeProvider>
      </QueryClientProvider>
    );

    expect(screen.getByText('把实验结果汇总成能复盘的数据')).toBeInTheDocument();
    expect(screen.getByText('模块进度')).toBeInTheDocument();
    expect(screen.getByText('最近实验记录')).toBeInTheDocument();
    expect(screen.getAllByText('结构认知').length).toBeGreaterThan(0);
  });
});
