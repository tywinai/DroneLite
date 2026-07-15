# 精细化 Quad X 程序化教学模型实施计划

## 1. 收紧场景契约

- 在前端模型中新增 `ScenePrimitive` 受控联合类型与运行时白名单。
- 更新后端课程数据中电子部件的 primitive 名称，保持位置、缩放和爆炸偏移兼容。
- 补充解析器测试，验证未知 primitive 被拒绝。

验证：frontend/backend type-check 与模型单元测试。

## 2. 建立程序化部件库

- 新建 `components/structure/scene/`，提取 Quad X 坐标、材质和部件 renderer。
- 精细化机架、中心板、机臂、连接件、起落架和紧固件。
- 精细化四路电机、两叶桨、桨毂、ESC 和固定结构。
- 精细化电池/PDB/电源模块、飞控/减震、GPS、接收机、数传和相机云台。
- 所有 14 个课程部件保持独立选择边界。

验证：类型检查、部件映射纯函数/渲染配置测试、浏览器轮廓检查。

## 3. 关键线束与接口

- 新建受控线束路径配置和 `WireHarness`。
- 实现强电、三相和信号线的材质/线径区分。
- 根据整机、爆炸和系统分层状态调整线束显示强度。
- 确保线束不拦截部件点击，不破坏 fallback。

验证：路径引用完整性测试、系统模式浏览器检查。

## 4. 选择反馈与教学标记

- 用边缘高亮和材质提亮替代整体缩放。
- 根据 `relatedComponentIds` 保留关联部件，轻度弱化无关部件。
- 优化机头、M1–M4、CW/CCW、飞控箭头和 GPS 朝向标记。
- 优化标签引线与移动端重叠控制。

验证：部件选择、方向映射、移动端标签可读性。

## 5. 场景、光照与性能

- 优化 Canvas 相机、主/辅/轮廓光、阴影与接地面。
- 复用 geometry/material，按需要使用实例化与 memo。
- 保持 `frameloop="demand"`、懒加载和无持续动画。
- 桌面/移动使用同一模型细节，仅调节不改变内容的渲染参数。

验证：生产构建 chunk、Chrome 场景加载与交互检查。

## 6. 回归与最终验收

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

- 检查整机、爆炸和系统分层视图。
- 检查 1440×900、768×1024、390×844。
- 验证 Canvas/替代视图、键盘/列表路径、复位视角和页面无横向溢出。
- 截图对比现有模型，确认关键部件可从轮廓直接辨认。

## Risk and Rollback

- 高风险文件：`StructureScene3D.tsx`、新 scene 部件库、`model.ts` 和后端课程 primitive 数据。
- 先建立受控 primitive 与部件映射，再逐系统替换几何，保证每一步可回退。
- 如果阴影或线束造成性能问题，优先降低渲染参数和复用资源，不删除移动端模型细节。
- 当前未提交的一键开发脚本与 `.claude/` 配置不属于本任务，实施与提交时继续隔离。
