import { describe, expect, it } from 'vitest';
import {
  getCircuitProgress,
  getUnlockedStageIndex,
  parseCircuitCourse,
  validateConnectionAttempt,
} from './model';
import { circuitCourseFixture } from '@/test/fixtures/circuitCourse';

const empty = new Set<string>();

function attempt(
  sourcePortId: string,
  targetPortId: string,
  activeStageId = 'wiring',
  connectedRuleIds: ReadonlySet<string> = empty,
  checkedChecklistIds: ReadonlySet<string> = new Set(['battery-isolated'])
) {
  return validateConnectionAttempt({
    sourcePortId,
    targetPortId,
    activeStageId,
    connectedRuleIds,
    checkedChecklistIds,
    course: circuitCourseFixture,
  });
}

describe('parseCircuitCourse', () => {
  it('accepts a complete course and rejects broken references', () => {
    expect(parseCircuitCourse(circuitCourseFixture)).toEqual(circuitCourseFixture);

    const broken = structuredClone(circuitCourseFixture);
    broken.stages[1].connectionIds[0] = 'missing-rule';
    expect(parseCircuitCourse(broken)).toBeNull();
  });

  it('rejects duplicate physical endpoints', () => {
    const broken = structuredClone(circuitCourseFixture);
    broken.connections[1].fromPortId = 'source-positive';
    expect(parseCircuitCourse(broken)).toBeNull();
  });

  it('rejects incomplete group coverage and unknown port types', () => {
    const missingGroupRule = structuredClone(circuitCourseFixture);
    missingGroupRule.groups[0].connectionIds.pop();
    expect(parseCircuitCourse(missingGroupRule)).toBeNull();

    const unknownPortType = structuredClone(circuitCourseFixture) as unknown as {
      components: Array<{ ports: Array<{ type: string }> }>;
    };
    unknownPortType.components[0].ports[0].type = 'can-bus';
    expect(parseCircuitCourse(unknownPortType)).toBeNull();
  });

  it('rejects topology or simulation views that omit a connection endpoint component', () => {
    const missingStageComponent = structuredClone(circuitCourseFixture);
    missingStageComponent.stages[1].componentIds = ['source', 'spare'];
    expect(parseCircuitCourse(missingStageComponent)).toBeNull();

    const missingGroupComponent = structuredClone(circuitCourseFixture);
    missingGroupComponent.groups[0].componentIds = ['source', 'spare'];
    expect(parseCircuitCourse(missingGroupComponent)).toBeNull();
  });
});

describe('circuit progress', () => {
  it('unlocks stages in order and combines checks with connections', () => {
    expect(getUnlockedStageIndex(circuitCourseFixture, empty, empty)).toBe(0);
    expect(getUnlockedStageIndex(circuitCourseFixture, empty, new Set(['battery-isolated']))).toBe(1);
    expect(
      getUnlockedStageIndex(
        circuitCourseFixture,
        new Set(['positive-rule', 'ground-rule']),
        new Set(['battery-isolated'])
      )
    ).toBe(2);
    expect(getCircuitProgress(circuitCourseFixture, new Set(['positive-rule']), new Set(['battery-isolated']))).toBe(40);
  });
});

describe('validateConnectionAttempt', () => {
  it('accepts the exact stage rule', () => {
    const result = attempt('source-positive', 'load-positive');
    expect(result).toMatchObject({ status: 'correct', rule: { id: 'positive-rule' } });
  });

  it('explains polarity, type, and mapping errors', () => {
    expect(attempt('source-positive', 'load-ground')).toMatchObject({ status: 'invalid', reason: 'polarity' });
    expect(attempt('source-positive', 'spare-pwm')).toMatchObject({ status: 'invalid', reason: 'incompatible-type' });
    expect(attempt('source-positive', 'spare-positive')).toMatchObject({ status: 'invalid', reason: 'wrong-mapping' });
  });

  it('rejects occupied and cross-stage ports', () => {
    expect(attempt('source-positive', 'spare-positive', 'wiring', new Set(['positive-rule']))).toMatchObject({
      status: 'invalid',
      reason: 'occupied',
    });
    expect(attempt('battery-positive', 'bus-positive')).toMatchObject({
      status: 'invalid',
      reason: 'cross-stage',
    });
  });

  it('gates the final battery connection on inspection', () => {
    expect(attempt('battery-positive', 'bus-positive', 'final', empty, empty)).toMatchObject({
      status: 'invalid',
      reason: 'locked',
    });
    expect(
      attempt('battery-positive', 'bus-positive', 'final', empty, new Set(['polarity-checked']))
    ).toMatchObject({ status: 'correct', rule: { id: 'battery-rule' } });
  });
});
