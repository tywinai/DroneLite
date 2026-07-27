import type { TrainingEventInput } from '../../../services/trainingApi';

/**
 * Pure bridge between AssemblyPage local interaction state and the server
 * `assembly-assignment-v1` checkpoint shape. The page tracks placed slots per
 * step and an error log using its own UI vocabulary; the server checkpoint uses
 * `completedSlotsByStep` and a normalised error-kind enum. Keeping the mapping
 * here means the page's drag/place interactions stay untouched.
 *
 * Server checkpoint shape (see backend assemblyAdapter):
 *   { completedSlotsByStep: Record<stepId, slotId[]>,
 *     errors: Array<{ kind: 'wrong_part' | 'wrong_order' | 'wrong_station', stepId }> }
 */
export type AssemblyServerErrorKind = 'wrong_part' | 'wrong_order' | 'wrong_station';
export type AssemblyPageErrorKind = 'wrong-part' | 'wrong-order' | 'wrong-slot';

export interface AssemblyCheckpoint {
  completedSlotsByStep: Record<string, string[]>;
  errors: Array<{ kind: AssemblyServerErrorKind; stepId: string }>;
}

export interface AssemblyProgressState {
  placedSlotsByStep: Record<string, string[]>;
  errorLog: Array<{ kind: AssemblyPageErrorKind; stepId: string }>;
}

const ERROR_KIND_TO_SERVER: Record<AssemblyPageErrorKind, AssemblyServerErrorKind> = {
  'wrong-part': 'wrong_part',
  'wrong-order': 'wrong_order',
  'wrong-slot': 'wrong_station',
};

export function toAssemblyCheckpoint(state: AssemblyProgressState): AssemblyCheckpoint {
  const completedSlotsByStep: Record<string, string[]> = {};
  for (const [stepId, slots] of Object.entries(state.placedSlotsByStep)) {
    completedSlotsByStep[stepId] = [...slots];
  }
  return {
    completedSlotsByStep,
    errors: state.errorLog.map((error) => ({
      kind: ERROR_KIND_TO_SERVER[error.kind],
      stepId: error.stepId,
    })),
  };
}

/**
 * Restore page state from a server checkpoint on resume. Returns plain data the
 * page can load into its own useState containers. Malformed input degrades to
 * empty placed slots rather than throwing.
 */
export function fromAssemblyCheckpoint(checkpoint: unknown): {
  placedSlotsByStep: Record<string, string[]>;
} {
  const value = (checkpoint ?? {}) as Partial<AssemblyCheckpoint>;
  const source = value.completedSlotsByStep;
  if (!source || typeof source !== 'object') {
    return { placedSlotsByStep: {} };
  }
  const placedSlotsByStep: Record<string, string[]> = {};
  for (const [stepId, slots] of Object.entries(source)) {
    if (Array.isArray(slots)) {
      placedSlotsByStep[stepId] = [...slots];
    }
  }
  return { placedSlotsByStep };
}

export function assemblyStepEvent(stepId: string): TrainingEventInput {
  return {
    clientEventId: globalThis.crypto.randomUUID(),
    kind: 'stage_completed',
    payload: { stepId },
    occurredAt: new Date().toISOString(),
  };
}
