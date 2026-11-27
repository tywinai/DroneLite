export type SurveyPayloadMode = 'ortho' | 'oblique' | 'lidar';

export type SurveyPhase =
  | 'briefing'
  | 'preflight'
  | 'takeoff'
  | 'working'
  | 'returning'
  | 'landing'
  | 'summary';

export type SurveyWorkingMode = 'auto' | 'manual';

export interface SurveyParams {
  payload: SurveyPayloadMode;
  /** Simulated flight height above datum (m). Scaled 1:3.5 to real-world ~42m–112m AGL for GSD math. */
  altitude: number;
  /** Forward overlap percentage (60–90%). */
  frontOverlap: number;
  /** Side overlap percentage (30–85%). */
  sideOverlap: number;
  /** Cruise speed in m/s (3–8). */
  speed: number;
  /** Enable DSM/radar terrain following over the NW hill & NE ridge. */
  terrainFollowing: boolean;
}

export interface GcpDefinition {
  id: string;
  label: string;
  x: number;
  z: number;
  role: 'control' | 'checkpoint';
  zone: string;
}

export const SURVEY_DRONE_GLB_URL = '/models/surveying/surveying_drone.glb';
export const SURVEY_ENV_GLB_URL = '/models/surveying/surveying_environment.glb';

/** Irregular parcel boundary shared by route planning, capture coverage, and results. */
export const SURVEY_AREA = [
  { x: -14.5, z: -14 },
  { x: -11, z: -15 },
  { x: -2, z: -14 },
  { x: 5, z: -15 },
  { x: 11, z: -14 },
  { x: 14, z: -14 },
  { x: 15.5, z: -12 },
  { x: 16, z: -7 },
  { x: 15, z: -3 },
  { x: 16, z: 3 },
  { x: 15, z: 8 },
  { x: 15, z: 12 },
  { x: 14, z: 12 },
  { x: 6, z: 11 },
  { x: 0, z: 12 },
  { x: -8, z: 11 },
  { x: -13, z: 12 },
  { x: -15, z: 8 },
  { x: -14, z: 2 },
  { x: -16, z: -6 },
] as const;

export const SURVEY_BOUNDS = {
  minX: -16,
  maxX: 16,
  minZ: -15,
  maxZ: 12,
} as const;

export function isPointInSurveyArea(x: number, z: number): boolean {
  let inside = false;

  for (let index = 0; index < SURVEY_AREA.length; index++) {
    const start = SURVEY_AREA[index];
    const end = SURVEY_AREA[(index + 1) % SURVEY_AREA.length];
    const cross = (x - start.x) * (end.z - start.z) - (z - start.z) * (end.x - start.x);
    const onSegment =
      Math.abs(cross) < 1e-7 &&
      x >= Math.min(start.x, end.x) - 1e-7 &&
      x <= Math.max(start.x, end.x) + 1e-7 &&
      z >= Math.min(start.z, end.z) - 1e-7 &&
      z <= Math.max(start.z, end.z) + 1e-7;

    if (onSegment) return true;

    const crossesRay = (start.z > z) !== (end.z > z);
    if (crossesRay && x < ((end.x - start.x) * (z - start.z)) / (end.z - start.z) + start.x) {
      inside = !inside;
    }
  }

  return inside;
}

export const LAUNCH_PAD = { x: -14.5, z: 13.5 } as const;
export const RTK_BASE_STATION = { x: -18.2, y: 2.38, z: 12.2 } as const;

/** Exact coordinates matching build_surveying_assets.py GCP checkerboard markers. */
export const SURVEY_GCPS: readonly GcpDefinition[] = [
  { id: 'GCP-01', label: '西北丘陵控制点', x: -13.5, z: -13.5, role: 'control', zone: '西北高地外缘' },
  { id: 'GCP-02', label: '东北山脊控制点', x: 13.5, z: -13.5, role: 'control', zone: '东北边界' },
  { id: 'GCP-03', label: '东南道路控制点', x: 14.5, z: 11.5, role: 'control', zone: '东南路侧' },
  { id: 'GCP-04', label: '西南起降区控制点', x: -11.5, z: 11.5, role: 'control', zone: '西南基站旁' },
  { id: 'GCP-05', label: '路口斑马线检查点', x: 2.0, z: -4.5, role: 'checkpoint', zone: '中心十字路口' },
  { id: 'GCP-06', label: '南段道路检查点', x: 2.0, z: 5.5, role: 'checkpoint', zone: '建筑群南侧' },
];

