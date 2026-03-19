import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

const app = express();
const PORT = 3002;

// 中间件
app.use(helmet());
app.use(cors());
app.use(express.json());

// 健康检查
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// 测试路由
app.get('/api/test', (req, res) => {
  res.json({ message: 'Server is working!' });
});

// 无人机组件接口
app.get('/api/components', (req, res) => {
  res.json({
    success: true,
    data: [
      {
        id: 'comp-001',
        name: '2212无刷电机',
        type: 'motor',
        category: 'motor',
        icon: 'motor',
        description: '2212 KV1000 无刷电机，适用于3-4S电池',
      },
      {
        id: 'comp-002',
        name: '1045螺旋桨',
        type: 'propeller',
        category: 'propeller',
        icon: 'propeller',
        description: '10x4.5英寸双叶螺旋桨，尼龙材质',
      },
      {
        id: 'comp-003',
        name: '飞控板',
        type: 'flight_controller',
        category: 'flight_controller',
        icon: 'fc',
        description: 'STM32F4飞控板，集成IMU和气压计',
      },
      {
        id: 'comp-004',
        name: '电调',
        type: 'esc',
        category: 'esc',
        icon: 'esc',
        description: '20A电调，支持PWM信号',
      },
      {
        id: 'comp-005',
        name: '3S锂电池',
        type: 'battery',
        category: 'battery',
        icon: 'battery',
        description: '2200mAh 3S锂电池，25C放电倍率',
      },
    ],
  });
});

// 实验接口
app.get('/api/experiments', (req, res) => {
  res.json({
    success: true,
    data: [
      {
        id: 'exp-001',
        title: '四旋翼结构认知',
        description: '认识四旋翼无人机的基本结构和各组件功能',
        category: 'structure',
        difficulty: 'beginner',
        duration: 30,
      },
      {
        id: 'exp-002',
        title: '电路连接基础',
        description: '学习无人机各组件的正确连接方式',
        category: 'circuit',
        difficulty: 'intermediate',
        duration: 45,
      },
      {
        id: 'exp-003',
        title: '无人机组装实训',
        description: '按照标准流程完成无人机组装',
        category: 'assembly',
        difficulty: 'intermediate',
        duration: 60,
      },
      {
        id: 'exp-004',
        title: '故障诊断演练',
        description: '识别和修复无人机常见故障',
        category: 'fault',
        difficulty: 'advanced',
        duration: 45,
      },
    ],
  });
});

// 成绩接口
app.get('/api/grades', (req, res) => {
  res.json({
    success: true,
    data: [
      {
        id: 'grade-001',
        studentId: 'student-001',
        experimentId: 'exp-001',
        experimentTitle: '四旋翼结构认知',
        score: 95,
        maxScore: 100,
        completedAt: '2026-03-15T10:30:00Z',
        passed: true,
      },
      {
        id: 'grade-002',
        studentId: 'student-001',
        experimentId: 'exp-002',
        experimentTitle: '电路连接基础',
        score: 88,
        maxScore: 100,
        completedAt: '2026-03-15T14:20:00Z',
        passed: true,
      },
    ],
  });
});

app.get('/api/grading/student/1', (req, res) => {
  res.json({
    success: true,
    data: {
      grades: [
        {
          id: 'grade-001',
          experimentId: 'exp-001',
          experimentTitle: '四旋翼结构认知',
          score: 95,
          maxScore: 100,
          completedAt: '2026-03-15T10:30:00Z',
          passed: true,
        },
      ],
      stats: {
        total: 1,
        passed: 1,
        averageScore: 95,
      },
    },
  });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`🚀 Test server running on port ${PORT}`);
  console.log(`🏥 Health check: http://localhost:${PORT}/health`);
  console.log(`📁 Components: http://localhost:${PORT}/api/components`);
});
