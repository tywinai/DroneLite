import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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
  StructureScene3D: () => <div aria-label="Quad X 结构教学替代视图"><span>M1 前右</span></div>,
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

    expect(await screen.findByText('从整机构型到系统协同')).toBeInTheDocument();
    expect(screen.getByText('课程导学与安全边界')).toBeInTheDocument();
    expect(screen.getByText(/桌面进行电机方向或输出检查时默认拆除桨叶/)).toBeInTheDocument();
    expect(await screen.findByLabelText('Quad X 结构教学替代视图')).toBeInTheDocument();
    expect(screen.getByText('M1 前右')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '完成本阶段并继续' }));
    expect(screen.getByText('机体方位与 Quad X 构型')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '以飞控/机体机头箭头作为前向基准' }));
    expect(screen.getByText(/当前 PX4 参考：前右 M1/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '完成本阶段并继续' })).toBeEnabled();
  });

  it('offers free exploration without pretending it changes course progress', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: '自由探索' }));
    expect(screen.getByText('自由探索模式')).toBeInTheDocument();
    expect(screen.getByText(/不会自动完成课程阶段/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /动力系统/ })).toBeInTheDocument();
  });

  it('reveals an error and retries the module query', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchModuleSnapshot).mockRejectedValueOnce(new Error('网络暂时不可用')).mockResolvedValueOnce(structureSnapshot);
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('网络暂时不可用');
    await user.click(screen.getByRole('button', { name: '重新加载' }));
    expect(await screen.findByText('从整机构型到系统协同')).toBeInTheDocument();
  });
});
