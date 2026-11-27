# DroneLite - 无人机轻仿真系统

DroneLite 是面向无人机应用技术专业的 Web 端虚拟实训平台，提供结构认知、电路连接、无人机装配、故障诊断和飞行训练等教学模块。

## 当前运行基线

- React + Vite 前端，默认地址 `http://localhost:5173`
- Express 后端，默认地址 `http://localhost:3001`
- PostgreSQL 16 由 Docker Compose 提供
- 数据库账号认证，JWT 访问令牌保存在浏览器 `sessionStorage`
- 课程内容保存在版本化代码目录中；教师班级、学生账号、账号状态与管理审计已持久化到 PostgreSQL
- 单模块教学任务、发布时课程快照、收件学生范围、全班/个人截止策略和考核追加次数已持久化到 PostgreSQL
- 训练尝试、带版本号的 checkpoint、关键事件、幂等键、服务端自动评分和教师评价版本已持久化到 PostgreSQL；前端训练会话核心（`TrainingSessionController` 与训练 API 客户端）已就绪
- 结构认知、电路连接、装配实训、故障诊断和飞行仿真五个模块均已注册服务端评分适配器，按 `(模块, 评分版本)` 双键提供确定性 0–100 自动分、分项明细和考核反馈保密；评分版本不匹配的陈旧任务仍返回 `MODULE_NOT_READY` 且不产生训练写入
- 学生任务的 `trainingAvailable` 由服务端 registry 是否登记对应适配器决定，不再硬编码；五模块工作台到训练会话的纯桥接（`features/training/modules/*Bridge.ts`）已就绪并测试，页面接线仍是后续子任务
- 教师聚合特性（`/api/teacher/overview`、`/api/teacher/assignments/:id/results`、`/api/teacher/students/:studentId/profile`）与学生 `/api/learning/summary` 均基于共享学情投影 `projectAssignmentLearning`/`projectSelfPracticeLearning`，教师端与学生端口径一致，且不泄漏课程快照、存储 checkpoint 或内部反馈；教师任务详情页展示结果分布与逐生结果、评价编辑/发布对话框、学生学情详情页已接入

## 环境要求

- Node.js 18+
- npm
- Docker Desktop 或可用的 Docker daemon（含 Docker Compose）

## 本地启动

### 开发阶段一键运行（推荐）

macOS / Linux：

```bash
./start-dev.sh
```

Windows：

```powershell
.\start-dev.ps1
```

首次启动会自动检查依赖和 `.env`，定位 Docker CLI，按需启动 Docker Desktop 并等待其就绪，然后启动 PostgreSQL、执行增量迁移和本地账号 seed，再依次启动后端与前端。运行状态和日志保存在 `.run/`（已忽略）。macOS 即使没有把 Docker Desktop 的 CLI 加入 `PATH`，脚本也会识别其标准安装位置。

Vite 和 `tsx watch` 会自动处理前端 HMR 与后端源码重载，普通代码修改无需手动重启。修改环境变量、依赖或需要彻底重启时使用：

```bash
./restart-dev.sh
```

Windows 对应 `.\restart-dev.ps1`。快速重启会检查依赖变化、执行增量迁移，但默认跳过 seed。停止服务：

```bash
./stop-dev.sh
```

Windows 对应 `.\stop-dev.ps1`。数据库容器默认保持运行，以缩短下一次启动时间；需要停止数据库时单独执行 `docker compose stop db`。

查看当前状态可运行 `./status-dev.sh`，Windows 使用 `.\status-dev.ps1`。

常用选项：

```text
--install      强制重新安装依赖
--seed         快速重启时也刷新本地教学账号
--skip-seed    完整启动时跳过 seed
--no-docker    使用 DATABASE_URL 指向的已有数据库
```

如果 Docker 安装在非标准位置，可显式指定 CLI 路径后再启动：

```bash
DRONELITE_DOCKER=/path/to/docker ./start-dev.sh
```

启动失败时会区分 Docker CLI 缺失、Compose 不可用、Docker daemon 未运行和服务就绪超时，不再只输出底层的 `spawn docker ENOENT`。

### 手动启动

1. 安装依赖：

```bash
cd backend
npm install

cd ../frontend
npm install
```

2. 创建后端环境文件：

```bash
cp backend/.env.example backend/.env
```

Windows PowerShell 可使用：

```powershell
Copy-Item backend/.env.example backend/.env
```

3. 在项目根目录启动 PostgreSQL：

```bash
docker compose up -d db
```

4. 初始化表结构和本地教学账号：

```bash
cd backend
npm run migrate
npm run seed
```

5. 分别启动后端和前端：

```bash
cd backend
npm run dev
```

```bash
cd frontend
npm run dev
```

可用以下端点确认服务状态：

```text
http://localhost:3001/health
http://localhost:3001/ready
```

`/ready` 会验证后端是否能够连接 PostgreSQL。

## 环境配置

`backend/.env.example` 提供所有必填变量：

```env
PORT=3001
DATABASE_URL=postgresql://postgres:postgres@localhost:5434/drone_lite
DATABASE_SSL=false
JWT_SECRET=replace-with-a-long-local-development-secret
JWT_EXPIRES_IN=8h
CORS_ORIGIN=http://localhost:5173
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

请在非本地环境替换 `JWT_SECRET`、数据库连接字符串和数据库密码。

## 本地测试账户

运行 `npm run seed` 后可使用以下账号登录：

| 角色 | 邮箱 | 密码 |
|------|------|------|
| 学生 | `student@example.com` | `password` |
| 教师 | `teacher@example.com` | `password` |

教师登录后默认进入 `/teacher`，可创建、重命名和归档本人班级，并在班级名册中新增、导入、移班、启停和重置学生账号。CSV 导入表头固定为：

```text
name,email,studentNumber,temporaryPassword
```

教师可在 `/teacher/tasks` 创建仅包含一个训练模块的练习或考核任务，在详情页发布、延期、关闭/重开、显式同步新增学生，并为个人设置截止覆盖或追加考核次数。学生在实训中心看到本人真实任务并可进入 `/assignments/:assignmentId` 查看服务端时间状态；正式训练记录接入前不会显示伪造的开始、保存或提交操作。

学生使用临时密码首次登录或密码被教师重置后，必须先完成改密；停用账号的已有会话会在下一次受保护请求时失效。

## 文档

- 当前运行、部署、账号和验证命令以本 README 为准。
- [项目交付文档](./PROJECT_DELIVERY.md)、[用户手册](./USER_MANUAL.md)、[部署指南](./DEPLOYMENT.md) 和 [质量检查清单](./QUALITY_CHECKLIST.md) 为早期原型交付资料，仅用于追溯设计背景。
- [行业调研报告](./outputs/research/无人机仿真系统行业调研报告.md) - 市场分析和技术调研
- [技术架构文档](./outputs/design/技术架构与设计文档.md) - 详细的技术设计

## 测试

```bash
# 前端
cd frontend
npm run lint
npm run type-check
npm run build
npm test -- --run

# 后端
cd ../backend
npm run lint
npm run type-check
npm run build
npm test -- --run
```

## 贡献指南

代码风格检查：

```bash
# 前端
cd frontend
npm run lint:fix
npm run format

# 后端
cd ../backend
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

**最后更新**：2026年7月26日
