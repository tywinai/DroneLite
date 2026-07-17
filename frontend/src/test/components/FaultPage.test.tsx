import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import FaultPage from '@/pages/FaultPage';
import { fetchModuleSnapshot } from '@/services/api';
import { theme } from '@/themes/theme';

vi.mock('@/services/api', () => ({
  fetchModuleSnapshot: vi.fn(),
}));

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
    systems: [
      { id: 'node.battery', label: '动力电池', layer: 'power' },
      { id: 'node.power-module', label: '电源模块', layer: 'power', parentId: 'node.battery' },
      { id: 'node.esc1', label: 'ESC1', layer: 'power', parentId: 'node.battery' },
      { id: 'node.usb', label: 'USB', layer: 'signal' },
    ],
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
    ],
    instruments: [
      { id: 'dmm-vdc', label: '万用表直流电压', kind: 'multimeter', modes: ['vdc'] },
      { id: 'usb-host', label: 'USB 主机', kind: 'usb-host', modes: ['enum'] },
    ],
    remedies: [
      {
        id: 'replace-power-module',
        label: '更换电源模块',
        description: '更换失效电源模块。',
        targetNodeIds: ['node.power-module'],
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
        allowedRemedyIds: ['replace-power-module'],
        correctRemedyIds: ['replace-power-module'],
        verification: {
          requiredProbeIds: ['probe.power-module.5v-out'],
          expectHealthy: true,
        },
        hintLadder: [
          '先从电源入口开始，沿供电链路由上游向下游测量。',
          '记录当前读数，并比较相邻测点是否出现明显变化。',
        ],
        referenceMeasurements: {
          'probe.battery.main': '11.4 V，电池端正常。',
          'probe.power-module.input': '主电输入 11.3 V。',
          'probe.power-module.5v-out': '稳压输出 0.0 V。',
          'probe.esc1.vbat': 'ESC 供电存在。',
          'probe.fc.usb': 'USB 接入后飞控可枚举。',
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

describe('FaultPage', () => {
  beforeEach(() => {
    vi.mocked(fetchModuleSnapshot).mockReset();
    vi.mocked(fetchModuleSnapshot).mockResolvedValue(faultSnapshot);
  });

  it('reveals measurements progressively and gates diagnosis submission', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('可观察现象')).toBeInTheDocument();
    expect(screen.getByText('故障诊断：电源模块 5V 稳压失效')).toBeInTheDocument();
    expect(screen.getByText('无人机接入主电源后，飞控指示灯不亮。')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '诊断进度' })).toHaveAttribute('aria-valuenow', '0');
    expect(screen.queryByText('11.4 V，电池端正常。')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /提交诊断/ })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /电池输出端/ }));
    expect(screen.getByText('11.4 V，电池端正常。')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /电源模块输入端/ }));
    await user.click(screen.getByRole('button', { name: /电源模块 5V 输出端/ }));
    await user.click(screen.getByRole('button', { name: /电调供电端/ }));
    expect(screen.getByRole('progressbar', { name: '诊断进度' })).toHaveAttribute('aria-valuenow', '80');

    await user.click(screen.getByLabelText('电源模块稳压级失效'));
    expect(screen.getByRole('button', { name: /提交诊断/ })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: /提交诊断/ }));
    expect(screen.getByText('诊断正确')).toBeInTheDocument();
  });
});
