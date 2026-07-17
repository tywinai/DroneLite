# 统一实训页头技术设计

## Architecture

- 在 `frontend/src/components/workbench/index.tsx` 新增 `TrainingHeader`，作为五个实训模块共享的紧凑课程工具栏。
- 在应用壳层提供训练页头 Portal 上下文和顶栏插槽；`TrainingHeader` 在壳层内渲染时注入插槽，独立页面测试中仍可原位渲染。
- 保留现有 `PageHeader`，避免任务总览、登录页和学习中心被训练工作台的信息密度要求影响。
- `TrainingHeader` 接收 `eyebrow`、`title`、`meta`、`status`、`actions` 和可选 `progress`；进度对象包含 `label`、`value` 与 `detail`。
- 页面仍拥有训练状态与计算逻辑，共享组件只负责布局、语义和进度显示，不持有业务状态。

## Page Migrations

- Structure: 用共享页头替换页面局部课程页头样式，保留模式切换和 `CourseStageNav`。
- Circuit: 用共享页头承载总进度；将当前系统标题、指令、阶段状态、检查按钮和目标合并为紧凑上下文工具条。
- Assembly: 用共享页头承载工序进度与重置命令，删除重复的 `MetricsPanel`。
- Fault: 用共享页头承载已测数量与进度，工作区直接跟随页头。
- Flight: 用共享页头承载训练进度与输入来源，`StageOverview` 仅保留阶段轨道。

## Responsive Contract

- 桌面训练路由使用固定约 112px 的合并顶栏；侧栏粘性偏移和可用高度同步该值。普通路由继续使用 64px 顶栏。
- 移动训练路由的顶栏分为导航账号行与课程内容行，高度随标题和操作自适应，并取消粘性，避免滚动时遮挡主要工作区。
- 桌面页头采用内容区与操作区两列，进度摘要横跨全宽；移动端变为单列，操作按钮可等分宽度。
- 页头标题固定为工作台层级字号，不使用营销式大标题；元信息允许换行但不得遮挡状态或操作。
- 阶段轨道内部可以横向滚动，页面主体宽度不得超过视口。

## Compatibility And Rollback

- 不改课程 API、数据模型、阶段门禁、训练状态或持久化行为。
- `PageHeader` 保持原签名，非实训页面无需迁移。
- Portal 未提供时 `TrainingHeader` 原位渲染，保证组件测试和潜在独立使用不依赖应用壳层。
- 如单个页面迁移产生回归，可只恢复该页面的 `PageHeader` 调用，不影响共享训练逻辑。

## Verification

- 页面单元测试断言标题、进度语义、状态、模式和关键命令。
- 运行前端 Lint、类型检查、生产构建和全量测试。
- 浏览器检查五个模块的 1440x1000 与 390x844 视口，记录工作区起始位置、页面宽度、控制台错误和截图。
