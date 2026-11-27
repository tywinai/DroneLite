import { MapTrifold, Plant, SoccerBall } from '@phosphor-icons/react';
import type { Icon } from '@phosphor-icons/react';

export type ScenarioId = 'crop-protection' | 'surveying' | 'drone-football';

export interface ScenarioDefinition {
  id: ScenarioId;
  title: string;
  summary: string;
  path: string;
  icon: Icon;
  accent: 'green' | 'blue' | 'cyan';
  previewImage: string;
}

export const scenarioDefinitions: readonly ScenarioDefinition[] = [
  {
    id: 'crop-protection',
    title: '植保模拟',
    summary: '按植保标准流程规划参数、检查设备、执行航线喷洒与返航加药，并复盘剂量质量。',
    path: '/scenarios/crop-protection',
    icon: Plant,
    accent: 'green',
    previewImage: '/images/bays/crop-protection.jpg',
  },
  {
    id: 'surveying',
    title: '无人机测绘',
    summary: '基于 M350 RTK 与 P1/L2 载荷完成 D-RTK 2 基站自检、GCP 像控点覆盖、正射/倾斜/激光雷达采集与精度复盘。',
    path: '/scenarios/surveying',
    icon: MapTrifold,
    accent: 'cyan',
    previewImage: '/images/bays/surveying.jpg',
  },
  {
    id: 'drone-football',
    title: '无人机足球',
    summary: '驾驶无人机与基础 AI 对手进行一场三分钟连续计时比赛。',
    path: '/scenarios/drone-football',
    icon: SoccerBall,
    accent: 'blue',
    previewImage: '/images/bays/drone-football.jpg',
  },
];
