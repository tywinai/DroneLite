import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const migrationUrl = new URL(
  '../../../migrations/005_training_persistence_core.sql',
  import.meta.url
);

describe('training persistence migration', () => {
  it('declares additive tables, scope keys and immutable result guards', async () => {
    const sql = await readFile(migrationUrl, 'utf8');

    expect(sql).toContain('CREATE TABLE IF NOT EXISTS training_attempts');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS training_events');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS training_idempotency_keys');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS teacher_evaluations');
    expect(sql).toContain('training_attempts_formal_number_key');
    expect(sql).toContain('training_attempts_practice_number_key');
    expect(sql).toContain('training_events_client_event_key');
    expect(sql).toContain('teacher_evaluations_one_draft_key');
    expect(sql).toContain('training_attempts_result_state_check');
    expect(sql).toContain('protect_submitted_training_attempt_trigger');
    expect(sql).toContain('protect_published_teacher_evaluation_trigger');
    expect(sql).not.toMatch(/DROP\s+(TABLE|COLUMN)/i);
  });
});
