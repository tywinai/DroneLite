import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import FaultPage from '@/pages/FaultPage';
import { fetchModuleSnapshot } from '@/services/api';
import { theme } from '@/themes/theme';

vi.mock('@/services/api', () => ({
  fetchModuleSnapshot: vi.fn(),
}));

const systems = [
  { id: 'node.battery', label: '动力电池', layer: 'power' },
  { id: 'node.pdb', label: 'PDB', layer: 'power', parentId: 'node.battery' },
  { id: 'node.power-module', label: '电源模块', layer: 'power', parentId: 'node.pdb' },
  {
    id: 'node.flight-controller',
    label: '飞控',
    layer: 'signal',
    parentId: 'node.power-module',
  },
  { id: 'node.esc1', label: 'ESC1', layer: 'power', parentId: 'node.pdb' },
  { id: 'node.esc2', label: 'ESC2', layer: 'power', parentId: 'node.pdb' },
  { id: 'node.esc3', label: 'ESC3', layer: 'power', parentId: 'node.pdb' },
  { id: 'node.esc4', label: 'ESC4', layer: 'power', parentId: 'node.pdb' },
  { id: 'node.motors', label: '电机组', layer: 'power', parentId: 'node.esc1' },
  { id: 'node.gps', label: 'GPS', layer: 'sensor', parentId: 'node.flight-controller' },
  { id: 'node.receiver', label: '接收机', layer: 'rf', parentId: 'node.flight-controller' },
  { id: 'node.vtx', label: '图传', layer: 'rf', parentId: 'node.pdb' },
  { id: 'node.usb', label: 'USB', layer: 'signal', parentId: 'node.flight-controller' },
];

const faultSnapshot = {
  key: 'fault',
  title: '故障诊断',
  summary: '版本化故障课程。',
  status: 'ready',
  metrics: [],
  content: {
    version: '2026.07.1',
    profile: {
      id: 'generic-quad-x-fault-lab',
      title: '通用 Quad X 故障诊断实训',
      aircraftType: 'quad-x',
      referencePlatform: 'px4',
      estimatedMinutes: 45,
      passScore: 80,
      disclaimer: '教学简化模型。',
    },
    systems,
    probes: [
      {
        id: 'probe.battery.main',
        label: '电池输出端',
        nodeId: 'node.battery',
        kind: 'voltage-dc',
        diagramAnchor: { x: 0.1, y: 0.5 },
        compatibleInstrumentIds: ['dmm-vdc'],
      },
      {
        id: 'probe.power-module.input',
        label: '电源模块输入端',
        nodeId: 'node.power-module',
        kind: 'voltage-dc',
        diagramAnchor: { x: 0.3, y: 0.4 },
        compatibleInstrumentIds: ['dmm-vdc'],
      },
      {
        id: 'probe.power-module.5v-out',
        label: '电源模块 5V 输出端',
        nodeId: 'node.power-module',
        kind: 'voltage-dc',
        diagramAnchor: { x: 0.4, y: 0.3 },
        compatibleInstrumentIds: ['dmm-vdc'],
      },
      {
        id: 'probe.esc1.vbat',
        label: '电调供电端',
        nodeId: 'node.esc1',
        kind: 'voltage-dc',
        diagramAnchor: { x: 0.3, y: 0.7 },
        compatibleInstrumentIds: ['dmm-vdc'],
      },
      {
        id: 'probe.fc.usb',
        label: 'USB 替代供电',
        nodeId: 'node.usb',
        kind: 'usb-enum',
        diagramAnchor: { x: 0.6, y: 0.2 },
        compatibleInstrumentIds: ['usb-host'],
      },
      {
        id: 'probe.fc.prearm',
        label: '预飞/解锁状态',
        nodeId: 'node.flight-controller',
        kind: 'prearm-flag',
        diagramAnchor: { x: 0.55, y: 0.45 },
        compatibleInstrumentIds: ['prearm-view'],
      },
    ],
    instruments: [
      { id: 'dmm-vdc', label: '万用表 · 直流电压', kind: 'multimeter', modes: ['vdc'] },
      { id: 'usb-host', label: 'USB 主机识别', kind: 'usb-host', modes: ['enum'] },
      { id: 'prearm-view', label: '地面站 / 预飞状态', kind: 'prearm-view', modes: ['flags'] },
    ],
    remedies: [
      {
        id: 'replace-power-module',
        label: '更换电源模块',
        description: '更换失效电源模块。',
        targetNodeIds: ['node.power-module'],
      },
      {
        id: 'reseat-battery',
        label: '重新插接电池主电',
        description: '排除虚接。',
        targetNodeIds: ['node.battery'],
      },
    ],
    scenarios: [
      {
        id: 'power-module-5v-loss',
        domain: 'power',
        difficulty: 'basic',
        title: '电源模块 5V 稳压失效',
        summary: '主电正常，5V 丢失。',
        symptoms: [
          '无人机接入主电源后，飞控指示灯不亮。',
          '系统无法完成解锁，遥控器没有明显响应。',
          '电调可以听到上电提示音，但飞控没有启动迹象。',
        ],
        injectedFaults: [
          {
            id: 'fault.pm-5v-open',
            type: 'open',
            targetNodeId: 'node.power-module',
            params: { rail: '5v', stage: 'regulator' },
          },
        ],
        visibleProbeIds: [
          'probe.battery.main',
          'probe.power-module.input',
          'probe.power-module.5v-out',
          'probe.esc1.vbat',
          'probe.fc.usb',
        ],
        hypothesisOptions: [
          { id: 'hyp-pm', label: '电源模块失效' },
          { id: 'hyp-battery', label: '电池异常' },
        ],
        causeOptions: [
          { id: 'battery-pack', label: '电池损坏或压降严重' },
          { id: 'power-module', label: '电源模块稳压级失效' },
        ],
        correctCauseIds: ['power-module'],
        requiredProbeIds: [
          'probe.battery.main',
          'probe.power-module.input',
          'probe.power-module.5v-out',
          'probe.fc.usb',
        ],
        allowedRemedyIds: ['replace-power-module', 'reseat-battery'],
        correctRemedyIds: ['replace-power-module'],
        verification: {
          requiredProbeIds: ['probe.power-module.5v-out', 'probe.fc.prearm'],
          expectHealthy: true,
        },
        hintLadder: [
          '先从电源入口开始，沿供电链路由上游向下游测量。',
          '记录当前读数，并比较相邻测点是否出现明显变化。',
        ],
        exam: {
          minRequiredProbes: 5,
          hintsEnabled: false,
        },
      },
    ],
  },
};

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <FaultPage />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

