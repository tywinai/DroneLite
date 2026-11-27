import type { ScenarioInput } from '@/components/scenarios/model';
import {
  DEFAULT_SURVEY_PARAMS,
  LAUNCH_PAD,
  isPointInSurveyArea,
  SURVEY_BOUNDS,
  SURVEY_GCPS,
  computeFootprintLength,
  computeGsdCm,
  computePointDensity,
  computeShutterSpacing,
  computeSwathWidth,
  surfaceElevation,
  terrainElevation,
  type SurveyParams,
  type SurveyPayloadMode,
  type SurveyPhase,
  type SurveyWorkingMode,
} from './params';
import { buildSurveyRoute, type SurveyRoute } from './route';

export const GRID_COLS = 192;
export const GRID_ROWS = 168;

export interface SurveyChecklist {
  rtkBase: boolean;
  gcpLayout: boolean;
  payloadCal: boolean;
  airspace: boolean;
}

export interface CapturedFootprint {
  id: number;
  x: number;
  z: number;
  width: number;
  length: number;
  heading: number;
  payload: SurveyPayloadMode;
}

export interface SurveyState {
  phase: SurveyPhase;
  paused: boolean;
  params: SurveyParams;
  checklist: SurveyChecklist;
  workingMode: SurveyWorkingMode;
  waypointIndex: number;
  drone: {
    x: number;
    y: number;
    z: number;
    heading: number;
    speed: number;
    pitch: number;
    roll: number;
  };
  battery: number;
  rtkStatus: 'FLOAT' | 'FIX';
  satellites: number;
  elapsedSeconds: number;
  distanceSinceCapture: number;
  captureCount: number;
  pointCount: number;
  shutterFlash: number;
  /** Number of overlapping observations per GCP ID (locked when >= 3). */
  gcpHits: Record<string, number>;
  recentFootprints: CapturedFootprint[];
  /** Number of scan/image hits per terrain cell (GRID_COLS * GRID_ROWS). */
  coverageHits: Uint8Array;
}

export interface SurveySummary {
  coverageRatio: number;
  highOverlapRatio: number;
  lockedGcps: number;
  totalGcps: number;
  gsdCm: number;
  pointDensity: number;
  horizontalRmseCm: number;
  verticalRmseCm: number;
  grade: '优秀（满足 1:500 测图）' | '良好（局部需检查）' | '待补飞（覆盖或重叠不足）';
  recommendations: string[];
}

export function createInitialSurveyState(payload: SurveyPayloadMode = 'ortho'): SurveyState {
  const params = { ...DEFAULT_SURVEY_PARAMS[payload] };
  const padGround = terrainElevation(LAUNCH_PAD.x, LAUNCH_PAD.z);
  const gcpHits: Record<string, number> = {};
  for (const gcp of SURVEY_GCPS) {
    gcpHits[gcp.id] = 0;
  }

  return {
    phase: 'briefing',
    paused: false,
    params,
    checklist: {
      rtkBase: false,
      gcpLayout: false,
      payloadCal: false,
      airspace: false,
    },
    workingMode: 'auto',
    waypointIndex: 0,
    drone: {
      x: LAUNCH_PAD.x,
      y: padGround + 0.12,
      z: LAUNCH_PAD.z,
      heading: 0,
      speed: 0,
      pitch: 0,
      roll: 0,
    },
    battery: 100,
    rtkStatus: 'FLOAT',
    satellites: 26,
    elapsedSeconds: 0,
    distanceSinceCapture: 0,
    captureCount: 0,
    pointCount: 0,
    shutterFlash: 0,
    gcpHits,
    recentFootprints: [],
    coverageHits: new Uint8Array(GRID_COLS * GRID_ROWS),
  };
}

export function isChecklistComplete(checklist: SurveyChecklist): boolean {
  return checklist.rtkBase && checklist.gcpLayout && checklist.payloadCal && checklist.airspace;
}

