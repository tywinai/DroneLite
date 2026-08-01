import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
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

async function completePreflight(user: ReturnType<typeof userEvent.setup>) {
  const dialog = await screen.findByRole('dialog', { name: '起飞前安全检查' });
  await user.click(within(dialog).getByLabelText('桨叶安装牢固，起飞区域内无人员和杂物'));
  await user.click(within(dialog).getByLabelText('飞行模式已确认，当前使用教学定高辅助'));
  await user.click(within(dialog).getByLabelText('姿态、定位和指南针状态正常'));
  await user.click(within(dialog).getByLabelText('油门最低，偏航、俯仰和横滚回中'));
  return dialog;
}

async function openFlightData(user: ReturnType<typeof userEvent.setup>) {
  const trigger = screen.getByRole('button', { name: '任务与数据菜单' });
  await user.click(trigger);
  const menu = screen.getByRole('group', { name: '任务与数据快捷菜单' });
  await user.click(within(menu).getByRole('button', { name: /飞行数据与记录/ }));
  return trigger;
}

describe('FlightPage', () => {
  beforeEach(() => {
    vi.mocked(fetchModuleSnapshot).mockReset();
    vi.mocked(fetchModuleSnapshot).mockResolvedValue(flightSnapshot);
  });

  it('renders a full workbench with persistent controls and an initial safety briefing', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: '飞行仿真' })).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: '飞行仿真主工作台' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '飞行训练进度' })).toHaveAttribute(
      'aria-valuenow',
      '0'
    );
    expect(screen.getByRole('dialog', { name: '起飞前安全检查' })).toBeInTheDocument();
    const monitor = screen.getByLabelText('飞行任务与关键遥测');
    expect(within(monitor).getByText('起飞前检查')).toBeInTheDocument();
    expect(within(monitor).getByText('高度 · 目标 2 m')).toBeInTheDocument();
    expect(within(monitor).getByText('电池')).toBeInTheDocument();
    expect(within(monitor).getByLabelText(/姿态仪表：俯仰/)).toBeInTheDocument();
    expect(within(monitor).getByRole('button', { name: '起飞前检查 0/4' })).toBeInTheDocument();
    const centerControls = screen.getByRole('group', { name: '中央控制' });
    expect(
      within(centerControls).getByRole('button', { name: 'Space 姿态回中' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: '飞行辅助模式' })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: '左摇杆：油门 · 偏航' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.getByRole('group', { name: '右摇杆：俯仰 · 横滚' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.getByRole('button', { name: '第三人称跟随' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: '任务与数据菜单' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(
      screen.queryByRole('button', { name: /飞行数据与记录 动力输出/ })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '完整飞行遥测' })).not.toBeInTheDocument();
  });

  it('requires all preflight checks before unlocking and then exposes takeoff', async () => {
    const user = userEvent.setup();
    renderPage();

    const dialog = await completePreflight(user);
    const unlockButton = within(dialog).getByRole('button', { name: '检查完成并解锁' });
    expect(unlockButton).toBeEnabled();

    await user.click(unlockButton);

    expect(screen.queryByRole('dialog', { name: '起飞前安全检查' })).not.toBeInTheDocument();
    expect(screen.getAllByText('已解锁').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: '开始起飞' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '请求降落' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: '左摇杆：油门 · 偏航' })).toHaveAttribute(
      'aria-disabled',
      'false'
    );
    expect(screen.getByRole('button', { name: 'Space 姿态回中' })).toBeEnabled();
  });

  it('keeps keyboard feedback isolated from the assist-mode select', async () => {
    const user = userEvent.setup();
    renderPage();

    const dialog = await screen.findByRole('dialog', { name: '起飞前安全检查' });
    await user.click(within(dialog).getByRole('button', { name: '关闭飞行工作台面板' }));

    await user.keyboard('{w>}');
    expect(screen.getByLabelText('W 键已按下')).toBeInTheDocument();
    await user.keyboard('{/w}');

    await user.click(screen.getByRole('button', { name: '任务与数据菜单' }));
    const assistMode = screen.getByRole('combobox', { name: '飞行辅助模式' });
    await user.click(assistMode);
    await user.keyboard('{ArrowDown}');
    expect(screen.getByLabelText('↓ 键未按下')).toBeInTheDocument();
  });

  it('opens non-duplicated flight data as an overlay and restores focus when closed', async () => {
    const user = userEvent.setup();
    renderPage();

    const safetyDialog = await screen.findByRole('dialog', { name: '起飞前安全检查' });
    await user.click(within(safetyDialog).getByRole('button', { name: '关闭飞行工作台面板' }));
    const menuTrigger = await openFlightData(user);

    const dialog = screen.getByRole('dialog', { name: '飞行数据与记录' });
    expect(within(dialog).getByText('动力与训练')).toBeInTheDocument();
    expect(within(dialog).getByText('四路相对输出（教学混控）')).toBeInTheDocument();
    expect(within(dialog).queryByText('高度')).not.toBeInTheDocument();
    expect(within(dialog).queryByText('电池余量')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: '关闭飞行工作台面板' })).toHaveFocus()
    );

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: '飞行数据与记录' })).not.toBeInTheDocument();
    await waitFor(() => expect(menuTrigger).toHaveFocus());
  });

  it('keeps a landing action available inside tool overlays while armed', async () => {
    const user = userEvent.setup();
    renderPage();

    const safetyDialog = await completePreflight(user);
    await user.click(within(safetyDialog).getByRole('button', { name: '检查完成并解锁' }));
    await openFlightData(user);

    const dialog = screen.getByRole('dialog', { name: '飞行数据与记录' });
    expect(within(dialog).getByRole('button', { name: '请求降落' })).toBeInTheDocument();
  });

  it('blocks unlocking and shows a low battery warning', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchModuleSnapshot).mockResolvedValueOnce({
      ...flightSnapshot,
      content: {
        ...flightSnapshot.content,
        initialState: { ...flightSnapshot.content.initialState, battery: 22 },
      },
    });
    renderPage();

    expect(await screen.findByText('电量不足')).toBeInTheDocument();
    const dialog = await completePreflight(user);
    expect(within(dialog).getByRole('button', { name: '检查完成并解锁' })).toBeDisabled();
  });

  it('confirms reset after progress and clears the stage when accepted', async () => {
    const user = userEvent.setup();
    const confirm = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    renderPage();

    const dialog = await completePreflight(user);
    await user.click(within(dialog).getByRole('button', { name: '检查完成并解锁' }));
    const resetButton = screen.getByRole('button', { name: '重置飞行训练' });

    await user.click(resetButton);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: '开始起飞' })).toBeInTheDocument();

    await user.click(resetButton);
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(await screen.findByRole('dialog', { name: '起飞前安全检查' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '起飞前检查 0/4' })).toBeInTheDocument();
  });

  it('shows a configuration state instead of fabricated training data', async () => {
    vi.mocked(fetchModuleSnapshot).mockResolvedValueOnce({
      ...flightSnapshot,
      content: { version: 'invalid' },
    });
    renderPage();

    expect(await screen.findByText('飞行训练配置不可用')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '飞行仿真主工作台' })).not.toBeInTheDocument();
  });

  it('allows retrying a failed module request', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchModuleSnapshot)
      .mockRejectedValueOnce(new Error('飞行配置请求失败'))
      .mockResolvedValueOnce(flightSnapshot);
    renderPage();

    expect(await screen.findByText('飞行配置请求失败')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '重新加载' }));
    expect(await screen.findByRole('region', { name: '飞行仿真主工作台' })).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '起飞前安全检查' })).toBeInTheDocument();
  });
});
