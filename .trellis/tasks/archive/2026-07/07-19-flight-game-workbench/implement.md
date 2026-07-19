# 飞行仿真游戏化主工作台实施计划

## 实施步骤

- [x] 1. 将 `FlightPage` 的阶段轨道、双栏和下方卡片布局替换为剩余视口高度的单一 `FlightWorkbench`。
- [x] 2. 建立当前任务 HUD、关键遥测 HUD、相机坞、工具坞和阶段主动作，移除重复的大型标题/按钮行。
- [x] 3. 为 `VirtualFlightControls` 增加 HUD 表现变体，将双摇杆常驻画布左右下角/移动端底部控制甲板，并保留全部输入语义。
- [x] 4. 增加起飞前检查弹框，将四项检查迁移进去，并保留 `preflightReady`、操纵回中、电池阈值和解锁阻断。
- [x] 5. 增加 `mission`、`records` 工具抽屉，迁移阶段详情，并将非重复的姿态/电机输出、指标和日志合并到数据抽屉。
- [x] 6. 增加完成结果弹框与覆盖层焦点管理，将低电量反馈改为场景内即时 `aria-live` 覆盖。
- [x] 7. 将重置改为紧凑图标入口并增加进度确认；保持解锁、起飞、请求降落和保护降落调用现有状态更新路径。
- [x] 8. 修改 `FlightScene3D`/`FlightSceneFallback` 填满父工作台，保证真实 Canvas 与回退视图均不设置固定上限。
- [x] 9. 更新 `FlightPage.test.tsx` 与 `VirtualFlightControls.test.tsx`，覆盖默认安全弹框、常驻摇杆、阶段主动作、相机/抽屉可访问性、焦点归还、重置、低电量和错误重试。
- [x] 10. 运行格式、定向测试、全量 lint/类型/测试/构建，并在桌面与 390×844 浏览器视口检查 Canvas/回退尺寸、摇杆可达性、页面溢出和移动抽屉。

## 验证命令

```bash
cd frontend
npx vitest run src/test/components/FlightPage.test.tsx src/components/flight/VirtualFlightControls.test.tsx src/components/flight/useFlightInput.test.tsx src/components/flight/simulation.test.ts
npm run type-check
npm run lint
npm test -- --run
npm run build
```

## 人工验收

- 桌面端 `/flight` 的飞行场占满主内容区，不再有 380px 常驻侧栏和场景下方文档流。
- 双摇杆始终可见，解锁后可直接触控；键盘与 Gamepad 输入仍同步反馈到同一旋钮位置。
- 当前任务、关键遥测、相机和阶段主动作无需打开抽屉即可使用。
- 起飞前检查、完整遥测、电机输出、阶段详情、训练指标和日志均可通过弹框/抽屉访问，关闭后仿真不中断。
- 390×844 下无横向溢出，双摇杆和请求降落保持触达，底部抽屉不破坏控制安全区。

## 风险与回滚点

- 不修改固定步长循环、动力学函数、输入轴映射和训练阶段推进函数；发现行为回归时优先回滚页面布局和表现变体。
- `VirtualFlightControls` HUD 变体只能改变样式，不能复制 pointer 状态或新增轴状态。
- 场景与工作台必须使用 `min-width: 0` 和非零高度；浏览器检查真实 Canvas，而不仅是测试 mock。
- 不执行全局格式化，不修改或提交 Fault、Structure、README 和启动脚本等并行工作。
