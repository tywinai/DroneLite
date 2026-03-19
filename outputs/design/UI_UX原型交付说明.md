# 无人机轻仿真系统 UI/UX 原型交付说明

## 一、交付概述

本文档详细说明已完成设计的无人机轻仿真系统UI/UX原型，包括设计理念、实现细节、技术规范和后续开发指导。

**交付日期**: 2024-03-16
**设计版本**: v1.0
**适用范围**: 大专无人机专业教学平台

---

## 二、设计理念与美学方向

### 2.1 设计哲学
**"工业未来主义" (Industrial Futuristic)**

- 核心理念：专业工程工具 × 现代科技美学
- 设计参考：DJI Ground Station、PX4 QGroundControl、SolidWorks
- 视觉特征：精确、层次、技术感、清晰的数据呈现

### 2.2 关键设计决策

#### 字体系统
```
展示字体 - Rajdhani (开源Google字体)
  用途：大标题、强调文字
  特点：方正、技术感、强烈视觉冲击力

等宽字体 - JetBrains Mono
  用途：代码、数据、技术标签
  特点：精确、等宽对齐、专业感

正文字体 - Inter
  用途：正文、说明、界面文字
  特点：清晰、易读、中性现代
```

#### 色彩系统
```
主色调：科技蓝 (#5C7AFF)
  用途：主交互、激活状态、核心功能

辅助色：成功绿 (#00B288)
  用途：完成状态、正确连接、在线状态

警告色：琥珀橙 (#FF8F00)
  用途：警告信息、次要状态、注意提示

危险色：警示红 (#CC0000)
  用途：错误状态、危险警告、断开连接

基色调：深空灰 (#0A0D14 ~ #111827)
  用途：系统背景、面板基底，创造沉浸式体验
```

### 2.3 差异化要点

| 竞品对比 | 本设计优势 |
|---------|-----------|
| 传统工具灰白界面 | 深色沉浸式系统 |
| 通用Inter字体 | 独特Rajdhani + JetBrains Mono组合 |
| 扁平化设计 | 多层阴影、发光效果、深度感 |
| 标准蓝红配色 | 精准控制的科技色彩系统 |
| 简单交互 | 丰富微交互、动态反馈 |

---

## 三、文件结构说明

### 3.1 设计系统文件

```
frontend/src/types/
├── design-system.ts      # 完整设计令牌系统
│   ├── 标点符号系统
│   ├── 色彩调色板
│   ├── 间距系统
│   ├── 圆角系统
│   ├── 阴影系统
│   ├── 动画缓动
│   ├── 动画时长
│   └── Z-Index层级
│
└── drone.ts               # 无人机领域类型定义
    ├── 组件类型枚举
    ├── 无人机机型
    ├── 端口连接类型
    ├── 故障类型
    ├── 实验模式
    └── 完整数据接口
```

### 3.2 组件模块文件

```
frontend/src/components/
├── Layout/
│   ├── Header.tsx         # 顶部导航栏
│   └── Layout.tsx         # 主布局容器
│
└── Modules/
    ├── StructureCognitive/      # 结构认知模块
    │   └── StructureCognitive.tsx
    │
    ├── ComponentLibrary/        # 组件库模块
    │   └── ComponentLibrary.tsx
    │
    ├── CircuitConnection/       # 电路连接模块
    │   └── CircuitConnection.tsx
    │
    ├── Assembly/                # 组装仿真模块
    │   └── AssemblyModule.tsx
    │
    ├── FaultDiagnosis/          # 故障诊断模块
    │   └── FaultDiagnosisModule.tsx
    │
    ├── FlightSimulation/        # 飞行仿真模块
    │   └── FlightSimulationModule.tsx
    │
    └── TeachingManagement/      # 教学管理模块
        └── TeachingManagementModule.tsx
```

### 3.3 样式文件

```
frontend/src/
└── global.css           # 全局样式与设计系统实现
    ├── CSS变量定义
    ├── 基础重置
    ├── 工具类
    ├── 动画关键帧
    └── 响应式规则
```

---

## 四、模块详细设计

### 4.1 结构认知模块 (StructureCognitiveModule)

**设计亮点**：
- 爆炸视图切换：一键展开/收起组件
- 系统筛选：点击系统按钮高亮对应组件
- 技术网格背景：工程绘图纸风格
- 分步教学引导：底部浮动导航栏

