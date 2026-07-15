import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { useStore } from '@/store';

function renderRoute() {
  return render(
    <MemoryRouter
      initialEntries={['/structure']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/login" element={<div>登录页</div>} />
        <Route
          path="/structure"
          element={
            <ProtectedRoute>
              <div>实训工作台</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    useStore.setState({
      user: null,
      isAuthenticated: false,
      authInitialized: false,
    });
  });

  it('waits for session initialization before redirecting', () => {
    renderRoute();

    expect(screen.queryByText('登录页')).not.toBeInTheDocument();
    expect(screen.queryByText('实训工作台')).not.toBeInTheDocument();
  });

  it('redirects unauthenticated users to login', () => {
    useStore.setState({ authInitialized: true });
    renderRoute();

    expect(screen.getByText('登录页')).toBeInTheDocument();
  });

  it('renders protected content after authentication', () => {
    useStore.setState({
      authInitialized: true,
      isAuthenticated: true,
      user: {
        id: 'student-id',
        name: '张三',
        email: 'student@example.com',
        role: 'student',
        classId: 'class-id',
      },
    });
    renderRoute();

    expect(screen.getByText('实训工作台')).toBeInTheDocument();
  });
});
