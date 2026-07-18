# 优化装配实训模型与操作体验

## Goal

让学生在装配实训中看到接近参考爆炸图的工程化 Quad X 零件层级，并通过清晰的物料选择、目标定位、装配反馈和复位流程完成一次可理解、可纠错、可复盘的标准装配。

## Background / Confirmed Facts

- 产品是面向高职/大专无人机专业学生的 Web 端实训平台，装配页运行在 React + TypeScript + React Three Fiber 前端。
- 参考图表达的是开放式四轴无人机的爆炸装配关系：机架、上下层板、机臂、动力单元、电子模块、线束、紧固件和载荷按安装层级分离展示。
- [AssemblyPage.tsx](/Users/tywin/Documents/LLM/DroneLite/DroneLite/frontend/src/pages/AssemblyPage.tsx) 当前已有八步流程、物料选择、无拖拽安装路径、进度、日志、错误反馈和 WebGL fallback。
- [components/structure/scene/parts.tsx](/Users/tywin/Documents/LLM/DroneLite/DroneLite/frontend/src/components/structure/scene/parts.tsx) 已提供可复用的程序化工程部件库；装配场景当前通过 `InstalledPart` 复用这些部件，但 [TargetGhost.tsx](/Users/tywin/Documents/LLM/DroneLite/DroneLite/frontend/src/components/assembly/scene/TargetGhost.tsx) 仅渲染方盒目标。
- [components/assembly/model.ts](/Users/tywin/Documents/LLM/DroneLite/DroneLite/frontend/src/components/assembly/model.ts) 使用八个装配步骤和 slot 映射；其中电机组、电调组仍是整组目标，无法表达参考图中的逐件安装关系。
- 后端 [catalog.ts](/Users/tywin/Documents/LLM/DroneLite/DroneLite/backend/src/content/catalog.ts) 的装配快照字段缺少页面要求的 `spec`、`note`、`partId`、`inspection`，且步骤 ID/部件 ID 与前端 `stepSlotGroups` 不完全一致，导致页面实际使用 fallback 数据。
- 前端规范要求 3D 场景保持懒加载、共享结构部件库、`frameloop="demand"`，并提供键盘/触摸友好的非拖拽完成路径和等价 fallback。
- 当前工作区已有其他未提交修改；本任务只处理装配模块相关文件，保留无关改动。

## Requirements

### R1. 工程爆炸模型

- 保持通用 450 级 Quad X 教学定位，不复刻特定品牌外壳。
- 装配场景应明显呈现上下层板、四条机臂、起落架、PDB/电源、飞控减震、接收机、GPS 桅杆和线束的安装层级。
- 已安装部件使用实体程序化几何；待装部件使用与实体轮廓一致的半透明/线框 ghost，而不是统一方盒。
- 电机、ESC、桨叶和关键电子件保持可辨识轮廓，并在爆炸视图中避免明显穿模。

### R2. 课程数据契约一致

- 统一装配课程的部件与步骤 ID、slot ID、显示字段和质检字段，使后端快照可以驱动页面，不再因字段缺失静默退回 fallback。
- 保留旧快照的可恢复性：字段不完整或未知 primitive 时显示明确的加载/降级状态，不能破坏已有无 WebGL 路径。

### R3. 操作体验

- 保留“选择物料 → 点击目标位/安装当前工位”的非拖拽路径，并让 3D ghost 点击与侧栏按钮走同一校验逻辑。
- 当前步骤目标需要高亮、脉冲或标签提示；错误部件、错误工位和已安装状态要有明确的文本反馈。
- 允许在爆炸/合体视图间切换并复位视角；安装成功后有稳定的落位动画与质检日志。
- 保留八步主流程的进度契约；“安装电机组”和“布置电调组”步骤内部拆为四个可识别目标，按 M1–M4 逐件反馈，不新增顶层课程步骤。
- 物料区显示已选、已安装、当前可用状态；步骤列表与进度保持同步。
- 移动端 390px 视口无横向溢出，触控目标足够大；键盘可完成选择和安装。

### R4. 性能与可访问性

- 继续懒加载 Three.js 场景和 `frameloop="demand"`，不引入外部 GLB/CAD、纹理 CDN 或重型后处理。
- 复用 structure 部件库的材质/几何边界；移动端只允许降低 DPR/阴影等渲染参数，不删除教学部件。
- WebGL fallback 和页面表单继续支持完整八步流程；图标/状态不能只依赖颜色。

## Acceptance Criteria

- [x] 参考图式爆炸视图中可从轮廓区分机架、机臂、动力、电调、飞控、供电、导航和通信部件；待装目标不再是统一方盒。
- [x] 后端装配快照可直接渲染课程物料和步骤，字段/ID 与前端校验一致；现有空内容测试仍能使用明确的本地降级数据。
- [x] 选择物料后可通过 3D 目标位或“安装到当前工位”完成当前步骤，错误尝试不会改变进度并留下文本反馈。
- [x] 爆炸/合体/复位视角、安装动画、步骤进度、质检日志和 WebGL fallback 均可用。
- [x] 390px 视口无横向溢出，核心控件可触摸/键盘操作。
- [x] `npm run type-check`、`npm run lint`、`npm test -- --run`、`npm run build` 通过。

## Out of Scope

- 不引入 Blender/CAD/GLB 资产制作管线，不复刻商业无人机外壳。
- 不增加真实飞行动力学、旋翼气动或持久化成绩系统。
- 不修改结构认知、电路连接、故障诊断和飞行模块的业务流程。
