# 装配实训模型与操作体验技术设计

## 1. 方案边界

本任务只改装配模块及其直接使用的课程快照契约，不改结构认知的状态机和其他训练模块。装配页继续是页面状态的唯一拥有者；3D/Fallback 只接收渲染数据并调用统一的安装回调。

```text
AssemblyPage
  ├─ 课程快照解析/兼容归一化
  ├─ 八步状态 + motor/ESC 子目标状态
  ├─ Inventory / StepList / Feedback
  └─ AssemblyScene3D
       ├─ AssemblyModel (实体 + ghost + 线束/标签)
       └─ AssemblySceneFallback (同一 slot 校验路径)
```

## 2. 数据契约与兼容策略

### 2.1 规范化类型

在 `components/assembly/model.ts` 中集中定义 `AssemblyPartDefinition`、`AssemblyStepDefinition` 和 `AssemblySubTarget`。部件 ID 采用页面现有稳定 ID：`frame-kit`、`pdb-board`、`motor-set`、`esc-set`、`controller`、`power-module`、`receiver`、`gps-mast`；后端内容同步到这些 ID。

每个步骤保留一个主 `partId` 和一个或多个 `slotIds`。电机/电调步骤的 `subTargets` 分别绑定 `M1..M4` 与四个 slot；安装完成前允许子目标逐个确认，完成四个子目标后才写入该步骤的 `placedByStep`。

### 2.2 兼容归一化

页面读取快照时先尝试解析规范字段；对历史快照支持明确的别名映射（`frame` → `frame-kit`、`power` → `power-module`、`gps` → `gps-mast`），并补齐缺失的展示字段。真正缺失必需步骤字段时使用带原因的本地降级课程，避免静默地把任意半结构化数据当作有效课程。

## 3. 3D 场景

- `AssemblyModel` 保持已安装实体和待装 ghost 两类渲染边界。
- `TargetGhost` 不再渲染统一 box；通过 `PartRenderer` 以低透明度、线框/边缘高亮渲染对应 primitive，四电机/电调目标使用单站位的 `MotorUnit`/`EscUnit` 轮廓，而已安装整组继续使用结构部件库。
- 将结构部件库中需要单站位的渲染能力提取为受控 props（station/position），不复制第二套几何；复用工程材质和共享配置。
- 目标的 `slotIds` 逐个传递给页面，点击 ghost 只触发统一 `onSelectSlot(slotId)`；不在 R3F 中写入装配状态。
- 爆炸偏移按层级配置：机架向下、PDB/电调向外、飞控/减震向上、GPS 向上；四个 motor/ESC 子目标使用站位相关的对角偏移，避免同一组重叠。
- 继续 `frameloop="demand"`、OrbitControls、复位视角和懒加载；安装动画只作用于刚完成的实体组。

## 4. 操作状态与反馈

页面新增 `subTargetProgress`（步骤 ID → 已完成 slot 集合）。`attemptInstallation` 先校验当前步骤、部件和 slot，再将子目标加入集合；非动力步骤保持一次完成。电机/电调四个 slot 全部通过后，才写入 `placedByStep`、推进顶层进度并记录质检日志。

物料卡片显示“可用 / 已选 / 部分完成 / 已安装”；步骤卡片显示动力子目标计数。安装当前工位按钮在动力步骤中安装下一个未完成 slot，保持键盘可完成。错误目标不修改任何进度。

## 5. Fallback 与可访问性

Fallback 使用相同的 `pending` / `installed` / `subTargets` 数据，显示四个独立的 M1–M4 或 ESC 目标按钮。按钮具备可读 `aria-label`、清晰的当前/已完成文本状态，并与 3D ghost 共用 `onSelectSlot`。

## 6. 性能、回滚与风险

- 不引入外部模型、纹理或后处理；仅复用现有程序化 geometry/material。
- 高风险边界是 `assembly/model.ts`、`TargetGhost.tsx`、`parts.tsx` 和 `AssemblyPage.tsx`。先完成数据/纯函数测试，再替换 ghost 和页面状态。
- 如单站位实体渲染出现兼容问题，可保留整组实体 renderer，仅回退 ghost 为受控轮廓，不回退课程状态和 fallback。
- 后端快照契约变更与前端归一化同一提交，保证部署期间旧客户端仍能使用别名映射。
