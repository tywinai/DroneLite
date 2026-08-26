import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CropProtectionPage from './CropProtectionPage';
import { theme } from '@/themes/theme';

const mocks = vi.hoisted(() => ({
  confirmParameters: vi.fn(),
  completePreflight: vi.fn(),
  setMode: vi.fn(),
  togglePause: vi.fn(),
  toggleManualSpray: vi.fn(),
  finishManually: vi.fn(),
  reset: vi.fn(),
  current: {} as Record<string, unknown>,
}));

vi.mock('@/components/scenarios/crop/CropScene3D', () => ({
  CropScene3D: ({ showHeatmap }: { showHeatmap: boolean }) => (
    <div data-testid="crop-scene">热力图：{showHeatmap ? '显示' : '隐藏'}</div>
  ),
}));

vi.mock('@/components/scenarios/crop/useCropSimulation', () => ({
  useCropSimulation: () => mocks.current,
}));

const params = {
  swath: 2.5 as const,
  overlap: 0.2 as const,
  flowLevel: 'medium' as const,
  speedLevel: 'standard' as const,
  altitude: 2 as const,
};

const route = {
  passCount: 10,
  spacing: 2,
  sprayDistanceMeters: 400,
  waypoints: [
    {
      index: 0,
      position: { x: -20, z: -9 },
      kind: 'entry',
      passIndex: 0,
      sprayOnApproach: false,
      hazard: false,
    },
    {
      index: 1,
      position: { x: 20, z: -9 },
      kind: 'exit',
      passIndex: 0,
      sprayOnApproach: true,
      hazard: false,
    },
  ],
};

const summary = {
  coverageRatio: 0.963,
  compliantCells: 12326,
  overSprayRatio: 0,
  missedRatio: 0.037,
  underDoseRatio: 0,
  untreatedCells: 0,
  coefficientOfVariation: 0.041,
  meanDoseRatio: 1,
  totalSprayedLiters: 1.933,
  actualLitersPerAcre: 1.61,
  plannedLitersPerAcre: 1.61,
  driftLossRatio: 0.07,
  treatedSquareMeters: 770.4,
  treatedAcres: 1.16,
  elapsedSeconds: 520,
  workingSeconds: 400,
  averageSpeed: 3.95,
  workRateAcresPerHour: 10.8,
  refillCount: 2,
};

const stateFor = (phase: string, overrides: Record<string, unknown> = {}) => ({
  phase,
  paused: false,
  working: { mode: 'auto', waypointIndex: 1, segmentProgress: 0.5 },
  drone: {
    position: { x: 0, z: 0 },
    heading: 0,
    velocity: { x: 0, z: -4 },
  },
  altitude: phase === 'briefing' || phase === 'preflight' ? 0 : 2,
  sprayOn: phase === 'working',
  battery: 84.2,
  tankLiters: 0.52,
  refillSecondsRemaining: 0,
  params,
  accumulators: {
    gradeCounts: { untreated: 474, missed: 0, under: 0, ok: 12326, over: 0 },
    sprayedVolumeMl: 1933,
    driftLossMl: 135,
    elapsedSeconds: 520,
    workingSeconds: 400,
    sprayingSeconds: 100,
    distanceMeters: 1580,
    refillCount: 2,
    sprayedCellCount: 12326,
    doseSum: 27733,
    doseSquareSum: 62400,
  },
  ...overrides,
});

