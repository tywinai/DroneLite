import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LoginPage from './LoginPage';
import { useStore } from '@/store';

function renderLogin(from?: string) {
  return render(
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
        <Route path="/login" element={<LoginPage />} />
        <Route path="/structure" element={<div>结构认知</div>} />
        <Route path="/learning" element={<div>学习中心目标页</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('LoginPage', () => {
  const login = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    login.mockClear();
    useStore.setState({ login });
  });

  it('does not prefill the password', () => {
    renderLogin();

    expect(screen.getByLabelText('密码')).toHaveValue('');
  });

  it('returns to the protected destination after login', async () => {
    const user = userEvent.setup();
    renderLogin('/learning');

    await user.type(screen.getByLabelText('密码'), 'password');
    await user.click(screen.getByRole('button', { name: '进入实验工作台' }));

    expect(login).toHaveBeenCalledWith('student@example.com', 'password');
    expect(await screen.findByText('学习中心目标页')).toBeInTheDocument();
  });
});
