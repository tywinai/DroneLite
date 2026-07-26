import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, StudentRoleRoute } from './ProtectedRoute';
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
        studentNumber: '20260001',
        status: 'active',
        passwordResetRequired: false,
      },
    });
    renderRoute();

    expect(screen.getByText('实训工作台')).toBeInTheDocument();
  });

  it('redirects a teacher away from student training routes', () => {
    useStore.setState({
      authInitialized: true,
      isAuthenticated: true,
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

    render(
      <MemoryRouter initialEntries={['/structure']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/teacher" element={<div>教师工作台</div>} />
          <Route path="/structure" element={<StudentRoleRoute><div>学生实训</div></StudentRoleRoute>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('教师工作台')).toBeInTheDocument();
    expect(screen.queryByText('学生实训')).not.toBeInTheDocument();
  });

  it('forces a password-reset account through the password page', () => {
    useStore.setState({
      authInitialized: true,
      isAuthenticated: true,
      user: {
        id: 'student-id',
        name: '张三',
        email: 'student@example.com',
        role: 'student',
        classId: 'class-id',
        studentNumber: null,
        status: 'active',
        passwordResetRequired: true,
      },
    });

    render(
      <MemoryRouter initialEntries={['/structure']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/change-password" element={<div>必须修改密码</div>} />
          <Route path="/structure" element={<ProtectedRoute><div>学生实训</div></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('必须修改密码')).toBeInTheDocument();
  });
});
