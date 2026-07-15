# 前端 UI 重构技术策略（最低风险方案）

## 结论

本次重构应继续使用 **React + TypeScript + Emotion**，不要同时启用 Tailwind，也不要引入 MUI、Ant Design、shadcn/ui 等大型设计系统。现有页面、布局和共享组件已经全面依赖 Emotion，沿着当前技术路径建立语义化 token 和一小组项目内组件，改动面最可控。

建议只新增一个轻量依赖：`@phosphor-icons/react`，用于导航和操作图标。它不接管样式、支持按图标导入，能替代当前 `01`～`06` 数字伪图标及分散的自制图标。仓库目前没有 lockfile，新增依赖时应同步生成并提交 `frontend/package-lock.json`；如果本任务明确不接受 lockfile 变更，则退化为集中维护的本地 SVG 图标组件，不再新增其他 UI 依赖。

Framer Motion 虽已安装，但当前没有任何实际 import。本轮不应把它设为基础设施：侧栏、按钮和状态切换用 CSS 的 `transform` / `opacity` 过渡即可。只有在后续确有跨状态进入/退出动画时再局部使用，禁止给全部路由加转场。

## 现状审计

### 技术栈与实际使用情况

| 项目 | 当前状态 | 风险判断 |
| --- | --- | --- |
| React / Vite / TypeScript | React 18.2、Vite 5、TypeScript strict | 可保持不动 |
| Emotion | `main.tsx` 注册 `CacheProvider` / `ThemeProvider`；布局、页面、`Workbench.tsx` 全部使用 `@emotion/styled` | 实际主样式系统，应保留 |
| Theme | `themes/theme.ts` 定义了颜色、圆角、间距等，但组件几乎全部写死颜色和尺寸；未发现 typed `DefaultTheme` | 名义上存在，实际上不是单一事实源 |
| Tailwind | v3.4 已安装并配置；`styles/index.css` 含 Tailwind 指令，但 `main.tsx` 只导入 `global.css`；`cn.ts` 无调用 | 当前完全未接入，贸然导入会触发 preflight 并形成双样式系统 |
| Framer Motion | 已安装、进入 Vite 手工分包配置，但源码无 import | 当前不产生 UI 能力，不应为了“已有依赖”强行使用 |
| React Query | 首页和训练页面只读取 `data`，普遍用本地常量 `??` 回退 | 请求失败会被伪装成正常内容，缺少真实状态反馈 |
| Zustand | 已持久化 `sidebarCollapsed`，但 `MainLayout` 使用自己的 `useState(true)` | 用户偏好未生效，存在双状态源 |
| 图标 | 无图标库，侧栏以 `01`～`06` 作为模块标记 | 操作识别弱，折叠侧栏尤其不直观 |

相关证据路径：

- `frontend/package.json`
- `frontend/src/main.tsx`
- `frontend/src/themes/theme.ts`
- `frontend/src/global.css`
- `frontend/src/styles/index.css`
- `frontend/src/components/sim/Workbench.tsx`
- `frontend/src/components/Layout/MainLayout.tsx`
- `frontend/src/components/Layout/Header.tsx`
- `frontend/src/components/Layout/Sidebar.tsx`
- `frontend/src/store/index.ts`

### 当前结构性问题

1. **三套视觉事实源冲突**：`theme.ts`、`global.css`、`tailwind.config.ts` 各自定义不同的颜色、字体、圆角和阴影。
2. **共享层过于集中**：`Workbench.tsx` 约 289 行，混合页面容器、Hero、面板、按钮、徽章、Tab、进度条等，页面继续增长时只能依赖更多一次性 styled 组件。
3. **页面体积差异巨大**：`CircuitPage.tsx` 约 1214 行、`AssemblyPage.tsx` 约 518 行，不能用一次性全量替换方式重构；电路页应最后迁移。
4. **响应式只是“纵向堆叠”**：`MainLayout` 在 960px 以下将主体改成 column，但侧栏仍保持 280px/96px 宽、sticky 和纵向导航；Header 无移动端断点，多个 Chip 和按钮会挤压或溢出。
5. **状态不可信**：Home、Structure、Circuit、Assembly、Fault、Flight、Learning 都没有可见的查询 loading/error/empty 状态；本地回退数据会掩盖后端故障。
6. **可访问性基础不足**：侧栏折叠后没有图标语义/tooltip；导航展开按钮缺 `aria-expanded` / `aria-controls`；部分按钮只依靠视觉状态；动态内容无 `aria-live`。

## 推荐技术方案

### 1. 保留 Emotion，建立唯一 token 层

将 `themes/theme.ts` 调整为真正被消费的语义 token，而不是继续增加原始色号。建议至少包含：

