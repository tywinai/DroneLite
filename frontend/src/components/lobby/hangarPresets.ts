export type HangarFocusZone =
  | 'overview'
  | 'structure'
  | 'circuit'
  | 'assembly'
  | 'fault'
  | 'flight'
  | 'scenarios';

export interface HangarCameraPreset {
  label: string;
  telemetryTag: string;
  position: [number, number, number];
  target: [number, number, number];
  spinProps?: boolean;
  pitchTilt?: number;
}

export const HANGAR_DRONE_GLB_URL = '/models/structure/quadx_teaching_drone.glb';

export const HANGAR_CAMERA_PRESETS: Record<HangarFocusZone, HangarCameraPreset> = {
  overview: {
    label: '整机机库巡检',
    telemetryTag: 'QUAD-X 450 // READY',
    position: [4.2, 2.35, 4.4],
    target: [0, 0.25, 0],
    spinProps: false,
    pitchTilt: 0,
  },
  structure: {
    label: '机体结构俯视',
    telemetryTag: 'SYS-01 // AIRFRAME CAD',
    position: [3.1, 3.3, 3.2],
    target: [0, 0.2, 0],
    spinProps: false,
    pitchTilt: 0,
  },
  circuit: {
    label: '核心航电与电调链路',
    telemetryTag: 'SYS-02 // AVIONICS BUS',
    position: [1.85, 1.85, 2.15],
    target: [0, 0.28, 0],
    spinProps: false,
    pitchTilt: 0,
  },
  assembly: {
    label: '装调工位平视',
    telemetryTag: 'SYS-03 // BENCH TORQUE',
    position: [3.5, 1.35, 3.1],
    target: [0, 0.2, 0],
    spinProps: false,
    pitchTilt: 0,
  },
  fault: {
    label: '排故测点巡检',
    telemetryTag: 'SYS-04 // DIAGNOSTIC PROBE',
    position: [-2.7, 1.95, 2.85],
    target: [0, 0.25, 0],
    spinProps: false,
    pitchTilt: 0,
  },
  flight: {
    label: '飞行动力学待命',
    telemetryTag: 'SYS-05 // FLIGHT DYNAMICS',
    position: [3.9, 1.7, 3.9],
    target: [0, 0.35, 0],
    spinProps: true,
    pitchTilt: -0.14,
  },
  scenarios: {
    label: '任务场景整备',
    telemetryTag: 'MISSION // FIELD OPS',
    position: [-3.8, 2.15, 3.8],
    target: [0, 0.25, 0],
    spinProps: true,
    pitchTilt: -0.06,
  },
};

export function hasWebGLContext(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}
