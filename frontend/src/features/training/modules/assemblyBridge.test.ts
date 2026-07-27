import { describe, expect, it } from 'vitest';
import { toAssemblyCheckpoint, fromAssemblyCheckpoint, assemblyStepEvent } from './assemblyBridge';

describe('assemblyBridge', () => {
  it('projects placed slots and maps error kinds to the server vocabulary', () => {
    const checkpoint = toAssemblyCheckpoint({
      placedSlotsByStep: { motors: ['motors-front-right', 'motors-rear-left'] },
      errorLog: [
        { kind: 'wrong-part', stepId: 'frame' },
        { kind: 'wrong-slot', stepId: 'motors' },
        { kind: 'wrong-order', stepId: 'esc' },
      ],
    });
    expect(checkpoint.completedSlotsByStep).toEqual({
      motors: ['motors-front-right', 'motors-rear-left'],
    });
    expect(checkpoint.errors).toEqual([
      { kind: 'wrong_part', stepId: 'frame' },
      { kind: 'wrong_station', stepId: 'motors' },
      { kind: 'wrong_order', stepId: 'esc' },
    ]);
  });

  it('restores placed slots from a server checkpoint', () => {
    const restored = fromAssemblyCheckpoint({
      completedSlotsByStep: { frame: ['frame'], pdb: ['pdb'] },
      errors: [],
    });
    expect(restored.placedSlotsByStep).toEqual({ frame: ['frame'], pdb: ['pdb'] });
  });

  it('defaults missing or malformed checkpoint to empty slots', () => {
    expect(fromAssemblyCheckpoint(null)).toEqual({ placedSlotsByStep: {} });
    expect(fromAssemblyCheckpoint({})).toEqual({ placedSlotsByStep: {} });
    expect(fromAssemblyCheckpoint({ completedSlotsByStep: 'bad' })).toEqual({
      placedSlotsByStep: {},
    });
  });

  it('builds a stable step-completed event', () => {
    const event = assemblyStepEvent('controller');
    expect(event.kind).toBe('stage_completed');
    expect(event.payload).toEqual({ stepId: 'controller' });
    expect(typeof event.clientEventId).toBe('string');
  });
});
