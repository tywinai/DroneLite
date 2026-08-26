# 植保作业 Flight 级工作台 — 技术设计

> 对应 `prd.md`。本设计只借鉴 Flight 的场景优先布局、信息层级、抽屉与覆盖层交互；植保状态机、剂量模型、返航加药和断点续喷规则仍以 `frontend/src/components/scenarios/crop/` 为唯一业务事实来源。

## 1. 设计目标与边界

### 1.1 目标

- 将 `CropProtectionPage` 从普通双栏页面改为占满可用视口的植保作业工作台。
- 让学生始终看到田块、航线、喷幅、障碍安全圈、起降/加药点与无人机位置，同时能读出当前 SOP 阶段和关键作业指标。
- 将“当前阶段要做什么”收敛为一个主动作，避免自动、手动、喷洒、暂停、结束等按钮并列争夺注意力。
- 让 briefing、preflight、summary 以可关闭覆盖层呈现；打开 SOP 或数据抽屉时不销毁三维 Canvas。
- 保证 WebGL 失败、移动端 390px、键盘/虚拟控件和现有页面测试均有可验证路径。

### 1.2 非目标

- 不重写 `CropEngine`、`metrics`、`deposition`、`route`、`autopilot` 的数值规则。
- 不把 Flight 的评分、悬停稳定、偏航目标或飞行训练阶段移植到植保。
- 不增加后端、assignment/training session、学习档案或持久化操作记录。
- 不抽取会影响足球场景行为的共享业务逻辑。

## 2. 工作台结构

页面结构采用 Flight 的 `Page -> Workbench -> Scene + overlays` 模式：

```text
CropProtectionPage
└── CropWorkbench（占满训练页可用高度）
    ├── CropScene3D（全屏背景，Canvas 不因抽屉重建）
    ├── TopMonitor（任务/阶段/单一主动作/进度）
    ├── TelemetryStrip（覆盖、余药、电量、高度、地速、航带）
    ├── SceneDock
    │   ├── camera: follow / overview / home
    │   ├── route / heatmap / safety overlay toggles
    │   └── minimap drawer trigger
    ├── BottomControlDeck
    │   ├── 主动作
    │   ├── 自动/手动模式
    │   ├── 暂停/恢复与返航结束
    │   └── working + manual 时的虚拟操纵/喷洒
    └── Overlay / Drawer
        ├── briefing
        ├── preflight
        ├── summary
        ├── sop drawer
        └── records drawer
```

### 2.1 页面尺寸

- 页面外层使用 `height: calc(100dvh - trainingTopbar - vertical spacing)`，桌面最小高度保持训练可用性；移动端使用不小于 620px 的工作台高度。
- `CropWorkbench` `position: relative; overflow: hidden; min-width: 0; border-radius`，Canvas 使用 `width/height: 100%` 填充。
- 不再给场景设置 390px 固定右栏；SOP/数据内容以绝对定位抽屉或全屏覆盖层显示。
- 任何 dock、toast、主动作按钮都必须使用 `max-width: calc(100% - 24px)` 或网格约束，禁止把宽度撑出工作台。

## 3. 表现状态与交互状态

页面层维护以下表现状态，业务状态仍由 `useCropSimulation` 提供：

```ts
type CropDrawerView = 'sop' | 'records' | null;
type CropOverlayView = 'briefing' | 'preflight' | 'summary' | null;
type CropCameraMode = 'follow' | 'overview' | 'home';

type CropViewOptions = {
  showRoute: boolean;
  showHeatmap: boolean;
  showSafety: boolean;
};
```

- 初始状态：`drawerView = null`；`cameraMode = 'follow'`；航线、剂量热力图、安全圈默认开启。
- `briefing` 初始自动打开；`preflight` 在参数确认后自动打开；`summary` 在进入总结后自动打开一次，用户关闭后可从顶部重新打开。
- `sop` 与 `records` 互斥；打开一个即关闭另一个；overlay 与 drawer 互斥。
- 保留 `lastTriggerRef`，关闭抽屉/覆盖层后恢复触发按钮焦点；打开期间锁定 `document.body` 滚动并实现 Escape 关闭、Tab 焦点循环。
- Canvas 节点只接收 `state`、`doseGrid`、`route`、视图选项和相机模式，不因为 drawer 或 overlay 状态重新创建；相机模式通过 props 改变 camera rig 目标。

### 3.1 操作日志

