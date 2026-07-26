import { z } from 'zod';
import type { AttemptContext, SubmitContext, TrainingModuleAdapter } from '../adapter.js';
import { AppError } from '../../../types/errors.js';
import type { TrainingScoreResult } from '../types.js';
import {
  assertMonotonicScalar,
  assertMonotonicSuperset,
  currentCourseFor,
  isDetailWithheld,
  parseEventInputs,
  parseSnapshot,
} from './shared.js';

/**
 * Fault module: the student measures probes, submits a root cause, applies a
 * remedy, and verifies the fix. Scoring is ported verbatim from the existing
 * client scorer (`frontend/src/components/fault/scoring.ts`) so front and back
 * agree on identical inputs. Weights: cause 40, probes 25/30, remedy 20,
 * verify 15, exam hint penalty up to 15.
 */

const scenarioSchema = z.object({
  id: z.string(),
  correctCauseIds: z.array(z.string()),
  requiredProbeIds: z.array(z.string()),
  visibleProbeIds: z.array(z.string()),
  allowedRemedyIds: z.array(z.string()),
  correctRemedyIds: z.array(z.string()),
  causeOptions: z.array(z.object({ id: z.string() })),
  exam: z
    .object({
      minRequiredProbes: z.number().int().min(0).optional(),
      hintsEnabled: z.boolean().optional(),
    })
    .optional(),
});

const snapshotSchema = z.object({
  version: z.string(),
  scenarios: z.array(scenarioSchema).min(1),
});

type FaultSnapshot = z.infer<typeof snapshotSchema>;
type FaultScenario = z.infer<typeof scenarioSchema>;

interface FaultCheckpoint {
  scenarioId: string;
  measuredProbeIds: string[];
  submittedCauseId: string | null;
  causeSubmitted: boolean;
  appliedRemedies: string[];
  verified: boolean;
  hintsUsed: number;
}

const checkpointSchema = z
  .object({
    scenarioId: z.string(),
    measuredProbeIds: z.array(z.string()).default([]),
    submittedCauseId: z.string().nullable().default(null),
    causeSubmitted: z.boolean().default(false),
    appliedRemedies: z.array(z.string()).default([]),
    verified: z.boolean().default(false),
    hintsUsed: z.number().int().min(0).default(0),
  })
  .strict();

function snapshotOf(context: AttemptContext | SubmitContext): FaultSnapshot {
  return parseSnapshot(snapshotSchema, context.courseSnapshot);
}

function scenarioFor(snapshot: FaultSnapshot, scenarioId: string): FaultScenario {
  const scenario = snapshot.scenarios.find((item) => item.id === scenarioId);
  if (!scenario) {
    throw new AppError(`未知的故障案例：${scenarioId}`, 400, 'CHECKPOINT_INVALID');
  }
  return scenario;
}

/** Evidence threshold, ported from scoring.ts requiredProbeThreshold(). */
function requiredProbeThreshold(scenario: FaultScenario, mode: 'practice' | 'exam'): string[] {
  const base = scenario.requiredProbeIds;
  if (mode === 'practice') return base;
  const minCount = scenario.exam?.minRequiredProbes ?? base.length;
  if (minCount <= base.length) return base;
  const extra = scenario.visibleProbeIds.filter((id) => !base.includes(id));
  return [...base, ...extra.slice(0, minCount - base.length)];
}

function ensureAllowedIds(checkpoint: FaultCheckpoint, scenario: FaultScenario): void {
  const probes = new Set(scenario.visibleProbeIds);
  for (const id of checkpoint.measuredProbeIds) {
    if (!probes.has(id)) throw new AppError(`未知的测点：${id}`, 400, 'CHECKPOINT_INVALID');
  }
  const remedies = new Set(scenario.allowedRemedyIds);
  for (const id of checkpoint.appliedRemedies) {
    if (!remedies.has(id)) throw new AppError(`未知的处置：${id}`, 400, 'CHECKPOINT_INVALID');
  }
  const causes = new Set(scenario.causeOptions.map((option) => option.id));
  if (checkpoint.submittedCauseId && !causes.has(checkpoint.submittedCauseId)) {
    throw new AppError(`未知的根因：${checkpoint.submittedCauseId}`, 400, 'CHECKPOINT_INVALID');
  }
}

