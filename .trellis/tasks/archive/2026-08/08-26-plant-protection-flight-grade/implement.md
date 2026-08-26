# 植保作业 Flight 级工作台 — 实施计划

> 执行前提：本计划完成并经用户审阅后，才运行 `python3 ./.trellis/scripts/task.py start 08-26-plant-protection-flight-grade` 进入开发阶段。

## 0. 文件与职责清单

### 新增

- `frontend/src/components/scenarios/crop/CropWorkbench.tsx`：工作台容器、场景层、dock、抽屉/覆盖层布局。
- `frontend/src/components/scenarios/crop/CropTopMonitor.tsx`：顶部任务监视器、阶段进度、唯一主动作。
- `frontend/src/components/scenarios/crop/CropControlDeck.tsx`：自动/手动作业控制、暂停/喷洒/结束、虚拟操纵。
- `frontend/src/components/scenarios/crop/CropWorkbenchOverlay.tsx`：SOP 抽屉、数据抽屉、briefing/preflight/summary 覆盖层。

### 修改

- `frontend/src/pages/CropProtectionPage.tsx`：从双栏页面改为工作台状态编排。
- `frontend/src/components/scenarios/crop/CropHud.tsx`：改为工作台 HUD surface，按桌面/移动端优先级组织指标。
- `frontend/src/components/scenarios/crop/CropScene3D.tsx`：增加三种植保相机、航线/安全圈/热力图图层开关，并保持 fallback。
- `frontend/src/components/scenarios/crop/CropMinimap.tsx`：补充图例、视图选项和状态说明。
- `frontend/src/components/scenarios/crop/RouteOverlay.tsx`、`CropField.tsx`、`CropDroneModel.tsx`、`SprayVisual.tsx`：只做视觉层级和 props 增强，不改变业务计算。
- `frontend/src/pages/CropProtectionPage.test.tsx` 及必要组件测试：覆盖新布局和操作流程。

## 1. 实施步骤

### 阶段 A：工作台骨架与页面状态

1. 在页面建立 `drawerView`, `overlayView`, `cameraMode`, `viewOptions`、日志和触发按钮 ref。
2. 建立 `CropWorkbench` 全屏容器，移除固定 `390px` 右栏和场景下方常驻控制面板。
3. 把当前 `CropScene3D` 放到背景层，保证 Canvas 只由仿真状态/场景 props 驱动。
4. 实现 drawer/overlay 互斥、Escape 关闭、body scroll lock、关闭焦点恢复。
5. 将 briefing 初始打开、参数确认后进入 preflight、summary 进入后自动打开一次。

### 阶段 B：顶部监视器与 HUD

1. 新建 `CropTopMonitor`，建立植保 phase -> 文案/主动作映射。
2. 将阶段、模式、喷洒、覆盖率、余药、电量、当前航带等放进顶部遥测条。
3. 使用桌面/移动端渐进裁剪，390px 只保留不可缺失指标与主动作。
4. 将返航原因、加药倒计时和暂停说明作为醒目但不遮挡场景的状态提示。

### 阶段 C：单一主动作与控制甲板

1. 新建 `CropControlDeck`，让 working 自动模式只突出暂停/继续和返航结束动作。
2. working 手动模式才显示 `ScenarioVirtualControls` 与喷洒按钮；按钮状态从 `CropState` 派生。
3. takeoff/returning/refilling/landing 只显示自动状态反馈，避免伪造不存在的 engine API。
4. 保持 Space/Esc 与鼠标按钮等价；输入 hook 对表单控件焦点不抢键。
5. 记录用户动作与 phase 变化日志，最多保留 8 条并去重自动事件。

### 阶段 D：SOP/数据抽屉与覆盖层

1. 实现 SOP 阶段列表、当前阶段阻塞原因、返航目的、断点航带和加药倒计时。
2. 实现作业数据抽屉：参数、质量指标、加药次数、实时作业数据、最近操作日志。
3. 将 `BriefingPanel`, `PreflightPanel`, `SummaryPanel` 作为覆盖层内容复用，移除右栏重复渲染。
4. 数据抽屉内复用 `CropMinimap` 作为二维态势视图，并提供图例。
5. 增加关闭、Esc、焦点循环和移动端全宽/贴底样式。

### 阶段 E：相机、场景与模型精细化

1. `CropScene3D` 增加 `follow`, `overview`, `home` camera rig；切换只改变目标和镜头位置，不重建 Canvas。
2. 为 route、safety、heatmap 增加独立表现开关；保持默认可读，关闭后不影响 engine。
3. 增强作物行、田埂、道路、边界警戒带、障碍安全圈、起降/加药点视觉层次和标识。
4. 增强植保无人机旋翼、喷杆/双喷头、药箱液位、喷雾透明度和状态表现；不改模型尺寸对应的数值尺度。
5. 确保三维失败 fallback 仍能读取状态并操作；不要在 Canvas 内放业务按钮。

### 阶段 F：测试与验收

1. 更新页面测试 mock 以覆盖新增工作台组件，确保 briefing、preflight、working、paused、summary 流程可操作。
2. 新增/补齐 `CropTopMonitor`, `CropWorkbenchOverlay`, `CropScene3D` 组件测试；优先使用 role/name 和稳定 test id。
3. 运行植保内核相关测试：engine、metrics、deposition、route、autopilot、state。
4. 运行前端 lint、type-check、build、相关测试和全量测试。
5. 进行桌面和 390px 人工检查：场景占比、HUD 可读性、抽屉焦点、键盘等价操作、无横向溢出、WebGL fallback。

## 2. 验证命令

在 `frontend` 目录执行（以仓库实际 scripts 为准）：

```bash
npm run lint
npm run type-check
npm run build
npx vitest run src/pages/CropProtectionPage.test.tsx src/components/scenarios/crop
npx vitest run
```

如项目没有 `type-check` script，使用：

```bash
npx tsc --noEmit
```

## 3. 实施约束

- 所有提交信息使用中文。
- 只提交植保工作台相关前端文件与本任务 artifacts；不得混入 README、后端环境、Vitest 配置和 Docker PostgreSQL 端口修改。
- 不把业务状态机逻辑放进场景组件或工作台样式组件。
- 不因视觉修改改动历史植保数值决策：航线间距亩用量、20% 默认重叠率、0.73/1.16/1.60 L/min、0.8 L 药箱、0.9 达标阈值、1.3 重喷阈值。
- 如发现现有 engine API 无法表达某个主动作，优先用状态反馈/打开对应面板，不擅自添加新的业务状态。
