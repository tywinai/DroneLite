import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@emotion/react';
import { MemoryRouter } from 'react-router-dom';
import TeacherClassesPage from './TeacherClassesPage';
import { theme } from '@/themes/theme';

const listTeacherClasses = vi.fn();
const createTeacherClass = vi.fn();
const updateTeacherClass = vi.fn();

vi.mock('@/services/teacherApi', () => ({
  listTeacherClasses: () => listTeacherClasses(),
  createTeacherClass: (name: string) => createTeacherClass(name),
  updateTeacherClass: (id: string, input: unknown) => updateTeacherClass(id, input),
}));

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <TeacherClassesPage />
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

describe('TeacherClassesPage', () => {
  beforeEach(() => {
    listTeacherClasses.mockReset();
    createTeacherClass.mockReset();
    updateTeacherClass.mockReset();
  });

  it('renders a persisted class and its student counts', async () => {
    listTeacherClasses.mockResolvedValue([
      {
        id: 'class-1',
        name: '无人机实训一班',
        teacherId: 'teacher-1',
        status: 'active',
        activeStudentCount: 28,
        totalStudentCount: 30,
        createdAt: '2026-07-26T00:00:00.000Z',
        updatedAt: '2026-07-26T00:00:00.000Z',
      },
    ]);
    renderPage();

    expect(await screen.findByText('无人机实训一班')).toBeInTheDocument();
    expect(screen.getByText('28 名启用学生 · 30 个学生账号')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /名册/ })).toHaveAttribute('href', '/teacher/classes/class-1');
  });

  it('creates the first class from an accessible dialog', async () => {
    const user = userEvent.setup();
    listTeacherClasses.mockResolvedValue([]);
    createTeacherClass.mockResolvedValue({ id: 'class-1' });
    renderPage();

    await screen.findByText('还没有班级');
    await user.click(screen.getByRole('button', { name: '创建第一个班级' }));
    const dialog = screen.getByRole('dialog', { name: '创建教学班级' });
    await user.type(withinDialog(dialog, '班级名称'), '无人机实训一班');
    await user.click(within(dialog).getByRole('button', { name: '创建班级' }));

    await waitFor(() => expect(createTeacherClass).toHaveBeenCalledWith('无人机实训一班'));
  });
});

function withinDialog(dialog: HTMLElement, label: string) {
  const input = Array.from(dialog.querySelectorAll('input')).find((item) =>
    item.closest('label')?.textContent?.includes(label)
  );
  if (!(input instanceof HTMLInputElement)) throw new Error(`未找到字段：${label}`);
  return input;
}
