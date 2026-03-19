# DroneLite - 无人机轻仿真系统

> 教育级无人机轻量级仿真平台，为大专无人机专业学生打造

## 项目简介

DroneLite是一个面向大专院校无人机应用技术专业的Web端虚拟仿真教学平台，提供结构认知、电路连接、无人机组装、故障诊断、飞行仿真等核心功能。

### 核心特性

- 🌐 **Web访问**：无需安装客户端，浏览器即可使用
- 🎯 **教学导向**：专为职业教育设计，理论与实践结合
- 🔧 **八大模块**：结构认知、电路连接、组装、故障诊断、飞行仿真等
- 📊 **智能评估**：自动评分系统，实时反馈学习效果
- 🔍 **故障模拟**：真实故障场景，培养诊断排障能力
- 📱 **跨平台**：支持PC、平板等多种设备

## 项目状态

### ✅ 已完成（V1.0.0）

**第一阶段：调研与设计**
- ✅ 行业调研报告：完成无人机仿真系统市场分析
- ✅ 技术选型设计：确定React+Node.js技术栈
- ✅ 项目脚手架：前后端开发环境搭建完成

**第二阶段：核心开发**
- ✅ UI/UX原型设计：完整的响应式界面设计
- ✅ 组件知识库建立：详细的组件参数和兼容性规则
- ✅ 电路仿真模块：图形化电路编辑器和验证系统
- ✅ 3D组装仿真模块：步骤化组装流程和实时评分
- ✅ 故障诊断系统：多种故障场景和诊断工具
- ✅ 教学管理系统：学习进度跟踪和成绩管理

**第三阶段：测试与交付**
- ✅ 单元测试：前端和后端测试覆盖
- ✅ 质量验证：完整的功能测试清单
- ✅ 部署文档：详细的安装部署指南
- ✅ 用户手册：完整的使用说明

### 📋 计划中（V2.0）

- VR界面支持
- 更多无人机类型
- 高级故障场景
- 多人协作功能
- 移动端优化

## 快速开始

### Windows 一键启动（推荐）

在项目根目录直接双击或执行：

```powershell
./start-dev.bat
```

停止服务：

```powershell
./stop-dev.bat
```

默认地址：
- 前端：`http://localhost:5173`
- 后端健康检查：`http://localhost:3001/health`

### 环境要求

- Node.js 18+
- npm 或 yarn
- PostgreSQL 14+（生产环境推荐）
- Redis 6+（生产环境推荐）

### 前端设置

```bash
cd frontend
npm install
npm run dev
```

前端服务将在 `http://localhost:5173` 启动

### 后端设置

```bash
cd backend
npm install
npm run dev
```

后端服务将在 `http://localhost:3001` 启动

### 环境配置

创建 `backend/.env` 文件：

```env
NODE_ENV=development
PORT=3001

# CORS
CORS_ORIGIN=http://localhost:5173

# JWT
JWT_SECRET=your-secret-key-change-this

# 数据库（可选）
DATABASE_URL=postgresql://user:password@localhost:5432/drone_lite

# Redis（可选）
REDIS_URL=redis://localhost:6379
```

### 测试账户

| 角色 | 用户名 | 密码 |
|------|--------|------|
| 学生 | student@example.com | password |
| 教师 | teacher@example.com | password |
| 管理员 | admin@example.com | password |

## 文档

- [项目交付文档](./PROJECT_DELIVERY.md) - 完整的交付清单和技术细节
- [用户手册](./USER_MANUAL.md) - 用户使用指南
- [部署指南](./DEPLOYMENT.md) - 部署和运维文档
- [质量检查清单](./QUALITY_CHECKLIST.md) - 质量验证标准
- [行业调研报告](./outputs/research/无人机仿真系统行业调研报告.md) - 市场分析和技术调研
- [技术架构文档](./outputs/design/技术架构与设计文档.md) - 详细的技术设计

## 测试

```bash
# 前端测试
cd frontend
npm test

# 后端测试
cd backend
npm test
```

## 最近体验优化（电路布线模块）

- 标准工业布局模板：按机身四象限初始化节点位置
- 自动最小避让：初始加载避免节点重叠
- 浅色画布：提升线缆对比度与可读性
- 方位标识：前/后/左/右 + 机身前向箭头
- 连线分流：同节点多条连线自动分道，减少重叠

## 贡献指南

代码风格检查：

```bash
# 前端
cd frontend
npm run lint:fix
npm run format

# 后端
cd backend
npm run lint:fix
npm run format
```

## 许可证

本项目采用 MIT 许可证。详见 [LICENSE](./LICENSE) 文件。

## 联系方式

项目方：知名软件开发公司
需求方：大专无人机专业教学部
支持邮箱：support@example.com

---

**版本**：V1.0.0
**最后更新**：2026年3月16日