export function gridCellWorldPos(col: number, row: number): { x: number; y: number; z: number } {
  const x =
    SURVEY_BOUNDS.minX + ((col + 0.5) / GRID_COLS) * (SURVEY_BOUNDS.maxX - SURVEY_BOUNDS.minX);
  const z =
    SURVEY_BOUNDS.minZ + ((row + 0.5) / GRID_ROWS) * (SURVEY_BOUNDS.maxZ - SURVEY_BOUNDS.minZ);
  return { x, y: surfaceElevation(x, z), z };
}

const surveyAreaGridMask = new Uint8Array(GRID_COLS * GRID_ROWS);
let surveyAreaCellCount = 0;

for (let row = 0; row < GRID_ROWS; row++) {
  const z =
    SURVEY_BOUNDS.minZ + ((row + 0.5) / GRID_ROWS) * (SURVEY_BOUNDS.maxZ - SURVEY_BOUNDS.minZ);
  for (let col = 0; col < GRID_COLS; col++) {
    const x =
      SURVEY_BOUNDS.minX + ((col + 0.5) / GRID_COLS) * (SURVEY_BOUNDS.maxX - SURVEY_BOUNDS.minX);
    if (!isPointInSurveyArea(x, z)) continue;
    surveyAreaGridMask[row * GRID_COLS + col] = 1;
    surveyAreaCellCount += 1;
  }
}

function isInsideCaptureFootprint(
  x: number,
  z: number,
  centerX: number,
  centerZ: number,
  heading: number,
  halfWidth: number,
  halfLength: number
): boolean {
  const deltaX = x - centerX;
  const deltaZ = z - centerZ;
  const cosHeading = Math.cos(heading);
  const sinHeading = Math.sin(heading);
  const acrossTrack = cosHeading * deltaX + sinHeading * deltaZ;
  const alongTrack = -sinHeading * deltaX + cosHeading * deltaZ;
  return Math.abs(acrossTrack) <= halfWidth && Math.abs(alongTrack) <= halfLength;
}

function recordCaptureAt(state: SurveyState): SurveyState {
  const swath = computeSwathWidth(state.params);
  const length = computeFootprintLength(state.params);
  const halfW = swath * 0.45;
  const halfL = length * 0.45;
  const cosHeading = Math.cos(state.drone.heading);
  const sinHeading = Math.sin(state.drone.heading);
  const extentX = Math.abs(cosHeading) * halfW + Math.abs(sinHeading) * halfL;
  const extentZ = Math.abs(sinHeading) * halfW + Math.abs(cosHeading) * halfL;
  const minX = SURVEY_BOUNDS.minX;
  const minZ = SURVEY_BOUNDS.minZ;
  const spanX = SURVEY_BOUNDS.maxX - minX;
  const spanZ = SURVEY_BOUNDS.maxZ - minZ;
  const minCol = Math.max(0, Math.floor(((state.drone.x - extentX - minX) / spanX) * GRID_COLS));
  const maxCol = Math.min(
    GRID_COLS - 1,
    Math.ceil(((state.drone.x + extentX - minX) / spanX) * GRID_COLS)
  );
  const minRow = Math.max(0, Math.floor(((state.drone.z - extentZ - minZ) / spanZ) * GRID_ROWS));
  const maxRow = Math.min(
    GRID_ROWS - 1,
    Math.ceil(((state.drone.z + extentZ - minZ) / spanZ) * GRID_ROWS)
  );

  const nextCoverage = new Uint8Array(state.coverageHits);
  for (let r = minRow; r <= maxRow; r++) {
    const z =
      SURVEY_BOUNDS.minZ + ((r + 0.5) / GRID_ROWS) * (SURVEY_BOUNDS.maxZ - SURVEY_BOUNDS.minZ);
    if (Math.abs(z - state.drone.z) > extentZ) continue;
    for (let c = minCol; c <= maxCol; c++) {
      const x =
        SURVEY_BOUNDS.minX + ((c + 0.5) / GRID_COLS) * (SURVEY_BOUNDS.maxX - SURVEY_BOUNDS.minX);
      const idx = r * GRID_COLS + c;
      if (surveyAreaGridMask[idx] === 0) continue;
      if (
        !isInsideCaptureFootprint(
          x,
          z,
          state.drone.x,
          state.drone.z,
          state.drone.heading,
          halfW,
          halfL
        )
      ) {
        continue;
      }
      nextCoverage[idx] = Math.min(9, nextCoverage[idx] + 1);
    }
  }

  const nextGcpHits = { ...state.gcpHits };
  for (const gcp of SURVEY_GCPS) {
    if (
      isInsideCaptureFootprint(
        gcp.x,
        gcp.z,
        state.drone.x,
        state.drone.z,
        state.drone.heading,
        halfW * 1.05,
        halfL * 1.05
      )
    ) {
      nextGcpHits[gcp.id] = Math.min(9, (nextGcpHits[gcp.id] ?? 0) + 1);
    }
  }

  const imagesAdded = state.params.payload === 'oblique' ? 5 : 1;
  const pointsAdded =
    state.params.payload === 'lidar'
      ? Math.round(computePointDensity(state.params) * 42)
      : Math.round(computePointDensity(state.params) * 14);

  const footprint: CapturedFootprint = {
    id: state.captureCount + imagesAdded,
    x: state.drone.x,
    z: state.drone.z,
    width: swath,
    length,
    heading: state.drone.heading,
    payload: state.params.payload,
  };

  return {
    ...state,
    captureCount: state.captureCount + imagesAdded,
    pointCount: state.pointCount + pointsAdded,
    shutterFlash: 1,
    gcpHits: nextGcpHits,
    coverageHits: nextCoverage,
    recentFootprints: [...state.recentFootprints.slice(-17), footprint],
  };
}

