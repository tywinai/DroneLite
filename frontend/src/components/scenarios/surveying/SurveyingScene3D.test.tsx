import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildSurveyRoute } from './route';
import { SurveyingScene3D } from './SurveyingScene3D';
import { createInitialSurveyState, GRID_COLS } from './simulation';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('SurveyingScene3D result preview', () => {
  it('shows sampled elevation points in the non-WebGL results fallback', () => {
    const initialState = createInitialSurveyState();
    const coverageHits = new Uint8Array(initialState.coverageHits);
    coverageHits[30 * GRID_COLS + 30] = 1;
    const state = { ...initialState, coverageHits };

    render(
      <SurveyingScene3D
        state={state}
        route={buildSurveyRoute(state.params)}
        viewMode="results"
        showRoute={false}
        showPointCloud={true}
        showGcps={false}
        cameraMode="results"
        cameraResetSeq={0}
      />
    );

    expect(
      screen.getByRole('img', { name: '二维点云降级预览，1 个高程采样点' })
    ).toBeInTheDocument();
    expect(screen.getByText('三维点云预览的二维降级视图')).toBeInTheDocument();
  });

  it('does not probe a new WebGL context on every simulation rerender', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('test browser');
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(null);
    const state = createInitialSurveyState();
    const props = {
      state,
      route: buildSurveyRoute(state.params),
      viewMode: 'mission' as const,
      showRoute: true,
      showPointCloud: true,
      showGcps: true,
      cameraMode: 'overview' as const,
      cameraResetSeq: 0,
    };

    const { rerender } = render(<SurveyingScene3D {...props} />);
    const callsAfterMount = getContext.mock.calls.length;

    rerender(<SurveyingScene3D {...props} state={{ ...state, elapsedSeconds: 0.1 }} />);

    expect(callsAfterMount).toBeGreaterThan(0);
    expect(getContext).toHaveBeenCalledTimes(callsAfterMount);
  });
});
