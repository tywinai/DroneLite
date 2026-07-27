import type { TrainingEventInput } from '../../../services/trainingApi';

/**
 * Pure bridge between CircuitPage local interaction state and the server
 * `circuit-assignment-v1` checkpoint shape. The page tracks completed
 * connections and checklist items as plain id arrays already, so the mapping is
 * a defensive copy plus dedupe; it lives here so the page's wiring interactions
 * stay untouched.
 *
 * Server checkpoint shape (see backend circuitAdapter):
 *   { connectedRuleIds: string[], checkedChecklistIds: string[] }
 */
export interface CircuitCheckpoint {
  connectedRuleIds: string[];
  checkedChecklistIds: string[];
}

export interface CircuitProgressState {
  connectedRuleIds: Iterable<string>;
  checkedChecklistIds: Iterable<string>;
}

function uniqueStrings(values: Iterable<string>): string[] {
  return [...new Set(values)];
}

export function toCircuitCheckpoint(state: CircuitProgressState): CircuitCheckpoint {
  return {
    connectedRuleIds: uniqueStrings(state.connectedRuleIds),
    checkedChecklistIds: uniqueStrings(state.checkedChecklistIds),
  };
}

/**
 * Restore page state from a server checkpoint on resume. Returns plain data the
 * page can load into its own useState containers. Malformed input degrades to
 * empty arrays rather than throwing.
 */
export function fromCircuitCheckpoint(checkpoint: unknown): {
  connectedRuleIds: string[];
  checkedChecklistIds: string[];
} {
  const value = (checkpoint ?? {}) as Partial<CircuitCheckpoint>;
  return {
    connectedRuleIds: Array.isArray(value.connectedRuleIds)
      ? uniqueStrings(value.connectedRuleIds)
      : [],
    checkedChecklistIds: Array.isArray(value.checkedChecklistIds)
      ? uniqueStrings(value.checkedChecklistIds)
      : [],
  };
}

export function circuitConnectionEvent(ruleId: string): TrainingEventInput {
  return {
    clientEventId: globalThis.crypto.randomUUID(),
    kind: 'stage_completed',
    payload: { stage: 'connection', ruleId },
    occurredAt: new Date().toISOString(),
  };
}
