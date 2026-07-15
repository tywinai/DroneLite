# 无人机轻仿真系统 - 部署指南

> 历史资料说明：本文档对应早期原型，不代表当前运行基线。当前部署、环境变量、端口、数据库迁移和种子流程请以 [README.md](./README.md) 为准。

## 概述

本文档提供无人机轻仿真系统的完整部署说明，包括前端、后端和可选数据库的部署步骤。

## 系统要求

### 前端
- Node.js 18.x 或更高版本
- npm 或 yarn 包管理器
- 现代浏览器（Chrome 90+、Firefox 88+、Safari 14+、Edge 90+）

### 后端
- Node.js 18.x 或更高版本
- npm 或 yarn 包管理器
- 操作系统：Linux（推荐）、macOS、Windows

### 可选组件
- PostgreSQL 14+（生产环境）
- Redis 6+（生产环境）

## 部署步骤

### 1. 前端部署

#### 开发模式

```bash
cd frontend
npm install
npm run dev
```

前端服务将在 `http://localhost:5173` 运行。

#### 生产构建

```bash
cd frontend
npm install
npm run build
```

构建产物将生成在 `frontend/dist` 目录。

#### 部署到静态服务器

构建完成后，将 `frontend/dist` 目录部署到任意静态文件服务器：

**Nginx 配置示例：**

```nginx
server {
    listen 80;
    server_name your-domain.com;

    root /path/to/frontend/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### 2. 后端部署

#### 环境变量配置

创建 `.env` 文件：

```env
# 服务器配置
NODE_ENV=production
PORT=3001
HOST=0.0.0.0

# CORS配置
CORS_ORIGIN=http://your-frontend-domain.com

# JWT密钥（生产环境必须更改）
JWT_SECRET=your-super-secret-jwt-key-change-this

# 数据库配置（可选）
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your-database-password
DB_NAME=drone_lite

# Redis配置（可选）
REDIS_HOST=localhost
REDIS_PORT=6379
```

#### 开发模式

```bash
cd backend
npm install
npm run dev
```

后端服务将在 `http://localhost:3001` 运行。

#### 生产模式

```bash
cd backend
npm install
npm run build
npm start
```

#### 使用PM2进行进程管理（推荐）

```bash
npm install -g pm2

# 启动应用
pm2 start dist/main.js --name drone-lite-backend

# 设置开机自启
pm2 startup
pm2 save

# 查看日志
pm2 logs drone-lite-backend

# 重启应用
pm2 restart drone-lite-backend
```

#### Docker 部署（可选）

创建 `Dockerfile`：

```dockerfile
FROM node:18-alpine

WORKDIR /app

# 复制依赖文件
COPY package*.json ./
RUN npm ci --only=production

# 复制构建产物
COPY dist ./dist

# 暴露端口
EXPOSE 3001

# 启动应用
CMD ["node", "dist/main.js"]
```

构建和运行：

```bash
docker build -t drone-lite-backend .
docker run -p 3001:3001 --env-file .env drone-lite-backend
```

### 3. 数据库配置（可选）

#### PostgreSQL 设置

```bash
# 创建数据库
createdb drone_lite

# 运行迁移（如果有）
npm run db:migrate
```

#### Redis 设置

确保 Redis 服务正在运行：

```bash
# Linux
sudo systemctl start redis

# macOS
brew services start redis
```

## 验证部署

### 健康检查

后端健康检查端点：

```bash
curl http://localhost:3001/health
```

预期响应：
```json
{
  "status": "ok",
  "timestamp": "2026-03-16T12:00:00.000Z",
  "version": "1.0.0"
}
```

### API 测试

测试组件API：

```bash
curl http://localhost:3001/api/components
```

### 前端访问

在浏览器中访问：
- 开发环境：`http://localhost:5173`
- 生产环境：`http://your-domain.com`

## 监控和日志

### 日志文件

后端日志存储在 `backend/logs` 目录：
- `error.log` - 错误日志
- `combined.log` - 所有日志

### 日志轮转

使用 logrotate 自动管理日志大小：

```bash
# 创建配置文件 /etc/logrotate.d/drone-lite
/path/to/backend/logs/*.log {
    daily
    rotate 14
    compress
    delaycompress
    notifempty
    create 0640 www-data www-data
    sharedscripts
    postrotate
        pm2 reload drone-lite-backend
    endscript
}
```

## 性能优化

### 前端优化

- 启用 Gzip 压缩
- 配置 CDN（如 Cloudflare）
- 使用缓存策略

### 后端优化

- 启用 Redis 缓存
- 配置数据库连接池
- 使用负载均衡（如 Nginx）

## 安全建议

1. 更改默认的 JWT 密钥
2. 使用 HTTPS
3. 配置防火墙规则
4. 定期更新依赖包
5. 启用速率限制
6. 使用强密码

## 故障排除

### 常见问题

**端口被占用：**
```bash
# 查找占用端口的进程
lsof -i :3001

# 终止进程
kill -9 <PID>
```

**依赖安装失败：**
```bash
# 清除 npm 缓存
npm cache clean --force

# 删除 node_modules 重新安装
rm -rf node_modules package-lock.json
npm install
```

**构建错误：**
```bash
# 检查 Node.js 版本
node --version

# 安装正确的版本
nvm install 18
```

## 技术支持

如遇到问题，请检查以下资源：

1. 项目文档：`README.md`
2. API 文档：`http://your-domain.com/api/docs`
3. 日志文件：`backend/logs/`
4. GitHub Issues

## 更新部署

### 更新流程

1. 备份当前版本
2. 拉取最新代码
3. 安装依赖
4. 运行数据库迁移（如有）
5. 构建应用
6. 重启服务
7. 验证更新

### 回滚流程

1. 停止服务
2. 恢复备份
3. 重新部署
4. 重启服务
5. 验证回滚

---

**文档版本：** 1.0.0
**最后更新：** 2026-03-16
