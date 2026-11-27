import type { HangarFocusZone } from '@/components/lobby/hangarPresets';

export type NineGridBayId =
  | 'home'
  | 'structure'
  | 'circuit'
  | 'assembly'
  | 'fault'
  | 'flight'
  | 'crop-protection'
  | 'surveying'
  | 'drone-football'
  | 'scenarios'
  | 'learning';

export interface NineGridBayDefinition {
  id: NineGridBayId;
  code: string;
  label: string;
  subtitle: string;
  path: string;
  accent: string;
  accentSoft: string;
  focusZone: HangarFocusZone;
  tag: string;
  previewImage: string;
}

export const LAB_BAY_CATALOG: Record<NineGridBayId, NineGridBayDefinition> = {
  home: {
    id: 'home',
    code: 'BAY-00',
    label: '实训中心',
    subtitle: '三维机库总控与任务总览',
    path: '/',
    accent: '#22d3ee',
    accentSoft: 'rgba(34, 211, 238, 0.16)',
    focusZone: 'overview',
    tag: 'HANGAR',
    previewImage: '/images/bays/home.jpg',
  },
  structure: {
    id: 'structure',
    code: 'BAY-01',
    label: '结构认知',
    subtitle: '三维爆炸拆解与系统架构',
    path: '/structure',
    accent: '#38bdf8',
    accentSoft: 'rgba(56, 189, 248, 0.18)',
    focusZone: 'structure',
    tag: 'CAD 拆解',
    previewImage: '/images/bays/structure.jpg',
  },
  circuit: {
    id: 'circuit',
    code: 'BAY-02',
    label: '电路连接',
    subtitle: 'T100 焊台供电与总线布线',
    path: '/circuit',
    accent: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.18)',
    focusZone: 'circuit',
    tag: '电子焊台',
    previewImage: '/images/bays/circuit.jpg',
  },
  assembly: {
    id: 'assembly',
    code: 'BAY-03',
    label: '装配实训',
    subtitle: '力矩紧固与分步线束装调',
    path: '/assembly',
    accent: '#fb923c',
    accentSoft: 'rgba(251, 146, 60, 0.18)',
    focusZone: 'assembly',
    tag: '装调工位',
    previewImage: '/images/bays/assembly.jpg',
  },
  fault: {
    id: 'fault',
    code: 'BAY-04',
    label: '故障诊断',
    subtitle: '示波波形与万用表笔排故',
    path: '/fault',
    accent: '#34d399',
    accentSoft: 'rgba(52, 211, 153, 0.18)',
    focusZone: 'fault',
    tag: '示波排故',
    previewImage: '/images/bays/fault.jpg',
  },
  flight: {
    id: 'flight',
    code: 'BAY-05',
    label: '飞行仿真',
    subtitle: '姿态解算解锁与航线悬停',
    path: '/flight',
    accent: '#60a5fa',
    accentSoft: 'rgba(96, 165, 250, 0.18)',
    focusZone: 'flight',
    tag: '飞行场',
    previewImage: '/images/bays/flight.jpg',
  },
  'crop-protection': {
    id: 'crop-protection',
    code: 'BAY-06',
    label: '植保模拟',
    subtitle: 'T50 农田作业与精准喷幅',
    path: '/scenarios/crop-protection',
    accent: '#10b981',
    accentSoft: 'rgba(16, 185, 129, 0.18)',
    focusZone: 'scenarios',
    tag: '外场植保',
    previewImage: '/images/bays/crop-protection.jpg',
  },
  surveying: {
    id: 'surveying',
    code: 'BAY-07',
    label: '无人机测绘',
    subtitle: 'M350 RTK · P1/L2 倾斜与点云',
    path: '/scenarios/surveying',
    accent: '#06b6d4',
    accentSoft: 'rgba(6, 182, 212, 0.18)',
    focusZone: 'scenarios',
    tag: '航测雷达',
    previewImage: '/images/bays/surveying.jpg',
  },
  'drone-football': {
    id: 'drone-football',
    code: 'BAY-08',
    label: '无人机足球',
    subtitle: '球笼碰撞物理与竞技对抗',
    path: '/scenarios/drone-football',
    accent: '#818cf8',
    accentSoft: 'rgba(129, 140, 248, 0.18)',
    focusZone: 'scenarios',
    tag: '竞技场',
    previewImage: '/images/bays/drone-football.jpg',
  },
  scenarios: {
    id: 'scenarios',
    code: 'BAY-08',
    label: '场景模拟',
    subtitle: '植保 / 测绘 / 足球场景大厅',
    path: '/scenarios',
    accent: '#2dd4bf',
    accentSoft: 'rgba(45, 212, 191, 0.18)',
    focusZone: 'scenarios',
    tag: '场景大厅',
    previewImage: '/images/bays/scenarios.jpg',
  },
  learning: {
    id: 'learning',
    code: 'BAY-09',
    label: '学习中心',
    subtitle: '实训评分档案与能力复盘',
    path: '/learning',
    accent: '#a78bfa',
    accentSoft: 'rgba(167, 139, 250, 0.18)',
    focusZone: 'overview',
    tag: '数据复盘',
    previewImage: '/images/bays/learning.jpg',
  },
};

/** 9-tile menu for the global pop-up 3D Nine-Grid Launcher (includes Home & Surveying). */
export const OVERLAY_NINE_GRID_IDS: NineGridBayId[] = [
  'home',
  'structure',
  'circuit',
  'assembly',
  'fault',
  'flight',
  'crop-protection',
  'surveying',
  'scenarios',
];

/** 9-tile interactive 3D Nine-Grid directly inside the Home Lab Lobby (5 labs + 3 scenarios + learning). */
export const LOBBY_NINE_GRID_IDS: NineGridBayId[] = [
  'structure',
  'circuit',
  'assembly',
  'fault',
  'flight',
  'crop-protection',
  'surveying',
  'drone-football',
  'learning',
];
