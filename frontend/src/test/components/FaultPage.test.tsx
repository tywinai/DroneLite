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
  summary: '飞控不上电案例。',
  status: 'ready',
  metrics: [],
  content: {
    findings: {
      battery: '11.4 V，电池端正常。',
      input: '主电输入 11.3 V。',
      regulator: '稳压输出 0.0 V。',
      esc: 'ESC 供电存在。',
      usb: 'USB 接入后飞控可枚举。',
    },
    causes: [
      { id: 'battery-pack', label: '电池损坏或压降严重' },
      { id: 'power-module', label: '电源模块稳压级失效' },
    ],
    correctCause: 'power-module',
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
    expect(screen.getByText('故障诊断：建立飞控不上电的证据链')).toBeInTheDocument();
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
