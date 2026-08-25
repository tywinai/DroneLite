/**
 * 植保作业指标：增量累计器 + 汇总 + 文字建议（全部纯函数）。
 *
 * 关键约束（见 design.md §5.3 / §8）：
 * - 覆盖率口径 = 达标及以上格数占比；**同一格无论喷几趟只计一次**，
 *   重喷只推高剂量与用药量，不产生新的作业面积。
 * - 分级计数按 applyDeposition 返回的 touched 增量做跨级增减，不遍历 12800 格。
 */
import {
  CELL_AREA_SQUARE_METERS,
  DOSE_MISSED_RATIO,
  DOSE_OK_RATIO,
  DOSE_OVER_RATIO,
  DOSE_UNTREATED_RATIO,
  FIELD_AREA_ACRES,
  FIELD_AREA_SQUARE_METERS,
  GRID_CELL_COUNT,
  MU_PER_ACRE,
  OVERLAP_OPTIONS,
  PAIRED_SPEED_FOR_FLOW,
  SPEED_LEVELS,
  TARGET_DOSE_ML_PER_SQUARE_METER,
  driftFactor,
  litersPerAcre,
  type CropParams,
} from './params';

export type DoseGrade = 'untreated' | 'missed' | 'under' | 'ok' | 'over';

export const DOSE_GRADES: readonly DoseGrade[] = [
  'untreated',
  'missed',
  'under',
  'ok',
  'over',
] as const;

/** 剂量（mL/m²）→ 分级。阈值全部来自 params，不在此处写字面量。 */
export function gradeForDose(dose: number): DoseGrade {
  // 直接用剂量阈值比较，避免 `0.9 * target / target` 的浮点误差把边界格误判成欠量。
  const target = TARGET_DOSE_ML_PER_SQUARE_METER;
  if (dose < DOSE_UNTREATED_RATIO * target) return 'untreated';
  if (dose < DOSE_MISSED_RATIO * target) return 'missed';
  if (dose < DOSE_OK_RATIO * target) return 'under';
  if (dose < DOSE_OVER_RATIO * target) return 'ok';
  return 'over';
}

/** 达标及以上才算已覆盖。重喷已经达标，不重复计入。 */
export const isCovered = (grade: DoseGrade) => grade === 'ok' || grade === 'over';

export interface CropAccumulators {
  gradeCounts: Record<DoseGrade, number>;
  /** 累计泵出药量 mL */
  sprayedVolumeMl: number;
  /** 累计损失（飘移 + 出界）mL */
  driftLossMl: number;
  /** 全程秒数（含起飞、返航、加药、降落） */
  elapsedSeconds: number;
  /** 仅 working 阶段秒数，用于作业效率与平均作业速度 */
  workingSeconds: number;
  /** 喷洒开启的秒数 */
  sprayingSeconds: number;
  /** 累计水平航程 m */
  distanceMeters: number;
  refillCount: number;
  /** 仅统计 dose > 0 的格，用于 CV */
  sprayedCellCount: number;
  doseSum: number;
  doseSquareSum: number;
}

export const createAccumulators = (): CropAccumulators => ({
  gradeCounts: { untreated: GRID_CELL_COUNT, missed: 0, under: 0, ok: 0, over: 0 },
  sprayedVolumeMl: 0,
  driftLossMl: 0,
  elapsedSeconds: 0,
  workingSeconds: 0,
  sprayingSeconds: 0,
  distanceMeters: 0,
  refillCount: 0,
  sprayedCellCount: 0,
  doseSum: 0,
  doseSquareSum: 0,
});

/**
 * 吸收一个 tick 的沉积增量。`delta` 是本 tick 加到该格上的剂量，
 * `grid[index]` 必须已经是加完之后的值（applyDeposition 先写栅格再返回 touched）。
 */
export function accumulateDeposition(
  accumulators: CropAccumulators,
  grid: Float32Array,
  touched: readonly { index: number; previousDose: number; delta: number }[]
): void {
  touched.forEach(({ index, previousDose, delta }) => {
    if (delta <= 0) return;
    const after = grid[index];
    const before = previousDose;
    const previousGrade = gradeForDose(before);
    const nextGrade = gradeForDose(after);
    if (previousGrade !== nextGrade) {
      accumulators.gradeCounts[previousGrade] -= 1;
      accumulators.gradeCounts[nextGrade] += 1;
    }
    if (before <= 0) accumulators.sprayedCellCount += 1;
    accumulators.doseSum += delta;
    accumulators.doseSquareSum += after * after - before * before;
  });
}

