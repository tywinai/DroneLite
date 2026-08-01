import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import CircuitPage from '@/pages/CircuitPage';
import { fetchModuleSnapshot } from '@/services/api';
import { circuitCourseFixture } from '@/test/fixtures/circuitCourse';
import { theme } from '@/themes/theme';
import type { CircuitComponent } from '@/components/circuit/model';
import { circuitCourse } from '../../../../backend/src/content/circuitCourse';

vi.mock('@/services/api', () => ({ fetchModuleSnapshot: vi.fn() }));
vi.mock('reactflow', () => ({
  default: ({
    children,
    nodes = [],
    nodeTypes = {},
  }: {
    children?: React.ReactNode;
    nodes?: Array<{ id: string; type?: string; data: unknown }>;
    nodeTypes?: Record<string, React.ElementType>;
  }) => (
    <div>
      {nodes.map((node) => {
        const NodeComponent = nodeTypes[node.type ?? ''];
        return NodeComponent ? <NodeComponent key={node.id} data={node.data} /> : null;
      })}
      {children}
    </div>
  ),
  ReactFlowProvider: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  Background: () => null,
  Controls: () => null,
  Handle: ({ id, position }: { id?: string; position?: string }) => (
    <span data-handle-id={id} data-handle-position={position} />
  ),
  BaseEdge: () => null,
  BackgroundVariant: { Lines: 'lines', Dots: 'dots' },
  ConnectionMode: { Loose: 'loose' },
  ConnectionLineType: { SmoothStep: 'smoothstep', Step: 'step' },
  Position: { Left: 'left', Right: 'right', Top: 'top', Bottom: 'bottom' },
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
              activeSourcePortId
                ? onAttemptConnection(activeSourcePortId, port.id)
                : onSelectPort(port.id)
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
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme}>
          <CircuitPage />
        </ThemeProvider>
      </QueryClientProvider>
    </MemoryRouter>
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
    const inspectionDialog = screen.getByRole('dialog', { name: '上电前检查' });
    await user.click(within(inspectionDialog).getByRole('checkbox', { name: /极性已核对/ }));
    await user.click(within(inspectionDialog).getByRole('button', { name: '关闭工作台面板' }));
    await user.click(screen.getByRole('tab', { name: '仿真视图' }));
    const integratedTwin = screen.getByLabelText('自由布线工作台数字孪生仿真接线画布');
    expect(integratedTwin.querySelectorAll('[data-port-id]')).toHaveLength(6);
    await user.click(screen.getByRole('tab', { name: '3D视图' }));
    expect(screen.getByRole('button', { name: '3D OUT +' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '3D XT60 +' })).toBeInTheDocument();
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

    const topologyButton = await screen.findByRole('tab', { name: '拓扑视图' });
    const twinButton = screen.getByRole('tab', { name: '仿真视图' });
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
    const twinCanvas = screen.getByLabelText('自由布线工作台数字孪生仿真接线画布');
    expect(twinCanvas).toBeInTheDocument();
    expect(twinCanvas.querySelectorAll('[data-port-id]')).toHaveLength(6);
    expect(twinCanvas.querySelectorAll('[data-port-pin]')).toHaveLength(6);
    expect(twinCanvas.querySelector('[data-port-id="source-positive"]')).toHaveTextContent(
      'OUT ++'
    );
    expect(screen.getByRole('progressbar', { name: '电路训练进度' })).toHaveAttribute(
      'aria-valuenow',
      '40'
    );

    await user.click(topologyButton);
    expect(screen.getByLabelText('自由布线工作台接线画布')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '电路训练进度' })).toHaveAttribute(
      'aria-valuenow',
      '40'
    );
  });

  it('renders all production wiring port labels and pins in the digital-twin overview', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchModuleSnapshot).mockResolvedValueOnce({
      key: 'circuit',
      title: '电路连接',
      summary: '标准布线训练。',
      status: 'ready',
      metrics: [],
      content: circuitCourse,
    });
    renderPage();

    const safetyDialog = await screen.findByRole('dialog', { name: '安全隔离检查' });
    for (const checkbox of within(safetyDialog).getAllByRole('checkbox')) {
      await user.click(checkbox);
    }
    await user.click(within(safetyDialog).getByRole('button', { name: '确认安全状态并开始布线' }));
    await user.click(screen.getByRole('tab', { name: '仿真视图' }));

    const twinCanvas = screen.getByLabelText('自由布线工作台数字孪生仿真接线画布');
    expect(twinCanvas.querySelectorAll('[data-port-id]')).toHaveLength(62);
    expect(twinCanvas.querySelectorAll('[data-port-pin]')).toHaveLength(62);
    expect(twinCanvas.querySelector('[data-port-id="controller-power1-5v"]')).toHaveTextContent(
      'POWER1 5V+'
    );
    expect(twinCanvas.querySelector('[data-port-id="gps-scl"]')).toHaveTextContent('SCLSCL');
    expect(twinCanvas.querySelector('[data-port-id="battery-vbat"]')).toHaveTextContent('XT60 ++');
    expect(twinCanvas.querySelector('[data-port-id="pdb-vbat-in"]')).toHaveTextContent('BAT IN ++');
    expect(screen.getByText('线缆类型图例 · 9 类')).toBeInTheDocument();
    for (const label of [
      'VBAT 主电正极',
      '稳压 5V',
      '动力地 / 主电负极',
      '信号 / 低压参考地',
      'PWM / S.BUS 信号',
      'UART 发送',
      'UART 接收',
      'I2C 数据',
      'I2C 时钟',
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(twinCanvas.querySelector('[data-handle-id="port:esc1-vbat"]')).toHaveAttribute(
      'data-handle-position',
      'bottom'
    );
    expect(twinCanvas.querySelector('[data-handle-id="port:esc3-pwm"]')).toHaveAttribute(
      'data-handle-position',
      'bottom'
    );
    expect(twinCanvas.querySelector('[data-handle-id="port:esc2-vbat"]')).toHaveAttribute(
      'data-handle-position',
      'top'
    );
    expect(twinCanvas.querySelector('[data-handle-id="port:esc4-pwm"]')).toHaveAttribute(
      'data-handle-position',
      'top'
    );
  });

  it('delegates 3D terminal selection to the shared connection state', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('checkbox', { name: /电池断开/ }));
    await user.click(screen.getByRole('button', { name: '确认安全状态并开始布线' }));
    await user.click(screen.getByRole('tab', { name: '3D视图' }));
    expect(screen.getByLabelText('可操作的3D电子工作台')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '3D OUT +' }));
    await user.click(screen.getByRole('button', { name: '3D IN +' }));
    expect(screen.getByRole('progressbar', { name: '电路训练进度' })).toHaveAttribute(
      'aria-valuenow',
      '40'
    );

    await user.click(screen.getByRole('tab', { name: '拓扑视图' }));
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
    expect(await screen.findByRole('heading', { name: '电路连接' })).toBeInTheDocument();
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
    expect(screen.queryByRole('heading', { name: '电路连接' })).not.toBeInTheDocument();
  });
});
