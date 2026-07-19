import type { ScenePrimitive } from '@/components/structure/model';
import type { MotorStation } from '@/components/structure/scene/constants';

export type Vector3Tuple = [number, number, number];

export interface AssemblyPartDefinition {
  id: string;
  name: string;
  icon: string;
  spec: string;
  note: string;
}

export interface AssemblyStepDefinition {
  id: string;
  title: string;
  slot: string;
  partId: string;
  instruction: string;
  inspection: string;
}

export interface AssemblyCourseDefinition {
  version: string;
  parts: AssemblyPartDefinition[];
  steps: AssemblyStepDefinition[];
}

export interface AssemblySceneTarget {
  slotId: string;
  label: string;
  stationId?: MotorStation['id'];
  explodedOffset: Vector3Tuple;
  fallback: [number, number];
}

export interface AssemblyCompanionPart {
  primitive: ScenePrimitive;
  color: string;
  position: Vector3Tuple;
  scale: Vector3Tuple;
  explodedOffset: Vector3Tuple;
}

export interface AssemblyScenePart {
  stepId: string;
  partId: string;
  label: string;
  primitive: ScenePrimitive;
  color: string;
  position: Vector3Tuple;
  scale: Vector3Tuple;
  explodedOffset: Vector3Tuple;
  targets: AssemblySceneTarget[];
  companions?: AssemblyCompanionPart[];
  targetCompanion?: {
    primitive: ScenePrimitive;
    color: string;
    explodedOffset: Vector3Tuple;
  };
}

export interface AssemblyRenderItem {
  id: string;
  scene: AssemblyScenePart;
  target: AssemblySceneTarget;
}

export type AssemblyCourseSource = 'remote' | 'compatible' | 'fallback';

export interface ResolvedAssemblyCourse {
  course: AssemblyCourseDefinition;
  source: AssemblyCourseSource;
}

export const stepSlotGroups: Record<string, string[]> = {
  frame: ['frame'],
  pdb: ['pdb'],
  motors: ['motors-front-right', 'motors-rear-left', 'motors-front-left', 'motors-rear-right'],
  esc: ['esc-front-right', 'esc-rear-left', 'esc-front-left', 'esc-rear-right'],
  controller: ['controller'],
  power: ['power'],
  receiver: ['receiver'],
  gps: ['gps'],
};

export const defaultAssemblyParts: AssemblyPartDefinition[] = [
  {
    id: 'frame-kit',
    name: '机架套件',
    icon: 'A1',
    spec: '450 级 X 架',
    note: '锁紧上下板、四个机臂和起落架，确认对角尺寸一致。',
  },
  {
    id: 'pdb-board',
    name: '配电板 / 线束',
    icon: 'A2',
    spec: 'XT60 + PDB',
    note: '主电先进入配电板，再分发到电源模块和 ESC。',
  },
  {
    id: 'motor-set',
    name: '电机组',
    icon: 'B1',
    spec: '2212 x4',
    note: '按 Quad X 编号逐个安装，注意 CW/CCW 位置。',
  },
  {
    id: 'esc-set',
    name: '电调组',
    icon: 'B2',
    spec: '30A x4',
    note: '逐臂布置并固定，预留散热与走线空间。',
  },
  {
    id: 'controller',
    name: '飞控 / 减震座',
    icon: 'C1',
    spec: 'Pixhawk',
    note: '安装在重心附近，箭头朝前，并使用减震安装座。',
  },
  {
    id: 'power-module',
    name: '电源模块',
    icon: 'C2',
    spec: 'POWER1',
    note: '主电输入来自 PDB，5V 输出接入飞控 POWER1。',
  },
  {
    id: 'receiver',
    name: '接收机',
    icon: 'D1',
    spec: 'S.BUS',
    note: '布置在飞控侧面，天线远离碳板和高电流线束。',
  },
  {
    id: 'gps-mast',
    name: 'GPS / 指南针',
    icon: 'D2',
    spec: 'GPS1',
    note: '安装在机体上方桅杆，远离电调与主电线。',
  },
];