export interface CropSummary {
  /** 达标及以上格数占比 0..1 */
  coverageRatio: number;
  compliantCells: number;
  overSprayRatio: number;
  /** 漏喷 + 未施药 */
  missedRatio: number;
  underDoseRatio: number;
  untreatedCells: number;
  /** 分布均匀性，σ/μ（仅统计已施药格） */
  coefficientOfVariation: number;
  meanDoseRatio: number;
  totalSprayedLiters: number;
  actualLitersPerAcre: number;
  plannedLitersPerAcre: number;
  driftLossRatio: number;
  treatedSquareMeters: number;
  treatedAcres: number;
  elapsedSeconds: number;
  workingSeconds: number;
  averageSpeed: number;
  /** 亩/小时 */
  workRateAcresPerHour: number;
  refillCount: number;
}

export function summarise(accumulators: CropAccumulators, params: CropParams): CropSummary {
  const { gradeCounts } = accumulators;
  const compliantCells = gradeCounts.ok + gradeCounts.over;
  const mean =
    accumulators.sprayedCellCount > 0 ? accumulators.doseSum / accumulators.sprayedCellCount : 0;
  const variance =
    accumulators.sprayedCellCount > 0
      ? accumulators.doseSquareSum / accumulators.sprayedCellCount - mean * mean
      : 0;
  const totalSprayedLiters = accumulators.sprayedVolumeMl / 1000;
  const treatedSquareMeters = compliantCells * CELL_AREA_SQUARE_METERS;

  return {
    coverageRatio: compliantCells / GRID_CELL_COUNT,
    compliantCells,
    overSprayRatio: gradeCounts.over / GRID_CELL_COUNT,
    missedRatio: (gradeCounts.missed + gradeCounts.untreated) / GRID_CELL_COUNT,
    underDoseRatio: gradeCounts.under / GRID_CELL_COUNT,
    untreatedCells: gradeCounts.untreated,
    coefficientOfVariation: mean > 0 ? Math.sqrt(Math.max(0, variance)) / mean : 0,
    meanDoseRatio: mean / TARGET_DOSE_ML_PER_SQUARE_METER,
    totalSprayedLiters,
    actualLitersPerAcre: totalSprayedLiters / FIELD_AREA_ACRES,
    plannedLitersPerAcre: litersPerAcre(params),
    driftLossRatio:
      accumulators.sprayedVolumeMl > 0
        ? accumulators.driftLossMl / accumulators.sprayedVolumeMl
        : 0,
    treatedSquareMeters,
    treatedAcres: treatedSquareMeters / MU_PER_ACRE,
    elapsedSeconds: accumulators.elapsedSeconds,
    workingSeconds: accumulators.workingSeconds,
    averageSpeed:
      accumulators.workingSeconds > 0
        ? accumulators.distanceMeters / accumulators.workingSeconds
        : 0,
    workRateAcresPerHour:
      accumulators.workingSeconds > 0 ? FIELD_AREA_ACRES / (accumulators.workingSeconds / 3600) : 0,
    refillCount: accumulators.refillCount,
  };
}

export const OVER_SPRAY_ADVICE_RATIO = 0.12;
export const UNDER_DOSE_ADVICE_RATIO = 0.12;
export const CV_ADVICE_RATIO = 0.1;
export const DRIFT_ADVICE_RATIO = 0.08;
export const PER_ACRE_DEVIATION_RATIO = 0.2;

export type AdviceSeverity = 'good' | 'warn' | 'bad';

export interface CropAdvice {
  id: string;
  severity: AdviceSeverity;
  text: string;
}

const MAX_OVERLAP = OVERLAP_OPTIONS[OVERLAP_OPTIONS.length - 1];

/**
 * 文字化改进建议。阈值按 design.md §8 校准：
 * CV 门限取 10% 而非 15%，因为默认配置只有 4.1%，
 * 而高度失配（1.5 m → 15.7%、2.5 m → 11.4%）也必须被抓出来。
 */
