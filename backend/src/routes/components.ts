import { Router } from 'express';
import { getAllComponents } from '../data/componentLibrary';

const router = Router();

/**
 * GET /api/components
 * 获取所有组件列表
 */
router.get('/', (req, res) => {
  try {
    const components = getAllComponents().map(comp => ({
      id: comp.id,
      name: comp.name,
      type: comp.type || comp.category,
      category: comp.category,
      icon: comp.icon,
      description: comp.description,
    }));

    res.json({
      success: true,
      data: components,
    });
  } catch (error) {
    console.error('Error fetching components:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch components',
    });
  }
});

/**
 * GET /api/components/:id
 * 获取单个组件详情
 */
router.get('/:id', (req, res) => {
  try {
    const component = getAllComponents().find(
      c => c.id === req.params.id
    );

    if (!component) {
      return res.status(404).json({
        success: false,
        error: 'Component not found',
      });
    }

    res.json({
      success: true,
      data: component,
    });
  } catch (error) {
    console.error('Error fetching component:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch component',
    });
  }
});

/**
 * POST /api/components/validate
 * 验证电路连接
 */
router.post('/validate', (req, res) => {
  try {
    const { topology } = req.body;
    // TODO: 实现验证逻辑
    res.json({
      success: true,
      data: {
        valid: true,
        errors: [],
        score: 100,
      },
    });
  } catch (error) {
    console.error('Error validating topology:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to validate topology',
    });
  }
});

/**
 * GET /api/components/categories
 * 获取组件分类
 */
router.get('/meta/categories', (req, res) => {
  try {
    const categories = Array.from(
      new Set(getAllComponents().map(c => c.category))
    );

    res.json({
      success: true,
      data: categories,
    });
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch categories',
    });
  }
});

export default router;
