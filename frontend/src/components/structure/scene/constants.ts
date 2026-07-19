import type { ScenePrimitive } from '../model';

export type Vector3Tuple = [number, number, number];

export interface MotorStation {
  id: 'M1' | 'M2' | 'M3' | 'M4';
  position: Vector3Tuple;
  rotation: 'CW' | 'CCW';
  location: '前右' | '后左' | '前左' | '后右';
}

export const motorStations: MotorStation[] = [
  { id: 'M1', position: [1.55, 0, -1.55], rotation: 'CCW', location: '前右' },
  { id: 'M2', position: [-1.55, 0, 1.55], rotation: 'CCW', location: '后左' },
  { id: 'M3', position: [-1.55, 0, -1.55], rotation: 'CW', location: '前左' },
  { id: 'M4', position: [1.55, 0, 1.55], rotation: 'CW', location: '后右' },
];

export const escStations = motorStations.map((station) => ({
  ...station,
  position: [station.position[0] * 0.58, 0, station.position[2] * 0.58] as Vector3Tuple,
}));

export const primitiveLabels: Record<ScenePrimitive, string> = {
  frame: '机架',
  landing: '起落架',
  'motor-group': '无刷电机',
  'propeller-group': '正反桨',
  'esc-group': '电子调速器',
  battery: '动力电池',
  'power-distribution': '配电板',
  'power-module': '电源模块',
  'flight-controller': '飞行控制器',
  'vibration-mount': '减震安装',
  'gps-compass': 'GPS / Compass',
  receiver: '遥控接收机',
  'telemetry-radio': '遥测数传',
  'payload-camera': '相机云台',
};

export const materialColors = {
  carbon: '#26343d',
  carbonEdge: '#70838f',
  frameRed: '#b84640',
  frameWhite: '#d8dddf',
  boardBlack: '#1d272d',
  boardGold: '#cfb35b',
  aluminum: '#a9bac4',
  fastener: '#d6e0e5',
  rubber: '#17242c',
  copper: '#c9823d',
  wireRed: '#d94f56',
  wireBlack: '#202b32',
  wireSignal: '#72b5da',
  wirePhaseA: '#e8b247',
  wirePhaseB: '#72a9c9',
  wirePhaseC: '#d66b65',
  highlight: '#f4cf76',
} as const;

export function frameArmColor(station: MotorStation) {
  return station.position[2] < 0 ? materialColors.frameRed : materialColors.frameWhite;
}

export function addVectors(a: Vector3Tuple, b: Vector3Tuple): Vector3Tuple {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