export const faultAdapter: TrainingModuleAdapter<FaultCheckpoint> = {
  moduleKey: 'fault',
  scoringVersion: 'fault-assignment-v1',
  currentCourse: currentCourseFor('fault'),
  initialCheckpoint: () => ({
    scenarioId: '',
    measuredProbeIds: [],
    submittedCauseId: null,
    causeSubmitted: false,
    appliedRemedies: [],
    verified: false,
    hintsUsed: 0,
  }),
  parseCheckpoint: (value) => checkpointSchema.parse(value),
  parseEvents: (value) => parseEventInputs(value),
  validateTransition(previous, next) {
    if (previous.scenarioId && next.scenarioId !== previous.scenarioId) {
      throw new AppError('训练进行中不能切换故障案例。', 400, 'CHECKPOINT_INVALID');
    }
    assertMonotonicSuperset(previous.measuredProbeIds, next.measuredProbeIds, '测点测量');
    assertMonotonicSuperset(previous.appliedRemedies, next.appliedRemedies, '处置动作');
    assertMonotonicScalar(previous.hintsUsed, next.hintsUsed, '提示次数');
    return next;
  },
  canSubmit(checkpoint) {
    if (!checkpoint.scenarioId) {
      return { allowed: false, message: '请先选择并开始一个故障案例。' };
    }
    if (!checkpoint.causeSubmitted || !checkpoint.submittedCauseId) {
      return { allowed: false, message: '请先提交根因判断。' };
    }
    if (!checkpoint.verified) {
      return { allowed: false, message: '请先完成复测验证。' };
    }
    return { allowed: true };
  },
  score(checkpoint, context): TrainingScoreResult {
    const snapshot = snapshotOf(context);
    const scenario = scenarioFor(snapshot, checkpoint.scenarioId);
    ensureAllowedIds(checkpoint, scenario);

    const mode = context.mode;
    const probeWeight = mode === 'exam' ? 30 : 25;
    const causeWeight = 40;
    const remedyWeight = 20;
    const verifyWeight = 15;
    const details: string[] = [];

    let cause = 0;
    if (checkpoint.causeSubmitted && checkpoint.submittedCauseId) {
      if (scenario.correctCauseIds.includes(checkpoint.submittedCauseId)) {
        cause = causeWeight;
      } else {
        details.push('根因选择不正确');
      }
    } else {
      details.push('尚未提交根因');
    }

    const needed = requiredProbeThreshold(scenario, mode);
    const covered = needed.filter((id) => checkpoint.measuredProbeIds.includes(id)).length;
    const probes =
      needed.length === 0 ? probeWeight : Math.round((covered / needed.length) * probeWeight);
    if (covered < needed.length) {
      details.push(`关键测点覆盖不足（${covered}/${needed.length}）`);
    }

    let remedy = 0;
    const correctApplied = scenario.correctRemedyIds.some((id) =>
      checkpoint.appliedRemedies.includes(id)
    );
    if (correctApplied) {
      remedy = remedyWeight;
    } else if (checkpoint.appliedRemedies.length > 0) {
      details.push('已处置但未使用正确维修动作');
    } else {
      details.push('尚未执行正确处置');
    }

    let verify = 0;
    if (checkpoint.verified) {
      verify = verifyWeight;
    } else {
      details.push('尚未完成复测验证');
    }

    let penalties = 0;
    if (mode === 'exam' && checkpoint.hintsUsed > 0) {
      penalties = Math.min(15, checkpoint.hintsUsed * 3);
      details.push(`考核模式使用提示扣分 −${penalties}`);
    }

    const raw = cause + probes + remedy + verify - penalties;
    const automaticScore = Math.max(0, Math.min(100, raw));
    const passed = automaticScore >= context.passScore && checkpoint.verified && cause === causeWeight;
    const publicDetails = details.filter((item) => item.includes('扣分'));

    return {
      automaticScore,
      passed,
      scoreBreakdown: {
        cause,
        probes,
        remedy,
        verify,
        penalties,
      },
      metrics: {
        coveredProbes: covered,
        requiredProbes: needed.length,
        hintsUsed: checkpoint.hintsUsed,
        elapsedSeconds: context.elapsedSeconds,
      },
      feedback: {
        public: {
          summary: passed ? '故障排除成功并通过复测。' : '排故未达标，建议复盘证据与根因。',
          penaltyNotes: publicDetails,
        },
        detail: {
          details,
        },
      },
    };
  },
  projectCourse: (course) => ({ version: course.version }),
  projectFeedback(result, context) {
    if (isDetailWithheld(context)) {
      return (result.feedback as { public: unknown }).public;
    }
    return result.feedback;
  },
  summarizeWeaknesses(result) {
    const breakdown = result.scoreBreakdown as {
      cause: number;
      probes: number;
      remedy: number;
      verify: number;
    };
    const weaknesses: Array<{ key: string; label: string; severity: number }> = [];
    if (breakdown.cause < 40) weaknesses.push({ key: 'cause', label: '根因判断', severity: 40 - breakdown.cause });
    if (breakdown.verify < 15) weaknesses.push({ key: 'verify', label: '复测验证', severity: 15 - breakdown.verify });
    return weaknesses;
  },
};
