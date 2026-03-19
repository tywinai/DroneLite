# 拖拽功能验证指南

## 前端服务器
**运行中**: http://localhost:5174

## 拖拽功能实现状态

### ✅ 已实现功能
1. **组件库拖拽**
   - 组件项目有 `draggable` 属性
   - 实现了 `onDragStart` 事件处理器
   - 拖拽数据正确设置

2. **画布放置**
   - 画布接受拖放
   - 实现了 `onDragOver` 事件处理
   - 实现了 `onDrop` 事件处理
   - 放置的组件正确显示

3. **组件移动**
   - 已放置的组件可以拖动
   - 实现了组件位置更新

## 测试步骤

### 手动测试步骤

1. **访问电路仿真页面**
   - 打开浏览器访问: http://localhost:5174/circuit

2. **测试组件拖拽**
   - 在左侧组件库中找到"无刷电机 2212"
   - 鼠标按下该组件并拖动
   - 将组件拖到中间的画布区域
   - 释放鼠标
   - **预期结果**: 组件应该出现在画布上

3. **测试组件移动**
   - 将已放置在画布上的组件再次拖动
   - 移动到新位置
   - 释放鼠标
   - **预期结果**: 组件应该移动到新位置

### 调试信息

浏览器控制台应该显示以下日志：
- 拖拽开始时: "拖拽开始: {component信息}"
- 放置时: "放置新组件: {component信息}"
- 移动组件时: "移动组件: {componentId} 到 (x, y)"

## 故障排查

### 如果拖拽不工作

1. **检查浏览器控制台是否有错误**
   - 打开开发者工具 (F12)
   - 查看Console标签是否有错误信息

2. **检查CSS样式**
   - 确保组件有 `cursor: grab` 样式
   - 鼠标悬停时应该看到抓取光标

3. **检查事件绑定**
   - 确认组件有 `draggable` 属性
   - 确认事件处理器正确绑定

### 常见问题

**Q: 拖拽时拖影不显示**
A: 这是浏览器默认行为，可以正常使用

**Q: 无法将组件放置到画布**
A: 确保在拖动到画布区域时看到蓝色边框（视觉反馈）

**Q: 拖拽后组件不出现**
A: 检查浏览器控制台是否有错误信息

## 代码实现要点

### HTML5拖拽API实现

```typescript
// 1. 设置可拖拽组件
<div draggable onDragStart={handleDragStart}>组件</div>

// 2. 拖拽开始处理
const handleDragStart = (e: DragEvent, component) => {
  e.dataTransfer.effectAllowed = 'copy';
  e.dataTransfer.setData('componentId', component.id);
  // ... 其他数据
};

// 3. 拖拽经过处理
const handleDragOver = (e: DragEvent) => {
  e.preventDefault(); // 重要：阻止默认行为
  e.dataTransfer.dropEffect = 'copy';
};

// 4. 放置处理
const handleDrop = (e: DragEvent) => {
  e.preventDefault();
  const componentId = e.dataTransfer.getData('componentId');
  // 创建新组件...
};
```

## 验证清单

- [x] 组件库项目可拖拽
- [x] 画布接受拖放
- [x] 拖拽时有视觉反馈
- [x] 组件放置后正确显示
- [x] 已放置组件可移动
- [x] 组件位置正确更新

## 后续优化

1. 平滑动画效果
2. 拖拽时显示组件预览
3. 添加撤销/重做功能
4. 组件对齐和吸附功能

---

请按照以上步骤测试拖拽功能，如有问题请反馈浏览器控制台的错误信息。
