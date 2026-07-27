import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@emotion/react';
import { EvaluationDialog } from './EvaluationDialog';
import { theme } from '@/themes/theme';

const listEvaluations = vi.fn();
const saveEvaluationDraft = vi.fn();
const publishEvaluation = vi.fn();

vi.mock('@/services/trainingApi', () => ({
  listEvaluations: (a: string, s: string) => listEvaluations(a, s),
  saveEvaluationDraft: (a: string, s: string, input: unknown) => saveEvaluationDraft(a, s, input),
  publishEvaluation: (a: string, s: string) => publishEvaluation(a, s),
}));

function renderDialog(automaticScore: number | null = 82) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <EvaluationDialog
          open
          assignmentId="assignment-1"
          studentId="student-1"
          studentName="张三"
          automaticScore={automaticScore}
          onClose={() => undefined}
        />
      </QueryClientProvider>
    </ThemeProvider>
  );
}

describe('EvaluationDialog', () => {
  beforeEach(() => {
    listEvaluations.mockReset();
    saveEvaluationDraft.mockReset();
    publishEvaluation.mockReset();
    listEvaluations.mockResolvedValue([]);
    saveEvaluationDraft.mockResolvedValue({});
    publishEvaluation.mockResolvedValue({});
  });

  it('seeds the form and shows published version history', async () => {
    listEvaluations.mockResolvedValue([
      {
        id: 'eval-1',
        assignmentId: 'assignment-1',
        studentId: 'student-1',
        version: 1,
        status: 'published',
        automaticScoreSnapshot: 82,
        previousFinalScore: null,
        finalScore: 90,
        reason: '课堂表现突出',
        comment: '继续保持',
        createdBy: 'teacher-1',
        supersedesId: null,
        publishedAt: '2026-07-26T12:00:00.000Z',
        createdAt: '2026-07-26T11:00:00.000Z',
        updatedAt: '2026-07-26T12:00:00.000Z',
      },
    ]);
    renderDialog();

    expect(await screen.findByText('v1 · 最终 90（自动 82）')).toBeInTheDocument();
    expect(screen.getByText('已发布')).toBeInTheDocument();
  });

  it('requires a reason when the final score is adjusted', async () => {
    const user = userEvent.setup();
    renderDialog(82);

    // wait for the seeding effect to fill the automatic score before editing.
    await waitFor(() => expect(screen.getByLabelText('最终成绩')).toHaveValue(82));
    fireEvent.change(screen.getByLabelText('最终成绩'), { target: { value: '70' } });
    await user.click(screen.getByRole('button', { name: '发布评价' }));

    expect(await screen.findByText('调整最终成绩时必须填写原因。')).toBeInTheDocument();
    expect(publishEvaluation).not.toHaveBeenCalled();
  });

  it('blocks publish when an unchanged score has no comment', async () => {
    const user = userEvent.setup();
    renderDialog(82);

    await screen.findByText('历史版本');
    // leave final score at the seeded automatic value (82), no comment.
    await user.click(screen.getByRole('button', { name: '发布评价' }));

    expect(await screen.findByText('未调整成绩时请填写评语。')).toBeInTheDocument();
    expect(publishEvaluation).not.toHaveBeenCalled();
  });

  it('saves the draft then publishes when the adjustment is justified', async () => {
    const user = userEvent.setup();
    renderDialog(82);

    await waitFor(() => expect(screen.getByLabelText('最终成绩')).toHaveValue(82));
    fireEvent.change(screen.getByLabelText('最终成绩'), { target: { value: '90' } });
    await user.type(screen.getByLabelText('调分原因'), '课堂表现突出');
    await user.click(screen.getByRole('button', { name: '发布评价' }));

    await waitFor(() =>
      expect(publishEvaluation).toHaveBeenCalledWith('assignment-1', 'student-1')
    );
    expect(saveEvaluationDraft).toHaveBeenCalledWith('assignment-1', 'student-1', {
      finalScore: 90,
      reason: '课堂表现突出',
      comment: null,
    });
  });
});