页面维护最多 8 条的内存态日志，记录以下用户可理解事件：

- 进入/确认参数规划、完成起飞前检查；
- 自动/手动作业切换、喷洒开启/关闭、暂停/恢复；
- 手动结束并返航、低药量返航、低电量返航、进入加药/断点续喷、降落和总结。

日志是表现层数据，不修改 `CropState` 和 `CropEngine`。仿真自动事件需要用当前 phase/`returnPurpose`/`refillSecondsRemaining` 的变化做去重检测，不能在每一帧追加。

## 4. 植保专用信息架构

### 4.1 顶部任务监视器

`TopMonitor` 常驻于场景上方，包含：

- 左侧：任务名“植保标准作业”、阶段 badge、暂停/异常状态；
- 中部：当前阶段说明和主动作；
- 底部细进度：`summary.coverageRatio` 或航带进度的可读百分比；
- 右侧入口：SOP、作业数据、退出场景。

桌面显示阶段长文案；390px 显示短文案。主动作只渲染当前合法业务动作：

| `CropState.phase` | 主动作/状态 |
|---|---|
| `briefing` | 打开任务参数并“确认参数，进入检查” |
| `preflight` | “继续起飞前检查”，检查未完成时明确阻塞项 |
| `takeoff` | “自动爬升中”，禁用并显示高度进度 |
| `working` 未暂停 | “暂停作业”（自动模式）或“暂停作业 + 喷洒控制”（手动模式） |
| `working` 已暂停 | “继续作业” |
| `returning` | 根据 `returnPurpose` 显示“返航加药中”或“返航降落中” |
| `refilling` | “正在加药”，倒计时结束前禁用；完成后显示“恢复断点续喷” |
| `landing` | “自动降落中” |
| `summary` | “查看作业总结” |

`returning`、`takeoff`、`landing`、`refilling` 的按钮是状态反馈，不伪造不存在的 engine action。当前 engine 会自动推进这些阶段，页面只提供对应抽屉/总结入口。

### 4.2 HUD 字段

`CropHud` 改为透明/深色 HUD surface，桌面显示 6–8 个优先指标，移动端保留：

1. 阶段、自动/手动、喷洒开关；
2. 达标覆盖率；
3. 余药百分比/升数；
4. 电量；
5. 高度与地速；
6. 当前航带/总航带。

作业面积、实时亩用量、剂量质量、返航原因放入次级数据区域或 records 抽屉；桌面可以额外显示，移动端不强行挤压主场景。

## 5. 抽屉与覆盖层

### 5.1 SOP 抽屉

- 显示九段流程列表：briefing、preflight、takeoff、working、returning、refilling、landing、summary。
- 当前阶段高亮，已完成阶段显示勾选；对 `returning/refilling` 显示返航原因、断点航带和剩余加药时间。
- `preflight` 抽屉提供“继续检查”入口；`briefing` 提供“打开参数规划”入口；不复制一套独立状态。

### 5.2 作业数据抽屉

- 显示当前参数、航线间距/喷幅/流量、理论与实时亩用量、覆盖/漏喷/重喷、剂量 CV、总泵出药量、作业面积、加药次数。
- 显示最近 8 条操作日志和降级状态说明。
- 使用 `CropMinimap` 展示二维态势图，图例明确：已完成航线、当前航段、未作业区域、障碍安全圈、起降/加药点、剂量热力图。

### 5.3 覆盖层

- `BriefingPanel`、`PreflightPanel`、`SummaryPanel` 复用现有表单和指标组件，只改变容器位置/尺寸和打开入口；不要在页面中同时渲染右侧常驻副本。
- 覆盖层打开时锁定滚动，关闭后焦点回到触发控件；点击遮罩关闭只适用于 briefing/preflight/records，不能让误触丢失已填写参数，故 briefing 有未提交草稿时关闭需保留草稿并可再次打开。
- summary 只在 `phase === 'summary'` 时打开；关闭后仍可通过顶部“作业总结”入口查看。

## 6. 场景、相机与模型增强

### 6.1 相机模式

`CropScene3D` 增加 `cameraMode`：

- `follow` 作业跟随：当前默认逻辑，斜俯视跟随无人机，适合 working；
- `overview` 全田俯视：固定在田块中心上方，完整显示航线、喷幅、热力图、安全圈；
- `home` 起降点观察：固定观察起降/加药点及返航路径，适合 returning/refilling/landing。