export function triggerManualCapture(state: SurveyState): SurveyState {
  if (state.phase !== 'working' || state.paused) return state;
  return recordCaptureAt({ ...state, distanceSinceCapture: 0 });
}

export function stepSurveySimulation(
  state: SurveyState,
  route: SurveyRoute,
  dt: number,
  manualInput?: ScenarioInput
): SurveyState {
  if (
    state.paused ||
    state.phase === 'briefing' ||
    state.phase === 'preflight' ||
    state.phase === 'summary'
  ) {
    return state;
  }

  const clampedDt = Math.min(Math.max(dt, 0), 0.1);
  const padGround = terrainElevation(LAUNCH_PAD.x, LAUNCH_PAD.z);
  const nextFlash = Math.max(0, state.shutterFlash - clampedDt * 4.5);

  if (state.phase === 'takeoff') {
    const targetY = padGround + state.params.altitude;
    const climbRate = 4.6;
    const nextY = Math.min(targetY, state.drone.y + climbRate * clampedDt);
    const done = nextY >= targetY - 0.05;
    return {
      ...state,
      phase: done ? 'working' : 'takeoff',
      rtkStatus: 'FIX',
      elapsedSeconds: state.elapsedSeconds + clampedDt,
      battery: Math.max(15, state.battery - clampedDt * 0.14),
      shutterFlash: nextFlash,
      drone: {
        ...state.drone,
        y: nextY,
        speed: done ? state.params.speed : climbRate,
        pitch: 0,
        roll: 0,
      },
    };
  }

  if (state.phase === 'returning') {
    const targetX = LAUNCH_PAD.x;
    const targetZ = LAUNCH_PAD.z;
    const targetY = padGround + Math.max(12, state.params.altitude);
    const dx = targetX - state.drone.x;
    const dy = targetY - state.drone.y;
    const dz = targetZ - state.drone.z;
    const dist = Math.hypot(dx, dy, dz);
    const returnSpeed = 7.2;
    if (dist <= returnSpeed * clampedDt + 0.15) {
      return {
        ...state,
        phase: 'landing',
        elapsedSeconds: state.elapsedSeconds + clampedDt,
        battery: Math.max(12, state.battery - clampedDt * 0.12),
        shutterFlash: nextFlash,
        drone: {
          ...state.drone,
          x: targetX,
          y: targetY,
          z: targetZ,
          speed: 0,
          pitch: 0,
          roll: 0,
        },
      };
    }
    const step = (returnSpeed * clampedDt) / dist;
    return {
      ...state,
      elapsedSeconds: state.elapsedSeconds + clampedDt,
      battery: Math.max(12, state.battery - clampedDt * 0.12),
      shutterFlash: nextFlash,
      drone: {
        x: state.drone.x + dx * step,
        y: state.drone.y + dy * step,
        z: state.drone.z + dz * step,
        heading: Math.atan2(dx, -dz),
        speed: returnSpeed,
        pitch: -0.09,
        roll: 0,
      },
    };
  }

  if (state.phase === 'landing') {
    const targetY = padGround + 0.12;
    const descendRate = 4.2;
    const nextY = Math.max(targetY, state.drone.y - descendRate * clampedDt);
    const landed = nextY <= targetY + 0.04;
    return {
      ...state,
      phase: landed ? 'summary' : 'landing',
      elapsedSeconds: state.elapsedSeconds + clampedDt,
      shutterFlash: nextFlash,
      drone: {
        ...state.drone,
        y: nextY,
        speed: landed ? 0 : descendRate,
        pitch: 0,
        roll: 0,
      },
    };
  }

  // WORKING phase (auto route or manual piloting)
  let nextX = state.drone.x;
  let nextY = state.drone.y;
  let nextZ = state.drone.z;
  let nextHeading = state.drone.heading;
  let nextSpeed = 0;
  let nextPitch = 0;
  let nextRoll = 0;
  let nextWpIndex = state.waypointIndex;
  let finishedRoute = false;

  if (state.workingMode === 'auto') {
    const wp = route.waypoints[state.waypointIndex];
    if (!wp) {
      finishedRoute = true;
    } else {
      const dx = wp.x - state.drone.x;
      const dy = wp.y - state.drone.y;
      const dz = wp.z - state.drone.z;
      const dist = Math.hypot(dx, dy, dz);
      const cruise = state.params.speed;
      if (dist <= cruise * clampedDt + 0.18) {
        nextX = wp.x;
        nextY = wp.y;
        nextZ = wp.z;
        nextWpIndex = state.waypointIndex + 1;
        if (nextWpIndex >= route.waypoints.length) {
          finishedRoute = true;
        }
      } else {
        const ratio = (cruise * clampedDt) / dist;
        nextX = state.drone.x + dx * ratio;
        nextY = state.drone.y + dy * ratio;
        nextZ = state.drone.z + dz * ratio;
      }
      if (Math.hypot(dx, dz) > 0.05) {
        nextHeading = Math.atan2(dx, -dz);
      }
      nextSpeed = cruise;
      nextPitch = -0.07;
    }
  } else if (manualInput) {
    const turnRate = 1.6;
    nextHeading = state.drone.heading + manualInput.yaw * turnRate * clampedDt;
    const forwardSpeed = manualInput.forward * state.params.speed;
    const strafeSpeed = manualInput.strafe * state.params.speed * 0.85;
    const vx = Math.sin(nextHeading) * forwardSpeed + Math.cos(nextHeading) * strafeSpeed;
    const vz = -Math.cos(nextHeading) * forwardSpeed + Math.sin(nextHeading) * strafeSpeed;
    nextX = Math.max(-22, Math.min(22, state.drone.x + vx * clampedDt));
    nextZ = Math.max(-22, Math.min(22, state.drone.z + vz * clampedDt));
    const desiredGround = state.params.terrainFollowing ? terrainElevation(nextX, nextZ) : 0;
    const desiredY = desiredGround + state.params.altitude;
    nextY = state.drone.y + (desiredY - state.drone.y) * Math.min(1, clampedDt * 3.5);
    nextSpeed = Math.hypot(vx, vz);
    nextPitch = -manualInput.forward * 0.12;
    nextRoll = -manualInput.strafe * 0.12;
  }

  const moved = Math.hypot(nextX - state.drone.x, nextZ - state.drone.z);
  const shutterInterval =
    state.params.payload === 'lidar'
      ? Math.max(1.2, computeShutterSpacing(state.params) * 0.65)
      : computeShutterSpacing(state.params);

  let nextState: SurveyState = {
    ...state,
    phase: finishedRoute ? 'returning' : 'working',
    waypointIndex: nextWpIndex,
    elapsedSeconds: state.elapsedSeconds + clampedDt,
    battery: Math.max(15, state.battery - clampedDt * 0.16),
    distanceSinceCapture: state.distanceSinceCapture + moved,
    shutterFlash: nextFlash,
    drone: {
      x: nextX,
      y: nextY,
      z: nextZ,
      heading: nextHeading,
      speed: nextSpeed,
      pitch: nextPitch,
      roll: nextRoll,
    },
  };

  if (!finishedRoute && nextState.distanceSinceCapture >= shutterInterval) {
    nextState = recordCaptureAt({
      ...nextState,
      distanceSinceCapture: nextState.distanceSinceCapture - shutterInterval,
    });
  }

  return nextState;
}