export const defaultAssemblySteps: AssemblyStepDefinition[] = [
  {
    id: 'frame',
    title: '固定机架',
    slot: '机架中心',
    partId: 'frame-kit',
    instruction: '完成上下板、四个机臂和起落架固定，校正 Quad X 对称。',
    inspection: '四臂夹角、对角尺寸和紧固状态符合要求。',
  },
  {
    id: 'pdb',
    title: '安装配电板',
    slot: '下层电源位',
    partId: 'pdb-board',
    instruction: '将 PDB 安装在机架下层，作为电池到 ESC 和电源模块的分配中枢。',
    inspection: 'XT60 方向、正负极和绝缘垫片正确。',
  },
  {
    id: 'motors',
    title: '安装电机组',
    slot: '四个机臂端点',
    partId: 'motor-set',
    instruction: '按 Quad X 标准依次把 M1-M4 安装到对应机臂端点。',
    inspection: 'M1/M2 为 CCW，M3/M4 为 CW，孔距和螺丝长度正确。',
  },
  {
    id: 'esc',
    title: '布置电调组',
    slot: '四个机臂电调位',
    partId: 'esc-set',
    instruction: '每个 ESC 对应一个电机，逐臂固定并保持信号线朝向飞控。',
    inspection: '四路 ESC 朝向一致，主电线回到 PDB，信号线朝向飞控。',
  },
  {
    id: 'controller',
    title: '安装飞控',
    slot: '飞控中心位',
    partId: 'controller',
    instruction: '先固定减震座，再将飞控居中安装并保持箭头朝前。',
    inspection: '安装方向、重心位置和减震隔离符合要求。',
  },
  {
    id: 'power',
    title: '接入电源模块',
    slot: '电源模块位',
    partId: 'power-module',
    instruction: '电源模块主电输入接 PDB，5V 输出接飞控 POWER1。',
    inspection: '主电与稳压 5V 回路分离，未与 ESC 主电串错。',
  },
  {
    id: 'receiver',
    title: '安装接收机',
    slot: 'RC 侧挂位',
    partId: 'receiver',
    instruction: '接收机布置在飞控侧面，便于接入 DSM/SBUS 口。',
    inspection: '天线避开碳板、电调和主电线束。',
  },
  {
    id: 'gps',
    title: '安装 GPS / 指南针',
    slot: '上层桅杆位',
    partId: 'gps-mast',
    instruction: 'GPS 抬高安装在机体上方，保持前向一致。',
    inspection: '安装位远离高电流回路和磁干扰源。',
  },
];

export const defaultAssemblyCourse: AssemblyCourseDefinition = {
  version: '2026.07.2',
  parts: defaultAssemblyParts,
  steps: defaultAssemblySteps,
};

const motorTargets: AssemblySceneTarget[] = [
  {
    slotId: 'motors-front-right',
    label: 'M1 · 前右 · CCW',
    stationId: 'M1',
    explodedOffset: [0.42, 0.22, -0.42],
    fallback: [78, 24],
  },
  {
    slotId: 'motors-rear-left',
    label: 'M2 · 后左 · CCW',
    stationId: 'M2',
    explodedOffset: [-0.42, 0.22, 0.42],
    fallback: [22, 76],
  },
  {
    slotId: 'motors-front-left',
    label: 'M3 · 前左 · CW',
    stationId: 'M3',
    explodedOffset: [-0.42, 0.22, -0.42],
    fallback: [22, 24],
  },
  {
    slotId: 'motors-rear-right',
    label: 'M4 · 后右 · CW',
    stationId: 'M4',
    explodedOffset: [0.42, 0.22, 0.42],
    fallback: [78, 76],
  },
];

const escTargets: AssemblySceneTarget[] = [
  {
    slotId: 'esc-front-right',
    label: 'M1 电调 · 前右',
    stationId: 'M1',
    explodedOffset: [0.3, 0.14, -0.3],
    fallback: [66, 34],
  },
  {
    slotId: 'esc-rear-left',
    label: 'M2 电调 · 后左',
    stationId: 'M2',
    explodedOffset: [-0.3, 0.14, 0.3],
    fallback: [34, 66],
  },
  {
    slotId: 'esc-front-left',
    label: 'M3 电调 · 前左',
    stationId: 'M3',
    explodedOffset: [-0.3, 0.14, -0.3],
    fallback: [34, 34],
  },
  {
    slotId: 'esc-rear-right',
    label: 'M4 电调 · 后右',
    stationId: 'M4',
    explodedOffset: [0.3, 0.14, 0.3],
    fallback: [66, 66],
  },
];

