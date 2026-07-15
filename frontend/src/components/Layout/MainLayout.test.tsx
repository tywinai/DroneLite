import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ThemeProvider } from '@emotion/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import MainLayout from './MainLayout';
import { theme } from '@/themes/theme';
import { useStore } from '@/store';

function renderLayout(path = '/structure') {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/structure" element={<div>结构训练内容</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </ThemeProvider>
  );
}

describe('MainLayout', () => {
  beforeEach(() => {
    useStore.setState({
      sidebarCollapsed: false,
      user: {
        id: 'student-id',
        name: '张三',
        email: 'student@example.com',
        role: 'student',
        classId: 'class-id',
      },
      isAuthenticated: true,
      authInitialized: true,
    });
  });

  it('uses the persisted desktop sidebar preference', () => {
    renderLayout();

    fireEvent.click(screen.getByRole('button', { name: '收起主导航' }));

    expect(useStore.getState().sidebarCollapsed).toBe(true);
    expect(screen.getByRole('link', { name: '结构认知' })).toHaveAttribute('aria-current', 'page');
  });

  it('opens and closes the mobile navigation with Escape', () => {
    renderLayout();
    const menu = screen.getByLabelText('打开主导航');

    fireEvent.click(menu);
    expect(menu).toHaveAttribute('aria-expanded', 'true');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(menu).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows full labels in the mobile drawer even when desktop navigation is collapsed', () => {
    useStore.setState({ sidebarCollapsed: true });
    renderLayout();

    fireEvent.click(screen.getByLabelText('打开主导航'));

    const navigation = screen.getByLabelText('主导航');
    expect(within(navigation).getByText('结构认知')).toBeVisible();
    expect(within(navigation).getByLabelText('任务总览')).toHaveAttribute('title', '任务总览');
  });
});
