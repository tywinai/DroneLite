# 飞行仿真基础训练平台实施计划

## 1. 版本化训练配置与解析

- 扩展后端 `flight` 内容为版本化 profile、initialState、physics 和 training 配置。
- 新增前端 `components/flight/model.ts` 运行时解析与完整性校验。
- 保持 `/api/modules/flight` 和 query key 不变。
- 更新 API 与解析测试。

## 2. 纯 TypeScript 仿真核心

- 新增向量/角度辅助函数、控制输入归一化和固定步长 `stepFlight`。
- 实现推力/重力、水平响应、阻力、姿态/偏航响应、地面接触和电池消耗。
- 实现定高辅助、混控示意、训练指标和评分纯函数。
- 补充确定性单元测试，覆盖不同帧分片得到相近结果。

## 3. 输入适配和运行 Hook

- 实现滑杆、键盘和 Gamepad 标准输入。
- 实现最近活跃输入源、死区、失焦复位和清理。
- 实现 accumulator 固定步长循环、10 Hz UI 快照和受限航迹采样。

## 4. 三维飞行场景

- 新建懒加载 `FlightScene3D` 和 `FlightSceneFallback`。
- 实现程序化训练场、无人机、目标高度、安全区、降落点、航迹和阴影。
- 实现跟随、飞手观察、向下三种相机。
- 确保 Canvas 不拦截非指针训练路径。

## 5. 飞行页面与训练状态机

- 重构 `FlightPage`，保留加载/错误/空态与起飞前检查。
- 接入训练阶段、模式、输入帮助、三维场景、遥测、混控、电池和日志。
- 实现起飞、悬停计时、偏航目标、降落判定、完成评分与复位。
- 明确结果仅用于当前训练，尚未持久化。

## 6. 响应式与可访问性

- 桌面场景/遥测/控制协同布局；手机按任务→场景→控制→遥测顺序重排。
- 保证滑杆标签、按钮、键盘说明、状态 live region 和 fallback。
- 检查 390px 无横向溢出。

## 7. 最终验证

```bash
cd backend
npm run type-check
npm run lint
npm test -- --run
npm run build

cd ../frontend
npm run type-check
npm run lint
npm test -- --run
npm run build
```

- Chrome 检查 1440×900、768×1024、390×844。
- 验证解锁阻断、起飞、悬停、偏航、降落、复位和低电量保护。
- 验证三种相机、键盘、滑杆和 Gamepad 无设备回退。
- 记录初始 bundle、3D chunk、控制台错误和页面宽度。

## Risk and Rollback

- 高风险：`FlightPage.tsx`、固定步长循环、R3F 相机和输入清理。
- 先完成纯函数与测试，再接运行循环和场景；场景失败不应破坏核心状态机。
- 本期不引入外部仓库资产、原生 HID 或网络输入。
- 当前未提交的一键开发脚本、`README.md` 和 `.claude/` 不属于本任务，提交时继续隔离。
