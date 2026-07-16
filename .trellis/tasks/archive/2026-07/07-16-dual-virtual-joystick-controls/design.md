# 双虚拟摇杆与键盘反馈技术设计

## 1. 范围与边界

本任务只改造飞行训练页的输入表现层与键盘状态反馈。`FlightControlInput`、固定步长动力学、训练阶段、评分、自动起飞/降落、Gamepad 和后端课程协议保持不变。

输入数据流：

```text
Pointer / Keyboard / Gamepad / Training commands
                    |
                    v
             useFlightInput
        input + source + activeKeys
                    |
          +---------+---------+
          v                   v
VirtualFlightControls    useFlightSimulation
(position + feedback)    (existing physics)
```

虚拟摇杆始终由统一 `input` 状态绘制，不维护第二份轴值，因此键盘、Gamepad 和训练命令不会与手柄位置漂移。

## 2. Mode 2 轴映射

| 控件 | 屏幕方向 | 输入字段 | 范围 | 松手行为 | 键盘 |
|---|---|---|---|---|---|
| 左摇杆 | 上 / 下 | `throttle` | `1 / 0` | 保持最后位置 | `W / S` 递增递减 |
| 左摇杆 | 左 / 右 | `yaw` | `-1 / 1` | 回到 `0` | `A / D` |
| 右摇杆 | 上 / 下 | `pitch` | `-1 / 1` | 回到 `0` | `↑ / ↓` |
| 右摇杆 | 左 / 右 | `roll` | `-1 / 1` | 回到 `0` | `← / →` |

`Space` 将 `roll/pitch/yaw` 回中，不修改油门。未解锁时虚拟摇杆禁用；自动起飞、降落和重置仍可通过现有 `updateInput` 更新轴值并立即反映到摇杆。

## 3. Pointer 交互

### 3.1 组件结构

新增 `components/flight/VirtualFlightControls.tsx`，内部复用一个通用摇杆渲染组件，但左右轴映射和松手策略由显式配置决定。每个摇杆使用稳定正方形轨道、中心十字、可移动旋钮、轴数值和内嵌键帽，不使用四个独立滑杆。

组件契约：

```ts
interface VirtualFlightControlsProps {
  input: FlightControlInput;
  disabled: boolean;
  activeKeys: ReadonlySet<string>;
  onInputChange: (patch: Partial<FlightControlInput>) => void;
}
```

页面把 `onInputChange` 绑定到 `updateInput(patch, 'touch')`。组件不直接知道训练阶段或动力学。

### 3.2 坐标归一化

新增纯函数模块 `joystickMath.ts`：

- 用 Pointer 相对摇杆中心的位置除以可移动半径，分别限幅到 `[-1, 1]`。
- 左摇杆把纵向位置 `y` 映射为 `(1 - y) / 2` 油门，横向位置映射为偏航。
- 右摇杆横向映射横滚，纵向直接映射俯仰；当前动力学中屏幕向上与 `ArrowUp` 都对应负俯仰。
- 旋钮显示位置从 `input` 反算，使用同一限幅函数，保证任意输入来源的视觉一致性。

纯函数不读取 DOM；组件只把 `getBoundingClientRect()` 转为边界参数传入。

### 3.3 多点触控与清理

- 每个摇杆独立记录一个活动 `pointerId` 并调用 `setPointerCapture`，因此左右摇杆可由两个 Pointer 同时操作。
- 只处理与本摇杆活动 ID 匹配的 move/up/cancel/lost-capture 事件。
- `pointerup`、`pointercancel` 和 capture 丢失统一进入释放逻辑；左侧只回中偏航，右侧回中俯仰/横滚。
- `touch-action: none` 仅应用于摇杆轨道，页面其他区域保持正常滚动。

## 4. 键盘状态与输入仲裁

`useFlightInput` 继续作为唯一输入所有者，并新增只读 `activeKeys`：

- 现有内部 `pressed` Set 仍负责计算姿态轴；每次 keydown/keyup/blur 后复制为 React state，供键帽活动样式使用。
- 键盘事件来自 `input`、`select`、`textarea` 或 `contenteditable` 时完全忽略，避免调整飞行辅助模式时误控飞机。
- `W/S` 保持现有 0.04 步进和浏览器重复按键行为；`A/D` 与方向键按下为满轴、松开回中。
- 最后发生的有效输入源获胜。Pointer 只更新所属轴的 patch，允许另一个摇杆或训练命令保留其他轴状态。
- Gamepad 轮询保持原逻辑；其轴值更新后虚拟摇杆自动同步。

## 5. 视觉与响应式布局

- 桌面和移动端均为左右两个摇杆并排，避免移动端纵向堆叠后无法双拇指同时操作。
- 控制台使用 `repeat(2, minmax(0, 1fr))`，摇杆轨道使用 `aspect-ratio: 1` 和最大宽度，390px 视口下每侧仍有稳定触摸区域。
- 键帽放在摇杆轨道边缘并用位置表达轴向；活动状态同时改变边框、背景和文字，不只依赖颜色。
- 当前油门、偏航、俯仰、横滚保留数字输出；`Space` 作为明确的姿态回中命令，与键帽一起显示。
- 禁用状态通过 `aria-disabled`、透明度和旋钮状态共同表达，不能只靠颜色。
- 训练阶段概览将进度条与阶段卡片收敛为紧凑横向阶段条：桌面端七个阶段单行展示，移动端只允许阶段条自身横向滚动，避免把三维操作区推到首屏以下。

## 6. 可访问性与兼容

- 虚拟摇杆为带名称的 `role="group"`，公开当前轴值与禁用状态；全局键盘路径提供等价的非拖动操作。
- Pointer Events 同时覆盖鼠标、触摸和触控笔，不额外维护 touch/mouse 两套事件。
- 不改变输入来源类型：页面 Pointer 仍为 `touch`，键盘为 `keyboard`，浏览器手柄为 `gamepad`。
- 重置与窗口失焦清理键盘活动状态；Pointer capture 的取消由组件释放逻辑处理。

## 7. 测试与回滚

- `joystickMath.test.ts`：边界、限幅、油门映射、反向显示映射。
- `useFlightInput.test.tsx`：键盘映射、活动键、松开/失焦回中、表单焦点不拦截。
- `VirtualFlightControls.test.tsx`：轴数值、键帽活动、禁用状态与回中命令。
- 页面回归：起飞前检查、解锁和输入来源保持正常。
- Playwright：桌面鼠标拖动、390px 触摸视口、双 Pointer、键盘同步、松手策略、Space 回中、无溢出/控制台错误。
- 改动位于输入 Hook、虚拟控制组件和飞行页控制区，可独立回滚为原四滑杆，不涉及数据迁移。
