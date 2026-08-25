export const CROP_DRONE_MODEL = {
  body: { width: 0.56, height: 0.22, depth: 0.46 },
  armLength: 0.78,
  armRadius: 0.035,
  motorRadius: 0.095,
  rotorRadius: 0.24,
  tank: { radius: 0.22, height: 0.38 },
  boomWidth: 2.2,
  boomRadius: 0.018,
  nozzleOffset: 0.93,
  skidWidth: 0.72,
} as const;

const MOTOR_OFFSET = CROP_DRONE_MODEL.armLength / Math.sqrt(2);

export const CROP_MOTOR_POSITIONS = [
  { x: MOTOR_OFFSET, z: MOTOR_OFFSET },
  { x: MOTOR_OFFSET, z: -MOTOR_OFFSET },
  { x: -MOTOR_OFFSET, z: MOTOR_OFFSET },
  { x: -MOTOR_OFFSET, z: -MOTOR_OFFSET },
] as const;

export const CROP_ROTOR_DIAGONAL_METERS = CROP_DRONE_MODEL.armLength * 2;
export const CROP_NOZZLE_POSITIONS = [
  -CROP_DRONE_MODEL.nozzleOffset,
  CROP_DRONE_MODEL.nozzleOffset,
] as const;
