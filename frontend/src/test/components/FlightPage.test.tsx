import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import FlightPage from '@/pages/FlightPage';
import { fetchModuleSnapshot } from '@/services/api';
import { theme } from '@/themes/theme';

vi.mock('@/services/api', () => ({
  fetchModuleSnapshot: vi.fn(),
}));

const flightSnapshot = {
  key: 'flight',
  title: '飞行仿真',
  summary: '基础悬停训练。',
  status: 'ready',
  metrics: [],
  content: {
    telemetry: { battery: 92, altitude: 0, throttle: 0, yaw: 0, pitch: 0, roll: 0 },
  },
};

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <FlightPage />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('FlightPage', () => {
  beforeEach(() => {
    vi.mocked(fetchModuleSnapshot).mockReset();
    vi.mocked(fetchModuleSnapshot).mockResolvedValue(flightSnapshot);
  });

  it('requires all preflight checks before allowing motor unlock', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole('button', { name: '解锁电机' })).toBeInTheDocument();
    expect(screen.getByText('飞行仿真：完成起飞前检查与悬停训练')).toBeInTheDocument();
    const armButton = screen.getByRole('button', { name: '解锁电机' });
    expect(armButton).toBeDisabled();

    await user.click(screen.getByLabelText('桨叶安装牢固，起飞区域内无人员和杂物'));
    await user.click(screen.getByLabelText('飞行模式已切换为定点/姿态稳定模式'));
    await user.click(screen.getByLabelText('定位、姿态和指南针状态正常'));
    await user.click(screen.getByLabelText('油门最低，偏航、俯仰和横滚回中'));
    expect(armButton).toBeEnabled();

    await user.click(armButton);
    expect(screen.getAllByText('已解锁').length).toBeGreaterThan(0);
  });

  it('blocks arming and shows a low battery warning', async () => {
    vi.mocked(fetchModuleSnapshot).mockResolvedValueOnce({
      ...flightSnapshot,
      content: { telemetry: { ...flightSnapshot.content.telemetry, battery: 22 } },
    });
    renderPage();

    expect(await screen.findByText('电量不足')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '解锁电机' })).toBeDisabled();
  });
});