export const assemblyScenes: AssemblyScenePart[] = [
  {
    stepId: 'frame',
    partId: 'frame-kit',
    label: '机架中心',
    primitive: 'frame',
    color: '#718596',
    position: [0, 0, 0],
    scale: [1, 1, 1],
    explodedOffset: [0, -0.35, 0],
    targets: [
      { slotId: 'frame', label: '机架与起落架', explodedOffset: [0, 0, 0], fallback: [50, 50] },
    ],
    companions: [
      {
        primitive: 'landing',
        color: '#8998a3',
        position: [0, 0, 0],
        scale: [1, 1, 1],
        explodedOffset: [0, -0.34, 0],
      },
    ],
  },
  {
    stepId: 'pdb',
    partId: 'pdb-board',
    label: '下层电源位',
    primitive: 'power-distribution',
    color: '#8d3f46',
    position: [0, -0.06, 0],
    scale: [0.65, 0.08, 0.65],
    explodedOffset: [0, -0.58, 0],
    targets: [
      { slotId: 'pdb', label: 'PDB · 下层', explodedOffset: [0, 0, 0], fallback: [50, 62] },
    ],
  },
  {
    stepId: 'motors',
    partId: 'motor-set',
    label: '四个机臂端点',
    primitive: 'motor-group',
    color: '#d29a32',
    position: [0, 0.1, 0],
    scale: [1, 1, 1],
    explodedOffset: [0, 0.5, 0],
    targets: motorTargets,
    targetCompanion: {
      primitive: 'propeller-group',
      color: '#39454d',
      explodedOffset: [0, 0.58, 0],
    },
  },
  {
    stepId: 'esc',
    partId: 'esc-set',
    label: '四个机臂电调位',
    primitive: 'esc-group',
    color: '#b5812b',
    position: [0, 0.02, 0],
    scale: [1, 1, 1],
    explodedOffset: [0, 0.24, 0],
    targets: escTargets,
  },
  {
    stepId: 'controller',
    partId: 'controller',
    label: '飞控中心位',
    primitive: 'flight-controller',
    color: '#2e79b7',
    position: [0, 0.22, 0],
    scale: [0.42, 0.12, 0.42],
    explodedOffset: [0, 0.88, 0],
    targets: [
      {
        slotId: 'controller',
        label: '飞控 · 箭头朝前',
        explodedOffset: [0, 0, 0],
        fallback: [50, 45],
      },
    ],
    companions: [
      {
        primitive: 'vibration-mount',
        color: '#556a76',
        position: [0, -0.12, 0],
        scale: [0.46, 0.18, 0.46],
        explodedOffset: [0, -0.18, 0],
      },
    ],
  },
  {
    stepId: 'power',
    partId: 'power-module',
    label: '电源模块位',
    primitive: 'power-module',
    color: '#d06a6f',
    position: [-0.45, 0.1, 0.2],
    scale: [0.28, 0.12, 0.22],
    explodedOffset: [-0.72, 0.45, 0.34],
    targets: [
      {
        slotId: 'power',
        label: '电源模块 · POWER1',
        explodedOffset: [0, 0, 0],
        fallback: [39, 57],
      },
    ],
  },
  {
    stepId: 'receiver',
    partId: 'receiver',
    label: 'RC 侧挂位',
    primitive: 'receiver',
    color: '#7d65b5',
    position: [0.42, 0.2, 0.2],
    scale: [0.28, 0.1, 0.18],
    explodedOffset: [0.76, 0.58, 0.3],
    targets: [
      { slotId: 'receiver', label: '接收机 · RC', explodedOffset: [0, 0, 0], fallback: [64, 57] },
    ],
  },
  {
    stepId: 'gps',
    partId: 'gps-mast',
    label: '上层桅杆位',
    primitive: 'gps-compass',
    color: '#2a9974',
    position: [0, 0.72, -0.28],
    scale: [0.24, 0.22, 0.24],
    explodedOffset: [0, 1.32, -0.4],
    targets: [
      {
        slotId: 'gps',
        label: 'GPS / Compass · 前向',
        explodedOffset: [0, 0, 0],
        fallback: [50, 24],
      },
    ],
  },
];

const partAliases: Record<string, string> = {
  frame: 'frame-kit',
  power: 'power-module',
  gps: 'gps-mast',
};

