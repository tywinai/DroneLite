import { describe, expect, it } from 'vitest';
import { deriveAvailability } from './availability.js';

const opensAt = new Date('2026-07-26T08:00:00.000Z');
const dueAt = new Date('2026-07-26T10:00:00.000Z');

describe('deriveAvailability', () => {
  it('gives stored draft and closed states priority', () => {
    expect(deriveAvailability('draft', opensAt, dueAt, new Date('2026-07-27T00:00:00Z'))).toBe(
      'draft'
    );
    expect(
      deriveAvailability('closed', opensAt, dueAt, new Date('2026-07-26T09:00:00Z'))
    ).toBe('closed');
  });

  it('uses the server deadline boundary where now equal to dueAt is overdue', () => {
    expect(
      deriveAvailability('published', opensAt, dueAt, new Date('2026-07-26T07:59:59Z'))
    ).toBe('scheduled');
    expect(deriveAvailability('published', opensAt, dueAt, opensAt)).toBe('open');
    expect(deriveAvailability('published', opensAt, dueAt, dueAt)).toBe('overdue');
  });
});
