import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import StructurePage from '@/pages/StructurePage';
import { fetchModuleSnapshot } from '@/services/api';
import { theme } from '@/themes/theme';
import { structureCourse } from '../../../../backend/src/content/structureCourse';

vi.mock('@/services/api', () => ({ fetchModuleSnapshot: vi.fn() }));
vi.mock('@/components/structure/StructureScene3D', () => ({
  StructureScene3D: ({ onSelect }: { onSelect: (id: string, anchor: { x: number; y: number }) => void }) => <div aria-label="Quad X 结构教学替代视图"><span>M1 前右</span><button type="button" onClick={() => onSelect('battery', { x: 240, y: 320 })}>锂聚合物电池</button></div>,
}));

const structureSnapshot = { key: 'structure', title: '结构认知', summary: '标准课程', status: 'ready', metrics: [], content: structureCourse };

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><QueryClientProvider client={queryClient}><ThemeProvider theme={theme}><StructurePage /></ThemeProvider></QueryClientProvider></MemoryRouter>);
}

describe('StructurePage', () => {
  beforeEach(() => {
    vi.mocked(fetchModuleSnapshot).mockReset();
    vi.mocked(fetchModuleSnapshot).mockResolvedValue(structureSnapshot);
  });

  it('starts a guided standardized course and advances after a real task', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole('heading', { name: '结构认知' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '当前任务' }));
    expect(screen.getByText('课程导学与安全边界')).toBeInTheDocument();
    expect(screen.getByText(/桌面进行电机方向或输出检查时默认拆除桨叶/)).toBeInTheDocument();
    expect(await screen.findByLabelText('Quad X 结构教学替代视图')).toBeInTheDocument();
    expect(screen.getByText('M1 前右')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '课程完成进度' })).toHaveAttribute('aria-valuenow', '0');

    const stageNav = screen.getByRole('navigation', { name: '课程阶段' });
    expect(within(stageNav).getByRole('button', { name: '1. 导学，当前' })).toHaveAttribute('aria-current', 'step');
    expect(within(stageNav).getByRole('button', { name: '2. 方位，锁定' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: '完成本阶段并继续' }));
    expect(screen.getByText('机体方位与 Quad X 构型')).toBeInTheDocument();
    expect(within(stageNav).getByRole('button', { name: '1. 导学，完成' })).toBeEnabled();
    expect(within(stageNav).getByRole('button', { name: '2. 方位，当前' })).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('progressbar', { name: '课程完成进度' })).toHaveAttribute('aria-valuenow', '17');
    await user.click(screen.getByRole('button', { name: '以飞控/机体机头箭头作为前向基准' }));
    expect(screen.getByText(/当前 PX4 参考：前右 M1/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '完成本阶段并继续' })).toBeEnabled();
  });

  it('offers free exploration without pretending it changes course progress', async () => {
    const user = userEvent.setup();
    renderPage();
    const guidedMode = await screen.findByRole('button', { name: '引导课程' });
    const exploreMode = screen.getByRole('button', { name: '自由探索' });
    expect(guidedMode).toHaveAttribute('aria-pressed', 'true');
    await user.click(exploreMode);
    expect(exploreMode).toHaveAttribute('aria-pressed', 'true');
    expect(guidedMode).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('自由探索模式')).toBeInTheDocument();
    expect(screen.getByText(/不改变引导课程进度/)).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: '课程阶段' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /动力系统/ })).toBeInTheDocument();
  });

  it('keeps supporting content in dismissible workbench overlays', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole('region', { name: 'Quad X 程序化教学模型' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '当前任务' }));
    expect(screen.getByRole('dialog', { name: '当前任务 · 导学' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Quad X 程序化教学模型' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '关闭工作台面板' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '部件目录' }));
    expect(screen.getByRole('dialog', { name: '部件目录' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /动力系统/ })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '训练结果' }));
    expect(screen.getByRole('dialog', { name: '本次训练结果' })).toHaveTextContent('训练进行中');
  });

  it('opens component details as a non-modal floating inspector', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: '锂聚合物电池' }));

    const inspector = screen.getByRole('dialog', { name: '锂聚合物电池' });
    expect(inspector).not.toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('region', { name: 'Quad X 程序化教学模型' })).toBeInTheDocument();
    expect(inspector).toHaveTextContent('能源与供电系统');
    expect(screen.queryByRole('button', { name: '关闭面板遮罩' })).not.toBeInTheDocument();
  });

  it('reveals an error and retries the module query', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchModuleSnapshot).mockRejectedValueOnce(new Error('网络暂时不可用')).mockResolvedValueOnce(structureSnapshot);
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('网络暂时不可用');
    await user.click(screen.getByRole('button', { name: '重新加载' }));
    expect(await screen.findByRole('heading', { name: '结构认知' })).toBeInTheDocument();
  });
});
