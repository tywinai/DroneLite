import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DroneFootballPage from './DroneFootballPage';
import { theme } from '@/themes/theme';

const actions = { start: vi.fn(), reset: vi.fn() };
vi.mock('@/components/scenarios/ScenarioScene3D', () => ({
  ScenarioScene3D: () => <div data-testid="scenario-scene" />,
}));
vi.mock('@/components/scenarios/useScenarioSimulation', () => ({
  useFootballSimulation: () => ({
    state: {
      phase: 'ready',
      player: { position: { x: 0, z: 5.2 }, heading: 0, velocity: { x: 0, z: 0 } },
      opponent: { position: { x: 0, z: -5.2 }, heading: Math.PI, velocity: { x: 0, z: 0 } },
      ball: { position: { x: 0, z: 0 }, velocity: { x: 0, z: 0 } },
      playerScore: 1,
      opponentScore: 0,
      playerGoals: 1,
      opponentGoals: 0,
      remainingSeconds: 179,
      elapsedSeconds: 1,
      kickoffSeconds: 0,
      aiThinkSeconds: 0,
      aiInput: { forward: 0, strafe: 0, yaw: 0 },
    },
    ...actions,
  }),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <ThemeProvider theme={theme}>
        <DroneFootballPage />
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('DroneFootballPage', () => {
  beforeEach(() => Object.values(actions).forEach((action) => action.mockClear()));

  it('shows the standard scoreboard and three-minute clock', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: '无人机足球' })).toBeInTheDocument();
    expect(screen.getByText('标准 AI')).toBeInTheDocument();
    expect(screen.getByText('02:59')).toBeInTheDocument();
    expect(screen.getByTestId('scenario-scene')).toBeInTheDocument();
  });

  it('starts and resets the match through ordinary buttons', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole('button', { name: /开始比赛/ }));
    await user.click(screen.getByRole('button', { name: /重新开始/ }));
    expect(actions.start).toHaveBeenCalledTimes(1);
    expect(actions.reset).toHaveBeenCalledTimes(1);
  });
});
