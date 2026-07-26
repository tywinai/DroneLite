import type { AssignmentCourseSnapshot } from '../assignments/courseRegistry.js';
import type { AssignmentMode, TrainingModuleKey } from '../assignments/types.js';
import { ConflictError } from '../../types/errors.js';
import type { TrainingEventInput, TrainingScoreResult } from './types.js';

export interface AttemptContext {
  assignmentId: string | null;
  studentId: string;
  moduleKey: TrainingModuleKey;
  mode: AssignmentMode;
  courseVersion: string;
  scoringVersion: string;
  courseSnapshot: Record<string, unknown>;
  passScore: number;
}

export interface SubmitContext extends AttemptContext {
  attemptNumber: number;
  elapsedSeconds: number;
}

export interface FeedbackProjectionContext extends SubmitContext {
  assignmentStatus: 'published' | 'closed' | null;
  remainingAttempts: number | null;
}

export interface SubmitGate {
  allowed: boolean;
  message?: string;
}

export interface WeaknessSummary {
  key: string;
  label: string;
  severity: number;
}

export interface TrainingModuleAdapter<Checkpoint = unknown> {
  moduleKey: TrainingModuleKey;
  scoringVersion: string;
  currentCourse(): AssignmentCourseSnapshot;
  initialCheckpoint(context: AttemptContext): Checkpoint;
  parseCheckpoint(value: unknown): Checkpoint;
  parseEvents(value: unknown[]): TrainingEventInput[];
  validateTransition(
    previous: Checkpoint,
    next: Checkpoint,
    events: TrainingEventInput[]
  ): Checkpoint;
  canSubmit(checkpoint: Checkpoint, context: SubmitContext): SubmitGate;
  score(checkpoint: Checkpoint, context: SubmitContext): TrainingScoreResult;
  projectCourse(course: Record<string, unknown>, context: AttemptContext): unknown;
  projectFeedback(result: TrainingScoreResult, context: FeedbackProjectionContext): unknown;
  summarizeWeaknesses(result: TrainingScoreResult): WeaknessSummary[];
}

function registryKey(moduleKey: TrainingModuleKey, scoringVersion: string): string {
  return `${moduleKey}:${scoringVersion}`;
}

export class TrainingAdapterRegistry {
  private readonly byVersion = new Map<string, TrainingModuleAdapter>();
  private readonly currentByModule = new Map<TrainingModuleKey, TrainingModuleAdapter>();

  constructor(adapters: TrainingModuleAdapter[] = []) {
    for (const adapter of adapters) this.register(adapter);
  }

  register(adapter: TrainingModuleAdapter, current = true): void {
    const key = registryKey(adapter.moduleKey, adapter.scoringVersion);
    if (this.byVersion.has(key)) {
      throw new Error(`Training adapter already registered: ${key}`);
    }
    this.byVersion.set(key, adapter);
    if (current) this.currentByModule.set(adapter.moduleKey, adapter);
  }

  require(moduleKey: TrainingModuleKey, scoringVersion: string): TrainingModuleAdapter {
    const adapter = this.byVersion.get(registryKey(moduleKey, scoringVersion));
    if (!adapter) {
      throw new ConflictError('该训练模块尚未接入服务端记录。', 'MODULE_NOT_READY');
    }
    return adapter;
  }

  requireCurrent(moduleKey: TrainingModuleKey): TrainingModuleAdapter {
    const adapter = this.currentByModule.get(moduleKey);
    if (!adapter) {
      throw new ConflictError('该训练模块尚未接入服务端记录。', 'MODULE_NOT_READY');
    }
    return adapter;
  }

  has(moduleKey: TrainingModuleKey, scoringVersion: string): boolean {
    return this.byVersion.has(registryKey(moduleKey, scoringVersion));
  }
}

export const productionTrainingAdapterRegistry = new TrainingAdapterRegistry();
