import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import type { TrainingModuleKey } from '../../services/assignmentApi';
import type { TrainingEventInput } from '../../services/trainingApi';
import {
  TrainingSessionController,
  type TrainingSessionSnapshot,
} from './TrainingSessionController';

/**
 * Thin React binding over the framework-agnostic TrainingSessionController.
 *
 * The controller owns all training state (attempt, checkpoint version, save
 * queue, conflict/locked transitions). This hook only subscribes a component to
 * its snapshot and exposes stable action callbacks. No attempt or checkpoint
 * data is copied into component state or browser storage — the server remains
 * the single source of truth, and an in-memory save is never labelled "saved".
 */
export interface UseTrainingSession {
  snapshot: TrainingSessionSnapshot;
  startAssignment: (assignmentId: string) => Promise<unknown>;
  startPractice: (moduleKey: TrainingModuleKey) => Promise<unknown>;
  queueCheckpoint: (
    checkpoint: unknown,
    elapsedSeconds: number,
    events?: TrainingEventInput[]
  ) => void;
  flush: () => Promise<void>;
  retrySave: () => Promise<void>;
  reload: () => Promise<unknown>;
  submit: () => Promise<unknown>;
}

export function useTrainingSession(
  controllerRef?: TrainingSessionController
): UseTrainingSession {
  // A caller may inject a shared controller (e.g. in tests); otherwise each
  // hook instance owns one for its lifetime.
  const ownedRef = useRef<TrainingSessionController | null>(null);
  if (!controllerRef && !ownedRef.current) {
    ownedRef.current = new TrainingSessionController();
  }
  const controller = controllerRef ?? ownedRef.current!;

  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot);

  const startAssignment = useCallback(
    (assignmentId: string) => controller.startAssignment(assignmentId),
    [controller]
  );
  const startPractice = useCallback(
    (moduleKey: TrainingModuleKey) => controller.startPractice(moduleKey),
    [controller]
  );
  const queueCheckpoint = useCallback(
    (checkpoint: unknown, elapsedSeconds: number, events: TrainingEventInput[] = []) =>
      controller.queueCheckpoint(checkpoint, elapsedSeconds, events),
    [controller]
  );
  const flush = useCallback(() => controller.flush(), [controller]);
  const retrySave = useCallback(() => controller.retrySave(), [controller]);
  const reload = useCallback(() => controller.reload(), [controller]);
  const submit = useCallback(() => controller.submit(), [controller]);

  return useMemo(
    () => ({
      snapshot,
      startAssignment,
      startPractice,
      queueCheckpoint,
      flush,
      retrySave,
      reload,
      submit,
    }),
    [snapshot, startAssignment, startPractice, queueCheckpoint, flush, retrySave, reload, submit]
  );
}

/** Stable event id helper for modules emitting training events. */
export function createTrainingEvent(
  kind: TrainingEventInput['kind'],
  payload: Record<string, unknown>
): TrainingEventInput {
  return {
    clientEventId: globalThis.crypto.randomUUID(),
    kind,
    payload,
    occurredAt: new Date().toISOString(),
  };
}