export function computeSurveySummary(state: SurveyState): SurveySummary {
  const totalCells = surveyAreaCellCount;
  let covered = 0;
  let highOverlap = 0;
  for (let i = 0; i < surveyAreaGridMask.length; i++) {
    if (surveyAreaGridMask[i] === 0) continue;
    if (state.coverageHits[i] >= 1) covered += 1;
    if (state.coverageHits[i] >= 3) highOverlap += 1;
  }

  const coverageRatio = covered / totalCells;
  const highOverlapRatio = highOverlap / totalCells;
  const lockedGcps = SURVEY_GCPS.filter((gcp) => (state.gcpHits[gcp.id] ?? 0) >= 2).length;
  const gsdCm = computeGsdCm(state.params.altitude);
  const pointDensity = computePointDensity(state.params);

  // Realistic RMSE estimation (cm) based on RTK fix + GCP lock + overlap quality
  const rtkBonus = state.rtkStatus === 'FIX' ? 1.0 : 4.5;
  const gcpFactor = 1 + ((SURVEY_GCPS.length - lockedGcps) / SURVEY_GCPS.length) * 1.4;
  const overlapPenalty = highOverlapRatio >= 0.6 ? 1.0 : 1.45;
  const horizontalRmseCm = Number((1.4 * rtkBonus * gcpFactor * overlapPenalty).toFixed(1));
  const verticalRmseCm = Number(
    ((state.params.terrainFollowing ? 2.1 : 3.6) * rtkBonus * gcpFactor * overlapPenalty).toFixed(1)
  );

  const recommendations: string[] = [];
  if (coverageRatio < 0.85) {
    recommendations.push('测区边缘存在漏采区域，建议完整飞完规划航带或切换手动补拍。');
  }
  if (lockedGcps < SURVEY_GCPS.length) {
    recommendations.push(
      `当前仅锁定 ${lockedGcps}/${SURVEY_GCPS.length} 处像控点，建议保证测区外扩航线覆盖全部 GCP 靶标。`
    );
  }
  if (!state.params.terrainFollowing) {
    recommendations.push('开启仿地飞行可显著降低丘陵区域的高程中误差。');
  }
  if (recommendations.length === 0) {
    recommendations.push('RTK 固定解、像控点刺点与重叠度全部达标，可直接导入内业空三/点云成图。');
  }

  const grade: SurveySummary['grade'] =
    coverageRatio >= 0.88 && lockedGcps >= 5 && horizontalRmseCm <= 3.5
      ? '优秀（满足 1:500 测图）'
      : coverageRatio >= 0.65 && lockedGcps >= 3
        ? '良好（局部需检查）'
        : '待补飞（覆盖或重叠不足）';

  return {
    coverageRatio,
    highOverlapRatio,
    lockedGcps,
    totalGcps: SURVEY_GCPS.length,
    gsdCm,
    pointDensity,
    horizontalRmseCm,
    verticalRmseCm,
    grade,
    recommendations,
  };
}

export { buildSurveyRoute };
