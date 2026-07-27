import type { TrainingEventInput } from '../../../services/trainingApi';

/**
 * Pure bridge between StructurePage local interaction state and the server
 * `structure-assignment-v1` checkpoint shape. Keeping this pure and separate
 * means the page's existing guided/explore interactions stay untouched; the
 * training layer only reads a projection of that state.
 *
 * Server checkpoint shape (see backend structureAdapter):
 *   { completedStageIds: string[], answers: Record<questionId, optionId> }
 */
export interface StructureCheckpoint {
  completedStageIds: string[];
  answers: Record<string, string>;
}

export interface StructureProgressState {
  completedStageIds: Iterable<string>;
  assessmentAnswers: Record<string, string>;
}

export function toStructureCheckpoint(state: StructureProgressState): StructureCheckpoint {
  return {
    completedStageIds: [...state.completedStageIds],
    answers: { ...state.assessmentAnswers },
  };
}

/**
 * Restore page state from a server checkpoint on resume. Returns plain data the
 * page can load into its own useState containers.
 */
export function fromStructureCheckpoint(checkpoint: unknown): {
  completedStageIds: string[];
  assessmentAnswers: Record<string, string>;
} {
  const value = (checkpoint ?? {}) as Partial<StructureCheckpoint>;
  return {
    completedStageIds: Array.isArray(value.completedStageIds) ? value.completedStageIds : [],
    assessmentAnswers:
      value.answers && typeof value.answers === 'object' ? { ...value.answers } : {},
  };
}

export function structureStageEvent(stageId: string): TrainingEventInput {
  return {
    clientEventId: globalThis.crypto.randomUUID(),
    kind: 'stage_completed',
    payload: { stageId },
    occurredAt: new Date().toISOString(),
  };
}
