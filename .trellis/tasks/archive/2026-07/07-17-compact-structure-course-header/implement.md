# 统一实训页头实施计划

## Implementation Checklist

- [x] 在 workbench 组件中实现共享 `TrainingHeader` 与类型安全的可选进度契约。
- [x] 新增训练页头 Portal 上下文，并在 `MainLayout`/`Header` 中实现合并顶栏插槽。
- [x] 同步训练路由的壳层网格行、桌面侧栏粘性偏移和移动端非粘性行为。
- [x] 增加壳层测试，验证训练页头只在合并顶栏中出现且普通页面不受影响。
- [x] 迁移结构认知页并删除重复的页面局部页头/进度样式。
- [x] 迁移电路连接页并压缩当前系统或检查阶段上下文区。
- [x] 迁移装配实训页并移除重复指标面板。
- [x] 迁移故障诊断页，将测量进度放入共享页头。
- [x] 迁移飞行仿真页，将进度条并入共享页头并保留紧凑阶段轨道。
- [x] 更新受影响页面测试，覆盖共享页头进度、操作和阶段语义。
- [x] 运行目标测试、Lint、类型检查、生产构建和完整测试。
- [x] 浏览器验证五个模块的桌面/移动布局、交互、溢出和运行时错误。
- [x] 更新前端规范、完成最终 diff 审查并制定中文提交计划。

## Validation Commands

```bash
cd frontend && npm run lint
cd frontend && npm run type-check
cd frontend && npm run build
cd frontend && npm test -- --run
```

## Risk And Rollback Points

- 共享组件不得读取训练业务状态或课程数据，只渲染页面传入的展示信息。
- 普通页面继续使用原 `PageHeader`，防止全局样式变更扩大影响范围。
- 删除重复摘要前，确认其每一项信息在共享页头或当前任务区仍有等价出口。
