# 实施计划

## 1. 基础视觉与状态组件

- 安装并验证 `@phosphor-icons/react`。
- 重构 `themes/theme.ts` 为 typed semantic tokens，增加 Emotion `DefaultTheme` 声明。
- 收敛 `global.css`，加入 focus-visible、reduced-motion 和基础页面背景。
- 新建 Button、IconButton、Panel、StatusBadge、Progress、Skeleton、EmptyState、ErrorState、Stack、Inline、Metric。
- 为基础组件补可访问性和状态测试。

验证：`npm run lint && npm run type-check && npm test -- --run`

## 2. 响应式 AppShell

- 重构 MainLayout、Header、Sidebar 和 navigation metadata。
- 桌面侧栏接入 Zustand `sidebarCollapsed`；移动端使用独立 drawer 状态。
- 将五个实训模块与“学习记录”分组，替换数字伪图标。
- 加入 skip link、nav landmark、抽屉 Escape/遮罩关闭、aria 属性和 route title。
- 更新布局与导航测试。

验证：桌面 1440x900、1024x768，平板 768x1024，手机 390x844；无 Header 溢出或 in-flow 手机侧栏。

## 3. 首页、登录与学习记录

- Home 改为学生任务总览：推荐继续训练、五模块状态、最近学习记录与安全提醒。
- Login 改为单一登录任务，移除 token/数据库实现文案，完善 required/autocomplete/alert/busy 语义。
- Learning 分离出实训模块计数，补 loading/error/empty/retry 和重练入口，删除静默假成绩 fallback。
- 更新页面测试，错误用例禁用 Query retry。

## 4. 共享训练页骨架

- 新建 PageHeader、WorkspaceLayout、FeedbackBanner、QueryState。
- 用紧凑 PageHeader 替换所有模块的 Hero。
- 统一目标、完成标准、工作区、属性/工具和反馈区位置。
- 删除所有“UI 重构”“占位”“后续接入”“基于某库”等开发文案。

## 5. 低风险模块迁移

- Structure：修正电机编号/前向、选中部件映射、tabs 语义和查询状态。
- Fault：改为症状 -> 测量 -> 推理 -> 提交反馈，提示逐步揭示。
- Flight：加入起飞前检查、状态约束、低电量反馈与一致遥测。
- 每页迁移后更新对应测试并运行质量命令。

## 6. 交互型模块迁移

- Assembly：保留 dnd-kit 逻辑，增加 KeyboardSensor 和非拖拽安装路径；移动端材料托盘可达；重置确认。
- Circuit：最后迁移，只重构壳层、文案、响应式尺寸、目标大小、规则/问题列表、查询状态和 reduced-motion；不重写连接模型。
- 验证鼠标、键盘和触摸场景，避免画布滚动陷阱。

## 7. 清理与最终验证

- 删除无消费者的旧 Workbench 导出和重复 inline styled pattern。
- 判断并清理未接入的 Tailwind 样式入口与无用 helper，避免双设计系统。
- 全文搜索并移除开发视角文案：`UI 重构|新版工作台|占位|后续接|dnd-kit|这一版|当前版本`。
- 检查按钮对比度、focus、触摸目标、空/错/加载态和 reduced-motion。
- 运行：

```bash
cd frontend
npm run lint
npm run type-check
npm run build
npm test -- --run
```

- 人工检查 `390x844`、`768x1024`、`1024x768`、`1440x900`。

## Rollback Points

- Token/UI primitives、AppShell、入口页面、低风险模块、交互模块分别作为独立提交边界。
- Circuit 与 Assembly 不和基础组件放在同一提交。
- 出现回归时优先 revert 当前阶段提交；不修改路由、认证和后端 API。

## 完成记录（2026-07-15）

- 已完成语义化主题、基础状态组件、全局工作台壳层和响应式导航。
- 已完成首页、登录、学习记录及五个实训模块改造。
- Assembly 提供拖拽、键盘传感器和点选安装路径；Circuit 提供拖线与选择端口辅助路径。
- 已修复移动抽屉焦点、平板紧凑导航、首页壳层和五模块统计口径。
- 最终验证：`lint`、`type-check`、`build` 通过；11 个测试文件、26 项测试通过。
- 浏览器自动化因受限环境无法监听本地端口或启动系统 Chrome，已由路由/响应式组件测试和生产构建覆盖；仍建议在可运行环境做一次 390/768/1024/1440 四档视觉走查。