const stepAliases: Record<string, string> = {
  'motor-set': 'motors',
  'esc-set': 'esc',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readString(value: unknown, fallback: string) {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

export function resolveAssemblyCourse(value: unknown): ResolvedAssemblyCourse {
  if (!isRecord(value) || !Array.isArray(value.parts) || !Array.isArray(value.steps)) {
    return { course: defaultAssemblyCourse, source: 'fallback' };
  }

  let compatible = false;
  const partsById = new Map(defaultAssemblyParts.map((part) => [part.id, part]));
  value.parts.forEach((rawPart) => {
    if (!isRecord(rawPart) || typeof rawPart.id !== 'string') return;
    const id = partAliases[rawPart.id] ?? rawPart.id;
    const fallback = partsById.get(id);
    if (!fallback) return;
    const complete = ['name', 'icon', 'spec', 'note'].every(
      (key) => typeof rawPart[key] === 'string'
    );
    compatible ||= !complete || id !== rawPart.id;
    partsById.set(id, {
      id,
      name: readString(rawPart.name, fallback.name),
      icon: readString(rawPart.icon, fallback.icon),
      spec: readString(rawPart.spec, fallback.spec),
      note: readString(rawPart.note, fallback.note),
    });
  });

  const stepsById = new Map(defaultAssemblySteps.map((step) => [step.id, step]));
  value.steps.forEach((rawStep) => {
    if (!isRecord(rawStep) || typeof rawStep.id !== 'string') return;
    const id = stepAliases[rawStep.id] ?? rawStep.id;
    const fallback = stepsById.get(id);
    if (!fallback) return;
    const complete = ['title', 'slot', 'partId', 'instruction', 'inspection'].every(
      (key) => typeof rawStep[key] === 'string'
    );
    compatible ||= !complete || id !== rawStep.id;
    const rawPartId = readString(rawStep.partId, fallback.partId);
    stepsById.set(id, {
      id,
      title: readString(rawStep.title, fallback.title),
      slot: readString(rawStep.slot, fallback.slot),
      partId: partAliases[rawPartId] ?? rawPartId,
      instruction: readString(rawStep.instruction, fallback.instruction),
      inspection: readString(rawStep.inspection, fallback.inspection),
    });
  });

  compatible ||=
    value.parts.length !== defaultAssemblyParts.length ||
    value.steps.length !== defaultAssemblySteps.length;
  return {
    course: {
      version: readString(value.version, defaultAssemblyCourse.version),
      parts: defaultAssemblyParts.map((part) => partsById.get(part.id) ?? part),
      steps: defaultAssemblySteps.map((step) => stepsById.get(step.id) ?? step),
    },
    source: compatible ? 'compatible' : 'remote',
  };
}

export function getSceneByStepId(stepId: string) {
  return assemblyScenes.find((scene) => scene.stepId === stepId) ?? null;
}

export function getStepTargetCount(stepId: string) {
  return stepSlotGroups[stepId]?.length ?? 0;
}

export function getNextPendingSlotId(stepId: string, completedSlotIds: readonly string[]) {
  const completed = new Set(completedSlotIds);
  return stepSlotGroups[stepId]?.find((slotId) => !completed.has(slotId)) ?? null;
}

export function isStepTargetComplete(stepId: string, completedSlotIds: readonly string[]) {
  const required = stepSlotGroups[stepId] ?? [];
  const completed = new Set(completedSlotIds);
  return required.length > 0 && required.every((slotId) => completed.has(slotId));
}

export function getAssemblyRenderItems(
  placedByStep: Record<string, string>,
  completedSlotsByStep: Record<string, string[]>
) {
  const installed: AssemblyRenderItem[] = [];
  const pending: AssemblyRenderItem[] = [];

  assemblyScenes.forEach((scene) => {
    const completedSlots = new Set(
      placedByStep[scene.stepId]
        ? scene.targets.map((target) => target.slotId)
        : (completedSlotsByStep[scene.stepId] ?? [])
    );
    scene.targets.forEach((target) => {
      const item = { id: `${scene.stepId}:${target.slotId}`, scene, target };
      (completedSlots.has(target.slotId) ? installed : pending).push(item);
    });
  });

  return { installed, pending };
}

export function addVectors(a: Vector3Tuple, b: Vector3Tuple): Vector3Tuple {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
