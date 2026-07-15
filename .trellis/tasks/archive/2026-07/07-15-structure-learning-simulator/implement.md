# 结构认知轻仿真教学升级实施计划

## 1. 数据模型与标准课程内容

- 在前端新增结构课程类型、类型守卫和引用完整性校验。
- 在 `backend/src/content/catalog.ts` 将五个聚合部件升级为版本化课程数据：六阶段、七系统、12–15 部件、关系链、场景任务、6–8 道认知检查和标准来源。
- 保持 `/api/modules/structure`、ModuleSnapshot envelope 和 query key 不变。
- 增加后端 API 内容结构测试与前端解析测试。

验证：backend/frontend type-check 与相关测试。

## 2. 程序化 3D 教学模型

- 新建 `components/structure/StructureScene3D.tsx`。
- 使用受控 primitive renderer 生成机架、机臂、电机、桨叶、ESC、电池、飞控、GPS、接收机和载荷。
- 实现整机、爆炸、系统分层、选择高亮、相机复位、机头/M1–M4/旋转方向标记。
- 使用 `frameloop="demand"`、受控 DPR 和无持续动画配置。
- 新建 WebGL/无障碍 fallback 场景，并确保列表操作与 3D 共用选择状态。

验证：类型检查、组件纯逻辑测试、浏览器性能/交互检查。

## 3. 六阶段引导课程

- 重构 `StructurePage` 为课程状态机和布局编排器。
- 增加导学、安全提示、预计时长、阶段进度和完成条件。
- 实现方位构型阶段及“通用 Quad X / PX4 映射”对照。
- 实现系统总览和部件探究，系统/部件选择与 3D 联动。
- 保留自由探索模式，默认进入引导课程。

验证：阶段导航、动态数量、自由探索和响应式测试。

## 4. 关系验证与认知检查

- 实现 identify、classify、sequence、installation-check、mapping-compare 任务渲染器和纯函数校验。
- 覆盖飞控方向/减震、GPS 干扰距离、电池重心、电机/桨方向与能量/信号链。
- 实现 6–8 道数据驱动认知检查、80% 建议通过线、错误知识点复习和重试。
- 生成未持久化的 `StructureTrainingResult`，明确当前结果仅用于本次训练。
- 通过与未通过状态都提供进入 `/circuit` 的入口，未通过显示复习建议。

验证：任务正确/错误/重试、动态计分、键盘全流程测试。

## 5. 响应式、可访问性与错误状态

- 桌面完成阶段栏/场景/属性三栏；平板与手机重新编排。
- 确保触摸目标、focus-visible、ARIA Tabs/Progress/Live Region 和 Canvas 替代说明。
- 保持 React Query loading/error/empty/refetch；无效课程结构显示配置错误而非静态 fallback。
- 检查 reduced-motion、WebGL 不可用和窄屏行为。

## 6. 最终质量验证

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

- 全文检查学生可见文案，不出现开发实现说明或伪造保存状态。
- 对照 PRD 验收六阶段、七系统、标准来源、任务反馈、80% 阈值和后续引导。
- 手工检查 1440×900、1024×768、768×1024、390×844。

## Risk and Rollback

- 风险最高文件：`StructurePage.tsx`、3D 场景、课程解析器和 backend catalog。
- 先落地数据解析与 fallback，再接 3D；3D 失败时课程流程仍可通过列表完成。
- 后端内容与前端解析必须同一提交边界或保持向后兼容。
- 不修改 Circuit/Assembly 的 Quad X 映射。
- 当前未提交的启动脚本改动不属于本任务，提交时单独隔离。
