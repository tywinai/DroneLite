import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@emotion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import StructurePage from '@/pages/StructurePage';
import { theme } from '@/themes/theme';

vi.mock('@/services/api', () => ({
  fetchModuleSnapshot: vi.fn().mockResolvedValue({
    key: 'structure',
    title: '结构认知',
    summary: '',
    status: 'ready',
    metrics: [],
    content: {},
  }),
}));

describe('StructurePage', () => {
  it('renders the rebuilt structure workspace', () => {
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme}>
          <StructurePage />
        </ThemeProvider>
      </QueryClientProvider>
    );

    expect(screen.getByText('从部件视角理解整机系统')).toBeInTheDocument();
    expect(screen.getByText('机体蓝图')).toBeInTheDocument();
    expect(screen.getByText('部件列表')).toBeInTheDocument();
    expect(screen.getAllByText('机架').length).toBeGreaterThan(0);
  });
});
