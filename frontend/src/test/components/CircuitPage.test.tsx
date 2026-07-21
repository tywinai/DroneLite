import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CircuitPage from '@/pages/CircuitPage';
import { fetchModuleSnapshot } from '@/services/api';
import { circuitCourseFixture } from '@/test/fixtures/circuitCourse';
import { theme } from '@/themes/theme';
import type { CircuitComponent } from '@/components/circuit/model';

vi.mock('@/services/api', () => ({ fetchModuleSnapshot: vi.fn() }));
vi.mock('reactflow', () => ({
  default: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  ReactFlowProvider: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  Background: () => null,
  Controls: () => null,
  Handle: () => null,
  BaseEdge: () => null,
  BackgroundVariant: { Lines: 'lines', Dots: 'dots' },
  ConnectionMode: { Loose: 'loose' },
  ConnectionLineType: { SmoothStep: 'smoothstep' },
  Position: { Left: 'left', Right: 'right' },
  applyNodeChanges: (_changes: unknown, nodes: unknown) => nodes,
  getSmoothStepPath: () => ['', 0, 0],
}));

vi.mock('@/components/circuit/Circuit3DView', () => ({
  Circuit3DView: ({
    components,
    activeSourcePortId,
    onSelectPort,
    onAttemptConnection,
  }: {
    components: CircuitComponent[];
    activeSourcePortId: string | null;
    onSelectPort: (portId: string) => void;
    onAttemptConnection: (fromPortId: string, toPortId: string) => void;
  }) => {
    const ports = components.flatMap((component) => component.ports);
    return (
      <div aria-label="可操作的3D电子工作台">
        {ports.map((port) => (
          <button
            key={port.id}
            type="button"
            onClick={() =>
              activeSourcePortId ? onAttemptConnection(activeSourcePortId, port.id) : onSelectPort(port.id)
            }
          >
            3D {port.label}
          </button>
        ))}
      </div>
    );
  },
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
      content: { ...circuitCourseFixture },
    });
  });

  it('gates wiring on safety checks and explains wrong selections', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole('dialog', { name: '安全隔离检查' })).toBeInTheDocument();
    expect(screen.getByLabelText('自由布线工作台接线画布')).toBeInTheDocument();
    expect(screen.queryByText('先完成安全隔离')).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: '电路连接训练阶段' })).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '电路训练进度' })).toHaveAttribute(
      'aria-valuenow',
      '0'
    );
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: '安全隔离检查' })).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: /电池断开/ }));
    await user.click(screen.getByRole('button', { name: '确认安全状态并开始布线' }));
    expect(screen.queryByRole('dialog', { name: '安全隔离检查' })).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '电路训练进度' })).toHaveAttribute(
      'aria-valuenow',
      '20'
    );
    expect(screen.getByRole('tab', { name: '主电' })).toBeEnabled();
    expect(screen.getByRole('tab', { name: '信号' })).toBeEnabled();
    expect(screen.getByRole('button', { name: /上电前检查/ })).toBeDisabled();
    await user.click(screen.getByRole('tab', { name: '信号' }));
    await user.click(screen.getByRole('tab', { name: '主电' }));

    await user.click(screen.getByRole('button', { name: '端口选择接线' }));
    const connectorDialog = screen.getByRole('dialog', { name: '端口选择接线' });
    const source = within(connectorDialog).getByLabelText('端口选择起始端口');
    const target = within(connectorDialog).getByLabelText('端口选择目标端口');
    await user.selectOptions(source, 'source-positive');
    await user.selectOptions(target, 'load-ground');
    await user.click(within(connectorDialog).getByRole('button', { name: /验证并连接/ }));
    expect(screen.getByText('极性错误')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '电路训练进度' })).toHaveAttribute(
      'aria-valuenow',
      '20'
    );

    await user.selectOptions(source, 'source-positive');
    await user.selectOptions(target, 'load-positive');
    await user.click(within(connectorDialog).getByRole('button', { name: /验证并连接/ }));
    expect(screen.getByRole('progressbar', { name: '电路训练进度' })).toHaveAttribute(
      'aria-valuenow',
      '40'
    );

    await user.selectOptions(source, 'source-ground');
    await user.selectOptions(target, 'load-ground');
    await user.click(within(connectorDialog).getByRole('button', { name: /验证并连接/ }));
    expect(screen.getByRole('button', { name: /上电前检查/ })).toBeEnabled();
    await user.click(within(connectorDialog).getByRole('button', { name: '关闭工作台面板' }));
    await user.click(screen.getByRole('button', { name: /上电前检查/ }));
    expect(screen.getByRole('dialog', { name: '上电前检查' })).toBeInTheDocument();
  });

  it('opens auxiliary drawers without replacing the canvas and restores focus on close', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('checkbox', { name: /电池断开/ }));
    await user.click(screen.getByRole('button', { name: '确认安全状态并开始布线' }));

    const tasksButton = screen.getByRole('button', { name: '查看任务列表' });
    await user.click(tasksButton);
    expect(tasksButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('自由布线工作台接线画布')).toBeInTheDocument();
    await user.click(tasksButton);

    await waitFor(() => expect(tasksButton).toHaveFocus());
    expect(tasksButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('dialog', { name: '当前任务' })).not.toBeInTheDocument();
  });

  it('switches between topology and digital-twin views without resetting wiring progress', async () => {
    const user = userEvent.setup();
    renderPage();

    const topologyButton = await screen.findByRole('button', { name: '拓扑视图' });
    const twinButton = screen.getByRole('button', { name: '仿真视图' });
    expect(topologyButton).toHaveAttribute('aria-pressed', 'true');
    expect(twinButton).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByLabelText('自由布线工作台接线画布')).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: /电池断开/ }));
    await user.click(screen.getByRole('button', { name: '确认安全状态并开始布线' }));
    await user.click(screen.getByRole('button', { name: '端口选择接线' }));
    const connectorDialog = screen.getByRole('dialog', { name: '端口选择接线' });
    await user.selectOptions(
      within(connectorDialog).getByLabelText('端口选择起始端口'),
      'source-positive'
    );
    await user.selectOptions(
      within(connectorDialog).getByLabelText('端口选择目标端口'),
      'load-positive'
    );
    await user.click(within(connectorDialog).getByRole('button', { name: /验证并连接/ }));
    expect(screen.getByRole('progressbar', { name: '电路训练进度' })).toHaveAttribute(
      'aria-valuenow',
      '40'
    );
    await user.click(within(connectorDialog).getByRole('button', { name: '关闭工作台面板' }));

    await user.click(twinButton);
    expect(twinButton).toHaveAttribute('aria-pressed', 'true');
    expect(topologyButton).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByLabelText('自由布线工作台数字孪生仿真接线画布')).toBeInTheDocument();
    expect(screen.getByText('数字孪生工位 · 断电布线')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '电路训练进度' })).toHaveAttribute(
      'aria-valuenow',
      '40'
    );

    await user.click(topologyButton);
    expect(screen.getByLabelText('自由布线工作台接线画布')).toBeInTheDocument();
    expect(screen.queryByText('数字孪生工位 · 断电布线')).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '电路训练进度' })).toHaveAttribute(
      'aria-valuenow',
      '40'
    );
  });

  it('delegates 3D terminal selection to the shared connection state', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('checkbox', { name: /电池断开/ }));
    await user.click(screen.getByRole('button', { name: '确认安全状态并开始布线' }));
    await user.click(screen.getByRole('button', { name: '3D视图' }));
    expect(screen.getByLabelText('可操作的3D电子工作台')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '3D OUT +' }));
    await user.click(screen.getByRole('button', { name: '3D IN +' }));
    expect(screen.getByRole('progressbar', { name: '电路训练进度' })).toHaveAttribute(
      'aria-valuenow',
      '40'
    );

    await user.click(screen.getByRole('button', { name: '拓扑视图' }));
    expect(screen.getByLabelText('自由布线工作台接线画布')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '电路训练进度' })).toHaveAttribute(
      'aria-valuenow',
      '40'
    );
  });

  it('shows a query error and retries', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchModuleSnapshot)
      .mockRejectedValueOnce(new Error('电路数据不可用'))
      .mockResolvedValueOnce({
        key: 'circuit',
        title: '电路连接',
        summary: '',
        status: 'ready',
        metrics: [],
        content: { ...circuitCourseFixture },
      });
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('电路数据不可用');
    await user.click(screen.getByRole('button', { name: '重新加载' }));
    expect(await screen.findByText('四轴无人机电气装配工作台')).toBeInTheDocument();
  });

  it('shows an explicit configuration error without fabricated fallback data', async () => {
    vi.mocked(fetchModuleSnapshot).mockResolvedValueOnce({
      key: 'circuit',
      title: '电路连接',
      summary: '',
      status: 'ready',
      metrics: [],
      content: { components: [] },
    });
    renderPage();

    expect(await screen.findByText('电路课程配置无效')).toBeInTheDocument();
    expect(screen.queryByText('四轴无人机电气装配工作台')).not.toBeInTheDocument();
  });
});
