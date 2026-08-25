import type { Vector2 } from '../model';
import { CELL_SIZE, CELL_AREA_SQUARE_METERS, FIELD, GRID_COLUMNS, GRID_ROWS } from './params';

export const PROFILE_PLATEAU_EDGE = 0.6;
export const PROFILE_PLATEAU_WEIGHT = 1.25;

/**
 * 归一化横向剖面。梯形：中间平台浓、肩部线性衰减。
 * 标定使其在 [-1, 1] 上的均值恰为 1.0，因此匀速直线飞行的平均剂量等于理论亩用量。
 */
export function lateralWeight(u: number): number {
  const magnitude = Math.abs(u);
  if (magnitude > 1) return 0;
  if (magnitude <= PROFILE_PLATEAU_EDGE) return PROFILE_PLATEAU_WEIGHT;
  return (PROFILE_PLATEAU_WEIGHT * (1 - magnitude)) / (1 - PROFILE_PLATEAU_EDGE);
}

/**
 * 栅格沿航向的受喷份额：格子沿航向的 CELL_SIZE 长度与足印窗口 [-L/2, L/2] 的重叠比例。
 *
 * 必须用重叠份额而不是「格心是否落在窗口内」的布尔判定。布尔判定会把整 tick 的药量
 * 全部倒进单一列，而每列命中的 tick 数 = CELL_SIZE / (speed × dt) 通常不是整数，
 * 于是产生随航速变化的锯齿：实测 CV 会从 3.9%（2.5 m/s）虚增到 19.8%（5.5 m/s），
 * 让「CV 高 ⇒ 重叠率不足」的教学结论失效。
 * 本函数是宽度 2×CELL_SIZE 的帐篷核，按 CELL_SIZE 采样时构成单位分解
 * （各相位下求和恒定），因此彻底消除该锯齿。
 */
export function alongOverlap(along: number, footprintLength: number): number {
  const half = footprintLength / 2;
  const overlap = Math.min(along + CELL_SIZE / 2, half) - Math.max(along - CELL_SIZE / 2, -half);
  return Math.max(0, overlap) / CELL_SIZE;
}

export interface DepositionInput {
  /** 上一 tick 位置 */
  from: Vector2;
  /** 本 tick 位置 */
  to: Vector2;
  heading: number;
  /** 有效喷幅（已含高度影响） */
  effectiveSwath: number;
  /** 药液流量 mL/s */
  flowMlPerSecond: number;
  /** 飘移系数 0..1 */
  drift: number;
  deltaSeconds: number;
}

export interface DepositionResult {
  /** 本 tick 泵出的药液总量（含飘移与出界损失） */
  pumpedMl: number;
  /** 真正落在田块内的药量 */
  depositedMl: number;
  /** 飘移损失 + 落到田块外的药量 */
  lostMl: number;
  /** 本 tick 被写入的栅格索引与增量，供指标层增量更新分级 */
  touched: TouchedCell[];
}

export interface TouchedCell {
  index: number;
  /** 写入前的剂量（mL/m²） */
  previousDose: number;
  /**
   * 实际生效的剂量增量。取「写入后的栅格值 − 写入前的栅格值」而非解析值：
   * 栅格是 Float32Array，写入会发生单精度舍入，若指标层再用
   * `grid[index] − delta` 反推写入前的值，得到的不是精确 0，
   * 「首次着药」判定就会失效（实测导致 CV 恒为 0）。
   */
  delta: number;
}

const emptyResult = (pumpedMl = 0): DepositionResult => ({
  pumpedMl,
  depositedMl: 0,
  lostMl: pumpedMl,
  touched: [],
});

/**
 * 把一个 tick 的喷洒量写入沉积栅格。
 *
 * 足印为矩形：沿机头方向长 L = max(speed × dt, CELL_SIZE)，横向宽 = 有效喷幅。
 * L 取下限 CELL_SIZE 是有意的：悬停时足印不再缩小，剂量持续堆积 → 自然产生悬停重喷。
 *
 * 采用「权重归一化」写入：先算出足印内所有候选格（含出界格）的权重，
 * 再按权重把 pumped × (1 − drift) 分配下去。这样无论栅格分辨率如何，
 * 质量守恒都精确成立，而出界部分自然计入损失。
 */
export function applyDeposition(grid: Float32Array, input: DepositionInput): DepositionResult {
  const { from, to, heading, effectiveSwath, flowMlPerSecond, drift, deltaSeconds } = input;
  if (deltaSeconds <= 0 || flowMlPerSecond <= 0 || effectiveSwath <= 0) return emptyResult();

  const pumpedMl = flowMlPerSecond * deltaSeconds;
  const travelled = Math.hypot(to.x - from.x, to.z - from.z);
  const alongLength = Math.max(travelled, CELL_SIZE);
  const halfSwath = effectiveSwath / 2;

  // 机头方向单位向量：heading 0 指向 -Z（与 kinematics 的约定一致）
  const alongX = Math.sin(heading);
  const alongZ = -Math.cos(heading);
  // 横向（右手）单位向量
  const crossX = Math.cos(heading);
  const crossZ = Math.sin(heading);

  const centre = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
  const reach = alongLength / 2 + halfSwath + CELL_SIZE;

  const minColumn = Math.floor((centre.x - reach - FIELD.minX) / CELL_SIZE);
  const maxColumn = Math.ceil((centre.x + reach - FIELD.minX) / CELL_SIZE);
  const minRow = Math.floor((centre.z - reach - FIELD.minZ) / CELL_SIZE);
  const maxRow = Math.ceil((centre.z + reach - FIELD.minZ) / CELL_SIZE);

  const candidates: { index: number; weight: number }[] = [];
  let weightSum = 0;

  for (let row = minRow; row <= maxRow; row += 1) {
    for (let column = minColumn; column <= maxColumn; column += 1) {
      const x = FIELD.minX + (column + 0.5) * CELL_SIZE;
      const z = FIELD.minZ + (row + 0.5) * CELL_SIZE;
      const dx = x - centre.x;
      const dz = z - centre.z;
      const along = dx * alongX + dz * alongZ;
      const alongShare = alongOverlap(along, alongLength);
      if (alongShare <= 0) continue;
      const cross = dx * crossX + dz * crossZ;
      const weight = lateralWeight(cross / halfSwath) * alongShare;
      if (weight <= 0) continue;
      weightSum += weight;
      const inField = column >= 0 && column < GRID_COLUMNS && row >= 0 && row < GRID_ROWS;
      if (inField) candidates.push({ index: row * GRID_COLUMNS + column, weight });
    }
  }

  if (weightSum <= 0) return emptyResult(pumpedMl);

  const depositable = pumpedMl * (1 - drift);
  const touched: TouchedCell[] = [];
  let depositedMl = 0;

  candidates.forEach(({ index, weight }) => {
    const volume = (depositable * weight) / weightSum;
    const previousDose = grid[index];
    grid[index] = previousDose + volume / CELL_AREA_SQUARE_METERS;
    depositedMl += volume;
    touched.push({ index, previousDose, delta: grid[index] - previousDose });
  });

  return { pumpedMl, depositedMl, lostMl: pumpedMl - depositedMl, touched };
}
