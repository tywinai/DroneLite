/**
 * 植保作业参数与派生公式的唯一真相源。
 *
 * 数值决断见 `.trellis/tasks/08-25-crop-protection-refine/design.md` §0：
 * 1. 亩用量按「航线间距」口径，不按喷幅（按喷幅会系统性低报，方向偏向药害）
 * 2. 达标下限 0.9x（剖面均值恰为 1.0，取 1.0 会让主线死锁）
 * 3. 默认重叠 20%，流量三档按间距口径重标定
 * 4. 药箱 0.8 L，强制两次加药
 */

export const FIELD = { minX: -20, maxX: 20, minZ: -10, maxZ: 10 } as const;

export const CELL_SIZE = 0.25;
export const MU_PER_ACRE = 666.67;

export const FIELD_WIDTH_METERS = FIELD.maxX - FIELD.minX;
export const FIELD_DEPTH_METERS = FIELD.maxZ - FIELD.minZ;
export const FIELD_AREA_SQUARE_METERS = FIELD_WIDTH_METERS * FIELD_DEPTH_METERS;
export const FIELD_AREA_ACRES = FIELD_AREA_SQUARE_METERS / MU_PER_ACRE;

export const GRID_COLUMNS = Math.round(FIELD_WIDTH_METERS / CELL_SIZE);
export const GRID_ROWS = Math.round(FIELD_DEPTH_METERS / CELL_SIZE);
export const GRID_CELL_COUNT = GRID_COLUMNS * GRID_ROWS;
export const CELL_AREA_SQUARE_METERS = CELL_SIZE * CELL_SIZE;

export const PLOT_COLUMNS = 10;
export const PLOT_ROWS = 8;
export const PLOT_COUNT = PLOT_COLUMNS * PLOT_ROWS;

export const TANK_CAPACITY_LITERS = 0.8;
export const TARGET_DOSE_ML_PER_SQUARE_METER = 2.25;
export const TARGET_DOSE_LITERS_PER_ACRE = (TARGET_DOSE_ML_PER_SQUARE_METER * MU_PER_ACRE) / 1000;

export const DOSE_UNTREATED_RATIO = 0.02;
export const DOSE_MISSED_RATIO = 0.5;
export const DOSE_OK_RATIO = 0.9;
export const DOSE_OVER_RATIO = 1.3;

export const BATTERY_DRAIN_PERCENT_PER_SECOND = 0.3;
export const LOW_BATTERY_RTL_PERCENT = 25;
export const LOW_TANK_RTL_PERCENT = 8;
export const REFILL_SECONDS = 6;
export const CLIMB_RATE_METERS_PER_SECOND = 1.2;
export const REFILL_POINT = { x: 0, z: 12 } as const;

export const OBSTACLES = [
  { x: -8, z: -3, radius: 2.2 },
  { x: 11, z: 4, radius: 2 },
] as const;

export const SIMULATION_STEP_SECONDS = 1 / 50;

export const SWATH_OPTIONS = [2, 2.5, 3] as const;
export const OVERLAP_OPTIONS = [0.1, 0.15, 0.2] as const;
export const ALTITUDE_OPTIONS = [1.5, 2, 2.5] as const;

export type SwathOption = (typeof SWATH_OPTIONS)[number];
export type OverlapOption = (typeof OVERLAP_OPTIONS)[number];
export type AltitudeOption = (typeof ALTITUDE_OPTIONS)[number];
export type FlowLevel = 'low' | 'medium' | 'high';
export type SpeedLevel = 'slow' | 'standard' | 'fast';

/**
 * 流量三档按间距口径标定：与其配对速度组合时恰好命中 TARGET_DOSE
 * （喷幅 2.5 m、重叠 20% → 间距 2.0 m、高度 2.0 m）。
 */
export const FLOW_LEVELS: Record<FlowLevel, { litersPerMinute: number; label: string }> = {
  low: { litersPerMinute: 0.73, label: '低' },
  medium: { litersPerMinute: 1.16, label: '中' },
  high: { litersPerMinute: 1.6, label: '高' },
};

export const SPEED_LEVELS: Record<SpeedLevel, { metersPerSecond: number; label: string }> = {
  slow: { metersPerSecond: 2.5, label: '慢' },
  standard: { metersPerSecond: 4, label: '标准' },
  fast: { metersPerSecond: 5.5, label: '快' },
};

/** 正确的流量-速度配对关系，错配时总结里据此给建议。 */
export const PAIRED_SPEED_FOR_FLOW: Record<FlowLevel, SpeedLevel> = {
  low: 'slow',
  medium: 'standard',
  high: 'fast',
};

export interface CropParams {
  swath: SwathOption;
  overlap: OverlapOption;
  flowLevel: FlowLevel;
  speedLevel: SpeedLevel;
  altitude: AltitudeOption;
}

export const defaultCropParams: CropParams = {
  swath: 2.5,
  overlap: 0.2,
  flowLevel: 'medium',
  speedLevel: 'standard',
  altitude: 2,
};

export const flowLitersPerMinute = (params: CropParams) =>
  FLOW_LEVELS[params.flowLevel].litersPerMinute;

export const flowMlPerSecond = (params: CropParams) => (flowLitersPerMinute(params) * 1000) / 60;

export const groundSpeed = (params: CropParams) => SPEED_LEVELS[params.speedLevel].metersPerSecond;

/** 航线间距 = 喷幅 ×（1 − 重叠率）。亩用量的分母就是它。 */
export const lineSpacing = (params: CropParams) => params.swath * (1 - params.overlap);

/** 作业高度越高，喷幅越宽（峰值浓度随之变薄）。 */
export const effectiveSwath = (params: CropParams) =>
  params.swath * (1 + (params.altitude - 2) * 0.15);

/** 作业高度越高，飘移损失越大。 */
export const driftFactor = (params: CropParams) => 0.04 + (params.altitude - 1.5) * 0.06;

/**
 * 亩用量必须除以航线间距，不能除以喷幅。
 * 重叠航带下同一地带被相邻两趟各覆盖一次，落药量由推进步距（间距）决定。
 */
export const litersPerAcre = (params: CropParams) =>
  (flowLitersPerMinute(params) * MU_PER_ACRE) / (groundSpeed(params) * lineSpacing(params) * 60);

/**
 * 实际沉积到田里的亩用量（扣除飘移损失）。
 * 流量三档就是按这个口径标定到 TARGET_DOSE 的。
 */
export const depositedLitersPerAcre = (params: CropParams) =>
  litersPerAcre(params) * (1 - driftFactor(params));

export const tankCoverageAcres = (params: CropParams) =>
  TANK_CAPACITY_LITERS / litersPerAcre(params);

export const fieldDemandLiters = (params: CropParams) => litersPerAcre(params) * FIELD_AREA_ACRES;

export const plannedPassCount = (params: CropParams) =>
  Math.ceil(FIELD_DEPTH_METERS / lineSpacing(params));

/** 预计加药次数：全场需药量跨越几次药箱容量。 */
export const plannedRefillCount = (params: CropParams) =>
  Math.max(0, Math.ceil(fieldDemandLiters(params) / TANK_CAPACITY_LITERS) - 1);
