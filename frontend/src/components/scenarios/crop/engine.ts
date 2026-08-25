import type { ScenarioInput, Vector2 } from '../model';
import { neutralScenarioInput } from '../model';
import { moveDrone, worldDirectionToInput } from '../shared/kinematics';
import { clamp } from '../shared/vector';
import { advanceWaypoint, createAutopilotCommand, headingToTarget } from './autopilot';
import { applyDeposition } from './deposition';
import { CROP_HOME, createCropState, setCropPaused, transitionCropState } from './machine';
import { accumulateDeposition, summarise, type CropSummary } from './metrics';
import {
  BATTERY_DRAIN_PERCENT_PER_SECOND,
  CLIMB_RATE_METERS_PER_SECOND,
  FIELD,
  GRID_CELL_COUNT,
  LOW_BATTERY_RTL_PERCENT,
  LOW_TANK_RTL_PERCENT,
  REFILL_POINT,
  SIMULATION_STEP_SECONDS,
  TANK_CAPACITY_LITERS,
  driftFactor,
  effectiveSwath,
  flowMlPerSecond,
  groundSpeed,
  type CropParams,
} from './params';
import { createRoute, type CropRoute } from './route';
import type { CropState, WorkingMode } from './state';

export const CROP_FLIGHT_BOUNDS = {
  minX: Math.min(FIELD.minX, CROP_HOME.x, REFILL_POINT.x) - 2,
  maxX: Math.max(FIELD.maxX, CROP_HOME.x, REFILL_POINT.x) + 2,
  minZ: Math.min(FIELD.minZ, CROP_HOME.z, REFILL_POINT.z) - 2,
  maxZ: Math.max(FIELD.maxZ, CROP_HOME.z, REFILL_POINT.z) + 2,
} as const;

export interface CropTickOptions {
  manualSprayOn?: boolean;
}

export interface CropEngineOptions {
  refillEnabled?: boolean;
}

export interface MotionResult {
  drone: CropState['drone'];
  distanceMeters: number;
}

/** auto / manual 共用的唯一平面运动积分路径。 */
export function integrateCropMotion(
  state: CropState,
  input: ScenarioInput,
  speedScale = 1,
  deltaSeconds = SIMULATION_STEP_SECONDS
): MotionResult {
  const drone = moveDrone(
    state.drone,
    input,
    deltaSeconds,
    groundSpeed(state.params) * speedScale,
    CROP_FLIGHT_BOUNDS
  );
  return {
    drone,
    distanceMeters: Math.hypot(
      drone.position.x - state.drone.position.x,
      drone.position.z - state.drone.position.z
    ),
  };
}

const distance = (from: Vector2, to: Vector2) => Math.hypot(to.x - from.x, to.z - from.z);

function pointControl(state: CropState, target: Vector2): ScenarioInput {
  const remaining = distance(state.drone.position, target);
  if (remaining <= 1e-6) return neutralScenarioInput;
  const direction = {
    x: (target.x - state.drone.position.x) / remaining,
    z: (target.z - state.drone.position.z) / remaining,
  };
  const movement = worldDirectionToInput(state.drone.heading, direction);
  let error = headingToTarget(state.drone.position, target) - state.drone.heading;
  while (error > Math.PI) error -= Math.PI * 2;
  while (error < -Math.PI) error += Math.PI * 2;
  return { ...movement, yaw: clamp(error * 1.35, -1, 1) };
}

function cloneState(state: CropState): CropState {
  return {
    ...state,
    params: { ...state.params },
    drone: {
      ...state.drone,
      position: { ...state.drone.position },
      velocity: { ...state.drone.velocity },
    },
    working: { ...state.working },
    resumePoint: state.resumePoint
      ? { ...state.resumePoint, position: { ...state.resumePoint.position } }
      : undefined,
    accumulators: {
      ...state.accumulators,
      gradeCounts: { ...state.accumulators.gradeCounts },
    },
  };
}

export class CropEngine {
  state: CropState;
  readonly route: CropRoute;
  readonly doseGrid: Float32Array;
  readonly refillEnabled: boolean;

  constructor(params?: CropParams, options: CropEngineOptions = {}) {
    this.state = createCropState(params);
    this.route = createRoute(this.state.params);
    this.doseGrid = new Float32Array(GRID_CELL_COUNT);
    this.refillEnabled = options.refillEnabled ?? true;
  }

  snapshot(): CropState {
    return cloneState(this.state);
  }

  summary(): CropSummary {
    return summarise(this.state.accumulators, this.state.params);
  }

  operationalCoverageRatio(): number {
    return this.state.accumulators.sprayedCellCount / GRID_CELL_COUNT;
  }

