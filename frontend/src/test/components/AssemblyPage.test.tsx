import { ThemeProvider } from '@emotion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme}>
          <AssemblyPage />
        </ThemeProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

function selectMaterial(name: RegExp) {
  const rail = screen.getByRole('list', { name: '装配物料，可左右滚动' });
  fireEvent.click(within(rail).getByRole('button', { name }));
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

    expect(await screen.findByRole('heading', { name: '装配实训' })).toBeInTheDocument();
    expect(await screen.findByRole('progressbar', { name: '装配进度' })).toHaveAttribute(
      'aria-valuenow',
      '0'
    );
    expect(await screen.findByRole('region', { name: '装配工位' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: '装配物料栏' })).toBeInTheDocument();
    const rail = screen.getByRole('list', { name: '装配物料，可左右滚动' });
    expect(rail).toHaveAttribute('tabindex', '0');
    expect(within(rail).getAllByRole('button')).toHaveLength(8);
    expect(within(rail).getByRole('button', { name: /机架套件，当前推荐/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '物料区' })).not.toBeInTheDocument();
    expect(screen.queryByText(/dnd-kit|UI 重构|占位|后续接入/)).not.toBeInTheDocument();
  });

  it('supports selecting a material and executing the current step without dragging', async () => {
    const user = userEvent.setup();
    renderPage();

    const rail = await screen.findByRole('list', { name: '装配物料，可左右滚动' });
    await user.click(within(rail).getByRole('button', { name: /机架套件/ }));
    expect(screen.getByText('已选择机架套件')).toBeInTheDocument();
    expect(within(rail).getByRole('button', { name: /机架套件，已选择/ })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    await user.click(screen.getByRole('button', { name: '安装到当前工位' }));

    expect(screen.getByText('固定机架已完成')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '当前：安装配电板' })).toBeInTheDocument();
    expect(
      within(rail).getByRole('button', { name: /配电板 \/ 线束，当前推荐/ })
    ).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '装配进度' })).toHaveAttribute(
      'aria-valuenow',
      '13'
    );
  });

  it('routes the accessible scene target through the same installation validation', async () => {
    const user = userEvent.setup();
    renderPage();

    const rail = await screen.findByRole('list', { name: '装配物料，可左右滚动' });
    await user.click(within(rail).getByRole('button', { name: /机架套件/ }));
    await user.click(screen.getByRole('button', { name: /机架与起落架安装位，当前步骤目标/ }));

    expect(screen.getByText('固定机架已完成')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '当前：安装配电板' })).toBeInTheDocument();
  });

  it('keeps the eight-step progress while installing four motor targets individually', async () => {
    renderPage();

    await screen.findByRole('list', { name: '装配物料，可左右滚动' });
    selectMaterial(/机架套件/);
    fireEvent.click(screen.getByRole('button', { name: '安装到当前工位' }));
    selectMaterial(/配电板/);
    fireEvent.click(screen.getByRole('button', { name: '安装到当前工位' }));
    selectMaterial(/电机组/);

    expect(screen.getByRole('heading', { name: '当前：安装电机组' })).toBeInTheDocument();
    expect(screen.getByText(/目标：M1/)).toBeInTheDocument();

    for (let index = 0; index < 4; index += 1) {
      fireEvent.click(screen.getByRole('button', { name: '安装下一个目标' }));
    }

    expect(screen.getByRole('heading', { name: '当前：布置电调组' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '装配进度' })).toHaveAttribute(
      'aria-valuenow',
      '38'
    );
    expect(screen.getByText('安装电机组已完成')).toBeInTheDocument();
  });

  it('keeps progress when reset is cancelled and clears it after confirmation', async () => {
    const user = userEvent.setup();
    const confirm = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    renderPage();

    const rail = await screen.findByRole('list', { name: '装配物料，可左右滚动' });
    await user.click(within(rail).getByRole('button', { name: /机架套件/ }));
    await user.click(screen.getByRole('button', { name: '安装到当前工位' }));
    await user.click(screen.getByRole('button', { name: '重置装配进度' }));

    expect(confirm).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { name: '当前：安装配电板' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '重置装配进度' }));

    expect(confirm).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('heading', { name: '当前：固定机架' })).toBeInTheDocument();
    expect(screen.getByText('装配进度已重置')).toBeInTheDocument();
  });

  it('opens workbench tools as an overlay and restores focus when closed', async () => {
    const user = userEvent.setup();
    renderPage();

    const stepsButton = await screen.findByRole('button', { name: '工艺步骤' });
    await user.click(stepsButton);

    const dialog = screen.getByRole('dialog', { name: '工艺步骤' });
    expect(dialog).toBeInTheDocument();
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: '关闭工作台面板' })).toHaveFocus()
    );

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: '工艺步骤' })).not.toBeInTheDocument();
    await waitFor(() => expect(stepsButton).toHaveFocus());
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
    expect(await screen.findByRole('region', { name: '装配工位' })).toBeInTheDocument();
  });
});