async function measureProbe(user: ReturnType<typeof userEvent.setup>, label: string) {
  await user.click(screen.getByRole('button', { name: '测点列表' }));
  await user.click(screen.getByRole('button', { name: `选择测点 ${label}` }));

  const modeName = label.includes('USB') ? /USB 识别/ : /直流电压/;
  const mode = await screen.findByRole('radio', { name: modeName });
  if (mode.getAttribute('aria-checked') !== 'true') {
    await user.click(mode);
  }

  await user.click(screen.getByRole('button', { name: '执行测量' }));

  await user.click(screen.getByRole('button', { name: /^记录/ }));

  // Evidence list should gain/update a row for this probe.
  await waitFor(() => {
    expect(screen.getByText(label, { selector: 'div' })).toBeInTheDocument();
  });
  await user.click(screen.getByRole('button', { name: '推理' }));
}

describe('FaultPage workbench', () => {
  beforeEach(() => {
    vi.mocked(fetchModuleSnapshot).mockReset();
    vi.mocked(fetchModuleSnapshot).mockResolvedValue(faultSnapshot as never);
  });

  it('runs observe → measure → diagnose → repair → verify closed loop', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(
      await screen.findByRole('button', {
        name: /选择案例.*电源模块 5V 稳压失效|选择案例：电源模块 5V 稳压失效/,
      })
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', {
        name: /选择案例.*电源模块 5V 稳压失效|选择案例：电源模块 5V 稳压失效/,
      })
    );

    expect(await screen.findByRole('heading', { name: '故障诊断' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '推理' }));
    expect(screen.getByText('无人机接入主电源后，飞控指示灯不亮。')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /提交诊断/ })).toBeDisabled();

    await measureProbe(user, '电池输出端');
    await measureProbe(user, '电源模块输入端');
    await measureProbe(user, '电源模块 5V 输出端');
    await measureProbe(user, 'USB 替代供电');

    await user.click(screen.getByLabelText('电源模块稳压级失效'));
    expect(screen.getByRole('button', { name: /提交诊断/ })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: /提交诊断/ }));
    expect(await screen.findByText('诊断正确')).toBeInTheDocument();

    const replaceButton = screen.getByRole('button', { name: '更换电源模块' });
    expect(replaceButton).toBeEnabled();
    await user.click(replaceButton);
    await user.click(screen.getByRole('button', { name: '执行验证' }));
    expect(await screen.findAllByText('验证通过')).not.toHaveLength(0);
    expect(screen.getByRole('progressbar', { name: '诊断进度' })).toHaveAttribute(
      'aria-valuenow',
      '100'
    );
  }, 15000);

  it('keeps submit gated until required probes are measured', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(
      await screen.findByRole('button', {
        name: /选择案例.*电源模块 5V 稳压失效|选择案例：电源模块 5V 稳压失效/,
      })
    );

    await measureProbe(user, '电池输出端');
    await user.click(screen.getByLabelText('电源模块稳压级失效'));
    expect(screen.getByRole('button', { name: /提交诊断/ })).toBeDisabled();
  });

  it('keeps the board primary and opens tools in a dismissible console drawer', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(
      await screen.findByRole('button', {
        name: /选择案例.*电源模块 5V 稳压失效|选择案例：电源模块 5V 稳压失效/,
      })
    );

    expect(screen.queryByLabelText('工作台控制台')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '推理' }));
    expect(screen.getByLabelText('工作台控制台')).toBeInTheDocument();
    expect(screen.getByText('推理面板')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '关闭控制台' }));
    expect(screen.queryByLabelText('工作台控制台')).not.toBeInTheDocument();
  });

  it('switches to exam mode and hides progressive hints', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(
      await screen.findByRole('button', {
        name: /选择案例.*电源模块 5V 稳压失效|选择案例：电源模块 5V 稳压失效/,
      })
    );

    await user.click(screen.getByRole('button', { name: '推理' }));
    expect(await screen.findByText('推理提示')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '考核模式' }));
    expect(await screen.findByText(/已关闭分阶段提示/)).toBeInTheDocument();
    expect(screen.queryByText('推理提示')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '考核模式' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });
});
