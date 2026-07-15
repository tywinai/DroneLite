import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CircuitPage from '@/pages/CircuitPage';
import { fetchModuleSnapshot } from '@/services/api';
import { theme } from '@/themes/theme';

vi.mock('@/services/api', () => ({ fetchModuleSnapshot: vi.fn() }));
vi.mock('reactflow', () => ({
  default: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  ReactFlowProvider: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  Background: () => null,
  Controls: () => null,
  Handle: () => null,
  BaseEdge: () => null,
  BackgroundVariant: { Lines: 'lines' },
  ConnectionMode: { Loose: 'loose' },
  ConnectionLineType: { SmoothStep: 'smoothstep' },
  Position: { Left: 'left', Right: 'right' },
  applyNodeChanges: (_changes: unknown, nodes: unknown) => nodes,
  getSmoothStepPath: () => ['', 0, 0],
}));

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CircuitPage />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('CircuitPage', () => {
  beforeEach(() => {
    vi.mocked(fetchModuleSnapshot).mockReset();
    vi.mocked(fetchModuleSnapshot).mockResolvedValue({
      key: 'circuit',
      title: '电路连接',
      summary: '标准布线训练。',
      status: 'ready',
      metrics: [],
      content: { components: [] },
    });
  });

  it('supports a keyboard-friendly select-and-connect path', async () => {
    const user = userEvent.setup();
    renderPage();

    const source = await screen.findByLabelText('辅助连线起始端口');
    await user.selectOptions(source, 'battery-vbat');
    await user.selectOptions(screen.getByLabelText('辅助连线匹配端口'), 'pdb-vbat-in');
    await user.click(screen.getByRole('button', { name: '完成所选连接' }));

    expect(screen.getByText(/连接正确：电池 VBAT\+ -> PDB 配电板 VBAT IN/)).toBeInTheDocument();
  });

  it('shows a query error and retries', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchModuleSnapshot)
      .mockRejectedValueOnce(new Error('电路数据不可用'))
      .mockResolvedValueOnce({
        key: 'circuit', title: '电路连接', summary: '', status: 'ready', metrics: [], content: { components: [] },
      });
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('电路数据不可用');
    await user.click(screen.getByRole('button', { name: '重新加载' }));
    expect(await screen.findByText('辅助连线')).toBeInTheDocument();
  });
});
