import {
  trainingApi,
  type SaveCheckpointInput,
  type TrainingApiOperations,
  type TrainingAttempt,
  type TrainingEventInput,
  type TrainingResult,
} from '../../services/trainingApi';
import type { TrainingModuleKey } from '../../services/assignmentApi';

export type TrainingSessionStatus =
  | 'idle'
  | 'saving'
  | 'saved'
  | 'error'
  | 'conflict'
  | 'locked'
  | 'submitting'
  | 'submitted';

export interface TrainingSessionSnapshot {
  status: TrainingSessionStatus;
  attempt: TrainingAttempt | null;
  result: TrainingResult | null;
  error: Error | null;
  conflictCurrentVersion: number | null;
  hasPendingChanges: boolean;
}

interface QueuedSave {
  clientRequestId: string;
  checkpoint: unknown;
  elapsedSeconds: number;
  events: TrainingEventInput[];
}

interface SaveOperation {
  input: SaveCheckpointInput;
}

interface StartOperation {
  target: string;
  idempotencyKey: string;
}

type Listener = () => void;

interface ApiErrorLike {
  code: string;
  details?: Record<string, string | number | boolean | null>;
}

/**
 * Recognise an ApiError by its stable `code` field rather than by class
 * identity. `error instanceof ApiError` is brittle across module/bundle
 * boundaries (and in tests that construct a shaped error), whereas the string
 * `code` is the actual server contract we branch on.
 */
function asApiErrorLike(error: unknown): ApiErrorLike | null {
  if (typeof error !== 'object' || error === null) return null;
  const code = (error as { code?: unknown }).code;
  if (typeof code !== 'string') return null;
  const details = (error as { details?: unknown }).details;
  return {
    code,
    details:
      typeof details === 'object' && details !== null
        ? (details as ApiErrorLike['details'])
        : undefined,
  };
}

function mergeEvents(
  current: TrainingEventInput[],
  incoming: TrainingEventInput[]
): TrainingEventInput[] {
  const byId = new Map(current.map((event) => [event.clientEventId, event]));
  for (const event of incoming) {
    if (!byId.has(event.clientEventId)) byId.set(event.clientEventId, event);
  }
  return [...byId.values()];
}

export class TrainingSessionController {
  private readonly listeners = new Set<Listener>();
  private snapshot: TrainingSessionSnapshot = {
    status: 'idle',
    attempt: null,
    result: null,
    error: null,
    conflictCurrentVersion: null,
    hasPendingChanges: false,
  };
  private queuedSave: QueuedSave | null = null;
  private activeSave: SaveOperation | null = null;
  private failedSave: SaveOperation | null = null;
  private drainPromise: Promise<void> | null = null;
  private startOperation: StartOperation | null = null;
  private startPromise: Promise<TrainingAttempt> | null = null;
  private submitKey: string | null = null;
  private submitPromise: Promise<TrainingResult> | null = null;

  constructor(
    private readonly api: TrainingApiOperations = trainingApi,
    private readonly createUuid: () => string = () => globalThis.crypto.randomUUID()
  ) {}

  getSnapshot = (): TrainingSessionSnapshot => this.snapshot;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private emit(): void {
    this.snapshot = {
      ...this.snapshot,
      hasPendingChanges: Boolean(this.queuedSave || this.activeSave || this.failedSave),
    };
    for (const listener of this.listeners) listener();
  }

