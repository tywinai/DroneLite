# 装配实训模型与操作体验实施计划

## 1. 课程契约与纯函数

- [x] 抽取装配课程的规范类型、别名归一化和默认课程数据。
- [x] 更新后端装配快照，使部件/步骤字段与规范契约一致，同时保留旧 ID 兼容解析。
- [x] 为 slot、子目标完成判定和归一化增加单元测试。

验证：前后端 type-check；装配 model/parser 测试；现有 `AssemblyPage` 空快照测试。

## 2. 页面状态与任务反馈

- [x] 在 `AssemblyPage` 增加 motor/ESC 子目标状态，保持八步顶层进度。
- [x] 让当前工位按钮、物料卡片、步骤列表和日志显示子目标进度。
- [x] 确认错误部件/错误 slot/重复安装不会污染子目标或顶层进度。

验证：选择、错误尝试、逐件完成、重置和完成态测试。

## 3. 3D 实体与爆炸目标

- [x] 扩展共享 `PartRenderer` 支持单站位电机/ESC 轮廓和 ghost 渲染。
- [x] 更新 `TargetGhost` 使用对应 primitive 的轮廓、站位和层级偏移，不再使用统一方盒。
- [x] 优化 `AssemblyModel` 的四站位目标、实体落位动画、标签/机头方向和爆炸/合体视觉。
- [x] 保持 Canvas 懒加载、demand 帧循环和 WebGL fallback。

验证：浏览器检查整机/爆炸、ghost 点击、复位视角、安装动画和 390px 布局。

## 4. Fallback 与质量门

- [x] Fallback 展示与 3D 相同的四站位目标和状态文本。
- [x] 补充必要的可访问名称、键盘路径和触控目标检查。
- [x] 运行 frontend/backend lint、type-check、测试和生产构建。
- [x] 对照未提交文件确认只包含本任务相关变更，并记录可回滚文件边界。

建议命令：

```bash
cd frontend && npm run type-check && npm run lint && npm test -- --run && npm run build
cd ../backend && npm run type-check && npm run lint && npm test -- --run && npm run build
```
