import type { Vector2 } from '../model';
import { createAccumulators } from './metrics';
import { TANK_CAPACITY_LITERS, defaultCropParams, type CropParams } from './params';
import type {
  CropEndReason,
  CropPhase,
  CropState,
  ResumePoint,
  ReturnPurpose,
  WorkingMode,
} from './state';

export const CROP_HOME: Vector2 = { x: -23, z: -12 };
export const REFILL_DURATION_SECONDS = 6;

const legalTransitions: Readonly<Record<CropPhase, readonly CropPhase[]>> = {
  briefing: ['preflight'],
  preflight: ['takeoff'],
  takeoff: ['working'],
  working: ['returning', 'landing', 'summary'],
  returning: ['refilling', 'landing', 'summary'],
  refilling: ['working', 'summary'],
  landing: ['summary'],
  summary: [],
};

export function createCropState(params: CropParams = defaultCropParams): CropState {
  return {
    phase: 'briefing',
    paused: false,
    working: { mode: 'auto', waypointIndex: 0, segmentProgress: 0 },
    drone: {
      position: { ...CROP_HOME },
      heading: 0,
      velocity: { x: 0, z: 0 },
    },
    altitude: 0,
    sprayOn: false,
    battery: 100,
    tankLiters: TANK_CAPACITY_LITERS,
    refillSecondsRemaining: 0,
    params: { ...params },
    accumulators: createAccumulators(),
  };
}

export const canTransition = (state: CropState, target: CropPhase): boolean =>
  legalTransitions[state.phase].includes(target);

export function transitionCropState(
  state: CropState,
  target: CropPhase,
  options: {
    mode?: WorkingMode;
    resumePoint?: ResumePoint;
    endReason?: CropEndReason;
    returnPurpose?: ReturnPurpose;
  } = {}
): CropState {
  if (!canTransition(state, target)) return state;

  const next: CropState = {
    ...state,
    phase: target,
    paused: false,
    sprayOn: false,
    working: {
      ...state.working,
      mode: options.mode ?? state.working.mode,
    },
  };

  if (options.resumePoint) next.resumePoint = options.resumePoint;
  if (options.endReason) next.endReason = options.endReason;
  if (options.returnPurpose) next.returnPurpose = options.returnPurpose;

  if (target === 'refilling') {
    next.refillSecondsRemaining = REFILL_DURATION_SECONDS;
  }

  if (target === 'working' && state.phase === 'refilling' && state.resumePoint) {
    next.working = {
      ...next.working,
      waypointIndex: state.resumePoint.waypointIndex,
      segmentProgress: state.resumePoint.segmentProgress,
    };
    next.drone = {
      ...next.drone,
      position: { ...state.resumePoint.position },
      velocity: { x: 0, z: 0 },
    };
    next.resumePoint = undefined;
    next.returnPurpose = undefined;
  }

  return next;
}

export function setCropPaused(state: CropState, paused: boolean): CropState {
  if (state.phase === 'briefing' || state.phase === 'summary') return state;
  return { ...state, paused, sprayOn: paused ? false : state.sprayOn };
}
