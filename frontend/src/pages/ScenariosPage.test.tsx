import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@emotion/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ScenariosPage from './ScenariosPage';
import { theme } from '@/themes/theme';

describe('ScenariosPage', () => {
  it('lists the standard scenario entries without training assignment copy', () => {
    render(
      <MemoryRouter>
        <ThemeProvider theme={theme}>
          <ScenariosPage />
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: '场景模拟' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '植保模拟' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '无人机测绘' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '无人机足球' })).toBeInTheDocument();
    expect(screen.getAllByText('无需任务')).toHaveLength(3);
    expect(screen.getAllByRole('button', { name: /开始体验/ })).toHaveLength(3);
  });
});
