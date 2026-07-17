import type { FaultScenario } from './model';

export type TrainingMode = 'practice' | 'exam';

export interface ScoreInput {
  mode: TrainingMode;
  scenario: FaultScenario;
  passScore: number;
  measuredProbeIds: string[];
  submittedCauseId: string | null;
  causeSubmitted: boolean;
  appliedRemedies: string[];
  verified: boolean;
  hintsUsed: number;
}

export interface FaultScoreBreakdown {
  total: number;
  passed: boolean;
  cause: number;
  probes: number;
  remedy: number;
  verify: number;
  penalties: number;
  details: string[];
}

/** Evidence threshold: exam may raise min probes via scenario.exam.minRequiredProbes. */
export function requiredProbeThreshold(scenario: FaultScenario, mode: TrainingMode): string[] {
  const base = scenario.requiredProbeIds;
  if (mode === 'practice') {
    return base;
  }
  const minCount = scenario.exam?.minRequiredProbes ?? base.length;
  if (minCount <= base.length) {
    return base;
  }
  // Raise threshold by requiring additional visible probes beyond required set.
  const extra = scenario.visibleProbeIds.filter((id) => !base.includes(id));
  return [...base, ...extra.slice(0, minCount - base.length)];
}

export function isEvidenceSufficient(
  scenario: FaultScenario,
  mode: TrainingMode,
  measuredProbeIds: string[]
): boolean {
  const needed = requiredProbeThreshold(scenario, mode);
  return needed.every((id) => measuredProbeIds.includes(id));
}

export function hintsEnabled(scenario: FaultScenario, mode: TrainingMode): boolean {
  if (mode === 'practice') return true;
  if (scenario.exam?.hintsEnabled === false) return false;
  return false; // exam default: no progressive ladder
}

export function scoreSession(input: ScoreInput): FaultScoreBreakdown {
  const { mode, scenario, passScore, measuredProbeIds, submittedCauseId, causeSubmitted, appliedRemedies, verified, hintsUsed } =
    input;

  const probeWeight = mode === 'exam' ? 30 : 25;
  const causeWeight = 40;
  const remedyWeight = 20;
  const verifyWeight = 15;

  const details: string[] = [];

  // Cause
  let cause = 0;
  if (causeSubmitted && submittedCauseId) {
    if (scenario.correctCauseIds.includes(submittedCauseId)) {
      cause = causeWeight;
    } else {
      details.push('根因选择不正确');
    }
  } else {
    details.push('尚未提交根因');
  }

  // Probes coverage against mode threshold
  const needed = requiredProbeThreshold(scenario, mode);
  const covered = needed.filter((id) => measuredProbeIds.includes(id)).length;
  const probes =
    needed.length === 0 ? probeWeight : Math.round((covered / needed.length) * probeWeight);
  if (covered < needed.length) {
    details.push(`关键测点覆盖不足（${covered}/${needed.length}）`);
  }

  // Remedy: any correct remedy applied
  let remedy = 0;
  const correctApplied = scenario.correctRemedyIds.some((id) => appliedRemedies.includes(id));
  if (correctApplied) {
    remedy = remedyWeight;
  } else if (appliedRemedies.length > 0) {
    details.push('已处置但未使用正确维修动作');
  } else {
    details.push('尚未执行正确处置');
  }

  // Verify
  let verify = 0;
  if (verified) {
    verify = verifyWeight;
  } else {
    details.push('尚未完成复测验证');
  }

  // Penalties (exam)
  let penalties = 0;
  if (mode === 'exam' && hintsUsed > 0) {
    penalties = Math.min(15, hintsUsed * 3);
    details.push(`考核模式使用提示扣分 −${penalties}`);
  }

  const raw = cause + probes + remedy + verify - penalties;
  const total = Math.max(0, Math.min(100, raw));
  const passed = total >= passScore && verified && cause === causeWeight;

  if (passed) {
    // Clear soft warnings when fully passed
    return {
      total,
      passed: true,
      cause,
      probes,
      remedy,
      verify,
      penalties,
      details: details.filter((item) => item.includes('扣分')),
    };
  }

  return {
    total,
    passed,
    cause,
    probes,
    remedy,
    verify,
    penalties,
    details,
  };
}