**交互流程**：
1. 进入模块→显示完整无人机3D模型
2. 点击系统按钮（如"动力"）→相关组件高亮
3. 组件悬停→显示中英文名称+功能简介
4. 组件点击→右侧面板显示详细参数
5. 切换"爆炸视图"→所有组件分离展示

**技术实现要点**：
- 状态：`explodedView: boolean`, `selectedSystem: string | null`
- 视觉：SVG图形，通过transform实现爆炸效果
- 配色：系统颜色在`systems`数组中定义

### 4.2 组件库模块 (ComponentLibraryModule)

**设计亮点**：
- 分类侧边栏：按类别浏览（电机、电调、桨叶等）
- 组件卡片网：响应式网格布局
- 智能筛选：搜索+分类组合
- 参数验证：实时显示兼容性警告
- 教学等级标记：入门/进阶/高级

**交互流程**：
1. 选择左侧分类→右侧显示该类组件
2. 输入搜索关键词→实时过滤列表
3. 点击组件卡片→右侧面板显示详情
4. 查看参数面板→显示电气/机械参数
5. 点击"加入配置"→添加到当前配置

**数据结构**：
```typescript
// 组件定义示例
{
  id: 'motor-2212',
  name: '2212 KV980',
  nameEn: '2212 980KV',
  kv: 980,              // KV值
  current: 15,          // 最大电流(A)
  voltage: '11.1V',     // 工作电压
  thrust: 850,          // 最大推力(g)
  price: 45,            // 价格(元)
  level: 'beginner'     // 教学等级
}
```

### 4.3 电路连接模块 (CircuitConnectionModule)

**设计亮点**：
- 多层视图：电源层/信号层/全览切换
- 实时验证：连线时检测兼容性
- 颜色编码：正负极/信号线/地线区分
- 缩放控制：支持画布缩放
- 连接状态：有效/警告/错误/未连接

**交互流程**：
1. 从左侧拖拽组件到画布
2. 从组件端口拖出连线
3. 拖至目标端口→系统检测兼容性
4. 绿色高亮→允许连接
5. 红色标记→禁止连接（显示原因）
6. 点击"检查连线"→验证整个电路

**端口颜色系统**：
```
电源正极: #FF4444 (red) + "+" 符号
电源负极: #2A2A35 (dark) + "-" 符号
信号线:   #5C7AFF (blue) + "◆" 符号
地线:     #10B981 (green) + "⏚" 符号
```

### 4.4 组装仿真模块 (AssemblyModule)

**设计亮点**：
- 步骤导航：可折叠的左侧步骤列表
- 实时评分：每步完成即评分
- 提示系统：三级提示强度（最小/标准/详细）
- 组件仓库：当前步骤所需组件
- 3D工作区：拖拽组装操作

**交互流程**：
1. 查看当前步骤说明
2. 从组件仓库拖拽组件
3. 放置到正确位置→系统验证
4. 完成步骤→显示得分
5. 点击"下一步"→进入下一环节

**评分规则**：
- 正确组件选择：50%分数
- 正确安装位置：30%分数
- 正确安装方向：20%分数
- 错误操作：根据严重程度扣分

### 4.5 故障诊断模块 (FaultDiagnosisModule)

**设计亮点**：
- 五阶段流程：观察→分析→定位→修复→验证
- 测量工具：万用表/电压表/测速仪/姿态仪
- 视频回放：慢放查看故障现象
- 诊断笔记：记录分析过程
- 可能原因列表：按概率排序

**交互流程**：
1. 观看回放视频→记录故障现象
2. 点击可能原因→查看详情
3. 选择测量工具→查看数据
4. 定位故障位置→点击确认
5. 执行修复操作→验证结果

**计分规则**：
```
观察阶段: 3分 (准确描述症状)
分析阶段: 4分 (制定合理方案)
定位阶段: 5分 (正确位置)
修复阶段: 5分 (彻底解决)
验证阶段: 3分 (确认效果)
总分: 20分
```

### 4.6 飞行仿真模块 (FlightSimulationModule)

**设计亮点**：
- 飞行模式切换：悬停/前飞/返航
- 实时遥测：高度/速度/GPS/电池状态
- 电机输出：四电机实时输出百分比
- PID参数可视化
- 控制面板：油门/俯仰/横滚/偏航

