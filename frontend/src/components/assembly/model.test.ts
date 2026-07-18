import { describe, expect, it } from 'vitest';
import {
  defaultAssemblyCourse,
  getAssemblyRenderItems,
  getNextPendingSlotId,
  isStepTargetComplete,
  resolveAssemblyCourse,
  stepSlotGroups,
} from './model';

describe('assembly course model', () => {
  it('keeps the eight-step course while exposing motor and ESC station slots in M1-M4 order', () => {
    expect(defaultAssemblyCourse.steps).toHaveLength(8);
    expect(stepSlotGroups.motors).toEqual([
      'motors-front-right',
      'motors-rear-left',
      'motors-front-left',
      'motors-rear-right',
    ]);
    expect(getNextPendingSlotId('motors', [])).toBe('motors-front-right');
  });

  it('normalizes the legacy catalog without losing the new steps or display fields', () => {
    const result = resolveAssemblyCourse({
      parts: [
        { id: 'frame', name: '旧机架', icon: 'A1' },
        { id: 'motor-set', name: '旧电机组', icon: 'B2' },
      ],
      steps: [
        { id: 'frame', title: '旧机架步骤', slot: '机架' },
        { id: 'motor-set', title: '旧电机步骤', instruction: '逐个装电机', slot: '动力' },
      ],
    });

    expect(result.source).toBe('compatible');
    expect(result.course.parts).toHaveLength(8);
    expect(result.course.steps).toHaveLength(8);
    expect(result.course.parts.find((part) => part.id === 'frame-kit')?.name).toBe('旧机架');
    expect(result.course.steps.find((step) => step.id === 'motors')?.title).toBe('旧电机步骤');
    expect(result.course.steps.find((step) => step.id === 'motors')?.inspection).toContain('M1');
  });

  it('renders completed motor targets as individual installed items', () => {
    const renderState = getAssemblyRenderItems(
      {},
      {
        motors: ['motors-front-right', 'motors-rear-left'],
      }
    );

    expect(renderState.installed.map((item) => item.id)).toEqual([
      'motors:motors-front-right',
      'motors:motors-rear-left',
    ]);
    expect(renderState.pending.filter((item) => item.scene.stepId === 'motors')).toHaveLength(2);
    expect(isStepTargetComplete('motors', stepSlotGroups.motors)).toBe(true);
  });
});
