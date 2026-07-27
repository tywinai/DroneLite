import type { TrainingEventInput } from '../../../services/trainingApi';

/**
 * Pure bridge between FaultPage local interaction state and the server
 * `fault-assignment-v1` checkpoint shape. The page keeps evidence entries, a
 * selected cause, applied remedies (on its world state) and hint usage in its
 * own containers; the server checkpoint flattens those into probe/cause/remedy
 * ids. Keeping the mapping here means the page's measurement/diagnosis
 * interactions stay untouched.
 *
 * Server checkpoint shape (see backend faultAdapter):
 *   { scenarioId, measuredProbeIds[], submittedCauseId | null, causeSubmitted,
 *     appliedRemedies[], verified, hintsUsed }
 */
export interface FaultCheckpoint {
  scenarioId: string;
  measuredProbeIds: string[];
  submittedCauseId: string | null;
  causeSubmitted: boolean;
  appliedRemedies: string[];
  verified: boolean;
  hintsUsed: number;
}

export interface FaultProgressState {
  scenarioId: string | null;
  measuredProbeIds: Iterable<string>;
  selectedCauseId: string;
  causeSubmitted: boolean;
  appliedRemedies: Iterable<string>;
  verified: boolean;
  hintsUsed: number;
}

export function toFaultCheckpoint(state: FaultProgressState): FaultCheckpoint {
  return {
    scenarioId: state.scenarioId ?? '',
    measuredProbeIds: [...state.measuredProbeIds],
    // The server treats cause identity and its submitted flag independently; an
    // empty selection is null so an unfinished attempt cannot claim a cause.
    submittedCauseId: state.causeSubmitted && state.selectedCauseId ? state.selectedCauseId : null,
    causeSubmitted: state.causeSubmitted,
    appliedRemedies: [...state.appliedRemedies],
    verified: state.verified,
    hintsUsed: Math.max(0, Math.trunc(state.hintsUsed)),
  };
}

/**
 * Restore page state from a server checkpoint on resume. Returns plain data the
 * page can load into its own useState containers. Malformed input degrades to a
 * blank scenario rather than throwing.
 */
export function fromFaultCheckpoint(checkpoint: unknown): {
  scenarioId: string | null;
  measuredProbeIds: string[];
  selectedCauseId: string;
  causeSubmitted: boolean;
  appliedRemedies: string[];
  verified: boolean;
  hintsUsed: number;
} {
  const value = (checkpoint ?? {}) as Partial<FaultCheckpoint>;
  return {
    scenarioId: typeof value.scenarioId === 'string' && value.scenarioId ? value.scenarioId : null,
    measuredProbeIds: Array.isArray(value.measuredProbeIds) ? [...value.measuredProbeIds] : [],
    selectedCauseId: typeof value.submittedCauseId === 'string' ? value.submittedCauseId : '',
    causeSubmitted: value.causeSubmitted === true,
    appliedRemedies: Array.isArray(value.appliedRemedies) ? [...value.appliedRemedies] : [],
    verified: value.verified === true,
    hintsUsed:
      typeof value.hintsUsed === 'number' && Number.isFinite(value.hintsUsed)
        ? Math.max(0, Math.trunc(value.hintsUsed))
        : 0,
  };
}

export function faultCauseEvent(causeId: string): TrainingEventInput {
  return {
    clientEventId: globalThis.crypto.randomUUID(),
    kind: 'stage_completed',
    payload: { stage: 'cause', causeId },
    occurredAt: new Date().toISOString(),
  };
}