export const DEFAULT_SURVEY_PARAMS: Record<SurveyPayloadMode, SurveyParams> = {
  ortho: {
    payload: 'ortho',
    altitude: 16,
    frontOverlap: 75,
    sideOverlap: 65,
    speed: 5.5,
    terrainFollowing: true,
  },
  oblique: {
    payload: 'oblique',
    altitude: 15,
    frontOverlap: 80,
    sideOverlap: 75,
    speed: 4.8,
    terrainFollowing: true,
  },
  lidar: {
    payload: 'lidar',
    altitude: 18,
    frontOverlap: 70,
    sideOverlap: 45,
    speed: 5.2,
    terrainFollowing: true,
  },
};

export const PAYLOAD_META: Record<
  SurveyPayloadMode,
  {
    name: string;
    sensor: string;
    recommendedFront: [number, number];
    recommendedSide: [number, number];
    summary: string;
  }
> = {
  ortho: {
    name: '正射摄影（DOM）',
    sensor: 'Zenmuse P1 · 45MP 全画幅机械快门',
    recommendedFront: [70, 80],
    recommendedSide: [60, 70],
    summary: '单向 S 形正射航带，生成高精度数字正射影像（DOM）与数字高程模型。',
  },
  oblique: {
    name: '五向倾斜摄影（3D）',
    sensor: 'Zenmuse P1 · 井字形交叉倾斜',
    recommendedFront: [80, 85],
    recommendedSide: [75, 80],
    summary: '双方向井字形交叉航线，完整采集建筑立面与屋顶结构，防止楼顶拉花。',
  },
  lidar: {
    name: '机载激光雷达（LiDAR）',
    sensor: 'Zenmuse L2 · 激光雷达 + 高精度惯导',
    recommendedFront: [60, 80],
    recommendedSide: [30, 55],
    summary: '主动发射激光脉冲穿透植被冠层，实时生成高程着色三维点云与 DEM。',
  },
};

/** Exact terrain height mirror of build_surveying_assets.py::terrain_height_blender. */
export function terrainElevation(tx: number, tz: number): number {
  const dHill = Math.hypot((tx + 12.5) / 11.0, (tz + 11.0) / 10.0);
  const hill = Math.max(0, 1 - dHill * dHill);
  const h1 = 4.6 * Math.pow(hill, 1.45);

  const dRidge = Math.hypot((tx - 14.0) / 9.5, (tz + 12.5) / 8.0);
  const ridge = Math.max(0, 1 - dRidge * dRidge);
  const h2 = 2.8 * Math.pow(ridge, 1.5);

  const flatPad = 1 - Math.max(0, 1 - Math.hypot((tx + 15.0) / 8.0, (tz - 13.5) / 7.5));
  const flatRoad = 1 - Math.max(0, 1 - Math.hypot((tx - 2.0) / 13.0, (tz - 5.0) / 11.0));
  return (h1 + h2) * Math.min(1, flatPad * 1.4) * Math.min(1, flatRoad * 1.35);
}

/** Approximate surface elevation including main buildings for point-cloud & LiDAR visualization. */
export function surfaceElevation(tx: number, tz: number): number {
  const ground = terrainElevation(tx, tz);
  // Main 3-story engineering office building: tx in [5.2, 13.8], tz in [-1.4, 4.4], height ~6.0
  if (tx >= 5.2 && tx <= 13.8 && tz >= -1.4 && tz <= 4.4) {
    return ground + 5.95;
  }
  // Industrial survey warehouse: tx in [-9.0, -2.6], tz in [-2.9, 5.3], height ~4.4
  if (tx >= -9.0 && tx <= -2.6 && tz >= -2.9 && tz <= 5.3) {
    const ridgeOffset = 1 - Math.abs(tx + 5.8) / 3.4;
    return ground + 3.8 + Math.max(0, ridgeOffset) * 0.9;
  }
  // Steel lattice benchmark tower: tx in [-3.4, -1.6], tz in [-10.9, -9.1]
  if (tx >= -3.4 && tx <= -1.6 && tz >= -10.9 && tz <= -9.1) {
    return ground + 8.6;
  }
  return ground;
}

