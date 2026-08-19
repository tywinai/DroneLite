import { Plant, SoccerBall } from '@phosphor-icons/react';
import type { Icon } from '@phosphor-icons/react';

export type ScenarioId = 'crop-protection' | 'drone-football';

export interface ScenarioDefinition {
  id: ScenarioId;
  title: string;
  summary: string;
  path: string;
  icon: Icon;
  accent: 'green' | 'blue';
}

export const scenarioDefinitions: readonly ScenarioDefinition[] = [
  {
    id: 'crop-protection',
    title: '植保模拟',
    summary: '进入农田，完成网格化喷洒作业，观察覆盖率与资源状态。',
    path: '/scenarios/crop-protection',
    icon: Plant,
    accent: 'green',
  },
  {
    id: 'drone-football',
    title: '无人机足球',
    summary: '驾驶无人机与基础 AI 对手进行一场三分钟连续计时比赛。',
    path: '/scenarios/drone-football',
    icon: SoccerBall,
    accent: 'blue',
  },
];
