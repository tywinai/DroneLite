import { describe, expect, it } from 'vitest';
import { loadAssignmentCourse } from './courseRegistry.js';

describe('loadAssignmentCourse', () => {
  it('returns a versioned deep-cloned snapshot and reserved scoring version', () => {
    const first = loadAssignmentCourse('structure');
    const second = loadAssignmentCourse('structure');

    expect(first).toMatchObject({
      moduleKey: 'structure',
      courseVersion: '2026.07.3',
      scoringVersion: 'structure-assignment-v1',
    });
    expect(first.snapshot).not.toBe(second.snapshot);
    first.snapshot.version = 'mutated';
    expect(second.snapshot.version).toBe('2026.07.3');
  });
});
