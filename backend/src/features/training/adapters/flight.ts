import { z } from 'zod';
import type { AttemptContext, SubmitContext, TrainingModuleAdapter } from '../adapter.js';
import type { TrainingScoreResult } from '../types.js';
import {
  assertMonotonicScalar,
  assertMonotonicSuperset,
  clamp,
  currentCourseFor,
  isDetailWithheld,
  parseEventInputs,
  parseSnapshot,
} from './shared.js';

/**
 * Flight module: the only indicator-type module. The client runs the physics
 * simulation locally but reports only summarized metrics (altitude error
 * integral, drift, control variation, landing error/speed, boundary violations,
 * airborne seconds). The server recomputes the score deterministically from
 * those aggregates via the ported `calculateTrainingScore`. Per R5 we never
 * store frame-by-frame telemetry; the aggregate metrics are an accepted trust
 * boundary (as opposed to full replay), guarded by non-negative/upper bounds.
 */

const snapshotSchema = z.object({
  version: z.string(),
  training: z.object({
    targetAltitude: z.number(),
  }),
});

type FlightSnapshot = z.infer<typeof snapshotSchema>;

const STAGES = ['preflight', 'armed', 'takeoff', 'hover', 'yaw', 'landing', 'completed'] as const;

const metricsSchema = z
  .object({
    altitudeErrorIntegral: z.number().min(0).max(100_000),
    airborneSeconds: z.number().min(0).max(100_000),
    maxHorizontalDrift: z.number().min(0).max(10_000),
    controlVariation: z.number().min(0).max(100_000),
    boundaryViolations: z.number().int().min(0).max(100_000),
    landingError: z.number().min(0).max(10_000),
    landingSpeed: z.number().min(0).max(10_000),
  })
  .strict();

type FlightSummaryMetrics = z.infer<typeof metricsSchema>;

interface FlightCheckpoint {
  reachedStages: string[];
  metrics: FlightSummaryMetrics;
  completed: boolean;
}

const checkpointSchema = z
  .object({
    reachedStages: z.array(z.enum(STAGES)),
    metrics: metricsSchema,
    completed: z.boolean().default(false),
  })
  .strict();

function snapshotOf(context: AttemptContext | SubmitContext): FlightSnapshot {
  return parseSnapshot(snapshotSchema, context.courseSnapshot);
}

/** Ported verbatim from frontend/src/components/flight/simulation.ts. */
function calculateTrainingScore(
  metrics: FlightSummaryMetrics,
  targetAltitude: number,
  completed: boolean
): number {
  const meanAltitudeError =
    metrics.airborneSeconds > 0
      ? metrics.altitudeErrorIntegral / metrics.airborneSeconds
      : targetAltitude;
  const altitudeScore = 35 * (1 - clamp(meanAltitudeError / 1.2, 0, 1));
  const driftScore = 20 * (1 - clamp(metrics.maxHorizontalDrift / 3, 0, 1));
  const smoothScore = 15 * (1 - clamp(metrics.controlVariation / 80, 0, 1));
  const yawScore = 10;
  const landingPenalty =
    clamp(metrics.landingError / 1.5, 0, 1) * 10 + clamp(metrics.landingSpeed / 2, 0, 1) * 10;
  const landingScore = Math.max(0, 20 - landingPenalty);
  const base = altitudeScore + driftScore + smoothScore + yawScore + landingScore;
  const withCompletion = completed ? base : base * 0.6;
  return Math.round(clamp(withCompletion - metrics.boundaryViolations * 3, 0, 100));
}

export const flightAdapter: TrainingModuleAdapter<FlightCheckpoint> = {
  moduleKey: 'flight',
  scoringVersion: 'flight-assignment-v1',
  currentCourse: currentCourseFor('flight'),
  initialCheckpoint: () => ({
    reachedStages: ['preflight'],
    metrics: {
      altitudeErrorIntegral: 0,
      airborneSeconds: 0,
      maxHorizontalDrift: 0,
      controlVariation: 0,
      boundaryViolations: 0,
      landingError: 0,
      landingSpeed: 0,
    },
    completed: false,
  }),
  parseCheckpoint: (value) => checkpointSchema.parse(value),
  parseEvents: (value) => parseEventInputs(value),
  validateTransition(previous, next) {
    assertMonotonicSuperset(previous.reachedStages, next.reachedStages, '飞行阶段');
    // Monotone metrics: cumulative aggregates never decrease within an attempt.
    assertMonotonicScalar(
      previous.metrics.altitudeErrorIntegral,
      next.metrics.altitudeErrorIntegral,
      '高度误差积分'
    );
    assertMonotonicScalar(previous.metrics.airborneSeconds, next.metrics.airborneSeconds, '空中时长');
    assertMonotonicScalar(
      previous.metrics.boundaryViolations,
      next.metrics.boundaryViolations,
      '越界次数'
    );
    if (previous.completed && !next.completed) {
      throw new Error('训练完成状态不能回退。');
    }
    return next;
  },
  canSubmit(checkpoint) {
    if (!checkpoint.completed) {
      return { allowed: false, message: '请先完成起飞、悬停、偏航和降落全流程。' };
    }
    return { allowed: true };
  },
  score(checkpoint, context): TrainingScoreResult {
    const snapshot = snapshotOf(context);
    const automaticScore = calculateTrainingScore(
      checkpoint.metrics,
      snapshot.training.targetAltitude,
      checkpoint.completed
    );
    const passed = automaticScore >= context.passScore;
    const meanAltitudeError =
      checkpoint.metrics.airborneSeconds > 0
        ? checkpoint.metrics.altitudeErrorIntegral / checkpoint.metrics.airborneSeconds
        : snapshot.training.targetAltitude;
    return {
      automaticScore,
      passed,
      scoreBreakdown: {
        completed: checkpoint.completed,
        boundaryViolations: checkpoint.metrics.boundaryViolations,
      },
      metrics: {
        meanAltitudeError: Number(meanAltitudeError.toFixed(3)),
        maxHorizontalDrift: checkpoint.metrics.maxHorizontalDrift,
        controlVariation: checkpoint.metrics.controlVariation,
        landingError: checkpoint.metrics.landingError,
        landingSpeed: checkpoint.metrics.landingSpeed,
        airborneSeconds: checkpoint.metrics.airborneSeconds,
        elapsedSeconds: context.elapsedSeconds,
      },
      feedback: {
        public: {
          summary: passed ? '飞行训练达标。' : '飞行控制稳定性不足，建议加强高度与降落控制。',
          score: automaticScore,
        },
        detail: {
          meanAltitudeError: Number(meanAltitudeError.toFixed(3)),
          boundaryViolations: checkpoint.metrics.boundaryViolations,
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
    const weaknesses: Array<{ key: string; label: string; severity: number }> = [];
    if (result.automaticScore < 80) {
      weaknesses.push({ key: 'stability', label: '飞行稳定性', severity: 80 - result.automaticScore });
    }
    return weaknesses;
  },
};