function setSimulation(phase: string, overrides: Record<string, unknown> = {}) {
  mocks.current = {
    state: stateFor(phase, overrides),
    doseGrid: new Float32Array(12800),
    summary,
    route,
    confirmParameters: mocks.confirmParameters,
    completePreflight: mocks.completePreflight,
    setMode: mocks.setMode,
    togglePause: mocks.togglePause,
    toggleManualSpray: mocks.toggleManualSpray,
    finishManually: mocks.finishManually,
    reset: mocks.reset,
  };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <ThemeProvider theme={theme}>
        <CropProtectionPage />
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('CropProtectionPage', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((value) => {
      if (typeof value === 'function' && 'mockClear' in value) value.mockClear();
    });
    setSimulation('briefing');
  });

  it('在任务简报中配置五项参数并回显亩用量、单箱面积和加药次数', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(screen.getByRole('heading', { name: '植保无人机标准作业' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /任务简报与作业参数/ })).toBeInTheDocument();
    expect(screen.getByText(/理论亩用量/)).toBeInTheDocument();
    expect(screen.getByText(/单箱可作业面积/)).toBeInTheDocument();
    expect(screen.getByText(/预计中途加药/)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('喷幅'), '3');
    await user.selectOptions(screen.getByLabelText('航带重叠率'), '0.15');
    await user.selectOptions(screen.getByLabelText('流量档位'), 'high');
    await user.selectOptions(screen.getByLabelText('飞行速度'), 'fast');
    await user.selectOptions(screen.getByLabelText('作业高度'), '2.5');
    await user.click(screen.getByRole('button', { name: /确认参数/ }));

    expect(mocks.confirmParameters).toHaveBeenCalledWith({
      swath: 3,
      overlap: 0.15,
      flowLevel: 'high',
      speedLevel: 'fast',
      altitude: 2.5,
    });
  });

  it('起飞前检查未完成时禁用起飞，逐项确认后才允许解锁', async () => {
    setSimulation('preflight');
    const user = userEvent.setup();
    renderPage();

    const launch = screen.getByRole('button', { name: '解锁并起飞' });
    expect(launch).toBeDisabled();
    expect(screen.getByText('尚有 7 项未确认，解锁起飞已禁用。')).toBeInTheDocument();

    for (const checkbox of screen.getAllByRole('checkbox')) await user.click(checkbox);
    expect(launch).toBeEnabled();
    await user.click(launch);
    expect(mocks.completePreflight).toHaveBeenCalledTimes(1);
  });

  it('作业阶段提供自动/手动、喷洒、暂停、结束和热力图普通按钮', async () => {
    setSimulation('working', {
      working: { mode: 'manual', waypointIndex: 1, segmentProgress: 0.5 },
    });
    const user = userEvent.setup();
    renderPage();

    expect(screen.getByLabelText('植保任务与关键遥测')).toHaveTextContent('田间作业');
    await user.click(screen.getByRole('button', { name: /自动航线/ }));
    await user.click(screen.getByRole('button', { name: /手动喷洒/ }));
    await user.click(within(screen.getByLabelText('植保作业操作甲板')).getByRole('button', { name: /^暂停作业$/ }));
    await user.click(within(screen.getByLabelText('植保作业操作甲板')).getByRole('button', { name: /结束并返航/ }));
    await user.click(screen.getByRole('button', { name: /隐藏剂量热力图/ }));

    expect(mocks.setMode).toHaveBeenCalledWith('auto');
    expect(mocks.toggleManualSpray).toHaveBeenCalledTimes(1);
    expect(mocks.togglePause).toHaveBeenCalledTimes(1);
    expect(mocks.finishManually).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('crop-scene')).toHaveTextContent('热力图：隐藏');
  });

  it('空格和 Esc 提供喷洒与暂停的键盘等效路径', () => {
    setSimulation('working', {
      working: { mode: 'manual', waypointIndex: 1, segmentProgress: 0.5 },
    });
    renderPage();

    fireEvent.keyDown(window, { code: 'Space' });
    fireEvent.keyDown(window, { code: 'Escape' });
    expect(mocks.toggleManualSpray).toHaveBeenCalledTimes(1);
    expect(mocks.togglePause).toHaveBeenCalledTimes(1);
  });

  it('暂停阶段显示继续操作和冻结说明', () => {
    setSimulation('working', { paused: true });
    renderPage();
    expect(within(screen.getByLabelText('植保作业操作甲板')).getByRole('button', { name: /^继续作业$/ })).toBeInTheDocument();
    expect(within(screen.getByLabelText('植保任务与关键遥测')).getByText('已暂停')).toBeInTheDocument();
  });

  it('工作台工具支持视角、航线、热力图和安全圈独立切换', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: '关闭任务参数规划' }));
    await user.click(screen.getByRole('button', { name: '全田俯视视角' }));
    await user.click(screen.getByRole('button', { name: '起降点观察视角' }));
    await user.click(screen.getByRole('button', { name: '隐藏规划航线' }));
    await user.click(screen.getByRole('button', { name: '隐藏障碍安全圈' }));
    await user.click(screen.getByRole('button', { name: '隐藏剂量热力图' }));

    expect(screen.getByRole('button', { name: '显示规划航线' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '显示障碍安全圈' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '显示剂量热力图' })).toBeInTheDocument();
    expect(screen.getByTestId('crop-scene')).toHaveTextContent('热力图：隐藏');
  });

  it('SOP 与数据抽屉互斥，Escape 可以关闭抽屉并回到场景', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: '关闭任务参数规划' }));
    await user.click(screen.getByRole('button', { name: '打开植保 SOP' }));
    expect(screen.getByRole('dialog', { name: '植保 SOP' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '打开作业数据' }));
    expect(screen.queryByRole('dialog', { name: '植保 SOP' })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '作业数据与记录' })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: '作业数据与记录' })).not.toBeInTheDocument();
  });

  it('手动作业显示虚拟操纵和喷洒控制，自动模式不显示摇杆', () => {
    setSimulation('working', {
      working: { mode: 'auto', waypointIndex: 1, segmentProgress: 0.5 },
    });
    const firstRender = renderPage();
    expect(screen.queryByLabelText('页面虚拟控制器')).not.toBeInTheDocument();
    firstRender.unmount();

    setSimulation('working', {
      working: { mode: 'manual', waypointIndex: 1, segmentProgress: 0.5 },
    });
    renderPage();
    expect(screen.getByLabelText('页面虚拟控制器')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /关闭手动喷洒/ })).toBeInTheDocument();
  });

  it('总结阶段展示标准质量指标、两次加药和专家建议', () => {
    setSimulation('summary', { endReason: 'coverage-complete', sprayOn: false });
    renderPage();

    expect(screen.getByRole('heading', { name: /作业总结/ })).toBeInTheDocument();
    expect(screen.getByLabelText('植保作业总结指标')).toHaveTextContent('96.3%');
    expect(screen.getByLabelText('植保作业总结指标')).toHaveTextContent('1.933 L');
    expect(screen.getByLabelText('植保作业总结指标')).toHaveTextContent('2 次');
    expect(screen.getByText(/作业质量合格/)).toBeInTheDocument();
  });
});
