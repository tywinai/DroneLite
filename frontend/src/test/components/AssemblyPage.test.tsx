import { ThemeProvider } from '@emotion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AssemblyPage from '@/pages/AssemblyPage';
import { fetchModuleSnapshot } from '@/services/api';
import { theme } from '@/themes/theme';

vi.mock('@/services/api', () => ({
  fetchModuleSnapshot: vi.fn(),
}));

const snapshot = {
  key: 'assembly',
  title: '装配实训',
  summary: '',
  status: 'ready',
  metrics: [],
  content: {},
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <AssemblyPage />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('AssemblyPage', () => {
  const mockedFetchModuleSnapshot = vi.mocked(fetchModuleSnapshot);

  beforeEach(() => {
    mockedFetchModuleSnapshot.mockReset();
    mockedFetchModuleSnapshot.mockResolvedValue(snapshot);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the task-oriented assembly workspace without development copy', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: '四轴无人机标准装配' })).toBeInTheDocument();
    expect(await screen.findByRole('progressbar', { name: '装配进度' })).toHaveAttribute('aria-valuenow', '0');
    expect(await screen.findByRole('heading', { name: '物料区' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '装配工位' })).toBeInTheDocument();
    expect(screen.queryByText(/dnd-kit|UI 重构|占位|后续接入/)).not.toBeInTheDocument();
  });

  it('supports selecting a material and executing the current step without dragging', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: /机架套件/ }));
    expect(screen.getByText('已选择机架套件')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '安装到当前工位' }));

    expect(screen.getByText('固定机架已完成')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '当前：安装配电板' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '装配进度' })).toHaveAttribute(
      'aria-valuenow',
      '13'
    );
    expect(screen.getByRole('progressbar', { name: '工艺完成度' })).toHaveAttribute(
      'aria-valuenow',
      '13'
    );
  });

  it('keeps progress when reset is cancelled and clears it after confirmation', async () => {
    const user = userEvent.setup();
    const confirm = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    renderPage();

    await user.click(await screen.findByRole('button', { name: /机架套件/ }));
    await user.click(screen.getByRole('button', { name: '安装到当前工位' }));
    await user.click(screen.getByRole('button', { name: '重置进度' }));

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { name: '当前：安装配电板' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '重置进度' }));

    expect(confirm).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('heading', { name: '当前：固定机架' })).toBeInTheDocument();
    expect(screen.getByText('装配进度已重置')).toBeInTheDocument();
  });

  it('shows a recoverable query error and retries the request', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mockedFetchModuleSnapshot
      .mockRejectedValueOnce(new Error('网络暂不可用'))
      .mockResolvedValueOnce(snapshot);
    renderPage();

    expect(await screen.findByText('装配课程加载失败')).toBeInTheDocument();
    expect(screen.getByText('网络暂不可用')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '重新加载' }));

    await waitFor(() => expect(mockedFetchModuleSnapshot).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('heading', { name: '物料区' })).toBeInTheDocument();
  });
});
