# 双虚拟摇杆与键盘反馈实施计划

## 1. 输入数学与键盘状态

- [x] 新增 `joystickMath.ts`，实现 Pointer 坐标限幅、左右摇杆轴映射和输入到旋钮位置的反算。
- [x] 新增纯函数单元测试，覆盖中心、四边、角点、越界和油门 `0..1` 映射。
- [x] 扩展 `useFlightInput` 返回 `activeKeys`，保持现有键盘、Gamepad 和页面输入契约。
- [x] 修正表单/可编辑元素的键盘事件边界，补充 keydown、keyup、Space、blur 和表单焦点测试。

## 2. 虚拟控制组件

- [x] 新增 `VirtualFlightControls.tsx`，实现 Mode 2 左右摇杆、当前数值、方向键帽和 Space 回中命令。
- [x] 为每个摇杆实现独立 Pointer Capture、多 Pointer 并发、cancel/lost-capture 清理和禁用状态。
- [x] 左侧松手保持油门并回中偏航；右侧松手回中俯仰/横滚。
- [x] 摇杆旋钮由 `input` props 驱动，验证键盘、Gamepad 和训练命令更新时同步显示。
- [x] 添加组件测试，覆盖键帽活动、轴读数、禁用和回中按钮。

## 3. 飞行页集成

- [x] 用虚拟控制组件替换 `FlightPage.tsx` 中四个 range 滑杆及相关页面局部样式。
- [x] 传入 `armed` 禁用状态、`activeKeys` 和 `updateInput(patch, 'touch')`，保留辅助模式选择、输入来源和安全检查。
- [x] 精简控制区文案，让键位通过控件本身表达；保留数字输入反馈。
- [x] 将训练进度与阶段卡片改为紧凑横向阶段条，保留阶段状态和百分比，避免占用过多首屏高度。
- [x] 更新页面测试，确认解锁前禁用、解锁后可用和原训练流程不回归。

## 4. 自动化验证

- [x] `cd frontend && npm run lint`
- [x] `cd frontend && npm run type-check`
- [x] `cd frontend && npm test -- --run`
- [x] `cd frontend && npm run build`

## 5. 浏览器验收

- [x] 桌面鼠标分别拖动左右摇杆，验证四轴值、摇杆位置、输入来源和松手行为。
- [x] 键盘验证 `W/S/A/D`、方向键、Space 的键帽与摇杆同步反馈，并验证辅助模式 select 不触发飞行输入。
- [x] 390px 触摸视口验证两个摇杆并排、双 Pointer 同时控制、页面其他区域可滚动且无横向溢出。
- [x] 截取桌面与移动控制区，检查阶段条、文字、键帽、旋钮和数值无重叠，浏览器控制台无错误。

## 6. 收尾

- [x] 根据实现中的可复用输入约定更新前端组件规范。
- [x] 最终提交仅包含本任务相关文件，提交信息使用中文，不带入 README、脚本或 `.claude/` 等并行改动。
