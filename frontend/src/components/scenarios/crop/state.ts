import type { ScenarioDroneState, Vector2 } from '../model';
import type { CropAccumulators } from './metrics';
import type { CropParams } from './params';

export type CropPhase =
  | 'briefing'
  | 'preflight'
  | 'takeoff'
  | 'working'
  | 'returning'
  | 'refilling'
  | 'landing'
  | 'summary';

export type WorkingMode = 'auto' | 'manual';

export type ReturnPurpose = 'refill' | 'land';

export type CropEndReason =
  | 'coverage-complete'
  | 'manual-finish'
  | 'battery-exhausted'
  | 'tank-exhausted-no-refill';

export interface ResumePoint {
  waypointIndex: number;
  segmentProgress: number;
  position: Vector2;
}

export interface CropState {
  phase: CropPhase;
  paused: boolean;
  working: {
    mode: WorkingMode;
    waypointIndex: number;
    segmentProgress: number;
  };
  drone: ScenarioDroneState;
  altitude: number;
  sprayOn: boolean;
  battery: number;
  tankLiters: number;
  refillSecondsRemaining: number;
  resumePoint?: ResumePoint;
  returnPurpose?: ReturnPurpose;
  endReason?: CropEndReason;
  params: CropParams;
  accumulators: CropAccumulators;
}
