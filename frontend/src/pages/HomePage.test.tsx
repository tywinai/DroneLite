import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import HomePage from './HomePage';
import { fetchDashboard } from '@/services/api';
import { listStudentAssignments } from '@/services/assignmentApi';
import { useStore } from '@/store';
import { theme } from '@/themes/theme';

vi.mock('@/services/api', () => ({ fetchDashboard: vi.fn() }));
vi.mock('@/services/assignmentApi', () => ({ listStudentAssignments: vi.fn() }));
const fetchDashboardMock = vi.mocked(fetchDashboard);
const listStudentAssignmentsMock = vi.mocked(listStudentAssignments);

function renderHome() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme}><HomePage /></ThemeProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe('HomePage', () => {
  beforeEach(() => {
    fetchDashboardMock.mockReset();
    listStudentAssignmentsMock.mockReset();
    listStudentAssignmentsMock.mockResolvedValue([]);
    useStore.setState({ isAuthenticated: true, user: { id: '1', name: '王同学', email: 'student@example.com', role: 'student', classId: '1', studentNumber: '20260001', status: 'active', passwordResetRequired: false } });
  });

  it('shows five training modules and keeps learning records separate', async () => {
    fetchDashboardMock.mockResolvedValue({ modules: [
      { key: 'structure', title: '结构认知', description: '结构', progress: 70 },
      { key: 'circuit', title: '电路连接', description: '电路', progress: 0 },
      { key: 'assembly', title: '装配实训', description: '装配', progress: 0 },
      { key: 'fault', title: '故障诊断', description: '诊断', progress: 0 },
      { key: 'flight', title: '飞行仿真', description: '飞行', progress: 0 },
      { key: 'learning', title: '学习中心', description: '记录', progress: 100 },
    ] });
    renderHome();

    expect(await screen.findByText('全部实训模块')).toBeInTheDocument();
    expect(screen.getByText('推荐训练')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '查看学习记录' })).toBeInTheDocument();
    expect(screen.getAllByRole('progressbar')).toHaveLength(6);
    expect(screen.getByText('王同学，继续今天的训练')).toBeInTheDocument();
    expect(screen.getByText('场景模拟')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '进入场景大厅' })).toBeInTheDocument();
  });

  it('shows query errors and retries', async () => {
    const user = userEvent.setup();
    fetchDashboardMock.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ modules: [] });
    renderHome();

    await user.click(await screen.findByRole('button', { name: '重新加载' }));
    expect(fetchDashboardMock).toHaveBeenCalledTimes(2);
    expect(await screen.findByText('暂无可用训练模块')).toBeInTheDocument();
  });

  it('shows one contextual login action to visitors', () => {
    useStore.setState({ isAuthenticated: false, user: null });

    renderHome();

    expect(screen.getAllByRole('button', { name: '登录并开始' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: '登录账号' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '查看学习记录' })).not.toBeInTheDocument();
    expect(fetchDashboardMock).not.toHaveBeenCalled();
    expect(listStudentAssignmentsMock).not.toHaveBeenCalled();
  });

  it('shows persisted teaching assignments for an authenticated student', async () => {
    fetchDashboardMock.mockResolvedValue({ modules: [] });
    listStudentAssignmentsMock.mockResolvedValue([
      {
        id: 'assignment-1',
        title: '结构认知阶段训练',
        classId: 'class-1',
        className: '无人机实训一班',
        moduleKey: 'structure',
        moduleLabel: '结构认知',
        mode: 'practice',
        status: 'published',
        availability: 'open',
        passScore: 80,
        maxAttempts: null,
        extraAttempts: 0,
        allowedAttempts: null,
        opensAt: '2026-07-26T08:00:00.000Z',
        dueAt: '2026-07-27T08:00:00.000Z',
        dueAtOverride: null,
        effectiveDueAt: '2026-07-27T08:00:00.000Z',
        courseVersion: '2026.07.3',
        scoringVersion: 'structure-assignment-v1',
        publishedAt: '2026-07-26T01:00:00.000Z',
        closedAt: null,
        updatedAt: '2026-07-26T01:00:00.000Z',
        trainingAvailable: false,
      },
    ]);

    renderHome();

    expect(await screen.findByText('我的教学任务')).toBeInTheDocument();
    expect(await screen.findByText('结构认知阶段训练')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '查看任务详情' })).toBeInTheDocument();
  });
});