  confirmParameters(): void {
    this.state = transitionCropState(this.state, 'preflight');
  }

  completePreflight(): void {
    this.state = transitionCropState(this.state, 'takeoff');
  }

  setMode(mode: WorkingMode): void {
    if (this.state.phase !== 'working') return;
    this.state = { ...this.state, working: { ...this.state.working, mode } };
  }

  setPaused(paused: boolean): void {
    this.state = setCropPaused(this.state, paused);
  }

  finishManually(): void {
    if (this.state.phase !== 'working') return;
    this.state = transitionCropState(this.state, 'landing', {
      endReason: 'manual-finish',
      returnPurpose: 'land',
    });
  }

  tick(
    manualInput: ScenarioInput = neutralScenarioInput,
    options: CropTickOptions = {}
  ): CropState {
    if (
      this.state.paused ||
      this.state.phase === 'briefing' ||
      this.state.phase === 'preflight' ||
      this.state.phase === 'summary'
    ) {
      return this.state;
    }

    const dt = SIMULATION_STEP_SECONDS;
    this.state.accumulators.elapsedSeconds += dt;

    if (this.state.phase !== 'refilling') {
      this.state.battery = Math.max(0, this.state.battery - BATTERY_DRAIN_PERCENT_PER_SECOND * dt);
      if (this.state.battery <= 0) {
        this.state = {
          ...this.state,
          phase: 'summary',
          paused: false,
          sprayOn: false,
          endReason: 'battery-exhausted',
          drone: { ...this.state.drone, velocity: { x: 0, z: 0 } },
        };
        return this.state;
      }
    }

    switch (this.state.phase) {
      case 'takeoff':
        this.tickTakeoff(dt);
        break;
      case 'working':
        this.tickWorking(manualInput, options, dt);
        break;
      case 'returning':
        this.tickReturning(dt);
        break;
      case 'refilling':
        this.tickRefilling(dt);
        break;
      case 'landing':
        this.tickLanding(dt);
        break;
      default:
        break;
    }

    return this.state;
  }

  private tickTakeoff(dt: number): void {
    this.state.altitude = Math.min(
      this.state.params.altitude,
      this.state.altitude + CLIMB_RATE_METERS_PER_SECOND * dt
    );
    if (this.state.altitude >= this.state.params.altitude - 1e-6) {
      this.state = transitionCropState(this.state, 'working');
    }
  }

  private tickWorking(manualInput: ScenarioInput, options: CropTickOptions, dt: number): void {
    const auto = this.state.working.mode === 'auto';
    const command = auto
      ? createAutopilotCommand(this.state, this.route, dt)
      : {
          input: manualInput,
          waypointIndex: this.state.working.waypointIndex,
          segmentProgress: this.state.working.segmentProgress,
          speedScale: 1,
          sprayOn: options.manualSprayOn ?? false,
          complete: false,
          target: undefined,
        };

    this.state.working.waypointIndex = command.waypointIndex;
    this.state.working.segmentProgress = command.segmentProgress;
    if (command.complete) {
      this.state = transitionCropState(this.state, 'landing', {
        endReason: 'coverage-complete',
        returnPurpose: 'land',
      });
      return;
    }

    const from = { ...this.state.drone.position };
    const motion = integrateCropMotion(this.state, command.input, command.speedScale, dt);
    this.state.drone = motion.drone;

    let routeComplete = false;
    if (auto && command.target) {
      // 喷洒段必须飞到精确端点；非喷洒段按标准 1 m 到达半径推进。
      const arrivalRadius = command.target.sprayOnApproach
        ? Math.max(0.02, groundSpeed(this.state.params) * command.speedScale * dt + 1e-6)
        : undefined;
      const advanced = advanceWaypoint(
        this.route,
        command.waypointIndex,
        this.state.drone.position,
        arrivalRadius
      );
      this.state.drone.position = advanced.position;
      this.state.working.waypointIndex = advanced.waypointIndex;
      this.state.working.segmentProgress = advanced.segmentProgress;
      routeComplete = advanced.complete;
    }

    const actualDistance = distance(from, this.state.drone.position);
    this.state.accumulators.workingSeconds += dt;
    this.state.accumulators.distanceMeters += actualDistance;

    const altitudeReady = Math.abs(this.state.altitude - this.state.params.altitude) < 0.05;
    const sprayRequested = command.sprayOn && altitudeReady;
    const tankMl = this.state.tankLiters * 1000;
    const baseFlow = flowMlPerSecond(this.state.params);
    // 自动降速时同步按地速调流，维持单位面积剂量；手动模式保留学生的错配结果。
    const requestedFlow = auto ? baseFlow * command.speedScale : baseFlow;
    const actualFlow = Math.min(requestedFlow, tankMl / dt);
    this.state.sprayOn = sprayRequested && actualFlow > 0;

    if (this.state.sprayOn) {
      const deposition = applyDeposition(this.doseGrid, {
        from,
        to: this.state.drone.position,
        // 沉积足印必须沿实际航迹，而不是沿存在转向滞后的机头姿态。
        heading:
          actualDistance > 1e-9
            ? Math.atan2(
                this.state.drone.position.x - from.x,
                -(this.state.drone.position.z - from.z)
              )
            : this.state.drone.heading,
        effectiveSwath: effectiveSwath(this.state.params),
        flowMlPerSecond: actualFlow,
        drift: driftFactor(this.state.params),
        deltaSeconds: dt,
      });
      this.state.tankLiters = Math.max(0, this.state.tankLiters - deposition.pumpedMl / 1000);
      this.state.accumulators.sprayedVolumeMl += deposition.pumpedMl;
      this.state.accumulators.driftLossMl += deposition.lostMl;
      this.state.accumulators.sprayingSeconds += dt;
      accumulateDeposition(this.state.accumulators, this.doseGrid, deposition.touched);
    }

    if (routeComplete) {
      this.state = transitionCropState(this.state, 'landing', {
        endReason: 'coverage-complete',
        returnPurpose: 'land',
      });
      return;
    }

    if (this.state.battery <= LOW_BATTERY_RTL_PERCENT) {
      this.beginReturn('land');
      return;
    }

    const tankRatio = this.state.tankLiters / TANK_CAPACITY_LITERS;
    if (tankRatio <= LOW_TANK_RTL_PERCENT / 100) {
      if (!this.refillEnabled) {
        if (this.state.tankLiters <= 1e-9) {
          this.state = {
            ...this.state,
            phase: 'summary',
            sprayOn: false,
            endReason: 'tank-exhausted-no-refill',
          };
        }
        return;
      }
      this.beginReturn('refill');
    }
  }

