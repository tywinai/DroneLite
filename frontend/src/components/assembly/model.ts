import type { ScenePrimitive } from '@/components/structure/model';

export type Vector3Tuple = [number, number, number];

export interface AssemblyScenePart {
  stepId: string;
  partId: string;
  slotIds: string[];
  label: string;
  primitive: ScenePrimitive;
  color: string;
  position: Vector3Tuple;
  scale: Vector3Tuple;
  explodedOffset: Vector3Tuple;
  /** 2D fallback 百分比坐标 [x%, y%] */
  fallback: [number, number];
}

/** 与 AssemblyPage 原有 stepSlotGroups 对齐，保证校验路径不变。 */
export const stepSlotGroups: Record<string, string[]> = {
  frame: ['frame'],
  pdb: ['pdb'],
  motors: ['motors-front-left', 'motors-front-right', 'motors-rear-left', 'motors-rear-right'],
  esc: ['esc-front-left', 'esc-front-right', 'esc-rear-left', 'esc-rear-right'],
  controller: ['controller'],
  power: ['power'],
  receiver: ['receiver'],
  gps: ['gps'],
};

/**
 * 装配步骤 → 结构课程机位映射。
 * position / scale / explodedOffset 对齐 structureCourse 中的 scene 定义。
 */
export const assemblyScenes: AssemblyScenePart[] = [
  {
    stepId: 'frame',
    partId: 'frame-kit',
    slotIds: stepSlotGroups.frame,
    label: '机架中心',
    primitive: 'frame',
    color: '#718596',
    position: [0, 0, 0],
    scale: [1, 1, 1],
    explodedOffset: [0, -0.25, 0],
    fallback: [50, 50],
  },
  {
    stepId: 'pdb',
    partId: 'pdb-board',
    slotIds: stepSlotGroups.pdb,
    label: '下层电源位',
    primitive: 'power-distribution',
    color: '#8d3f46',
    position: [0, -0.06, 0],
    scale: [0.65, 0.08, 0.65],
    explodedOffset: [0, -0.35, 0],
    fallback: [36, 70],
  },
  {
    stepId: 'motors',
    partId: 'motor-set',
    slotIds: stepSlotGroups.motors,
    label: '四个机臂',
    primitive: 'motor-group',
    color: '#d29a32',
    position: [0, 0.1, 0],
    scale: [1, 1, 1],
    explodedOffset: [0, 0.5, 0],
    fallback: [77, 20],
  },
  {
    stepId: 'esc',
    partId: 'esc-set',
    slotIds: stepSlotGroups.esc,
    label: '机臂电调位',
    primitive: 'esc-group',
    color: '#b5812b',
    position: [0, 0.02, 0],
    scale: [1, 1, 1],
    explodedOffset: [0, 0.25, 0],
    fallback: [70, 32],
  },
  {
    stepId: 'controller',
    partId: 'controller',
    slotIds: stepSlotGroups.controller,
    label: '飞控中心位',
    primitive: 'flight-controller',
    color: '#2e79b7',
    position: [0, 0.22, 0],
    scale: [0.42, 0.12, 0.42],
    explodedOffset: [0, 0.75, 0],
    fallback: [50, 50],
  },
  {
    stepId: 'power',
    partId: 'power-module',
    slotIds: stepSlotGroups.power,
    label: '电源模块位',
    primitive: 'power-module',
    color: '#d06a6f',
    position: [-0.45, 0.1, 0.2],
    scale: [0.28, 0.12, 0.22],
    explodedOffset: [-0.65, 0.35, 0.3],
    fallback: [56, 70],
  },
  {
    stepId: 'receiver',
    partId: 'receiver',
    slotIds: stepSlotGroups.receiver,
    label: 'RC 侧挂位',
    primitive: 'receiver',
    color: '#7d65b5',
    position: [0.42, 0.2, 0.2],
    scale: [0.28, 0.1, 0.18],
    explodedOffset: [0.65, 0.5, 0.25],
    fallback: [73, 46],
  },
  {
    stepId: 'gps',
    partId: 'gps-mast',
    slotIds: stepSlotGroups.gps,
    label: '上层桅杆位',
    primitive: 'gps-compass',
    color: '#2a9974',
    position: [0, 0.72, -0.28],
    scale: [0.24, 0.22, 0.24],
    explodedOffset: [0, 1.15, -0.35],
    fallback: [50, 18],
  },
];

export function getSceneByStepId(stepId: string) {
  return assemblyScenes.find((scene) => scene.stepId === stepId) ?? null;
}

export function getInstalledScenes(placedByStep: Record<string, string>) {
  return assemblyScenes.filter((scene) => Boolean(placedByStep[scene.stepId]));
}

export function getPendingScenes(placedByStep: Record<string, string>) {
  return assemblyScenes.filter((scene) => !placedByStep[scene.stepId]);
}

export function addVectors(a: Vector3Tuple, b: Vector3Tuple): Vector3Tuple {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
