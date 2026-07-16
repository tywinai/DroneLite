import type { FlightAssistMode, FlightTrainingContent, FlightTrainingStage, Vector3Tuple } from './model';

export interface FlightControlInput {
  throttle: number;
  roll: number;
  pitch: number;
  yaw: number;
}

export interface FlightState {
  position: Vector3Tuple;
  velocity: Vector3Tuple;
  quaternion: [number, number, number, number];
  yaw: number;
  pitch: number;
  roll: number;
  yawRate: number;
  targetAltitude: number;
  battery: number;
  armed: boolean;
  airborne: boolean;
  simulationTime: number;
  lastLandingSpeed: number;
}

export interface FlightMetrics {
  altitudeErrorIntegral: number;
  airborneSeconds: number;
  maxHorizontalDrift: number;
  maxTiltDegrees: number;
  controlVariation: number;
  boundaryViolations: number;
  outsideBoundary: boolean;
  landingError: number;
  landingSpeed: number;
  completedSeconds: number;
  lastInput: FlightControlInput;
}

export const neutralFlightInput: FlightControlInput = { throttle: 0, roll: 0, pitch: 0, yaw: 0 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const radians = (degrees: number) => degrees * Math.PI / 180;
export const degrees = (value: number) => value * 180 / Math.PI;

export function normalizeAngle(value: number): number {
  let angle = value;
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export function normalizeFlightInput(input: FlightControlInput): FlightControlInput {
  return {
    throttle: clamp(Number.isFinite(input.throttle) ? input.throttle : 0, 0, 1),
    roll: clamp(Number.isFinite(input.roll) ? input.roll : 0, -1, 1),
    pitch: clamp(Number.isFinite(input.pitch) ? input.pitch : 0, -1, 1),
    yaw: clamp(Number.isFinite(input.yaw) ? input.yaw : 0, -1, 1),
  };
}

function quaternionFromEuler(pitch: number, yaw: number, roll: number): [number, number, number, number] {
  const cy = Math.cos(yaw * 0.5);
  const sy = Math.sin(yaw * 0.5);
  const cp = Math.cos(pitch * 0.5);
  const sp = Math.sin(pitch * 0.5);
  const cr = Math.cos(roll * 0.5);
  const sr = Math.sin(roll * 0.5);
  return [
    sr * cp * cy - cr * sp * sy,
    cr * sp * cy + sr * cp * sy,
    cr * cp * sy - sr * sp * cy,
    cr * cp * cy + sr * sp * sy,
  ];
}

export function createInitialFlightState(content: FlightTrainingContent): FlightState {
  const yaw = radians(content.initialState.yawDegrees);
  return {
    position: [...content.initialState.position],
    velocity: [0, 0, 0],
    quaternion: quaternionFromEuler(0, yaw, 0),
    yaw,
    pitch: 0,
    roll: 0,
    yawRate: 0,
    targetAltitude: content.initialState.position[1],
    battery: content.initialState.battery,
    armed: false,
    airborne: false,
    simulationTime: 0,
    lastLandingSpeed: 0,
  };
}

export function createInitialMetrics(): FlightMetrics {
  return {
    altitudeErrorIntegral: 0,
    airborneSeconds: 0,
    maxHorizontalDrift: 0,
    maxTiltDegrees: 0,
    controlVariation: 0,
    boundaryViolations: 0,
    outsideBoundary: false,
    landingError: 0,
    landingSpeed: 0,
    completedSeconds: 0,
    lastInput: neutralFlightInput,
  };
}

function approach(current: number, target: number, response: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-response * dt));
}

