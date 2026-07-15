# 实训工作台 UI 技术设计

## 1. Design Direction

Reading this as: 面向高职无人机学生的产品工作台重构，采用专业、克制、任务导向的工程界面语言，参考 DJI/PX4 的信息层级但降低使用门槛。

- `DESIGN_VARIANCE: 4`：布局稳定、可预测，允许工作区和属性栏形成非对称主次。
- `MOTION_INTENSITY: 3`：仅保留导航、抽屉、状态和按压反馈。
- `VISUAL_DENSITY: 7`：首屏优先呈现任务和操作，减少营销式留白与重复卡片。
- 主界面为浅色专业工作台；仿真画布可使用深色表面，但必须由明确的工作区边界承载。
- 使用一个蓝色品牌强调色；绿色、琥珀色和红色只表达通过、注意和错误。

## 2. Architecture Boundaries

### Preserve

- 保留 React、TypeScript、Vite、Emotion、React Router、React Query 和 Zustand。
- 保留现有路由、query key、认证流程、401 行为和 API response shape。
- 保留每个模块现有的核心状态与交互逻辑，视觉迁移不重写 React Flow、dnd-kit 或飞行状态机的数据模型。
- 不启用当前未接入的 Tailwind 样式入口，不引入大型设计系统。

### Add

- 新增 `@phosphor-icons/react` 作为唯一图标库；所有导航与操作图标使用同一 family 和尺寸规则。
- 将 Emotion theme 改为 typed semantic tokens，并让新组件直接消费 token。
- 新建 `components/ui/` 基础组件和 `components/workbench/` 业务组件；迁移期间允许旧 `components/sim/Workbench.tsx` 短期共存。

## 3. Theme and Visual Tokens

`frontend/src/themes/theme.ts` 作为唯一视觉事实源，至少提供：

- `colors.canvas/surface/surfaceSubtle/surfaceInverse`
- `colors.text/textMuted/textInverse`
- `colors.border/borderStrong/accent/accentHover`
- `colors.success/warning/danger/focusRing`
- `sizes.topbar/sidebarExpanded/sidebarCollapsed/contentMax`
- `spacing`：4、8、12、16、24、32
- `radii`：4、8、12、16
- `shadows`：浮层和弹层两级
- `transitions`：120-180ms，明确属性，不使用 `transition: all`
- `breakpoints`：768、1200

全局样式负责 body、focus-visible、selection、滚动条和 reduced-motion。页面不继续复制背景渐变、字体栈和 focus ring。

## 4. Component Model

### `components/ui/`

- `Button` / `IconButton`：primary、secondary、ghost、danger，包含 focus/active/disabled/loading。
- `Panel`：default、subtle、inverse 三种表面，前景色随 surface 变化。
- `StatusBadge`：只表达业务状态，不作装饰标签。
- `Progress`：使用语义化 progress 属性，显示阶段文字与数值。
- `Tabs`：实现 tablist/tab/aria-selected 或使用普通 pressed controls。
- `Skeleton`、`EmptyState`、`ErrorState`：统一异步状态和重试动作。
- `Stack` / `Inline` / `Metric`：替代页面内高频 inline style。

### `components/workbench/`

- `AppShell`：skip link、Topbar、桌面侧栏、移动抽屉和 main 区。
- `PageHeader`：面包屑、标题、目标、状态与主要操作，替代模块 Hero。
- `ModuleNav`：五个实训模块与独立“学习记录”分组。
- `WorkspaceLayout`：主工作区 + 工具/属性栏，支持桌面双/三栏和移动抽屉/标签。
- `FeedbackBanner`：成功、警告、错误与下一步，使用 `aria-live`。
- `QueryState`：根据 React Query v4 的 loading/error/empty/refetch 渲染。

## 5. Application Shell

### Desktop >= 1200px