**交互流程**：
1. 选择飞行模式
2. 调整控制杆→无人机响应
3. 查看左侧控制面板→当前输入
4. 查看右侧遥测数据→飞行状态
5. 调整PID参数→改善飞行

**遥测数据结构**：
```typescript
{
  altitude: 2.5,      // 高度(m)
  speed: 0,           // 速度(m/s)
  battery: 75,        // 电池剩余(%)
  voltage: 11.8,      // 电压(V)
  motors: [82,80,83,81], // 四电机输出(%)
  gps: 8,             // GPS卫星数
  mode: 'ALT_HOLD'    // 当前模式
}
```

### 4.7 教学管理模块 (TeachingManagementModule)

**设计亮点**：
- 选项卡导航：实验/学生/数据分析
- 实验卡片：进度、分数、状态一目了然
- 快捷统计：班级数据汇总
- 等级分布：可视化成绩分布
- 批量操作：导入/导出功能

**交互流程**：
1. 查看实验列表
2. 点击"详情"→查看学生完成情况
3. 点击"编辑"→修改实验配置
4. 切换标签→查看学生管理
5. 分析数据→查看图表与报告

---

## 五、技术规范

### 5.1 响应式断点

```javascript
// 100%可工作
export const breakpoints = {
  sm: '640px',   // 手机 - 单栏布局
  md: '768px',   // 平板 - 双栏布局
  lg: '1024px',  // 桌面 - 三栏标准布局
  xl: '1280px',  // 宽屏 - 内容居中
}
```

### 5.2 动画规范

```javascript
// 缓动函数
easing: {
  'ease-out': 'cubic-bezier(0.215, 0.61, 0.355, 1)',
  'ease-in-out': 'cubic-bezier(0.645, 0.045, 0.355, 1)',
  'snap': 'cubic-bezier(0.07, 0.95, 0.6, 1)',
}

// 动画时长
duration: {
  'fast': '150ms',   // 微交互
  'base': '300ms',   // 标准过渡
  'slow': '500ms',   // 复杂动画
}
```

### 5.3 组件Prop规范

所有组件应遵循以下Prop结构：

```typescript
interface ComponentProps {
  // 基础Props
  className?: string
  style?: React.CSSProperties

  // 状态Props
  disabled?: boolean
  active?: boolean
  loading?: boolean

  // 事件Props
  onClick?: (e: React.MouseEvent) => void
  onHover?: (hovered: boolean) => void

  // 布局Props
  width?: string | number
  height?: string | number

  // 数据Props（视组件而定）
  data?: any[]
  selected?: string
}
```

### 5.4 色弱友好设计

```css
/* 在CSS中实现 */
.port-positive .icon::after {
  content: '+';
}

.port-negative .icon::after {
  content: '-';
}

.port-ground .icon::after {
  content: '⏚';
}

.button .icon {
  /* 除了颜色外还有图标辅助 */
}
```

---

## 六、后续开发指南

### 6.1 迁移到真实项目

步骤1：替换占位图形
```
当前: SVG简单图形
迁移到:
├── Three.js 3D模型 (GLTF格式)
├── 工业级组件库 (CAD导出)
└── 动画库 (Framer Motion / Three.js动画)
```

步骤2：连接后端API
```
// 创建API服务层
frontend/src/services/
├── api.ts           # 基础API客户端
├── componentApi.ts  # 组件数据API
├── experimentApi.ts # 实验管理API
└── authApi.ts       # 认证API
```

步骤3：状态管理选型
```
推荐方案：Zustand
  - 轻量级
  - API简洁
  - TypeScript友好

备选方案：Redux Toolkit
  - 更复杂项目
  - 需要完整中间件支持
```

### 6.2 3D实现建议

#### 技术栈选项

选项1：Three.js（推荐）
```
优点：
- 功能完整
- 社区成熟
- 文档丰富

适用场景：
- 复杂3D场景
- 需要高度定制化
```

选项2：React Three Fiber (R3F)
```
优点：
- React组件化
- 开发体验好
- 易于维护

适用场景：
- React项目
- 需要响应式设计
```

#### 性能优化策略

```javascript
// LOD(Level of Detail)策略
const lodLevels = {
  distance: {
    far: {
      segments: 8,
      material: 'basic'
    },
    mid: {
      segments: 16,
      material: 'phong'
    },
    near: {
      segments: 32,
      material: 'pbr'
    }
  }
}

// 视锥体剔除
// 渲染时自动实现，Three.js内置

// 实例化渲染
// 对于大量相同组件（如电机）
const instancedMesh = new THREE.InstancedMesh(
  geometry,
  material,
  count
)
```