export function buildAdvice(summary: CropSummary, params: CropParams): CropAdvice[] {
  const advice: CropAdvice[] = [];
  const pairedSpeed = PAIRED_SPEED_FOR_FLOW[params.flowLevel];
  const speedLabel = SPEED_LEVELS[pairedSpeed].label;

  if (summary.untreatedCells > 0) {
    advice.push({
      id: 'untreated',
      severity: 'bad',
      text: `还有 ${summary.untreatedCells} 个网格完全未施药，检查是否提前结束作业或漏飞了航带。`,
    });
  }

  if (summary.overSprayRatio > OVER_SPRAY_ADVICE_RATIO) {
    advice.push({
      id: 'over-spray',
      severity: 'bad',
      text: `重喷率 ${(summary.overSprayRatio * 100).toFixed(1)}%，流量偏高或航速偏低。减少悬停、提高航速或降一档流量——超量施药会造成药害与农残超标。`,
    });
  }

  if (summary.underDoseRatio + summary.missedRatio > UNDER_DOSE_ADVICE_RATIO) {
    advice.push({
      id: 'under-dose',
      severity: 'bad',
      text: `欠量与漏喷合计 ${((summary.underDoseRatio + summary.missedRatio) * 100).toFixed(1)}%，流量偏低或航速偏高，防治效果不足。提高一档流量或降低航速。`,
    });
  }

  if (summary.coefficientOfVariation > CV_ADVICE_RATIO) {
    if (params.overlap < MAX_OVERLAP) {
      advice.push({
        id: 'overlap',
        severity: 'warn',
        text: `分布均匀性 CV ${(summary.coefficientOfVariation * 100).toFixed(1)}%，航线重叠率 ${(params.overlap * 100).toFixed(0)}% 偏低，接缝处出现条带欠量。提高到 ${(MAX_OVERLAP * 100).toFixed(0)}% 再试。`,
      });
    } else {
      advice.push({
        id: 'altitude',
        severity: 'warn',
        text: `重叠率已是 ${(MAX_OVERLAP * 100).toFixed(0)}%，但 CV 仍有 ${(summary.coefficientOfVariation * 100).toFixed(1)}%，说明作业高度 ${params.altitude} m 让喷幅与航线间距失配。回到 2.0 m 标定高度。`,
      });
    }
  }

  if (params.speedLevel !== pairedSpeed) {
    advice.push({
      id: 'pairing',
      severity: 'warn',
      text: `流量档与速度档不配对：当前流量对应的作业速度应为「${speedLabel}」。记住配对关系——低流量配慢速、中流量配标准速、高流量配快速。`,
    });
  }

  if (summary.driftLossRatio > DRIFT_ADVICE_RATIO) {
    advice.push({
      id: 'drift',
      severity: 'warn',
      text: `飘移损失 ${(summary.driftLossRatio * 100).toFixed(1)}%，作业高度偏高。飘移掉的药既是白花的钱，也会污染邻作。`,
    });
  }

  if (
    summary.plannedLitersPerAcre > 0 &&
    Math.abs(summary.actualLitersPerAcre / summary.plannedLitersPerAcre - 1) >
      PER_ACRE_DEVIATION_RATIO
  ) {
    advice.push({
      id: 'per-acre',
      severity: 'warn',
      text: `实际亩用量 ${summary.actualLitersPerAcre.toFixed(2)} L/亩，与规划 ${summary.plannedLitersPerAcre.toFixed(2)} L/亩 偏差超过 ${(PER_ACRE_DEVIATION_RATIO * 100).toFixed(0)}%，航线执行与规划不一致（悬停、反复补喷或提前结束）。`,
    });
  }

  if (advice.length === 0) {
    advice.push({
      id: 'good',
      severity: 'good',
      text: `作业质量合格：覆盖率 ${(summary.coverageRatio * 100).toFixed(1)}%、CV ${(summary.coefficientOfVariation * 100).toFixed(1)}%、实际亩用量 ${summary.actualLitersPerAcre.toFixed(2)} L/亩（规划 ${summary.plannedLitersPerAcre.toFixed(2)} L/亩）。`,
    });
  }

  return advice;
}

/** 供 UI 展示：田块总面积（m²），避免页面里再写字面量。 */
export const FIELD_TOTAL_SQUARE_METERS = FIELD_AREA_SQUARE_METERS;

/** 理论飘移系数，用于 HUD 与 briefing 展示。 */
export const plannedDriftRatio = (params: CropParams) => driftFactor(params);