- 颜色角色：`canvas`、`surface`、`surfaceSubtle`、`surfaceInverse`、`text`、`textMuted`、`textInverse`、`border`、`borderStrong`、`accent`、`accentHover`、`success`、`warning`、`danger`、`focusRing`。
- 尺寸角色：顶部栏高度、展开/折叠侧栏宽度、内容最大宽度。
- 间距：4 / 8 / 12 / 16 / 24 / 32 的有限刻度。
- 圆角：建议收敛为 4 / 8 / 12 / 16；减少当前 24～28px 大圆角的营销页感。
- 字体：继续使用系统中文字体栈，不新增在线字体资源，避免网络和中文字形回退问题。
- 阴影：只保留轻微浮层和弹层两级；主要信息分区用边框、底色和间距完成。
- 断点：移动端 `<768`、中等宽度 `768～1199`、桌面 `>=1200`。
- 动效：120～180ms，统一 easing；同时提供 `prefers-reduced-motion` 降级。

增加 Emotion `DefaultTheme` 类型声明，使 styled 回调读取 token 时有 TypeScript 校验。全局 reset、body 背景、focus-visible 和 reduced-motion 规则应由一个 `GlobalStyles` 入口消费相同 theme；不要继续在 `global.css` 和 theme 中复制色值。

本任务期间不要导入 `styles/index.css`。Tailwind 与 `cn.ts` 的删除可以在全部页面迁移完成后作为独立清理提交，避免视觉重构和依赖清理互相影响。

### 2. 只建立项目需要的两层组件

不建设通用“大而全”组件库。建议的最小组件面如下：

**基础 UI 层 `components/ui/`**

- `Button` / `IconButton`
- `StatusBadge`
- `Panel`
- `Tabs`
- `Progress`
- `Skeleton`
- `EmptyState`
- `ErrorState`

**实训工作台层 `components/workbench/`**

- `AppShell`
- `Topbar`
- `Sidebar` / `NavItem`
- `PageHeader`
- `MetricStrip`
- `TaskPanel`

原则：基础组件处理可访问性、尺寸和视觉状态；工作台组件表达“课程任务、设备状态、操作步骤”等项目语义。不要把页面专有数据结构塞进基础组件，也不要把所有组件继续集中在一个 `Workbench.tsx` 文件。

迁移时保留旧 `Workbench.tsx`，让新旧组件短期共存；每迁移一个页面就减少旧导入，最后无消费者时再删除。这样任一阶段都可以按提交回滚。

### 3. 图标策略

推荐新增 `@phosphor-icons/react`，且它是本次唯一允许新增的 UI 依赖：

- 导航模块使用语义明确的线性图标，文字标签始终保留。
- 折叠侧栏中图标按钮必须有 `aria-label` 和可见 tooltip。
- 纯装饰图标设置 `aria-hidden="true"`；状态不能只靠颜色或图标表达。
- 统一使用 18 / 20 / 24px 三种尺寸和一种默认 weight，不在页面里各自定制 SVG。

不建议引入同时附带 Button、Menu、Dialog 等组件的图标/设计系统组合，也不建议使用 emoji 作为产品图标。

### 4. 侧栏与顶部栏响应式

将 `sidebarOpen` 拆成两个含义清晰的状态：

- `sidebarCollapsed`：桌面偏好，复用现有 Zustand 持久化字段。
- `mobileNavOpen`：移动端临时状态，保留在 `MainLayout` 本地，不持久化。

建议行为：

| 宽度 | 侧栏行为 | 顶部栏行为 |
| --- | --- | --- |
| `>=1200px` | 248px 展开 / 72px 折叠，保持在布局流内；读取并写回 Zustand 偏好 | 显示页面标题、必要状态、用户菜单；移除“导航已展开”这类调试式 Chip |
| `768～1199px` | 默认 72px 图标轨道；需要时可临时展开，避免长期占用内容宽度 | 压缩副标题和次要状态 |
| `<768px` | 脱离布局流的 off-canvas drawer，宽度 `min(84vw, 320px)`，带遮罩 | 只保留菜单、当前页面标题和用户入口 |

移动端 drawer 应满足：

- 只动画 `transform` 和遮罩 `opacity`。
- 打开按钮使用 `aria-expanded` / `aria-controls`。
- 点击遮罩、按 Escape、点击导航项后关闭。
- 打开后把焦点移入导航，关闭后焦点返回菜单按钮；至少阻止背景滚动。
- 路由变化时自动关闭，避免新页面仍被抽屉遮挡。
- `prefers-reduced-motion: reduce` 时取消位移动画。

布局容器使用 `min-height: 100dvh`，避免移动浏览器地址栏导致 `100vh` 跳动。Header 和 Sidebar 的 sticky/fixed 高度、offset 从 theme 尺寸 token 读取，不再散落 `92px`、`116px` 等魔法数。

### 5. 加载、错误、空状态

项目使用 React Query v4，应使用与当前版本一致的 `isLoading`、`isFetching`、`isError`、`error` 和 `refetch`，不要套用 v5 的状态命名。

建议统一状态矩阵：