export function stepFlight(
  state: FlightState,
  rawInput: FlightControlInput,
  content: FlightTrainingContent,
  mode: FlightAssistMode,
  dt: number
): FlightState {
  const input = normalizeFlightInput(rawInput);
  const next = { ...state, position: [...state.position] as Vector3Tuple, velocity: [...state.velocity] as Vector3Tuple };
  next.simulationTime += dt;
  if (!next.armed) {
    next.pitch = approach(next.pitch, 0, 7, dt);
    next.roll = approach(next.roll, 0, 7, dt);
    next.yawRate = approach(next.yawRate, 0, 8, dt);
    next.quaternion = quaternionFromEuler(next.pitch, next.yaw, next.roll);
    return next;
  }

  const maxTilt = radians(content.physics.maxTiltDegrees);
  next.pitch = approach(next.pitch, input.pitch * maxTilt, 5.4, dt);
  next.roll = approach(next.roll, input.roll * maxTilt, 5.4, dt);
  const targetYawRate = radians(content.physics.maxYawRateDegrees) * input.yaw;
  next.yawRate = approach(next.yawRate, targetYawRate, 5.8, dt);
  next.yaw = normalizeAngle(next.yaw + next.yawRate * dt);

  const horizontalScale = content.physics.maxHorizontalAcceleration;
  const bodyRight = Math.sin(next.roll) / Math.sin(maxTilt) * horizontalScale;
  const bodyForward = -Math.sin(next.pitch) / Math.sin(maxTilt) * horizontalScale;
  const accelerationX = bodyRight * Math.cos(next.yaw) + bodyForward * Math.sin(next.yaw);
  const accelerationZ = -bodyRight * Math.sin(next.yaw) + bodyForward * Math.cos(next.yaw);

  let accelerationY: number;
  if (mode === 'altitude-hold') {
    const climbCommand = (input.throttle - content.physics.hoverThrottle) * 3.2;
    next.targetAltitude = clamp(next.targetAltitude + climbCommand * dt, 0, 6);
    accelerationY = clamp(
      (next.targetAltitude - next.position[1]) * 3.2 - next.velocity[1] * 2.3,
      -content.physics.maxVerticalAcceleration,
      content.physics.maxVerticalAcceleration
    );
  } else {
    const thrustAcceleration = input.throttle / content.physics.hoverThrottle * content.physics.gravity;
    const tiltLoss = Math.cos(next.pitch) * Math.cos(next.roll);
    accelerationY = clamp(
      thrustAcceleration * tiltLoss - content.physics.gravity,
      -content.physics.maxVerticalAcceleration,
      content.physics.maxVerticalAcceleration
    );
    next.targetAltitude = next.position[1];
  }

  const drag = Math.exp(-content.physics.linearDrag * dt);
  next.velocity[0] = (next.velocity[0] + accelerationX * dt) * drag;
  next.velocity[1] = (next.velocity[1] + accelerationY * dt) * drag;
  next.velocity[2] = (next.velocity[2] + accelerationZ * dt) * drag;
  next.position[0] += next.velocity[0] * dt;
  next.position[1] += next.velocity[1] * dt;
  next.position[2] += next.velocity[2] * dt;

  if (next.position[1] <= 0) {
    if (state.position[1] > 0 || state.airborne) next.lastLandingSpeed = Math.max(0, -next.velocity[1]);
    next.position[1] = 0;
    next.velocity[1] = Math.max(0, next.velocity[1]);
    next.airborne = false;
    if (input.throttle <= content.physics.hoverThrottle) next.targetAltitude = 0;
  } else {
    next.airborne = true;
  }

  const load = 0.0022 + input.throttle * 0.0052 + (Math.abs(input.roll) + Math.abs(input.pitch) + Math.abs(input.yaw)) * 0.001;
  next.battery = clamp(next.battery - load * dt, 0, 100);
  next.quaternion = quaternionFromEuler(next.pitch, next.yaw, next.roll);
  return next;
}

export function mixMotorOutputs(rawInput: FlightControlInput): [number, number, number, number] {
  const input = normalizeFlightInput(rawInput);
  const correction = 0.16;
  return [
    clamp(input.throttle - input.pitch * correction - input.roll * correction - input.yaw * correction, 0, 1),
    clamp(input.throttle + input.pitch * correction + input.roll * correction - input.yaw * correction, 0, 1),
    clamp(input.throttle - input.pitch * correction + input.roll * correction + input.yaw * correction, 0, 1),
    clamp(input.throttle + input.pitch * correction - input.roll * correction + input.yaw * correction, 0, 1),
  ];
}