  private setSnapshot(value: Partial<TrainingSessionSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...value };
    this.emit();
  }

  private applyError(error: unknown): Error {
    const normalized = error instanceof Error ? error : new Error('训练请求失败。');
    // Classify by the API error `code`, not by `instanceof ApiError`: the code is
    // the stable contract, and duck-typing survives cases where the thrown error
    // is shaped like an ApiError but not the same class instance.
    const apiError = asApiErrorLike(error);
    if (apiError) {
      if (apiError.code === 'CHECKPOINT_CONFLICT') {
        const version = apiError.details?.currentVersion;
        this.setSnapshot({
          status: 'conflict',
          error: normalized,
          conflictCurrentVersion: typeof version === 'number' ? version : null,
        });
        return normalized;
      }
      if (
        apiError.code === 'ATTEMPT_LOCKED' ||
        apiError.code === 'ASSIGNMENT_NOT_OPEN' ||
        apiError.code === 'ATTEMPT_LIMIT_REACHED'
      ) {
        this.setSnapshot({ status: 'locked', error: normalized, conflictCurrentVersion: null });
        return normalized;
      }
    }
    this.setSnapshot({ status: 'error', error: normalized, conflictCurrentVersion: null });
    return normalized;
  }

  private async start(
    target: string,
    request: (idempotencyKey: string) => Promise<TrainingAttempt>
  ): Promise<TrainingAttempt> {
    if (this.startPromise && this.startOperation?.target === target) return this.startPromise;
    if (!this.startOperation || this.startOperation.target !== target) {
      this.startOperation = { target, idempotencyKey: this.createUuid() };
    }
    const operation = this.startOperation;
    this.startPromise = request(operation.idempotencyKey)
      .then((attempt) => {
        this.queuedSave = null;
        this.activeSave = null;
        this.failedSave = null;
        this.submitKey = null;
        this.setSnapshot({
          status: attempt.status === 'submitted' ? 'submitted' : 'saved',
          attempt,
          result: null,
          error: null,
          conflictCurrentVersion: null,
        });
        return attempt;
      })
      .catch((error: unknown) => {
        throw this.applyError(error);
      })
      .finally(() => {
        this.startPromise = null;
      });
    return this.startPromise;
  }

  startAssignment(assignmentId: string): Promise<TrainingAttempt> {
    return this.start(`assignment:${assignmentId}`, (key) =>
      this.api.startAssignment(assignmentId, key)
    );
  }

  startPractice(moduleKey: TrainingModuleKey): Promise<TrainingAttempt> {
    return this.start(`practice:${moduleKey}`, (key) => this.api.startPractice(moduleKey, key));
  }

  attach(attempt: TrainingAttempt): void {
    this.queuedSave = null;
    this.activeSave = null;
    this.failedSave = null;
    this.submitKey = null;
    this.setSnapshot({
      status: attempt.status === 'submitted' ? 'submitted' : 'saved',
      attempt,
      result: null,
      error: null,
      conflictCurrentVersion: null,
    });
  }

  queueCheckpoint(
    checkpoint: unknown,
    elapsedSeconds: number,
    events: TrainingEventInput[] = []
  ): void {
    const attempt = this.snapshot.attempt;
    if (!attempt) throw new Error('请先开始或恢复训练。');
    if (attempt.status !== 'in_progress') throw new Error('训练记录已锁定。');
    if (this.snapshot.status === 'conflict' || this.snapshot.status === 'locked') {
      throw new Error('请先重新加载训练记录。');
    }
    if (this.queuedSave) {
      this.queuedSave = {
        ...this.queuedSave,
        checkpoint,
        elapsedSeconds: Math.max(this.queuedSave.elapsedSeconds, elapsedSeconds),
        events: mergeEvents(this.queuedSave.events, events),
      };
    } else {
      this.queuedSave = {
        clientRequestId: this.createUuid(),
        checkpoint,
        elapsedSeconds,
        events: mergeEvents([], events),
      };
    }
    this.emit();
    this.ensureDrain();
  }

  private ensureDrain(): void {
    if (this.drainPromise || this.failedSave || !this.queuedSave) return;
    this.drainPromise = this.drain().finally(() => {
      this.drainPromise = null;
      if (this.queuedSave && !this.failedSave) this.ensureDrain();
    });
  }

  private async executeSave(operation: SaveOperation): Promise<boolean> {
    const attempt = this.snapshot.attempt;
    if (!attempt) return false;
    this.activeSave = operation;
    this.setSnapshot({ status: 'saving', error: null, conflictCurrentVersion: null });
    try {
      const saved = await this.api.saveCheckpoint(attempt.id, operation.input);
      this.activeSave = null;
      this.failedSave = null;
      this.setSnapshot({
        status: 'saved',
        attempt: {
          ...attempt,
          checkpoint: operation.input.checkpoint,
          checkpointVersion: saved.checkpointVersion,
          elapsedSeconds: Math.max(attempt.elapsedSeconds, operation.input.elapsedSeconds),
          lastSavedAt: saved.lastSavedAt,
        },
        error: null,
        conflictCurrentVersion: null,
      });
      return true;
    } catch (error) {
      this.activeSave = null;
      this.failedSave = operation;
      this.applyError(error);
      return false;
    }
  }

  private async drain(): Promise<void> {
    while (this.queuedSave && !this.failedSave) {
      const attempt = this.snapshot.attempt;
      if (!attempt) return;
      const queued = this.queuedSave;
      this.queuedSave = null;
      const succeeded = await this.executeSave({
        input: {
          expectedVersion: attempt.checkpointVersion,
          clientRequestId: queued.clientRequestId,
          elapsedSeconds: queued.elapsedSeconds,
          checkpoint: queued.checkpoint,
          events: queued.events,
        },
      });
      if (!succeeded) return;
    }
  }

  async retrySave(): Promise<void> {
    if (!this.failedSave || this.snapshot.status !== 'error') {
      throw new Error('当前没有可重试的保存请求。');
    }
    const operation = this.failedSave;
    this.failedSave = null;
    await this.executeSave(operation);
    if (!this.failedSave) {
      this.ensureDrain();
      await this.flush();
    }
  }

  async flush(): Promise<void> {
    while (this.queuedSave || this.activeSave || this.drainPromise) {
      this.ensureDrain();
      if (this.drainPromise) await this.drainPromise;
      if (this.failedSave) break;
    }
    if (this.failedSave) throw this.snapshot.error ?? new Error('训练保存失败。');
    if (this.snapshot.status === 'conflict' || this.snapshot.status === 'locked') {
      throw this.snapshot.error ?? new Error('训练记录不可写。');
    }
  }

  async reload(): Promise<TrainingAttempt> {
    const attemptId = this.snapshot.attempt?.id;
    if (!attemptId) throw new Error('没有可重新加载的训练记录。');
    const attempt = await this.api.getAttempt(attemptId).catch((error: unknown) => {
      throw this.applyError(error);
    });
    this.attach(attempt);
    return attempt;
  }

  async submit(): Promise<TrainingResult> {
    if (this.submitPromise) return this.submitPromise;
    await this.flush();
    const attempt = this.snapshot.attempt;
    if (!attempt) throw new Error('请先开始或恢复训练。');
    if (this.snapshot.result) return this.snapshot.result;
    this.submitKey ??= this.createUuid();
    const submitKey = this.submitKey;
    this.setSnapshot({ status: 'submitting', error: null, conflictCurrentVersion: null });
    this.submitPromise = this.api
      .submitAttempt(attempt.id, submitKey, attempt.checkpointVersion)
      .then((result) => {
        this.setSnapshot({
          status: 'submitted',
          attempt: {
            ...attempt,
            status: 'submitted',
            submittedAt: result.submittedAt,
          },
          result,
          error: null,
          conflictCurrentVersion: null,
        });
        return result;
      })
      .catch((error: unknown) => {
        throw this.applyError(error);
      })
      .finally(() => {
        this.submitPromise = null;
      });
    return this.submitPromise;
  }
}