| 状态 | UI 行为 |
| --- | --- |
| 首次加载 `isLoading` | 保留 AppShell，内容区显示与页面结构相近的 Skeleton；避免整页 spinner |
| 后台刷新 `isFetching && data` | 保留现有内容，仅在 PageHeader 显示“同步中”弱提示 |
| 请求错误 `isError` | 显示简短错误说明和“重新加载”按钮，调用 `refetch`；不要展示原始堆栈 |
| 成功但数组为空 | 显示业务化 EmptyState，例如“尚无实训记录”，并给出下一步 CTA |
| 局部操作错误 | 在相关面板内显示，不要用全局页面错误覆盖用户已完成的操作 |

当前页面的本地常量应明确区分为“静态课程内容”还是“接口回退”。静态课程说明可以继续存在；接口数据不能再通过无条件 `data ?? fallback` 掩盖请求错误。如果确实需要离线演示，必须提供明确的“使用本地练习”动作或开发环境开关，而不是静默降级。

动态状态区域增加 `aria-live="polite"`；错误区域使用合适的 `role="alert"`。Skeleton 应在 reduced-motion 下关闭 shimmer。

### 6. Framer Motion 与动效边界

- Shell、drawer、hover、pressed、focus 使用 CSS 即可。
- 不做路由级大转场，不给 Circuit/Assembly 大型交互树包 `motion`。
- 如果后续局部使用 Framer，只用于离散的 mount/unmount 或小型状态反馈，并遵守 reduced-motion。
- 禁止 `transition: all`；明确列出 `transform`、`opacity`、`background-color`、`border-color`。
- 不动画 width、height、布局间距；桌面侧栏若需要折叠动画，优先使用 grid track 或即时尺寸切换配合内容淡入，移动端统一使用 transform。

## 测试策略

### 当前基线

2026-07-15 本地验证结果：

- `npm test -- --run`：4 个测试文件、7 项测试通过。
- `npm run lint`：通过。
- `npm run type-check`：通过。
- `npm run build`：通过，Vite 转换 299 个模块。

现有测试主要覆盖认证路由、登录回跳、LearningPage 和 StructurePage 的静态渲染，尚未覆盖 AppShell、响应式导航、查询错误/空状态和键盘行为。

### 本次应补的测试

1. `MainLayout` / `Sidebar`
   - 桌面折叠状态读取和写回 Zustand。
   - toggle 具有正确的 `aria-expanded`。
   - 当前路由有 `aria-current="page"`。
   - 移动抽屉可由按钮打开，可由 Escape、遮罩、导航点击关闭。
2. 异步状态组件
   - Skeleton、ErrorState、EmptyState 三种分支。
   - 重试按钮确实调用 `refetch`。
3. 页面查询状态
   - 至少为 Home/Learning 增加成功、错误、空数据用例。
   - 测试 QueryClient 统一配置 `retry: false`，避免错误测试等待重试。
4. 关键交互
   - Tabs/按钮通过可访问名称查找，不用 class 或快照绑定视觉实现。
   - 登录与 ProtectedRoute 现有行为必须保持。

不建议本任务新增 Playwright 或完整视觉回归基础设施。实现阶段至少人工检查 1440×900、1024×768、390×844 三档视口，检查侧栏、Header、内容横向溢出、焦点可见性和 reduced-motion。后续若产品进入稳定迭代，再单独建设端到端截图测试。

最终质量门保持：

```bash
cd frontend
npm test -- --run
npm run lint
npm run type-check
npm run build
```

## 分阶段实施与回滚

建议按可独立回滚的提交边界推进：

1. **Token 与基础组件**：建立 typed theme、GlobalStyles、Button/Panel/状态组件；旧页面仍可运行。
2. **AppShell**：改造 Header、Sidebar、Zustand 状态和移动抽屉；路由/API 不变。
3. **入口页面**：迁移 Home、Login、Learning，优先校准信息架构和异步状态。
4. **训练页面**：Structure、Fault、Flight、Assembly 逐页迁移，每页完成后单独验证。
5. **高风险页面**：Circuit 最后迁移，只改外围工作台和视觉层，避免同时改 React Flow 连线逻辑。
6. **清理**：确认无消费者后删除旧 `Workbench.tsx`；Tailwind、`cn.ts`、未使用 theme/dark state 的处理另做独立清理判断。

回滚原则：

- 不改路由路径、认证流程、API 契约和 query key。
- 新旧组件在迁移期共存，不进行全仓一次性重命名或机械替换。
- 每个阶段独立提交，出现问题优先 revert 当前阶段，而不是回滚整个 UI 任务。
- Circuit/Assembly 的业务状态和拖拽/连线逻辑保持原样，UI 重构只包裹现有行为。
- 新图标依赖若导致安装或构建问题，可以单独回滚到集中式本地 SVG，不影响 token、Shell 和页面布局。

## 明确不建议的做法

- 不同时使用 Emotion 和 Tailwind 编写新页面。
- 不引入 MUI、Ant Design、Chakra、默认 shadcn/ui 等完整设计系统。
- 不在本任务实现全局暗色模式；当前 `darkTheme` 和 store theme 状态均未真正接线，容易扩大范围。
- 不使用 Framer Motion 包装每个卡片或路由。
- 不用本地 mock 数据静默吞掉 API 错误。
- 不一次性重写 1214 行的 CircuitPage 或改变其连线模型。

