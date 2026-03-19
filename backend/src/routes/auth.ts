import { Router } from 'express';

const router = Router();

const users = [
  { id: '1', email: 'student@example.com', password: 'password', name: '张三', role: 'student' },
  { id: '2', email: 'teacher@example.com', password: 'password', name: '李老师', role: 'teacher' },
];

/**
 * POST /api/auth/login
 * 用户登录
 */
router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body;

    const user = users.find(u => u.email === email && u.password === password);

    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials',
      });
    }

    // TODO: 生成JWT token
    const token = 'mock-jwt-token';

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
        token,
      },
    });
  } catch (error) {
    console.error('Error logging in:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to login',
    });
  }
});

/**
 * POST /api/auth/logout
 * 用户登出
 */
router.post('/logout', (req, res) => {
  try {
    // TODO: 清除token
    res.json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    console.error('Error logging out:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to logout',
    });
  }
});

/**
 * GET /api/auth/me
 * 获取当前用户信息
 */
router.get('/me', (req, res) => {
  try {
    // TODO: 从JWT token解析用户信息
    const user = {
      id: '1',
      name: '张三',
      email: 'student@example.com',
      role: 'student',
    };

    res.json({
      success: true,
      data: user,
    });
  } catch (error) {
    console.error('Error fetching user info:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch user info',
    });
  }
});

export default router;
