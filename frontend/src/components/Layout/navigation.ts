export interface ModuleNavItem {
  key: string;
  label: string;
  path: string;
  icon: string;
  description: string;
}

export const moduleNavItems: ModuleNavItem[] = [
  {
    key: 'structure',
    label: '结构认知',
    path: '/structure',
    icon: '01',
    description: '拆解无人机系统层级和核心部件。',
  },
  {
    key: 'circuit',
    label: '电路连接',
    path: '/circuit',
    icon: '02',
    description: '完成供电、信号与安全链路检查。',
  },
  {
    key: 'assembly',
    label: '装配实训',
    path: '/assembly',
    icon: '03',
    description: '按工艺顺序完成安装与质检。',
  },
  {
    key: 'fault',
    label: '故障诊断',
    path: '/fault',
    icon: '04',
    description: '基于症状和测量值定位问题。',
  },
  {
    key: 'flight',
    label: '飞行仿真',
    path: '/flight',
    icon: '05',
    description: '进行解锁、悬停和姿态训练。',
  },
  {
    key: 'learning',
    label: '学习中心',
    path: '/learning',
    icon: '06',
    description: '查看实验进度、成绩和建议。',
  },
];

export const routeTitles: Record<string, { title: string; subtitle: string }> = {
  '/structure': { title: '结构认知', subtitle: '部件拆解与系统理解' },
  '/components': { title: '结构认知', subtitle: '部件拆解与系统理解' },
  '/circuit': { title: '电路连接', subtitle: '供电链路与信号路径' },
  '/assembly': { title: '装配实训', subtitle: '标准流程与工艺检查' },
  '/fault': { title: '故障诊断', subtitle: '症状分析与排故验证' },
  '/flight': { title: '飞行仿真', subtitle: '姿态、动力与任务控制' },
  '/learning': { title: '学习中心', subtitle: '进度总览与复盘建议' },
};
