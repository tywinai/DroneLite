import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import SurveyingPage from './SurveyingPage';
import { theme } from '@/themes/theme';

function renderSurveying() {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ThemeProvider theme={theme}>
        <SurveyingPage />
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('SurveyingPage', () => {
  it('guides the user through payload planning, RTK/GCP preflight checks, and takeoff launch', async () => {
    const user = userEvent.setup();
    renderSurveying();

    expect(screen.getByRole('heading', { name: '无人机测绘' })).toBeInTheDocument();
    expect(screen.getByText('阶段 1 · 无人机测绘航线与载荷参数规划')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /机载激光雷达（LiDAR）/ }));
    await user.click(screen.getByRole('button', { name: '确认航线规划，进入外业自检' }));

    expect(screen.getByText('阶段 2 · RTK 基准站与外业起飞前检查')).toBeInTheDocument();
    const manualMode = screen.getByRole('button', { name: /^手动驾驶/ });
    expect(manualMode).toHaveAttribute('aria-pressed', 'false');
    await user.click(manualMode);
    expect(manualMode).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: /^自动航线/ }));

    const launchBtn = screen.getByRole('button', { name: /解锁起飞并执行航测/ });
    expect(launchBtn).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /全部核验确认/ }));
    expect(launchBtn).toBeEnabled();

    await user.click(launchBtn);
    expect(screen.getByLabelText('无人机测绘任务与遥测状态')).toBeInTheDocument();
    expect(screen.getByText(/青线：完整规划航线/)).toBeInTheDocument();
    expect(screen.getByText(/彩色点：已扫区域/)).toBeInTheDocument();
  });
});
