# 结构认知轻仿真教学升级技术设计

## 1. 设计目标

结构认知模块从“静态部件目录”升级为数据驱动的 20–25 分钟引导课程。学生围绕一个程序化 Quad X 3D 教学模型完成方位、系统、部件、关系和认知检查，同时保留自由探索入口。

设计优先级：

1. 教学路径和因果理解优先于视觉炫技。
2. 通用多旋翼原则与 PX4 平台映射必须明确分层。
3. 所有教学内容来自后端标准化课程数据，前端不隐藏接口缺失。
4. 3D 操作必须有键盘、触摸和文字列表等价路径。
5. 保持现有路由、认证、query key 和 ModuleSnapshot API envelope。

## 2. 课程信息架构

默认引导模式包含六个数据驱动阶段：

1. `intro`：课程目标、安全边界、学习完成标准。
2. `orientation`：机头/机尾、机体系、Quad X 与 PX4 映射对照。
3. `systems`：结构、动力、能源/供电、飞控、传感/导航、通信、任务载荷。
4. `components`：12–15 个关键部件的位置、作用、参数、关联与常见错误。
5. `relationships`：安装判断、系统归类、能量/信号链路和错误后果。
6. `assessment`：6–8 个数据驱动认知检查，80% 为建议通过线。

自由探索模式复用同一数据和 3D 场景，但不改变阶段完成状态；学生可按系统或部件筛选复习。

## 3. 标准化数据模型

保留 `/api/modules/structure`，扩展 `content`：

```ts
interface StructureCourseContent {
  version: string;
  profile: {
    id: 'generic-quad-x-px4-reference';
    title: string;
    aircraftType: 'quad-x';
    referencePlatform: 'px4';
    estimatedMinutes: number;
  };
  stages: CourseStage[];
  systems: SystemDefinition[];
  components: StructureComponent[];
  relationships: SystemRelationship[];
  scenarios: StructureScenario[];
  assessment: AssessmentQuestion[];
  standards: StandardReference[];
}
```

关键约束：

- `components.systemId` 必须引用存在的系统。
- `scene` 使用受控 primitive 类型、位置、比例和爆炸偏移，不传任意 JSX/代码。
- `relationships.nodes`、任务答案和题目引用必须指向有效系统/部件。
- `sourceType` 为 `general | px4 | teaching-derived`，学生界面显示为“通用原则 / PX4 映射 / 教学归纳”。
- 阶段、任务、题目和通过线均由数据定义，前端不假定固定数量。

前端在 `components/structure/model.ts` 使用类型守卫解析 `unknown`。关键结构无效时返回配置错误 EmptyState，不使用静态课程 fallback。

## 4. 前端组件边界

`StructurePage.tsx` 只负责查询状态、课程状态机和布局编排。新增：

```text
frontend/src/components/structure/
├── model.ts                  # 类型、运行时解析、进度/结果计算
├── StructureScene3D.tsx      # R3F 程序化模型与视图控制
├── StructureSceneFallback.tsx# 无 WebGL/测试/辅助 2D 视图
├── CourseStageNav.tsx        # 阶段与进度
├── SystemExplorer.tsx        # 系统总览和关系入口
├── ComponentInspector.tsx    # 部件参数/安装/错误说明
├── RelationshipLab.tsx       # 数据驱动任务渲染与校验
└── KnowledgeCheck.tsx        # 认知检查、复习建议和结果
```

页面状态：

- `mode: guided | explore`
- `activeStageId`
- `completedStageIds`
- `selectedSystemId / selectedComponentId`
- `viewMode: assembled | exploded | systems`
- `scenarioAttempts`
- `assessmentAnswers / assessmentResult`

状态保持在页面内，不写入 Zustand 或数据库。完成时计算 `StructureTrainingResult`，暂不发送 API。

## 5. 程序化 3D 场景

使用现有 `@react-three/fiber` 与 `@react-three/drei`：

- `Canvas` 使用 `frameloop="demand"`、受控 DPR，不开启高成本后处理或实时阴影。
- 机架/机臂使用 box/cylinder，电机/桨使用 cylinder/box，电子模块使用带标签的 box。
- 点击 mesh、系统筛选或文字目录都调用同一 `selectComponent` 状态入口。
- `assembled` 使用标准安装位置；`exploded` 加上数据中的 `explodedOffset`；`systems` 根据 `systemId` 高亮并降低其他部件透明度。
- `OrbitControls` 支持旋转/缩放和复位；限制相机角度避免进入不可读视角。
- 机头箭头、M1–M4、旋转方向和来源标签使用清晰的场景标记。
- 不使用持续循环动画；reduced-motion 下视图切换立即完成。

WebGL 不可用时显示 `StructureSceneFallback`。辅助列表始终存在，因此 3D 不是完成任务的唯一入口。

## 6. 教学任务引擎

场景任务采用 discriminated union：

- `identify`：从部件/位置列表选择目标。
- `classify`：将部件归入系统，非拖拽选择也可完成。
- `sequence`：排列能量或信号链节点。
- `installation-check`：判断安装位置/方向是否合理并解释后果。
- `mapping-compare`：区分通用原则与 PX4 映射。

每个任务包含 `prompt`、`options/items`、标准答案、解释、关联知识点和来源。校验逻辑集中在纯函数中，3D、按钮和键盘操作复用同一结果。

认知检查支持单选、多选和顺序题。提交后计算百分比、错误知识点和推荐阶段；80% 为建议通过线，不限制导航到 `/circuit`。

## 7. 后端内容边界

本期后端只更新 `backend/src/content/catalog.ts` 的结构课程内容及相关类型/测试：

- 不新增数据库表。
- 不新增写接口。
- 不改变认证和 API envelope。
- dashboard 静态进度不因为本次页面完成而自动变化。

标准内容依据现有 `docs/design-standards.md` 中的 PX4/ArduPilot 引用，并为工程化教学归纳显式标注来源类型。

## 8. 响应式与无障碍

- 桌面：阶段栏 + 3D 主场景 + 属性/任务面板。
- 平板：阶段横条，场景与面板上下编排；属性可折叠。
- 手机：阶段横向滚动，任务说明和操作位于 3D 场景之前，场景高度受控。
- 交互目标至少 44px；Tabs、进度、题目、反馈使用正确语义。
- 动态任务结果使用 `aria-live`；3D Canvas 提供可理解的名称和操作说明。
- 键盘用户能通过阶段导航、系统/部件列表和表单任务完成整门课程。

## 9. 测试策略

- `model.test.ts`：数据解析、引用完整性、动态进度、任务校验、80% 阈值和结果对象。
- `StructurePage.test.tsx`：查询 loading/error/empty/retry、引导阶段推进、自由探索、下一模块引导。
- 3D 场景在页面测试中 mock；程序化模型描述和选择逻辑使用纯数据/组件测试，避免依赖 jsdom WebGL。
- 后端测试验证 `/api/modules/structure` 返回版本、profile、系统、部件、任务、题目和来源字段。
- 手工验证桌面/平板/手机、WebGL fallback、键盘全流程和 reduced-motion。

## 10. 兼容与回滚

- 路由 `/structure` 和 `/components` 保持不变。
- Query key 继续使用 `['module', 'structure']`。
- 旧页面在新课程组件完成前可整体回退；不拆改 Circuit/Assembly 的编号映射。
- 3D 场景出现兼容问题时可暂时切换到 fallback 视图，不回滚课程数据和任务引擎。
- 当前工作树中的开发启动脚本改动属于上一轮工作，实施和提交时必须单独处理，不能混入本任务提交。
