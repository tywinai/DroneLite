# 电路连接双视图与数字孪生模式技术设计

## 设计目标

在 `CircuitTraining` 的单一业务状态之上建立两个可互换的表现层：现有 `WiringNode`/点阵画布继续作为拓扑视图；新增 `TwinWiringNode`、机架视口层和状态仪表作为数字孪生视图。两种模式只改变 React Flow 节点类型、背景和状态表达，不改变连接规则与训练状态机。

## 修改边界

- 主要修改 `frontend/src/pages/CircuitPage.tsx` 和 `frontend/src/test/components/CircuitPage.test.tsx`。
- 如 JSX 和样式体积继续膨胀，可将纯表现组件抽到 `frontend/src/components/circuit/CircuitDigitalTwin.tsx`；不得把页面业务状态迁入表现组件。
- 不修改 `components/circuit/model.ts`、后端课程内容或 API。
- 不触碰 Fault、README 与启动脚本并行工作。

## 表现模式契约

```ts
type CircuitPresentationMode = 'topology' | 'digital-twin';
```

- `presentationMode` 是页面本地表现状态，默认 `topology`。
- `connectedRuleIds`、`checkedChecklistIds`、`mode`、`activeGroupIndex`、`feedback` 和覆盖层状态不随表现模式切换。
- `ReactFlow` 的 key 包含 `activeView.id` 与 `presentationMode`，保证切换后重新 fit，但不得重置训练状态。
- 拓扑模式继续使用 `WiringNode`；仿真模式使用 `TwinWiringNode`。两者消费同一个 `WiringNodeData`。

## 共享节点数据

扩展 `WiringNodeData` 的表现派生字段：

```ts
interface WiringNodeData {
  component: CircuitComponent;
  ports: CircuitPort[];
  activeSourcePortId: string | null;
  validTargetIds: ReadonlySet<string>;
  usedPortIds: ReadonlySet<string>;
  focusPortIds: ReadonlySet<string> | null;
  connectedPortCount: number;
  energized: boolean;
}
```

- `connectedPortCount` 只从 `usedPortIds` 与当前部件端口派生。
- `energized` 仅在课程完成且最终电池连接成立时为真，不伪造电气计算。
- 两个节点渲染器复用端口 active/target/used/dim 判断和 Handle id。

## React Flow 结构

### 拓扑视图

- 保留现有 `WiringNode`、`CircuitEdge`、Dots `Background`、节点拖动和布局恢复。
- 视觉样式不因仿真模式增加而重写。

### 数字孪生视图

- `buildStageNodes` 根据 `presentationMode` 输出 `twinWiringNode`。
- wiring 阶段额外插入 `twinFrame` 背景节点。背景节点尺寸接近现有设备总边界，因此不会显著改变 `fitView`；其 `pointerEvents` 为 none、不可拖动、不可连接、z-index 低于线束和设备。
- `TwinFrameNode` 用 CSS/SVG 表现 X 型承力臂、中心板、电机端点和防静电工位标识，并随 React Flow viewport 一起缩放和平移。
- final-inspection 不插入完整机架，只使用仿真工位背景承载电池与 PDB，避免用虚构部件扩展课程。

## 物理化节点

- `TwinWiringNode` 根据现有 `deviceKind` 选择设备面板：
  - PDB/电源模块：PCB、铜焊盘、走线和安装孔；
  - ESC：热缩外壳、散热筋、电容与三类线束出口；
  - 飞控：Pixhawk 风格硬壳、机头箭头、JST-GH 插座排和状态灯；
  - GPS：圆角/圆盘天线罩与线缆尾端；
  - 接收机：双天线和信号指示灯；
  - 电池：热缩包、电芯分缝和 XT60 主电引线。
- 设备短名称和丝印常驻；较长位置说明降级为小字或 `title`。
- 端口仍渲染 `Handle`，同时用 connector housing 包裹，使拖拽连接和视觉插接保持同一目标。
- 全机概览压缩端口行高、连接器外壳和状态条，并移除无教学价值的装饰铭牌；机架边界保持不变，让释放出的空间成为设备间维护间隙，而不是再次放大节点填满画布。

## 工位状态与线束反馈

- 新增仿真状态 HUD，派生四种状态：`隔离检查`、`断电布线`、`上电前检查`、`系统已通电`。
- 节点同时显示文字状态：未接、已接 N/M、待上电或运行。
- `CircuitEdge` 从 data 读取 `presentationMode` 与 `energized`：拓扑模式维持当前样式；仿真模式增加编织/绝缘外皮层次，已通电时显示轻微高光流动和发光，不显示虚构数值。
- 所有运行动画在 `prefers-reduced-motion: reduce` 下停止。

## 视图切换与可访问性

- `TrainingHeader.actions` 或场景顶部安全区放置一个文字分段控件，`role="group"`、稳定 `aria-label`，两个按钮使用 `aria-pressed`。
- 切换后向辅助技术暴露当前工作台名称；Canvas 的 `aria-label` 包含表现模式。
- 非指针端口选择抽屉继续调用同一个 `attemptConnection`，不因视觉模式隐藏。
- 颜色状态始终配合文字、图形或 LED 标签，不只依赖颜色。

## 响应式

- 桌面端机架层完整显示；移动端仍由 React Flow fit 缩放，节点细节可通过缩放查看。
- 视图或阶段切换时，React Flow 首次挂载必须直接收到与新 `presentationMode` 匹配的节点集合，避免先按旧节点边界执行 `fitView` 后再替换节点造成底部设备裁切。
- 飞控、PDB 和其他设备按端口密度使用不同宽度；默认全机布局以节点外框不重叠、端口列不拥挤和线束有明确出线区为约束，不以统一尺寸为目标。
- 视图切换在移动端保持至少 44px 触控高度并允许头部换行。
- HUD 与右上工具坞保留安全间距；390px 宽度下不新增固定宽度侧栏。
- 桌面工位状态放入右上控制安全区，避免占用 PDB 下方的设备空间；移动端回到底部安全区，不遮挡模式切换与工具坞。

## 风险与回滚

- 风险：背景节点参与 fitView 导致设备缩小。控制其边界与现有节点总边界一致，并通过浏览器实测调整。
- 风险：节点类型切换导致布局状态重置。只允许表现布局复位，训练业务状态不得清空。
- 风险：CSS 细节增加 DOM 数量。保持节点静态、无逐帧 React 状态，只对已通电边缘使用 CSS 动画。
- 回滚可只移除 `presentationMode`、`TwinFrameNode`、`TwinWiringNode` 和相关样式，不影响原工作台。