  private beginReturn(purpose: 'refill' | 'land'): void {
    this.state = transitionCropState(this.state, 'returning', {
      returnPurpose: purpose,
      resumePoint:
        purpose === 'refill'
          ? {
              waypointIndex: this.state.working.waypointIndex,
              segmentProgress: this.state.working.segmentProgress,
              position: { ...this.state.drone.position },
            }
          : undefined,
    });
  }

  private tickReturning(dt: number): void {
    this.state.sprayOn = false;
    if (this.state.battery <= LOW_BATTERY_RTL_PERCENT && this.state.returnPurpose === 'refill') {
      this.state.returnPurpose = 'land';
      this.state.resumePoint = undefined;
    }

    const target = this.state.returnPurpose === 'refill' ? REFILL_POINT : CROP_HOME;
    this.moveTowardPoint(target, dt, 1);
    if (distance(this.state.drone.position, target) > 1) return;

    this.state.drone = {
      ...this.state.drone,
      position: { ...target },
      velocity: { x: 0, z: 0 },
    };
    this.state = transitionCropState(
      this.state,
      this.state.returnPurpose === 'refill' ? 'refilling' : 'landing'
    );
  }

  private tickRefilling(dt: number): void {
    this.state.sprayOn = false;
    this.state.refillSecondsRemaining = Math.max(0, this.state.refillSecondsRemaining - dt);
    if (this.state.refillSecondsRemaining > 0) return;
    this.state.tankLiters = TANK_CAPACITY_LITERS;
    this.state.accumulators.refillCount += 1;
    this.state = transitionCropState(this.state, 'working');
  }

  private tickLanding(dt: number): void {
    this.state.sprayOn = false;
    if (distance(this.state.drone.position, CROP_HOME) > 1) {
      this.moveTowardPoint(CROP_HOME, dt, 1);
      return;
    }

    this.state.drone = {
      ...this.state.drone,
      position: { ...CROP_HOME },
      velocity: { x: 0, z: 0 },
    };
    this.state.altitude = Math.max(0, this.state.altitude - CLIMB_RATE_METERS_PER_SECOND * dt);
    if (this.state.altitude <= 1e-6) {
      this.state = transitionCropState(this.state, 'summary', {
        endReason: this.state.endReason ?? 'manual-finish',
      });
    }
  }

  private moveTowardPoint(target: Vector2, dt: number, speedScale: number): void {
    const before = this.state.drone.position;
    const motion = integrateCropMotion(
      this.state,
      pointControl(this.state, target),
      speedScale,
      dt
    );
    this.state.drone = motion.drone;
    this.state.accumulators.distanceMeters += distance(before, motion.drone.position);
  }
}

export const createCropEngine = (params?: CropParams, options?: CropEngineOptions) =>
  new CropEngine(params, options);