- Topbar 高 60-64px，保持单行。
- 侧栏展开 232-248px，折叠 64-72px；使用 Zustand 的 `sidebarCollapsed` 持久化。
- 折叠态保留图标、`aria-label` 和 tooltip，不再用 `01-06` 作为唯一名称。
- Topbar 只显示品牌/当前位置、必要状态和用户菜单；移除“导航已展开”状态 Chip。

### Tablet 768-1199px

- 使用 64-72px 图标 rail 或临时展开面板，主工作区保持可用宽度。
- 属性栏可转为 overlay/drawer，不把主画布推成单列长页面。

### Mobile < 768px

- 使用固定 off-canvas drawer，宽度 `min(84vw, 320px)`，不进入正文布局流。
- `mobileNavOpen` 保持在 MainLayout 本地，支持遮罩、Escape、导航后关闭和焦点返回。
- Topbar 只保留菜单、页面标题和用户入口。
- 主内容采用单列，属性/工具使用底部区域或页内 tabs。

## 6. Information Architecture

### Home

- 登录用户首页直接呈现姓名、推荐继续训练和五个实训模块状态。
- “学习记录”单独呈现，不计入实验数量或完成率。
- 模块状态基于现有 dashboard progress；没有真实 assignment/attempt API 时不显示虚构截止时间、老师安排或自动保存状态。
- 查询失败显示错误和重试，不再静默落到看似真实的成绩与进度。

### Module Pages

统一顺序：

1. `PageHeader`：模块名、目标、状态、完成标准。
2. 主工作区：视图、画布、装配台、测量区或飞行视窗。
3. 工具/属性：当前选择、步骤、遥测、提示或规则。
4. 反馈与下一步：检查、重置、重试、进入下个模块。

具体校正：

- Structure：统一 Quad X 前向与电机编号，删除无来源的风险评分和开发文案。
- Circuit：先迁移外围壳层、文案、尺寸、触摸目标与查询状态；保持现有连线数据模型，最后处理。
- Assembly：加入 KeyboardSensor，并提供选择部件后选择安装位的非拖拽路径；重置需要确认。
- Fault：初始只显示症状，测量结果按操作逐步揭示，提示不直接预告根因。
- Flight：增加起飞前检查，未通过时不能解锁；遥测与状态一致，低电量出现明确警告。
- Learning：只显示真实 query 数据；空数据使用空状态，错误不显示静态假成绩；提供直达重练动作。

## 7. Async State Contract

所有 React Query 页面遵守：

- `isLoading`：渲染与最终布局相似的 skeleton。
- `isFetching && data`：保留数据，只显示弱同步提示。
- `isError`：显示错误摘要和调用 `refetch` 的重试按钮。
- 成功但数组为空：业务化 EmptyState。
- 静态课程说明可以保留；学生成绩、进度、记录和状态不得在请求失败时使用看似真实的 fallback。

## 8. Accessibility and Interaction

- 提供 skip link、nav landmark、`aria-current`、`aria-expanded`、`aria-controls` 和描述性品牌名称。
- 关键操作至少 44px 触摸目标，所有可操作元素有可见 focus-visible。
- 动态反馈使用 `aria-live` 或 `role="alert"`。
- Progress、Tabs、Slider 使用正确语义和当前值。
- Assembly 具备非指针操作路径；Circuit 至少提供可聚焦的分阶段规则/问题列表和足够大的连接目标。
- 动画仅使用 transform、opacity 和颜色；reduced-motion 下取消位移和循环线条动画。

## 9. Compatibility and Rollback

- 新旧 Workbench 组件逐页共存，避免一次性全仓替换。
- 每个阶段保持路由和 API 可运行；Circuit 最后迁移。
- 每完成一阶段运行前端 lint、type-check、build 和 tests。
- 若图标依赖安装失败，可回滚图标提交，不影响 token、Shell 和页面结构。
- 若单页迁移出现回归，回退该页面到旧 Workbench，不回滚已稳定的 token 和 AppShell。

