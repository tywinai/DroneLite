import { Router } from 'express';

const router = Router();

/**
 * GET /api/experiments
 * 获取所有实验列表
 */
router.get('/', (req, res) => {
  try {
    // TODO: 从数据库或配置文件读取实验列表
    const experiments = [
      {
        id: 'exp-001',
        title: '四旋翼结构认知',
        type: 'structure',
        difficulty: 'easy',
        description: '学习四旋翼无人机的基本结构和各组件功能',
        estimatedTime: 30,
        learningObjectives: [
          '识别无人机核心组件',
          '理解各组件的作用和连接关系',
          '掌握结构认知方法',
        ],
      },
      {
        id: 'exp-002',
        title: '电路连接基础',
        type: 'circuit',
        difficulty: 'medium',
        description: '完成四旋翼无人机的标准电路连接',
        estimatedTime: 45,
        learningObjectives: [
          '掌握电源分配原则',
          '完成电机、电调、飞控的连接',
          '验证电路连接的正确性',
        ],
      },
      {
        id: 'exp-003',
        title: '无人机组装实训',
        type: 'assembly',
        difficulty: 'medium',
        description: '按步骤完成无人机的组装与调试',
        estimatedTime: 60,
        learningObjectives: [
          '掌握标准组装流程',
          '学会组件安装和固定方法',
          '完成初步调试和检测',
        ],
      },
      {
        id: 'exp-004',
        title: '供电故障诊断',
        type: 'fault',
        difficulty: 'hard',
        description: '诊断并修复供电系统故障',
        estimatedTime: 40,
        learningObjectives: [
          '分析故障现象',
          '定位故障组件',
          '实施修复措施',
        ],
      },
      {
        id: 'exp-005',
        title: '基础飞行仿真',
        type: 'flight',
        difficulty: 'medium',
        description: '体验简化版飞行仿真',
        estimatedTime: 30,
        learningObjectives: [
          '了解飞行控制原理',
          '实践基本飞行操作',
          '理解传感器对飞行的影响',
        ],
      },
    ];

    res.json({
      success: true,
      data: experiments,
    });
  } catch (error) {
    console.error('Error fetching experiments:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch experiments',
    });
  }
});

/**
 * GET /api/experiments/:id
 * 获取单个实验详情
 */
router.get('/:id', (req, res) => {
  try {
    // TODO: 从数据库读取实验详情
    const experiment = {
      id: req.params.id,
      title: '四旋翼结构认知',
      type: 'structure',
      difficulty: 'easy',
      description: '学习四旋翼无人机的基本结构和各组件功能',
      estimatedTime: 30,
      learningObjectives: [
        '识别无人机核心组件',
        '理解各组件的作用和连接关系',
        '掌握结构认知方法',
      ],
      steps: [
        {
          id: 'step-1',
          title: '机架认知',
          description: '了解四旋翼机架的基本结构和作用',
          instructions: ['观察机架结构', '了解材料特性', '识别安装孔位'],
          maxScore: 20,
        },
        {
          id: 'step-2',
          title: '动力系统认知',
          description: '认识电机、电调、螺旋桨等动力组件',
          instructions: ['查看电机参数', '理解电调作用', '了解桨叶规格'],
          maxScore: 25,
        },
        {
          id: 'step-3',
          title: '飞控系统认知',
          description: '了解飞控板的功能和工作原理',
          instructions: ['查看飞控接口', '理解传感器作用', '了解控制原理'],
          maxScore: 25,
        },
        {
          id: 'step-4',
          title: '综合知识测验',
          description: '完成相关知识测试',
          instructions: ['回答问题', '识别组件', '连接测试'],
          maxScore: 30,
        },
      ],
      maxScore: 100,
    };

    res.json({
      success: true,
      data: experiment,
    });
  } catch (error) {
    console.error('Error fetching experiment:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch experiment',
    });
  }
});

/**
 * POST /api/experiments/:id/start
 * 开始实验
 */
router.post('/:id/start', (req, res) => {
  try {
    const { userId } = req.body;

    // TODO: 创建实验记录
    const attempt = {
      id: `attempt-${Date.now()}`,
      experimentId: req.params.id,
      userId,
      startedAt: new Date(),
      status: 'in-progress',
    };

    res.json({
      success: true,
      data: attempt,
    });
  } catch (error) {
    console.error('Error starting experiment:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to start experiment',
    });
  }
});

/**
 * POST /api/experiments/:id/submit
 * 提交实验结果
 */
router.post('/:id/submit', (req, res) => {
  try {
    const { attemptId, answers, score } = req.body;

    // TODO: 保存实验结果和评分
    const result = {
      id: `result-${Date.now()}`,
      attemptId,
      score,
      maxScore: 100,
      completedAt: new Date(),
      passed: score >= 60,
    };

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('Error submitting experiment:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to submit experiment',
    });
  }
});

export default router;
