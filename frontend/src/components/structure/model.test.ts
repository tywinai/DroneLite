import { describe, expect, it } from 'vitest';
import { structureCourse } from '../../../../backend/src/content/structureCourse';
import { buildTrainingResult, calculateAssessment, checkTask, parseStructureCourse } from './model';

describe('structure course model', () => {
  it('parses the standardized cross-layer course contract', () => {
    const course = parseStructureCourse(structureCourse);
    expect(course).not.toBeNull();
    expect(course?.stages).toHaveLength(6);
    expect(course?.systems).toHaveLength(7);
    expect(course?.components.length).toBeGreaterThanOrEqual(12);
    expect(course?.assessment.length).toBeGreaterThanOrEqual(6);
  });

  it('rejects broken references instead of using static fallback content', () => {
    const broken = { ...structureCourse, components: structureCourse.components.map((item, index) => index === 0 ? { ...item, systemId: 'missing-system' } : item) };
    expect(parseStructureCourse(broken)).toBeNull();
  });

  it('rejects unknown scene primitives at the API boundary', () => {
    const broken = {
      ...structureCourse,
      components: structureCourse.components.map((item, index) => index === 0
        ? { ...item, scene: { ...item.scene, primitive: 'arbitrary-jsx-renderer' } }
        : item),
    };
    expect(parseStructureCourse(broken)).toBeNull();
  });

  it('checks scenarios and calculates the 80 percent mastery line', () => {
    const course = parseStructureCourse(structureCourse)!;
    expect(checkTask(course.scenarios[0], course.scenarios[0].correctOptionId).correct).toBe(true);
    const answers = Object.fromEntries(course.assessment.map((question, index) => [question.id, index === 0 ? 'wrong' : question.correctOptionId]));
    const result = calculateAssessment(course.assessment, answers, course.profile.passScore);
    expect(result.score).toBe(88);
    expect(result.passed).toBe(true);
    expect(buildTrainingResult(course, ['intro'], ['scenario-flight-controller'], result)).toMatchObject({ courseVersion: course.version, completedStageIds: ['intro'] });
  });
});
