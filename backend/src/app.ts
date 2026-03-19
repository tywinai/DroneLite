import express from 'express';
import cors from 'cors';
import { dashboard, experimentCatalog, moduleSnapshots, users } from './mock/data.js';

const app = express();

app.use(
  cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'drone-lite-backend',
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  const user = users.find((item) => item.email === email && item.password === password);

  if (!user) {
    res.status(401).json({
      success: false,
      error: 'INVALID_CREDENTIALS',
      message: '邮箱或密码错误。',
    });
    return;
  }

  res.json({
    success: true,
    data: {
      token: `mock-token-${user.id}`,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    },
  });
});

app.get('/api/dashboard', (_req, res) => {
  res.json({
    success: true,
    data: dashboard,
  });
});

app.get('/api/experiments', (_req, res) => {
  res.json({
    success: true,
    data: experimentCatalog,
  });
});

app.get('/api/modules/:key', (req, res) => {
  const snapshot = moduleSnapshots[req.params.key];

  if (!snapshot) {
    res.status(404).json({
      success: false,
      error: 'MODULE_NOT_FOUND',
      message: '未找到对应模块。',
    });
    return;
  }

  res.json({
    success: true,
    data: snapshot,
  });
});

app.get('/api/learning/summary', (_req, res) => {
  res.json({
    success: true,
    data: moduleSnapshots.learning.content,
  });
});

app.get('/api/grading/summary', (_req, res) => {
  const learning = moduleSnapshots.learning.content as {
    summary: { average: number; completed: number; total: number; duration: number };
  };

  res.json({
    success: true,
    data: {
      averageScore: learning.summary.average,
      completedModules: learning.summary.completed,
      totalModules: learning.summary.total,
      durationHours: learning.summary.duration,
    },
  });
});

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: 'NOT_FOUND',
    message: '请求的资源不存在。',
  });
});

export default app;
