import { z } from 'zod';
import type { AttemptContext, SubmitContext, TrainingModuleAdapter } from '../adapter.js';
import type { TrainingScoreResult } from '../types.js';
import {
  allowlistedStringArray,
  assertMonotonicSuperset,
  currentCourseFor,
  isDetailWithheld,
  parseEventInputs,
  parseSnapshot,
} from './shared.js';

/**
 * Circuit module: the student completes wiring connections and safety/final
 * checklist items across three gate phases (safety, wiring, final-inspection).
 * Score = completion ratio of connections + checklists. Submitting requires
 * every connection and every checklist item to be done (R6 hard safety gate);
 * a partial board cannot yield a valid result.
 */

const connectionSchema = z.object({ id: z.string(), stageId: z.string() });
const checklistSchema = z.object({ id: z.string(), stageId: z.string() });

const snapshotSchema = z.object({
  version: z.string(),
  connections: z.array(connectionSchema).min(1),
  checklists: z.array(checklistSchema).min(1),
});

type CircuitSnapshot = z.infer<typeof snapshotSchema>;

interface CircuitCheckpoint {
  connectedRuleIds: string[];
  checkedChecklistIds: string[];
}

function checkpointSchemaFor(snapshot: CircuitSnapshot) {
  const connectionIds = new Set(snapshot.connections.map((c) => c.id));
  const checklistIds = new Set(snapshot.checklists.map((c) => c.id));
  return z
    .object({
      connectedRuleIds: allowlistedStringArray(connectionIds),
      checkedChecklistIds: allowlistedStringArray(checklistIds),
    })
    .strict();
}

function snapshotOf(context: AttemptContext | SubmitContext): CircuitSnapshot {
  return parseSnapshot(snapshotSchema, context.courseSnapshot);
}

const SAFETY_STAGE = 'safety';

export const circuitAdapter: TrainingModuleAdapter<CircuitCheckpoint> = {
  moduleKey: 'circuit',
  scoringVersion: 'circuit-assignment-v1',
  currentCourse: currentCourseFor('circuit'),
  initialCheckpoint: () => ({ connectedRuleIds: [], checkedChecklistIds: [] }),
  parseCheckpoint(value) {
    return z
      .object({
        connectedRuleIds: z.array(z.string()),
        checkedChecklistIds: z.array(z.string()),
      })
      .strict()
      .parse(value);
  },
  parseEvents: (value) => parseEventInputs(value),
  validateTransition(previous, next) {
    assertMonotonicSuperset(previous.connectedRuleIds, next.connectedRuleIds, '电路连接');
    assertMonotonicSuperset(previous.checkedChecklistIds, next.checkedChecklistIds, '安全检查');
    return next;
  },
  canSubmit(checkpoint, context) {
    const snapshot = snapshotOf(context);
    const strict = checkpointSchemaFor(snapshot).parse(checkpoint);
    const connected = new Set(strict.connectedRuleIds);
    const checked = new Set(strict.checkedChecklistIds);
    const allConnections = snapshot.connections.every((c) => connected.has(c.id));
    const allChecklists = snapshot.checklists.every((c) => checked.has(c.id));
    const safetyDone = snapshot.checklists
      .filter((c) => c.stageId === SAFETY_STAGE)
      .every((c) => checked.has(c.id));
    if (!safetyDone) return { allowed: false, message: '请先完成全部安全检查项。' };
    if (!allConnections) return { allowed: false, message: '请先完成全部电路连接。' };
    if (!allChecklists) return { allowed: false, message: '请先完成全部上电前检查项。' };
    return { allowed: true };
  },
  score(checkpoint, context): TrainingScoreResult {
    const snapshot = snapshotOf(context);
    const strict = checkpointSchemaFor(snapshot).parse(checkpoint);
    const connected = new Set(strict.connectedRuleIds);
    const checked = new Set(strict.checkedChecklistIds);

    const totalConnections = snapshot.connections.length;
    const totalChecklists = snapshot.checklists.length;
    const doneConnections = snapshot.connections.filter((c) => connected.has(c.id)).length;
    const doneChecklists = snapshot.checklists.filter((c) => checked.has(c.id)).length;

    // Completion is weighted 70% wiring, 30% checklists (safety + final).
    const connectionRatio = totalConnections > 0 ? doneConnections / totalConnections : 1;
    const checklistRatio = totalChecklists > 0 ? doneChecklists / totalChecklists : 1;
    const automaticScore = Math.round((connectionRatio * 70 + checklistRatio * 30));
    const passed = automaticScore >= context.passScore;

    const missingConnectionIds = snapshot.connections
      .filter((c) => !connected.has(c.id))
      .map((c) => c.id);
    const missingChecklistIds = snapshot.checklists
      .filter((c) => !checked.has(c.id))
      .map((c) => c.id);

    return {
      automaticScore,
      passed,
      scoreBreakdown: {
        connections: Math.round(connectionRatio * 70),
        checklists: Math.round(checklistRatio * 30),
        doneConnections,
        totalConnections,
        doneChecklists,
        totalChecklists,
      },
      metrics: {
        connectionCompletion: Math.round(connectionRatio * 100),
        checklistCompletion: Math.round(checklistRatio * 100),
        elapsedSeconds: context.elapsedSeconds,
      },
      feedback: {
        public: {
          summary: passed ? '布线与检查完成，电路达标。' : '仍有连接或检查项未完成。',
          doneConnections,
          totalConnections,
        },
        detail: {
          missingConnectionIds,
          missingChecklistIds,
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
    const detail = (result.feedback as {
      detail?: { missingConnectionIds?: string[]; missingChecklistIds?: string[] };
    }).detail;
    const weak: { key: string; label: string; severity: number }[] = [];
    if ((detail?.missingChecklistIds ?? []).length > 0) {
      weak.push({ key: 'checklists', label: '安全与上电检查', severity: 80 });
    }
    if ((detail?.missingConnectionIds ?? []).length > 0) {
      weak.push({ key: 'connections', label: '布线完成度', severity: 60 });
    }
    return weak;
  },
};