### 6.3 测试计划

#### 视觉回归测试
```
工具方案：
├── Percy
├── Chromatic
└── 自建截图对比

测试覆盖：
├── 所有模块主界面
├── 关键交互状态
├── 响应式断点
└── 暗色/亮色主题
```

#### 功能测试
```typescript
// 示例测试用例
describe('CircuitConnectionModule', () => {
  it('should validate connection compatibility', () => {
    const result = validateConnection('battery_pos', 'esc_neg')
    expect(result.isValid).toBe(false)
    expect(result.error).toBe('Polarity mismatch')
  })

  it('should show warning for voltage mismatch', () => {
    const result = validateConnection('battery_3s', 'motor_4s_only')
    expect(result.isValid).toBe(true)
    expect(result.warnings).toContain('Voltage range warning')
  })
})
```

### 6.4 性能基准

```
操作                 目标          测量方法
─────────────────────────────────────────────────
首次加载时间          < 3s         Lighthouse
模块切换              < 500ms      React Profiler
3D模型加载            < 2s         Three.js加载器
电路检查              < 200ms      Performance API
连线操作              < 16ms       requestAnimationFrame
```

---

## 七、设计资源交付

### 7.1 字体资源

```
Google Fonts引入:
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500&family=Rajdhani:wght@400;500;600;700&display=swap" rel="stylesheet">

本地部署（生产环境）：
font-family目录/
├── Inter/
│   ├── Inter-Regular.woff2
│   ├── Inter-Medium.woff2
│   └── Inter-SemiBold.woff2
├── JetBrainsMono/
│   ├── JetBrainsMono-Regular.woff2
│   └── JetBrainsMono-Medium.woff2
└── Rajdhani/
    ├── Rajdhani-Regular.woff2
    ├── Rajdhani-Medium.woff2
    ├── Rajdhani-SemiBold.woff2
    └── Rajdhani-Bold.woff2
```

### 7.2 图标资源

推荐图标库：
```
主库: Lucide Icons (MIT License)
  网址: https://lucide.dev/
  特点: 清晰、统一、多格式

备选: Phosphor Icons
  网址: https://phosphoricons.com/
  特点: 更多图标、渐变填充

自定义图标需求：
需使用SVG格式，保持一致的风格
```

### 7.3 3D模型资源

```
模型格式规范：
├── GLTF 2.0 (推荐)
├── FBX
└── OBJ (仅静态网格)

模型要求：
├── 面数合理 (<10,000三面体)
├── 法线正确
├── UV映射清晰
└── 多LOD级别

材质要求：
├── PBR材质
├── 分离贴图(diffuse, normal, roughness, metallic)
├── 合理尺寸(最高2K)
└── 命名规范(材质_贴图_分辨率)
```

---

## 八、常见问题解答

### Q1: 如何更改主题色？
A: 在 `design-system.ts` 中修改 `colors.primary` 的HEX值，全局CSS变量会自动更新。

### Q2: 如何添加新的组件类型？
A: 在 `drone.ts` 中扩展 `ComponentCategory` 枚举，同时更新对应的类型定义。

### Q3: 3D场景性能不佳怎么办？
A: 检查：
1. 模型面数是否过多
2. 是否启用了不必要的阴影
3. 是否有大量实例化渲染机会
4. 查看Three.js性能统计

### Q4: 如何支持国际化？
A: 使用React i18next，在 `locales/` 目录下创建语言文件，所有用户可见字符串使用 `t()` 函数包裹。

### Q5: 如何添加新的动画？
A: 在 `global.css` 中定义 `@keyframes`，然后在组件中应用 `.animate-*` 类。

---

## 九、支持与联系

**设计团队**: 前端设计团队
**版本**: v1.0
**更新日期**: 2024-03-16

**技术支持**:
- 设计问题：查看 `UI_UX设计规范.md`
- 实现问题：查看 `技术架构与设计文档.md`
- 代码示例：查看 `/frontend/src/components/Modules/` 目录

---

**文档结束**

> 本交付说明包含UI/UX原型的完整实现细节，可直接指导后续开发工作。如有疑问，请参考对应模块的源代码和设计规范文档。
