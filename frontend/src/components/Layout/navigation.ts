import type { Icon } from '@phosphor-icons/react';
import { AirplaneTilt, BookOpenText, Circuitry, House, MagnifyingGlass, Package, Wrench } from '@phosphor-icons/react';

export interface ModuleNavItem {
  key: string;
  label: string;
  path: string;
  icon: Icon;
  description: string;
  group: 'training' | 'records';
}

export const homeNavItem: ModuleNavItem = {
  key: 'home',
  label: '任务总览',
  path: '/',
  icon: House,
  description: '继续训练并查看学习状态。',
  group: 'training',
};

export const moduleNavItems: ModuleNavItem[] = [
  {
    key: 'structure',
    label: '结构认知',
    path: '/structure',
    icon: Package,
    description: '拆解无人机系统层级和核心部件。',
    group: 'training',
  },
  {
    key: 'circuit',
    label: '电路连接',
    path: '/circuit',
    icon: Circuitry,
    description: '完成供电、信号与安全链路检查。',
    group: 'training',
  },
  {
    key: 'assembly',
    label: '装配实训',
    path: '/assembly',
    icon: Wrench,
    description: '按工艺顺序完成安装与质检。',
    group: 'training',
  },
  {
    key: 'fault',
    label: '故障诊断',
    path: '/fault',
    icon: MagnifyingGlass,
    description: '基于症状和测量值定位问题。',
    group: 'training',
  },
  {
    key: 'flight',
    label: '飞行仿真',
    path: '/flight',
    icon: AirplaneTilt,
    description: '进行解锁、悬停和姿态训练。',
    group: 'training',
  },
  {
    key: 'learning',
    label: '学习中心',
    path: '/learning',
    icon: BookOpenText,
    description: '查看实验进度、成绩和建议。',
    group: 'records',
  },
];

export const routeTitles: Record<string, { title: string; subtitle: string }> = {
  '/': { title: '任务总览', subtitle: '继续训练并查看学习状态' },
  '/structure': { title: '结构认知', subtitle: '部件拆解与系统理解' },
  '/components': { title: '结构认知', subtitle: '部件拆解与系统理解' },
  '/circuit': { title: '电路连接', subtitle: '供电链路与信号路径' },
  '/assembly': { title: '装配实训', subtitle: '标准流程与工艺检查' },
  '/fault': { title: '故障诊断', subtitle: '症状分析与排故验证' },
  '/flight': { title: '飞行仿真', subtitle: '姿态、动力与任务控制' },
  '/learning': { title: '学习中心', subtitle: '进度总览与复盘建议' },
};

const trainingRoutePaths = new Set(['/structure', '/components', '/circuit', '/assembly', '/fault', '/flight']);

export const isTrainingRoute = (pathname: string) => trainingRoutePaths.has(pathname);
