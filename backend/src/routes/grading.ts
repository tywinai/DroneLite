import { Router } from 'express';

const router = Router();

/**
 * GET /api/grading/student/:userId
 * 获取学生成绩记录
 */
router.get('/student/:userId', (req, res) => {
  try {
    const { userId } = req.params;

    // TODO: 从数据库读取学生成绩
    const grades = [
      {
        id: 'grade-001',
        experimentId: 'exp-001',
        experimentTitle: '四旋翼结构认知',
        score: 95,
        maxScore: 100,
        completedAt: '2026-03-15T10:30:00Z',
        timeSpent: 2700, // 秒
        attempts: 1,
        passed: true,
        feedback: '优秀！对无人机结构有了全面的认识。',
      },
      {
        id: 'grade-002',
        experimentId: 'exp-002',
        experimentTitle: '电路连接基础',
        score: 88,
        maxScore: 100,
        completedAt: '2026-03-14T14:20:00Z',
        timeSpent: 3600,
        attempts: 2,
        passed: true,
        feedback: '良好！电路连接正确，但可以注意线缆整理。',
      },
      {
        id: 'grade-003',
        experimentId: 'exp-003',
        experimentTitle: '无人机组装实训',
        score: 76,
        maxScore: 100,
        completedAt: '2026-03-13T09:45:00Z',
        timeSpent: 4500,
        attempts: 3,
        passed: true,
        feedback: '及格！需要加强组件安装的准确性和线缆整理。',
      },
    ];

    // 计算统计信息
    const stats = {
      total: grades.length,
      passed: grades.filter(g => g.passed).length,
      averageScore: Math.round(grades.reduce((sum, g) => sum + g.score, 0) / grades.length),
      totalTime: grades.reduce((sum, g) => sum + g.timeSpent, 0),
    };

    res.json({
      success: true,
      data: {
        grades,
        stats,
      },
    });
  } catch (error) {
    console.error('Error fetching grades:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch grades',
    });
  }
});

/**
 * GET /api/grading/class/:classId
 * 获取班级成绩汇总（教师端）
 */
router.get('/class/:classId', (req, res) => {
  try {
    const { classId } = req.params;

    // TODO: 从数据库读取班级成绩
    const classGrades = [
      {
        studentId: '1',
        studentName: '张三',
        experiments: {
          'exp-001': 95,
          'exp-002': 88,
          'exp-003': 76,
        },
        averageScore: 86,
        completedExperiments: 3,
        totalTime: 10800,
      },
      {
        studentId: '2',
        studentName: '李四',
        experiments: {
          'exp-001': 90,
          'exp-002': 85,
          'exp-003': 82,
        },
        averageScore: 86,
        completedExperiments: 3,
        totalTime: 9600,
      },
      {
        studentId: '3',
        studentName: '王五',
        experiments: {
          'exp-001': 78,
          'exp-002': 72,
        },
        averageScore: 75,
        completedExperiments: 2,
        totalTime: 7200,
      },
    ];

    // 计算班级统计
    const classStats = {
      totalStudents: classGrades.length,
      averageScore: Math.round(
        classGrades.reduce((sum, s) => sum + s.averageScore, 0) / classGrades.length
      ),
      passedRate: Math.round(
        (classGrades.filter(s => s.averageScore >= 60).length / classGrades.length) * 100
      ),
      totalCompleted: classGrades.reduce((sum, s) => sum + s.completedExperiments, 0),
    };

    res.json({
      success: true,
      data: {
        students: classGrades,
        stats: classStats,
      },
    });
  } catch (error) {
    console.error('Error fetching class grades:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch class grades',
    });
  }
});

/**
 * POST /api/grading/report
 * 生成学生实验报告
 */
router.post('/report', (req, res) => {
  try {
    const { studentId, experimentId } = req.body;

    // TODO: 生成实验报告
    const report = {
      id: `report-${Date.now()}`,
      studentId,
      studentName: '张三',
      experimentId,
      experimentTitle: '四旋翼结构认知',
      score: 95,
      maxScore: 100,
      completedAt: '2026-03-15T10:30:00Z',
      timeSpent: 2700,
      attempts: 1,
      steps: [
        {
          id: 'step-1',
          title: '机架认知',
          score: 25,
          maxScore: 25,
          completed: true,
        },
        {
          id: 'step-2',
          title: '动力系统认知',
          score: 25,
          maxScore: 25,
          completed: true,
        },
        {
          id: 'step-3',
          title: '飞控系统认知',
          score: 20,
          maxScore: 25,
          completed: true,
        },
        {
          id: 'step-4',
          title: '综合知识测验',
          score: 25,
          maxScore: 25,
          completed: true,
        },
      ],
      feedback: {
        strengths: [
          '对无人机各组件有深入了解',
          '能正确识别组件功能和作用',
          '学习态度认真',
        ],
        improvements: [
          '可以加强对飞控系统的理解',
          '建议多练习其他无人机类型',
        ],
        recommendation: '优秀！建议继续进行电路连接实验。',
      },
    };

    res.json({
      success: true,
      data: report,
    });
  } catch (error) {
    console.error('Error generating report:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate report',
    });
  }
});

export default router;
