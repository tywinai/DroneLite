import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@emotion/react';
import LoginPage from './LoginPage';
import { useStore } from '@/store';
import { theme } from '@/themes/theme';

function renderLogin(from?: string) {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter
        initialEntries={[
        {
          pathname: '/login',
          state: from
            ? {
                from: {
                  pathname: from,
                  search: '',
                  hash: '',
                },
              }
            : null,
        },
      ]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <Routes>
          <Route path="/" element={<div>实训中心目标页</div>} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/structure" element={<div>结构认知</div>} />
          <Route path="/learning" element={<div>学习中心目标页</div>} />
          <Route path="/teacher" element={<div>教师工作台目标页</div>} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>
  );
}

describe('LoginPage', () => {
  const studentUser = {
    id: 'student-id',
    name: '张三',
    email: 'student@example.com',
    role: 'student' as const,
    classId: 'class-id',
    studentNumber: 'DL2026001',
    status: 'active' as const,
    passwordResetRequired: false,
  };
  const login = vi.fn();

  beforeEach(() => {
    login.mockReset();
    login.mockResolvedValue(studentUser);
    useStore.setState({ login });
  });

  it('does not prefill the password', () => {
    renderLogin();

    expect(screen.getByLabelText('密码')).toHaveValue('');
    expect(screen.getByLabelText('邮箱')).toHaveAttribute('autocomplete', 'username');
    expect(screen.getByLabelText('密码')).toHaveAttribute('autocomplete', 'current-password');
  });

  it('returns to the protected destination after login', async () => {
    const user = userEvent.setup();
    renderLogin('/learning');

    await user.type(screen.getByLabelText('密码'), 'password');
    await user.click(screen.getByRole('button', { name: '进入实训工作台' }));

    expect(login).toHaveBeenCalledWith('student@example.com', 'password');
    expect(await screen.findByText('学习中心目标页')).toBeInTheDocument();
  });

  it('returns to the training center without logging in', async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.click(screen.getByRole('button', { name: '返回实训中心' }));

    expect(await screen.findByText('实训中心目标页')).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it('sends students to training when no protected destination exists', async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText('密码'), 'password');
    await user.click(screen.getByRole('button', { name: '进入实训工作台' }));

    expect(await screen.findByText('结构认知')).toBeInTheDocument();
  });

  it('sends teachers to the teacher workspace by default', async () => {
    const user = userEvent.setup();
    login.mockResolvedValueOnce({ ...studentUser, id: 'teacher-id', role: 'teacher' });
    renderLogin();

    await user.type(screen.getByLabelText('密码'), 'password');
    await user.click(screen.getByRole('button', { name: '进入实训工作台' }));

    expect(await screen.findByText('教师工作台目标页')).toBeInTheDocument();
  });
});
