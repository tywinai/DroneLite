export type FlightAssistMode = 'attitude' | 'altitude-hold';
export type FlightCameraMode = 'follow' | 'pilot' | 'down';
export type FlightTrainingStage = 'preflight' | 'armed' | 'takeoff' | 'hover' | 'yaw' | 'landing' | 'completed';
export type InputSource = 'touch' | 'keyboard' | 'gamepad';
export type Vector3Tuple = [number, number, number];

export interface FlightTrainingContent {
  version: string;
  profile: {
    id: 'basic-quad-x-hover';
    title: string;
    estimatedMinutes: number;
    recommendedMode: 'altitude-hold';
  };
  initialState: {
    battery: number;
    position: Vector3Tuple;
    yawDegrees: number;
  };
  physics: {
    gravity: number;
    hoverThrottle: number;
    maxVerticalAcceleration: number;
    maxHorizontalAcceleration: number;
    linearDrag: number;
    maxTiltDegrees: number;
    maxYawRateDegrees: number;
  };
  training: {
    targetAltitude: number;
    altitudeTolerance: number;
    hoverDurationSeconds: number;
    hoverRadius: number;
    targetYawDegrees: number;
    landingRadius: number;
    maxLandingSpeed: number;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isPositive(value: unknown): value is number {
  return isFiniteNumber(value) && value > 0;
}

function isVector3(value: unknown): value is Vector3Tuple {
  return Array.isArray(value) && value.length === 3 && value.every(isFiniteNumber);
}

export function parseFlightTrainingContent(value: unknown): FlightTrainingContent | null {
  if (!isRecord(value) || typeof value.version !== 'string' || !isRecord(value.profile) ||
    !isRecord(value.initialState) || !isRecord(value.physics) || !isRecord(value.training)) return null;
  const { profile, initialState, physics, training } = value;
  if (profile.id !== 'basic-quad-x-hover' || typeof profile.title !== 'string' ||
    !isPositive(profile.estimatedMinutes) || profile.recommendedMode !== 'altitude-hold') return null;
  if (!isFiniteNumber(initialState.battery) || initialState.battery < 0 || initialState.battery > 100 ||
    !isVector3(initialState.position) || !isFiniteNumber(initialState.yawDegrees)) return null;
  if (!isPositive(physics.gravity) || !isFiniteNumber(physics.hoverThrottle) || physics.hoverThrottle <= 0 || physics.hoverThrottle >= 1 ||
    !isPositive(physics.maxVerticalAcceleration) || !isPositive(physics.maxHorizontalAcceleration) ||
    !isPositive(physics.linearDrag) || !isPositive(physics.maxTiltDegrees) || !isPositive(physics.maxYawRateDegrees)) return null;
  if (!isPositive(training.targetAltitude) || !isPositive(training.altitudeTolerance) ||
    training.altitudeTolerance >= training.targetAltitude || !isPositive(training.hoverDurationSeconds) ||
    !isPositive(training.hoverRadius) || !isFiniteNumber(training.targetYawDegrees) ||
    !isPositive(training.landingRadius) || !isPositive(training.maxLandingSpeed)) return null;
  return value as unknown as FlightTrainingContent;
}
