import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CropProtectionPage from './CropProtectionPage';
import { theme } from '@/themes/theme';

const actions = { start: vi.fn(), reset: vi.fn(), togglePause: vi.fn(), toggleSpray: vi.fn() };
vi.mock('@/components/scenarios/ScenarioScene3D', () => ({
  ScenarioScene3D: () => <div data-testid="scenario-scene" />,
}));
vi.mock('@/components/scenarios/useScenarioSimulation', () => ({
  useCropProtectionSimulation: () => ({
    state: {
      phase: 'ready',
      drone: { position: { x: 0, z: 0 }, heading: 0, velocity: { x: 0, z: 0 } },
      plots: Array.from({ length: 80 }, (_, id) => ({
        id,
        position: { x: 0, z: 0 },
        covered: id < 4,
        contactSeconds: 0,
      })),
      sprayOn: false,
      battery: 96.4,
      chemical: 82.5,
      elapsedSeconds: 0,
    },
    ...actions,
  }),
}));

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
  beforeEach(() => Object.values(actions).forEach((action) => action.mockClear()));

  it('shows the standard crop metrics and start controls', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: '植保模拟' })).toBeInTheDocument();
    expect(screen.getByText('5%')).toBeInTheDocument();
    expect(screen.getByText('40 m²')).toBeInTheDocument();
    expect(screen.getByText('82.5%')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /开始作业/ })).toBeEnabled();
    expect(screen.getByTestId('scenario-scene')).toBeInTheDocument();
  });

  it('dispatches restart and spray actions through ordinary buttons', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole('button', { name: /重新开始/ }));
    expect(actions.reset).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /开始喷洒/ })).toBeDisabled();
  });
});
