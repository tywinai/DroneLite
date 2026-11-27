import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { describe, expect, it, vi } from 'vitest';
import { theme } from '@/themes/theme';
import { SurveyingOverlay } from './SurveyingOverlay';
import { buildSurveyRoute } from './route';
import { computeSurveySummary, createInitialSurveyState } from './simulation';

describe('SurveyingOverlay results action', () => {
  it('opens the dedicated point-cloud preview from the completion report', async () => {
    const user = userEvent.setup();
    const state = { ...createInitialSurveyState(), phase: 'summary' as const };
    const onViewResults = vi.fn();

    render(
      <ThemeProvider theme={theme}>
        <SurveyingOverlay
          overlay="summary"
          state={state}
          route={buildSurveyRoute(state.params)}
          summary={computeSurveySummary(state)}
          onClose={vi.fn()}
          onSelectPayload={vi.fn()}
          onUpdateParams={vi.fn()}
          onConfirmBriefing={vi.fn()}
          onToggleCheck={vi.fn()}
          onCompleteChecks={vi.fn()}
          onModeChange={vi.fn()}
          onLaunch={vi.fn()}
          onViewResults={onViewResults}
          onReset={vi.fn()}
        />
      </ThemeProvider>
    );

    await user.click(screen.getByRole('button', { name: '查看三维成果预览' }));

    expect(onViewResults).toHaveBeenCalledOnce();
  });
});
