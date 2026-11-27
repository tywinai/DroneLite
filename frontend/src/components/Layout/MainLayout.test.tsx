import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ThemeProvider } from '@emotion/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import MainLayout from './MainLayout';
import { TrainingHeader } from '@/components/workbench';
import { theme } from '@/themes/theme';
import { useStore } from '@/store';

function renderLayout(path = '/structure') {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route element={<MainLayout />}>
            <Route index element={<div>实训中心内容</div>} />
            <Route path="/structure" element={<><TrainingHeader eyebrow="实训模块 / 结构认知" title="从整机构型到系统协同" meta="课程元信息" /><div>结构训练内容</div></>} />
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
        studentNumber: '20260001',
        status: 'active',
        passwordResetRequired: false,
      },
      isAuthenticated: true,
      authInitialized: true,
    });
  });

  it('opens the 3D nine-grid lab launcher for students and marks the active chamber', () => {
    renderLayout('/structure');

    const menu = screen.getByLabelText('打开主导航');
    fireEvent.click(menu);

    expect(menu).toHaveAttribute('aria-expanded', 'true');
    const navigation = screen.getByLabelText('主导航');
    expect(within(navigation).getByRole('link', { name: '结构认知' })).toHaveAttribute('aria-current', 'page');
    expect(within(navigation).getByRole('link', { name: '场景模拟' })).toBeInTheDocument();
    expect(within(navigation).getByLabelText('实训中心')).toHaveAttribute('title', '实训中心');
    expect(within(navigation).getAllByRole('link')).toHaveLength(9);
  });

  it('merges the training title into the application header', async () => {
    renderLayout();

    const banner = screen.getByRole('banner');
    expect(await within(banner).findByRole('heading', { name: '从整机构型到系统协同' })).toBeInTheDocument();
    expect(within(banner).queryByText('部件拆解与系统理解')).not.toBeInTheDocument();
    expect(within(screen.getByRole('main')).queryByRole('heading', { name: '从整机构型到系统协同' })).not.toBeInTheDocument();
  });

  it('keeps the standard application header on ordinary pages', () => {
    renderLayout('/');

    const banner = screen.getByRole('banner');
    expect(within(banner).getByText('实训中心')).toBeInTheDocument();
    expect(within(banner).getByText('选择模块并继续当前训练')).toBeInTheDocument();
  });

  it('opens and closes the nine-grid navigation overlay with Escape', () => {
    renderLayout();
    const menu = screen.getByLabelText('打开主导航');

    fireEvent.click(menu);
    expect(menu).toHaveAttribute('aria-expanded', 'true');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(menu).toHaveAttribute('aria-expanded', 'false');
  });

  it('uses the persisted desktop sidebar preference for teachers without student modules', () => {
    useStore.setState({
      user: {
        id: 'teacher-id',
        name: '李老师',
        email: 'teacher@example.com',
        role: 'teacher',
        classId: null,
        studentNumber: null,
        status: 'active',
        passwordResetRequired: false,
      },
    });
    renderLayout('/');

    fireEvent.click(screen.getByRole('button', { name: '收起主导航' }));

    expect(useStore.getState().sidebarCollapsed).toBe(true);
    expect(screen.getByRole('link', { name: '教学总览' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '班级与学生' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '结构认知' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '场景模拟' })).not.toBeInTheDocument();
  });
});
