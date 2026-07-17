import { describe, expect, it } from 'vitest';
import { parseFaultCourse } from './model';
import { applyRemedy, createWorld, isVerified } from './simulation';
// Backend course is TS-only; duplicate minimal loader via dynamic import of built shape is unavailable.
// Instead, re-parse a JSON snapshot produced from known catalog structure by requiring the transpiled path is not possible.
// We embed a lightweight runner that imports backend source through vite alias is also unavailable.
// Practical approach: import course data from a shared fixture file generated below.

import { faultCourseFixture } from './faultCourse.fixture';

describe('fault course multi-domain verify', () => {
  const course = parseFaultCourse(faultCourseFixture);
  it('parses full course with 10 scenarios across five domains', () => {
    expect(course).not.toBeNull();
    expect(course!.scenarios).toHaveLength(10);
    const domains = new Set(course!.scenarios.map((item) => item.domain));
    expect([...domains].sort()).toEqual(['assembly', 'comms', 'power', 'propulsion', 'sensor']);
  });

  it('verifies every scenario after applying correct remedies', () => {
    expect(course).not.toBeNull();
    for (const scenario of course!.scenarios) {
      let world = createWorld(course!, scenario.id);
      expect(isVerified(world, course!, scenario)).toBe(false);
      for (const remedyId of scenario.correctRemedyIds) {
        world = applyRemedy(world, course!, remedyId);
      }
      expect(isVerified(world, course!, scenario), scenario.id).toBe(true);
    }
  });
});
