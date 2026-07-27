import { describe, expect, it } from 'vitest';
import { toFaultCheckpoint, fromFaultCheckpoint, faultCauseEvent } from './faultBridge';

describe('faultBridge', () => {
  it('flattens page state into the server checkpoint shape', () => {
    const checkpoint = toFaultCheckpoint({
      scenarioId: 'scenario-1',
      measuredProbeIds: ['probe-a', 'probe-b'],
      selectedCauseId: 'cause-2',
      causeSubmitted: true,
      appliedRemedies: ['remedy-1'],
      verified: true,
      hintsUsed: 2,
    });
    expect(checkpoint).toEqual({
      scenarioId: 'scenario-1',
      measuredProbeIds: ['probe-a', 'probe-b'],
      submittedCauseId: 'cause-2',
      causeSubmitted: true,
      appliedRemedies: ['remedy-1'],
      verified: true,
      hintsUsed: 2,
    });
  });

  it('never claims a cause id until the cause is submitted', () => {
    const checkpoint = toFaultCheckpoint({
      scenarioId: 'scenario-1',
      measuredProbeIds: [],
      selectedCauseId: 'cause-2',
      causeSubmitted: false,
      appliedRemedies: [],
      verified: false,
      hintsUsed: 0,
    });
    expect(checkpoint.submittedCauseId).toBeNull();
  });

  it('coerces a null scenario and negative hint counts to safe values', () => {
    const checkpoint = toFaultCheckpoint({
      scenarioId: null,
      measuredProbeIds: [],
      selectedCauseId: '',
      causeSubmitted: false,
      appliedRemedies: [],
      verified: false,
      hintsUsed: -3.7,
    });
    expect(checkpoint.scenarioId).toBe('');
    expect(checkpoint.hintsUsed).toBe(0);
  });

  it('restores page state from a server checkpoint', () => {
    const restored = fromFaultCheckpoint({
      scenarioId: 'scenario-1',
      measuredProbeIds: ['probe-a'],
      submittedCauseId: 'cause-2',
      causeSubmitted: true,
      appliedRemedies: ['remedy-1'],
      verified: true,
      hintsUsed: 1,
    });
    expect(restored).toEqual({
      scenarioId: 'scenario-1',
      measuredProbeIds: ['probe-a'],
      selectedCauseId: 'cause-2',
      causeSubmitted: true,
      appliedRemedies: ['remedy-1'],
      verified: true,
      hintsUsed: 1,
    });
  });

  it('defaults missing or malformed checkpoint to a blank scenario', () => {
    expect(fromFaultCheckpoint(null)).toEqual({
      scenarioId: null,
      measuredProbeIds: [],
      selectedCauseId: '',
      causeSubmitted: false,
      appliedRemedies: [],
      verified: false,
      hintsUsed: 0,
    });
    expect(fromFaultCheckpoint({ measuredProbeIds: 'bad', hintsUsed: 'x' })).toEqual({
      scenarioId: null,
      measuredProbeIds: [],
      selectedCauseId: '',
      causeSubmitted: false,
      appliedRemedies: [],
      verified: false,
      hintsUsed: 0,
    });
  });

  it('builds a stable cause-submitted event', () => {
    const event = faultCauseEvent('cause-2');
    expect(event.kind).toBe('stage_completed');
    expect(event.payload).toEqual({ stage: 'cause', causeId: 'cause-2' });
    expect(typeof event.clientEventId).toBe('string');
  });
});
