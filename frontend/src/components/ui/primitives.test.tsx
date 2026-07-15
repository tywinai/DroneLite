import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@emotion/react';
import { ErrorState, Progress } from './primitives';
import { theme } from '@/themes/theme';

function renderWithTheme(node: React.ReactNode) {
  return render(<ThemeProvider theme={theme}>{node}</ThemeProvider>);
}

describe('UI primitives', () => {
  it('exposes progress semantics', () => {
    renderWithTheme(<Progress label="训练进度" value={62} />);

    expect(screen.getByRole('progressbar', { name: '训练进度' })).toHaveAttribute('aria-valuenow', '62');
  });

  it('offers a retry action for errors', () => {
    const retry = vi.fn();
    renderWithTheme(<ErrorState description="网络连接失败" onRetry={retry} />);

    fireEvent.click(screen.getByRole('button', { name: '重新加载' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
