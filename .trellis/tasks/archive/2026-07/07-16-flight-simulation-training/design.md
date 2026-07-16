# 飞行仿真基础训练平台技术设计

## 1. 总体架构

```text
后端版本化训练配置
        ↓ runtime parse
FlightPage 训练状态机与布局
        ↓
统一输入层 ──────────────┐
滑杆 / 键盘 / Gamepad    │
        ↓                │
固定步长 Simulation Core │
        ↓                │
状态快照 / 指标 / 航迹 ──┘
        ↓
懒加载 FlightScene3D + 遥测与评分 UI
```

职责分离：

- `FlightPage`：查询状态、起飞前检查、训练阶段、按钮与布局。
- `components/flight/model.ts`：API 训练配置类型与运行时校验。
- `components/flight/simulation.ts`：纯动力学、混控示意、评分指标。
- `components/flight/useFlightSimulation.ts`：固定步长循环、输入合并、UI 快照节流和清理。
- `components/flight/input.ts`：键盘/Gamepad/滑杆归一化。
- `components/flight/FlightScene3D.tsx`：R3F 场景、无人机和相机。
- `components/flight/FlightSceneFallback.tsx`：无 WebGL 等价状态视图。

## 2. 后端训练配置

扩展 `/api/modules/flight`：

```typescript
interface FlightTrainingContent {
  version: string;
  profile: {
    id: 'basic-quad-x-hover';
    title: string;
    estimatedMinutes: number;
    recommendedMode: 'altitude-hold';
  };
  initialState: {
    battery: number;
    position: [number, number, number];
    yawDegrees: number;
  };
  physics: {
    gravity: number;
    hoverThrottle: number;
    maxVerticalAcceleration: number;
    maxHorizontalAcceleration: number;
    linearDrag: number;
    maxTiltDegrees: number;
    maxYawRateDegrees: number;
  };
  training: {
    targetAltitude: number;
    altitudeTolerance: number;
    hoverDurationSeconds: number;
    hoverRadius: number;
    targetYawDegrees: number;
    landingRadius: number;
    maxLandingSpeed: number;
  };
}
```

前端只从该配置读取阈值；不在 UI 和仿真核心重复硬编码。无效配置显示明确配置错误。

## 3. 仿真状态与固定步长

```typescript
interface FlightState {
  position: Vec3;
  velocity: Vec3;
  quaternion: QuaternionValue;
  yaw: number;
  pitch: number;
  roll: number;
  yawRate: number;
  battery: number;
  armed: boolean;
  airborne: boolean;
  simulationTime: number;
}
```

`stepFlight(state, input, config, dt)` 是确定性纯函数。运行层使用 accumulator：

```text
accumulator += min(frameDelta, 0.1)
while accumulator >= 1/60:
  state = stepFlight(state, input, config, 1/60)
  accumulator -= 1/60
```

动力学采用教学简化模型：

- 油门相对 `hoverThrottle` 产生垂直目标加速度。
- 定高模式加入目标高度的比例/阻尼修正；姿态模式不自动保持高度。
- roll/pitch 输入通过一阶响应生成目标倾角，再转换为水平加速度。
- yaw 输入生成受限偏航角速度。
- 线速度应用阻力，位置由速度积分。
- 高度小于 0 时执行地面接触；依据接地前速度和倾角判定安全/重着陆。
- 电池按基础消耗和油门负载下降；临界电量触发保护降落意图。

## 4. 输入层

统一输入：

```typescript
interface FlightControlInput {
  throttle: number;
  roll: number;
  pitch: number;
  yaw: number;
}
```

- 滑杆：现有可访问 range 控件。
- 键盘：W/S 油门、方向键俯仰/横滚、A/D 偏航、Space 回中/制动；窗口失焦清空按键。
- Gamepad：读取标准 axes，应用 0.08–0.12 死区并限幅；无设备时不报错。
- 合并策略：最近活跃的输入源拥有控制权；UI 显示当前输入源。

本期不引入 `node-hid`，避免平台原生依赖和设备权限问题。

## 5. 训练状态机

```text
preflight → armed → takeoff → hover → yaw → landing → completed
                         ↘ unsafe / reset ↗
```

- `preflight`：完成检查且输入回中。
- `armed`：电机解锁，等待起飞。
- `takeoff`：达到目标高度容差。
- `hover`：在高度/半径范围内连续保持指定秒数；离开范围计时暂停或回退。
- `yaw`：达到目标航向并保持稳定。
- `landing`：进入目标区并安全接地。
- `completed`：计算评分和建议。

状态转移集中在纯函数或 reducer，避免分散在多个 effect。

## 6. 训练指标与评分

每个物理/UI采样更新聚合指标：

- 高度平均绝对误差。
- 最大水平漂移。
- 最大倾角与姿态波动。
- 控制输入变化总量（平滑度）。
- 安全区越界次数。
- 接地垂直速度和落点误差。
- 完成时间。

评分建议：悬停稳定 35、漂移控制 20、姿态/输入平滑 15、偏航任务 10、降落质量 20。安全违规可扣分但不伪造未完成科目成绩。

## 7. R3F 场景

`FlightScene3D` 通过 `lazy()` 加载并使用连续 `useFrame` 驱动视觉状态：

- 程序化草地和起降垫，不复制参考仓库资产。
- 天空色、雾、主光/环境光和低成本阴影。
- 简化但可辨识的 Quad X 飞行模型，复用项目内程序化部件/材质思路。
- 2 米高度环、安全半径、降落靶标、航迹 Line。
- 第三人称跟随：相机平滑追踪机体后上方。
- 飞手观察：固定在起飞点附近并看向无人机。
- 向下视角：相机随无人机位置、保持垂直向下。

场景接收只读状态快照/refs，不拥有训练逻辑。

## 8. React 性能边界

- 物理状态存放在 ref，60 Hz 更新。
- UI 快照约 10 Hz 更新，航迹约 5 Hz 采样并限制点数。
- R3F 可连续渲染飞行场景，但路由离开、未解锁或页面不可见时暂停/降低更新。
- 3D/Three vendor 继续在异步 chunk；初始应用 bundle 不新增 Three.js。
- 移动端保留相同训练内容，可降低 DPR/阴影分辨率。

## 9. 测试策略

- `model.test.ts`：API 配置解析与非法阈值。
- `simulation.test.ts`：固定步长、悬停油门、姿态响应、阻力、地面接触、混控和评分。
- `FlightPage.test.tsx`：加载/错误/空态、检查阻断、解锁和训练状态；mock 3D 场景。
- 浏览器：Canvas、键盘、滑杆、相机切换、移动端溢出和控制台错误。

## 10. 兼容与回滚

- 路由 `/flight`、query key `['module', 'flight']` 和认证不变。
- 旧 CSS 视窗在新场景完成前整体替换，不保留断开的旧组件。
- 3D 失败时 fallback 使用同一仿真状态；核心训练不依赖 WebGL。
- 如连续物理循环出现问题，可回退到纯函数核心的手动/测试驱动模式，不回退 API 和训练配置。

