import { describe, expect, it } from 'vitest';
import {
  toCircuitCheckpoint,
  fromCircuitCheckpoint,
  circuitConnectionEvent,
} from './circuitBridge';

describe('circuitBridge', () => {
  it('projects completed connections and checklist items, deduped', () => {
    const checkpoint = toCircuitCheckpoint({
      connectedRuleIds: ['rule-1', 'rule-2', 'rule-1'],
      checkedChecklistIds: ['check-a', 'check-a', 'check-b'],
    });
    expect(checkpoint).toEqual({
      connectedRuleIds: ['rule-1', 'rule-2'],
      checkedChecklistIds: ['check-a', 'check-b'],
    });
  });

  it('accepts a Set as the source iterable', () => {
    const checkpoint = toCircuitCheckpoint({
      connectedRuleIds: new Set(['rule-1']),
      checkedChecklistIds: new Set(['check-a']),
    });
    expect(checkpoint).toEqual({
      connectedRuleIds: ['rule-1'],
      checkedChecklistIds: ['check-a'],
    });
  });

  it('restores page state from a server checkpoint', () => {
    const restored = fromCircuitCheckpoint({
      connectedRuleIds: ['rule-1', 'rule-1'],
      checkedChecklistIds: ['check-a'],
    });
    expect(restored).toEqual({
      connectedRuleIds: ['rule-1'],
      checkedChecklistIds: ['check-a'],
    });
  });

  it('defaults missing or malformed checkpoint to empty arrays', () => {
    expect(fromCircuitCheckpoint(null)).toEqual({
      connectedRuleIds: [],
      checkedChecklistIds: [],
    });
    expect(fromCircuitCheckpoint({ connectedRuleIds: 'bad' })).toEqual({
      connectedRuleIds: [],
      checkedChecklistIds: [],
    });
  });

  it('builds a stable connection event', () => {
    const event = circuitConnectionEvent('rule-1');
    expect(event.kind).toBe('stage_completed');
    expect(event.payload).toEqual({ stage: 'connection', ruleId: 'rule-1' });
    expect(typeof event.clientEventId).toBe('string');
  });
});
