# 电路连接数字孪生仿真模式实施计划

## 实施步骤

- [x] 1. 在 `CircuitPage.tsx` 增加 `CircuitPresentationMode` 与可访问的“拓扑视图 / 仿真视图”切换控件，默认保持拓扑视图。
- [x] 2. 扩展共享节点数据和 `buildStageNodes`，保证切换只改变节点类型/背景，已连接规则、阶段、检查与反馈状态不变。
- [x] 3. 实现 `TwinFrameNode`，在 wiring 阶段提供随 React Flow viewport 变换的 Quad X 机架、防静电垫、中心板和电机端点空间层。
- [x] 4. 实现 `TwinWiringNode` 与七类设备外观，复用端口 Handle、标签、有效目标和已使用状态。
- [x] 5. 为仿真视图增加工位状态 HUD、设备接线/上电状态和最终接电后的轻量线束反馈；补充 reduced-motion 规则。
- [x] 6. 保持拓扑视图、任务/接线/图例抽屉、安全/检查/结果弹框、撤销、布局恢复与重开逻辑不回归。
- [x] 7. 更新 `CircuitPage.test.tsx`：覆盖默认拓扑、切换 aria 状态、训练状态跨视图保留、仿真工位语义、错误接线与覆盖层兼容。
- [x] 8. 运行定向测试、类型检查、lint、全量测试和构建；浏览器检查 1440×1000 与 390×844 下两种视图、机架 fit、工具触达和页面溢出。
- [x] 9. 根据桌面实机截图压缩仿真端口排针与设备说明，移除装饰铭牌，重排中心设备和工位状态，消除“端口卡片纵向堆叠”的拥挤感。

## 验证命令

```bash
cd frontend
npx vitest run src/test/components/CircuitPage.test.tsx src/components/circuit/model.test.ts
npm run type-check
npm run lint
npm test -- --run
npm run build
```

## 人工验收

- 默认进入拓扑视图，视觉与当前工作台一致。
- 完成安全检查并连接至少一条线后切换仿真视图，进度和连接仍在；再次切回仍保持。
- 仿真视图的 Quad X 机架与四路 ESC、GPS、飞控、PDB 空间关系清晰，背景随平移/缩放一起移动。
- 仿真设备的端口可拖拽连接；端口选择抽屉仍可完成同一连接。
- 最终电池接入后工位状态、设备 LED 和线束出现运行反馈；减少动态偏好下无持续动画。
- 390×844 下视图切换和工具可触达，无页面横向溢出。

## 风险与回滚点

- `buildStageNodes`、节点类型注册和 React Flow key 是高风险点；连接验证函数和课程 model 不修改。
- 背景节点尺寸不得扩大 fit bounds；若影响严重，回滚为 viewport 内 SVG 层并限制仿真模式平移。
- 不执行全局格式化，不提交 Fault、README 与启动脚本并行改动。
