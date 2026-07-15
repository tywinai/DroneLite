import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import StructurePage from '@/pages/StructurePage';
import { fetchModuleSnapshot } from '@/services/api';
import { theme } from '@/themes/theme';

vi.mock('@/services/api', () => ({
  fetchModuleSnapshot: vi.fn(),
}));

const structureSnapshot = {
  key: 'structure',
  title: '结构认知',
  summary: '观察整机结构。',
  status: 'ready',
  metrics: [],
  content: {
    components: [
      {
        id: 'frame',
        name: '机架',
        type: '结构主体',
        status: '完好',
        weight: '280 g',
        role: '承载动力、控制与载荷部件。',
        notes: ['X 型碳纤机架'],
        layer: '结构层',
      },
      {
        id: 'motor',
        name: '电机组',
        type: '动力输出',
        status: '额定',
        weight: '120 g x4',
        role: '将电能转为推力。',
        notes: ['双顺双逆布局'],
        layer: '动力层',
      },
    ],
  },
};

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <StructurePage />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('StructurePage', () => {
  beforeEach(() => {
    vi.mocked(fetchModuleSnapshot).mockReset();
    vi.mocked(fetchModuleSnapshot).mockResolvedValue(structureSnapshot);
  });

  it('renders the compact structure workspace and consistent Quad X numbering', async () => {
    renderPage();

    expect(await screen.findByText('机体结构图')).toBeInTheDocument();
    expect(screen.getByText('结构认知：识别机体部件与系统层级')).toBeInTheDocument();
    expect(screen.getByText('部件目录')).toBeInTheDocument();
    expect(screen.getAllByText('M1').length).toBeGreaterThan(0);
    expect(screen.getAllByText('M2').length).toBeGreaterThan(0);
    expect(screen.getAllByText('M3').length).toBeGreaterThan(0);
    expect(screen.getAllByText('M4').length).toBeGreaterThan(0);
    expect(screen.queryByText(/风险|占位|重构|后续接入/)).not.toBeInTheDocument();
  });

  it('reveals an error and retries the module query', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchModuleSnapshot)
      .mockRejectedValueOnce(new Error('网络暂时不可用'))
      .mockResolvedValueOnce(structureSnapshot);
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('网络暂时不可用');
    await user.click(screen.getByRole('button', { name: '重新加载' }));
    expect(await screen.findByText('机体结构图')).toBeInTheDocument();
  });
});