/** Compute real-world equivalent GSD (cm/px) for Zenmuse P1 (35mm focal, 4.4µm pixel pitch). */
export function computeGsdCm(altitudeMeters: number): number {
  const realEquivalentAgl = altitudeMeters * 3.5; // 16m sim -> 56m real AGL
  // GSD (cm/px) = (H * pixelPitch_um) / (focal_mm * 10)
  return Number(((realEquivalentAgl * 4.4) / (35 * 10) * 1.65).toFixed(2));
}

/** Ground footprint width (m in sim world) perpendicular to flight path. */
export function computeSwathWidth(params: SurveyParams): number {
  const fovFactor = params.payload === 'lidar' ? 0.92 : params.payload === 'oblique' ? 0.78 : 0.84;
  return Number((params.altitude * fovFactor).toFixed(2));
}

/** Ground footprint length along flight direction (m in sim world). */
export function computeFootprintLength(params: SurveyParams): number {
  const alongTrackFactor = params.payload === 'lidar' ? 0.16 : params.payload === 'oblique' ? 0.72 : 0.68;
  return Number((computeSwathWidth(params) * alongTrackFactor).toFixed(2));
}

/** Distance between consecutive shutter exposures along track. */
export function computeShutterSpacing(params: SurveyParams): number {
  const len = computeFootprintLength(params);
  return Math.max(1.4, Number((len * (1 - params.frontOverlap / 100)).toFixed(2)));
}

/** Spacing between parallel survey flight lines. */
export function computeLineSpacing(params: SurveyParams): number {
  const swath = computeSwathWidth(params);
  return Math.max(2.6, Number((swath * (1 - params.sideOverlap / 100)).toFixed(2)));
}

/** Estimated LiDAR point density (pts/m²) or photogrammetry tie-point quality index. */
export function computePointDensity(params: SurveyParams): number {
  const baseRate = params.payload === 'lidar' ? 240 : params.payload === 'oblique' ? 145 : 95;
  const altFactor = 16 / Math.max(10, params.altitude);
  const speedFactor = 5.0 / Math.max(2.5, params.speed);
  const overlapBonus = 1 + (params.sideOverlap - 30) / 100;
  return Math.round(baseRate * altFactor * speedFactor * overlapBonus);
}

export interface ParameterAdvisory {
  level: 'ok' | 'warning';
  message: string;
}

export function evaluateSurveyParams(params: SurveyParams): ParameterAdvisory[] {
  const advisories: ParameterAdvisory[] = [];
  const meta = PAYLOAD_META[params.payload];
  const gsd = computeGsdCm(params.altitude);

  if (params.frontOverlap < meta.recommendedFront[0]) {
    advisories.push({
      level: 'warning',
      message: `航向重叠度 ${params.frontOverlap}% 偏低（${meta.name}建议 ≥${meta.recommendedFront[0]}%），空三加密可能出现像对断裂。`,
    });
  }
  if (params.sideOverlap < meta.recommendedSide[0]) {
    advisories.push({
      level: 'warning',
      message: `旁向重叠度 ${params.sideOverlap}% 偏低（建议 ≥${meta.recommendedSide[0]}%），高层建筑屋顶或航带边缘易出现拉花/空洞。`,
    });
  }
  if (gsd > 2.8 && params.payload !== 'lidar') {
    advisories.push({
      level: 'warning',
      message: `当前 GSD ${gsd.toFixed(2)} cm/px 超过 1:500 工程测图推荐阈值（≤2.5 cm/px），建议适当降低航高。`,
    });
  }
  if (!params.terrainFollowing) {
    advisories.push({
      level: 'warning',
      message: '未开启仿地飞行：飞越西北丘陵高地时相对航高骤降，会导致局部 GSD 与重叠度不均。',
    });
  }
  if (advisories.length === 0) {
    advisories.push({
      level: 'ok',
      message: `参数符合 ${meta.name} 1:500 外业测绘规范（GSD ${gsd.toFixed(2)} cm/px，预计密度 ${computePointDensity(params)} pts/m²）。`,
    });
  }
  return advisories;
}