export function updateFlightMetrics(
  metrics: FlightMetrics,
  state: FlightState,
  rawInput: FlightControlInput,
  content: FlightTrainingContent,
  dt: number
): FlightMetrics {
  const input = normalizeFlightInput(rawInput);
  const drift = Math.hypot(state.position[0], state.position[2]);
  const tilt = Math.max(Math.abs(degrees(state.pitch)), Math.abs(degrees(state.roll)));
  const outsideBoundary = drift > content.training.hoverRadius;
  return {
    ...metrics,
    altitudeErrorIntegral: metrics.altitudeErrorIntegral + (state.airborne ? Math.abs(state.position[1] - content.training.targetAltitude) * dt : 0),
    airborneSeconds: metrics.airborneSeconds + (state.airborne ? dt : 0),
    maxHorizontalDrift: Math.max(metrics.maxHorizontalDrift, drift),
    maxTiltDegrees: Math.max(metrics.maxTiltDegrees, tilt),
    controlVariation: metrics.controlVariation + Math.abs(input.throttle - metrics.lastInput.throttle) + Math.abs(input.roll - metrics.lastInput.roll) + Math.abs(input.pitch - metrics.lastInput.pitch) + Math.abs(input.yaw - metrics.lastInput.yaw),
    boundaryViolations: metrics.boundaryViolations + (outsideBoundary && !metrics.outsideBoundary ? 1 : 0),
    outsideBoundary,
    landingError: state.lastLandingSpeed > 0 ? drift : metrics.landingError,
    landingSpeed: state.lastLandingSpeed > 0 ? state.lastLandingSpeed : metrics.landingSpeed,
    completedSeconds: state.simulationTime,
    lastInput: input,
  };
}

export function isHoverStable(state: FlightState, content: FlightTrainingContent): boolean {
  return Math.abs(state.position[1] - content.training.targetAltitude) <= content.training.altitudeTolerance &&
    Math.hypot(state.position[0], state.position[2]) <= content.training.hoverRadius &&
    Math.abs(state.velocity[1]) <= 0.45 && Math.hypot(state.velocity[0], state.velocity[2]) <= 0.75;
}

export function angleErrorDegrees(currentRadians: number, targetDegrees: number): number {
  return Math.abs(degrees(normalizeAngle(currentRadians - radians(targetDegrees))));
}

export function advanceTrainingStage(
  stage: FlightTrainingStage,
  state: FlightState,
  content: FlightTrainingContent,
  hoverStableSeconds: number
): FlightTrainingStage {
  switch (stage) {
    case 'preflight': return stage;
    case 'armed': return state.position[1] > 0.25 ? 'takeoff' : stage;
    case 'takeoff': return Math.abs(state.position[1] - content.training.targetAltitude) <= content.training.altitudeTolerance ? 'hover' : stage;
    case 'hover': return hoverStableSeconds >= content.training.hoverDurationSeconds ? 'yaw' : stage;
    case 'yaw': return angleErrorDegrees(state.yaw, content.training.targetYawDegrees) <= 8 ? 'landing' : stage;
    case 'landing': {
      const inTarget = Math.hypot(state.position[0], state.position[2]) <= content.training.landingRadius;
      return !state.airborne && state.lastLandingSpeed > 0 && state.lastLandingSpeed <= content.training.maxLandingSpeed && inTarget ? 'completed' : stage;
    }
    case 'completed': return stage;
  }
}

export function calculateTrainingScore(metrics: FlightMetrics, content: FlightTrainingContent, completed: boolean): number {
  if (!completed) return 0;
  const meanAltitudeError = metrics.airborneSeconds > 0 ? metrics.altitudeErrorIntegral / metrics.airborneSeconds : content.training.targetAltitude;
  const altitudeScore = 35 * (1 - clamp(meanAltitudeError / 1.2, 0, 1));
  const driftScore = 20 * (1 - clamp(metrics.maxHorizontalDrift / 3, 0, 1));
  const smoothScore = 15 * (1 - clamp(metrics.controlVariation / 80, 0, 1));
  const yawScore = 10;
  const landingPenalty = clamp(metrics.landingError / 1.5, 0, 1) * 10 + clamp(metrics.landingSpeed / 2, 0, 1) * 10;
  const landingScore = Math.max(0, 20 - landingPenalty);
  return Math.round(clamp(altitudeScore + driftScore + smoothScore + yawScore + landingScore - metrics.boundaryViolations * 3, 0, 100));
}