相机切换只改变 `CameraRig` 的目标和 lerp，不卸载 Canvas。固定视角仍保留无人机和航线可见性。

### 6.2 场景表现

- `CropField` 保持真实 10×8 地块、作物行、田埂/道路、障碍和边界警戒带；增强材质层次、边界线、起降/加药点标识和作物行方向。
- `RouteOverlay` 增加开关能力；保留已完成/当前/未完成三种颜色和障碍安全圈，安全圈可单独关闭但在 preflight/working 默认显示。
- `SprayVisual` 使用当前喷幅和流量表现双喷头扇形喷雾；不改变沉积计算。
- `CropDroneModel` 保持中心机身、四臂/电机/旋翼、药箱液位、横向喷杆、双喷头、脚架；旋翼动画、药箱液位和喷洒状态随 `CropState` 变化。
- WebGL 错误边界回退到 `CropMinimap`，所有操作仍由 HTML 控件承载。

## 7. 操作甲板

`BottomControlDeck` 是唯一主要操作区：

- 自动模式：显示当前航线模式、暂停/继续和“手动结束并返航降落”；不显示高强调摇杆。
- 手动模式：显示自动/手动切换、虚拟摇杆、转向按钮、喷洒按钮、暂停/继续和手动结束；disabled 状态与 `phase`, `paused` 同源。
- 键盘映射保持现有 `useScenarioInput`：WASD 移动，Q/E 转向，Space 喷洒，Esc 暂停；当焦点在 select/input/textarea 时不抢占输入。
- 主按钮文本根据 phase 和 pause 状态变化，按钮旁明确提示返航/断点续喷是自动状态机动作。

## 8. 组件边界与建议文件

优先在植保目录新增/拆分表现组件，避免把工作台 JSX 继续堆在页面：

| 文件 | 职责 |
|---|---|
| `CropProtectionPage.tsx` | 页面状态编排、仿真动作适配、日志与抽屉/覆盖层生命周期 |
| `CropWorkbench.tsx` | 全屏工作台布局和 overlay/dock 容器 |
| `CropTopMonitor.tsx` | 阶段、任务、主动作和进度 |
| `CropControlDeck.tsx` | 自动/手动模式、暂停/喷洒/返航和虚拟控件 |
| `CropWorkbenchOverlay.tsx` | SOP/data drawer 与 briefing/preflight/summary overlay |
| `CropHud.tsx` | 植保遥测卡片，保持与仿真纯数据耦合 |
| `CropScene3D.tsx` | 相机模式、图层 props、WebGL 降级 |
| `CropMinimap.tsx` | 二维态势图与图例 |

若现有组件尺寸/props 足够，优先复用而非复制。新增组件仅承载布局和表现状态，不承载发动机规则。

## 9. 测试设计

### 9.1 页面测试

扩展 `CropProtectionPage.test.tsx` 覆盖：

- 默认 briefing overlay、确认参数后 preflight overlay；
- SOP/data 抽屉互斥，打开/关闭和 Escape；
- 三个相机按钮及图层开关；
- 单一主动作按 phase/pause/mode 变化；
- 自动模式不强调摇杆，手动模式启用等价控件；
- 日志去重、summary 自动打开、重置后清空表现状态；
- 390px 宽度下关键按钮和 HUD 文案存在。

### 9.2 组件测试

- `CropTopMonitor` 的阶段/主动作表；
- `CropWorkbenchOverlay` 的焦点恢复和 Tab 循环（至少 Escape 关闭）；
- `CropScene3D` props 传递与 WebGL fallback 保持现有覆盖；
- `CropHud` 响应式字段不改变数值格式。

### 9.3 回归

- 运行植保 engine/metrics/deposition/route/autopilot 测试；
- 前端 lint、type-check、build、相关页面测试和全量测试；
- 人工验证桌面宽度与 390px 移动宽度，重点检查不横向溢出、抽屉焦点、WebGL 降级和 Canvas 不闪烁。

## 10. 兼容、回滚与风险

- 首选新增表现组件和 props，仿真 hook API 保持兼容，降低页面测试 mock 破坏风险。
- 如抽屉/覆盖层引入焦点管理问题，可先关闭焦点循环但必须保留 Escape、滚动恢复和可访问关闭按钮；不可退回双栏布局。
- 如相机模式在低端设备性能不足，保留 follow/overview 两个最小视角并关闭额外阴影/动画；不删除二维态势图。
- 不修改无关的 PostgreSQL 端口修复文件。
