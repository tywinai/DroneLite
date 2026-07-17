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

vi.mock('@/components/flight/FlightScene3D', () => ({
  FlightScene3D: () => <div aria-label="Quad X 飞行训练替代视图" />,
}));

const flightSnapshot = {
  key: 'flight',
  title: '飞行仿真',
  summary: '基础悬停训练。',
  status: 'ready',
  metrics: [],
  content: {
    version: '2026.07.1',
    profile: {
      id: 'basic-quad-x-hover',
      title: 'Quad X 基础起飞与悬停训练',
      estimatedMinutes: 12,
      recommendedMode: 'altitude-hold',
    },
    initialState: { battery: 92, position: [0, 0, 0], yawDegrees: 0 },
    physics: {
      gravity: 9.81,
      hoverThrottle: 0.52,
      maxVerticalAcceleration: 5.5,
      maxHorizontalAcceleration: 4.2,
      linearDrag: 0.42,
      maxTiltDegrees: 24,
      maxYawRateDegrees: 100,
    },
    training: {
      targetAltitude: 2,
      altitudeTolerance: 0.18,
      hoverDurationSeconds: 8,
      hoverRadius: 1.2,
      targetYawDegrees: 90,
      landingRadius: 0.65,
      maxLandingSpeed: 0.8,
    },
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
    expect(screen.getByText('Quad X 基础起飞与悬停训练')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '飞行训练进度' })).toHaveAttribute('aria-valuenow', '0');
    const armButton = screen.getByRole('button', { name: '解锁电机' });
    expect(armButton).toBeDisabled();
    expect(screen.getByRole('group', { name: '左摇杆：油门 · 偏航' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.getByRole('group', { name: '右摇杆：俯仰 · 横滚' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();

    await user.click(screen.getByLabelText('桨叶安装牢固，起飞区域内无人员和杂物'));
    await user.click(screen.getByLabelText('飞行模式已确认，当前使用教学定高辅助'));
    await user.click(screen.getByLabelText('姿态、定位和指南针状态正常'));
    await user.click(screen.getByLabelText('油门最低，偏航、俯仰和横滚回中'));
    expect(armButton).toBeEnabled();

    await user.click(armButton);
    expect(screen.getAllByText('已解锁').length).toBeGreaterThan(0);
    expect(screen.getByRole('group', { name: '左摇杆：油门 · 偏航' })).toHaveAttribute(
      'aria-disabled',
      'false'
    );
    expect(screen.getByRole('button', { name: 'Space 姿态回中' })).toBeEnabled();
  });

  it('shows keyboard feedback without changing input from the assist-mode select', async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole('button', { name: '解锁电机' });
    await user.keyboard('{w>}');
    expect(screen.getByLabelText('W 键已按下')).toBeInTheDocument();
    await user.keyboard('{/w}');

    const assistMode = screen.getByRole('combobox', { name: '飞行辅助模式' });
    await user.click(assistMode);
    await user.keyboard('{ArrowDown}');
    expect(screen.getByLabelText('↓ 键未按下')).toBeInTheDocument();
  });

  it('blocks arming and shows a low battery warning', async () => {
    vi.mocked(fetchModuleSnapshot).mockResolvedValueOnce({
      ...flightSnapshot,
      content: {
        ...flightSnapshot.content,
        initialState: { ...flightSnapshot.content.initialState, battery: 22 },
      },
    });
    renderPage();

    expect(await screen.findByText('电量不足')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '解锁电机' })).toBeDisabled();
  });

  it('shows a configuration state instead of fabricated training data', async () => {
    vi.mocked(fetchModuleSnapshot).mockResolvedValueOnce({
      ...flightSnapshot,
      content: { version: 'invalid' },
    });
    renderPage();

    expect(await screen.findByText('飞行训练配置不可用')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '解锁电机' })).not.toBeInTheDocument();
  });

  it('allows retrying a failed module request', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchModuleSnapshot)
      .mockRejectedValueOnce(new Error('飞行配置请求失败'))
      .mockResolvedValueOnce(flightSnapshot);
    renderPage();

    expect(await screen.findByText('飞行配置请求失败')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '重新加载' }));
    expect(await screen.findByRole('button', { name: '解锁电机' })).toBeInTheDocument();
  });
});
