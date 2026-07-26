import { describe, expect, it } from 'vitest';
import { moduleSnapshots } from '../../../content/catalog.js';
import { circuitAdapter } from './circuit.js';
import { feedbackContextFor, submitContextFor } from './testContext.test-support.js';

const snapshot = moduleSnapshots.circuit.content as {
  connections: { id: string; stageId: string }[];
  checklists: { id: string; stageId: string }[];
};
const allConnectionIds = snapshot.connections.map((c) => c.id);
const allChecklistIds = snapshot.checklists.map((c) => c.id);
const safetyChecklistIds = snapshot.checklists
  .filter((c) => c.stageId === 'safety')
  .map((c) => c.id);

function fullCheckpoint() {
  return {
    connectedRuleIds: [...allConnectionIds],
    checkedChecklistIds: [...allChecklistIds],
  };
}

describe('circuitAdapter', () => {
  it('scores 100 and passes a fully wired and checked board', () => {
    const result = circuitAdapter.score(fullCheckpoint(), submitContextFor('circuit'));
    expect(result.automaticScore).toBe(100);
    expect(result.passed).toBe(true);
    expect(result.scoreBreakdown.doneConnections).toBe(allConnectionIds.length);
    expect(result.scoreBreakdown.doneChecklists).toBe(allChecklistIds.length);
  });

  it('is deterministic for the same checkpoint', () => {
    const a = circuitAdapter.score(fullCheckpoint(), submitContextFor('circuit'));
    const b = circuitAdapter.score(fullCheckpoint(), submitContextFor('circuit'));
    expect(a).toEqual(b);
  });

  it('gates submit until every safety check, connection and final check is done', () => {
    const context = submitContextFor('circuit');
    // Missing everything.
    expect(
      circuitAdapter.canSubmit(
        { connectedRuleIds: [], checkedChecklistIds: [] },
        context
      ).allowed
    ).toBe(false);
    // Safety done but wiring incomplete.
    expect(
      circuitAdapter.canSubmit(
        { connectedRuleIds: [], checkedChecklistIds: [...safetyChecklistIds] },
        context
      )
    ).toMatchObject({ allowed: false });
    // Everything done.
    expect(circuitAdapter.canSubmit(fullCheckpoint(), context).allowed).toBe(true);
  });

  it('rejects unknown connection ids at score time', () => {
    expect(() =>
      circuitAdapter.score(
        { connectedRuleIds: ['not-a-real-connection'], checkedChecklistIds: [] },
        submitContextFor('circuit')
      )
    ).toThrow();
  });

  it('rejects a transition that drops a completed connection', () => {
    expect(() =>
      circuitAdapter.validateTransition(
        { connectedRuleIds: [allConnectionIds[0]], checkedChecklistIds: [] },
        { connectedRuleIds: [], checkedChecklistIds: [] },
        []
      )
    ).toThrow();
  });

  it('hides missing-id detail for an open exam but keeps the public summary', () => {
    const result = circuitAdapter.score(
      { connectedRuleIds: [], checkedChecklistIds: [] },
      submitContextFor('circuit')
    );
    const withheld = circuitAdapter.projectFeedback(
      result,
      feedbackContextFor('circuit', { mode: 'exam', assignmentStatus: 'published', remainingAttempts: 1 })
    ) as { detail?: unknown; summary?: unknown };
    expect(withheld.detail).toBeUndefined();
    expect(withheld.summary).toBeDefined();

    const released = circuitAdapter.projectFeedback(
      result,
      feedbackContextFor('circuit', { mode: 'exam', assignmentStatus: 'closed', remainingAttempts: 0 })
    ) as { detail?: unknown };
    expect(released.detail).toBeDefined();
  });
});
