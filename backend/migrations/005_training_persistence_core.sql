CREATE TABLE IF NOT EXISTS training_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID,
  student_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  class_id_snapshot UUID REFERENCES classes(id) ON DELETE RESTRICT,
  module_key TEXT NOT NULL,
  mode TEXT NOT NULL,
  attempt_number INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'in_progress',
  course_version TEXT NOT NULL,
  scoring_version TEXT NOT NULL,
  course_snapshot JSONB,
  checkpoint_version INTEGER NOT NULL DEFAULT 0,
  checkpoint JSONB NOT NULL,
  elapsed_seconds INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  automatic_score NUMERIC(5,2),
  passed BOOLEAN,
  score_breakdown JSONB,
  metrics JSONB,
  feedback JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT training_attempts_recipient_fk
    FOREIGN KEY (assignment_id, student_id)
    REFERENCES assignment_recipients(assignment_id, student_id)
    ON DELETE RESTRICT,
  CONSTRAINT training_attempts_module_key_check CHECK (
    module_key IN ('structure', 'circuit', 'assembly', 'fault', 'flight')
  ),
  CONSTRAINT training_attempts_mode_check CHECK (mode IN ('practice', 'exam')),
  CONSTRAINT training_attempts_number_check CHECK (attempt_number > 0),
  CONSTRAINT training_attempts_status_check CHECK (
    status IN ('in_progress', 'submitted', 'abandoned')
  ),
  CONSTRAINT training_attempts_checkpoint_version_check CHECK (checkpoint_version >= 0),
  CONSTRAINT training_attempts_elapsed_check CHECK (elapsed_seconds >= 0),
  CONSTRAINT training_attempts_scope_check CHECK (
    (assignment_id IS NOT NULL AND class_id_snapshot IS NOT NULL AND course_snapshot IS NULL)
    OR (assignment_id IS NULL AND mode = 'practice' AND course_snapshot IS NOT NULL)
  ),
  CONSTRAINT training_attempts_score_check CHECK (
    automatic_score IS NULL OR automatic_score BETWEEN 0 AND 100
  ),
  CONSTRAINT training_attempts_result_state_check CHECK (
    (
      status = 'submitted'
      AND submitted_at IS NOT NULL
      AND automatic_score IS NOT NULL
      AND passed IS NOT NULL
      AND score_breakdown IS NOT NULL
      AND metrics IS NOT NULL
      AND feedback IS NOT NULL
    )
    OR (
      status <> 'submitted'
      AND submitted_at IS NULL
      AND automatic_score IS NULL
      AND passed IS NULL
      AND score_breakdown IS NULL
      AND metrics IS NULL
      AND feedback IS NULL
    )
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS training_attempts_formal_number_key
  ON training_attempts(assignment_id, student_id, attempt_number)
  WHERE assignment_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS training_attempts_practice_number_key
  ON training_attempts(student_id, module_key, attempt_number)
  WHERE assignment_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS training_attempts_formal_in_progress_key
  ON training_attempts(assignment_id, student_id)
  WHERE assignment_id IS NOT NULL AND status = 'in_progress';

CREATE UNIQUE INDEX IF NOT EXISTS training_attempts_practice_in_progress_key
  ON training_attempts(student_id, module_key)
  WHERE assignment_id IS NULL AND status = 'in_progress';

CREATE INDEX IF NOT EXISTS training_attempts_student_updated_idx
  ON training_attempts(student_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS training_attempts_assignment_score_idx
  ON training_attempts(assignment_id, student_id, automatic_score DESC, submitted_at)
  WHERE status = 'submitted';

CREATE TABLE IF NOT EXISTS training_events (
  attempt_id UUID NOT NULL REFERENCES training_attempts(id) ON DELETE RESTRICT,
  sequence INTEGER NOT NULL,
  client_event_id UUID NOT NULL,
  kind TEXT NOT NULL,
  payload JSONB NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (attempt_id, sequence),
  CONSTRAINT training_events_sequence_check CHECK (sequence > 0),
  CONSTRAINT training_events_kind_check CHECK (
    kind IN (
      'started', 'resumed', 'paused', 'stage_completed', 'action', 'error',
      'hint', 'measurement', 'inspection_changed', 'protection_triggered',
      'submitted', 'retried'
    )
  ),
  CONSTRAINT training_events_client_event_key UNIQUE (attempt_id, client_event_id)
);

CREATE INDEX IF NOT EXISTS training_events_attempt_received_idx
  ON training_events(attempt_id, received_at);

CREATE TABLE IF NOT EXISTS training_idempotency_keys (
  student_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  operation TEXT NOT NULL,
  idempotency_key UUID NOT NULL,
  request_hash TEXT NOT NULL,
  attempt_id UUID NOT NULL REFERENCES training_attempts(id) ON DELETE RESTRICT,
  result_version INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (student_id, operation, idempotency_key),
  CONSTRAINT training_idempotency_operation_check CHECK (
    operation IN ('start', 'checkpoint', 'submit')
  ),
  CONSTRAINT training_idempotency_result_version_check CHECK (result_version >= 0),
  CONSTRAINT training_idempotency_hash_check CHECK (char_length(request_hash) = 64)
);

CREATE INDEX IF NOT EXISTS training_idempotency_attempt_idx
  ON training_idempotency_keys(attempt_id, operation);

CREATE TABLE IF NOT EXISTS teacher_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL,
  student_id UUID NOT NULL,
  version INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  automatic_score_snapshot NUMERIC(5,2) NOT NULL,
  previous_final_score NUMERIC(5,2),
  final_score NUMERIC(5,2) NOT NULL,
  reason TEXT,
  comment TEXT,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  supersedes_id UUID REFERENCES teacher_evaluations(id) ON DELETE RESTRICT,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT teacher_evaluations_recipient_fk
    FOREIGN KEY (assignment_id, student_id)
    REFERENCES assignment_recipients(assignment_id, student_id)
    ON DELETE RESTRICT,
  CONSTRAINT teacher_evaluations_version_check CHECK (version > 0),
  CONSTRAINT teacher_evaluations_status_check CHECK (status IN ('draft', 'published')),
  CONSTRAINT teacher_evaluations_automatic_score_check CHECK (
    automatic_score_snapshot BETWEEN 0 AND 100
  ),
  CONSTRAINT teacher_evaluations_previous_score_check CHECK (
    previous_final_score IS NULL OR previous_final_score BETWEEN 0 AND 100
  ),
  CONSTRAINT teacher_evaluations_final_score_check CHECK (final_score BETWEEN 0 AND 100),
  CONSTRAINT teacher_evaluations_reason_check CHECK (
    reason IS NULL OR char_length(BTRIM(reason)) BETWEEN 2 AND 500
  ),
  CONSTRAINT teacher_evaluations_comment_check CHECK (
    comment IS NULL OR char_length(BTRIM(comment)) BETWEEN 1 AND 2000
  ),
  CONSTRAINT teacher_evaluations_content_check CHECK (
    comment IS NOT NULL OR final_score <> automatic_score_snapshot
  ),
  CONSTRAINT teacher_evaluations_adjustment_reason_check CHECK (
    final_score = automatic_score_snapshot OR reason IS NOT NULL
  ),
  CONSTRAINT teacher_evaluations_publish_state_check CHECK (
    (status = 'draft' AND published_at IS NULL)
    OR (status = 'published' AND published_at IS NOT NULL)
  ),
  CONSTRAINT teacher_evaluations_version_key UNIQUE (assignment_id, student_id, version)
);

CREATE UNIQUE INDEX IF NOT EXISTS teacher_evaluations_one_draft_key
  ON teacher_evaluations(assignment_id, student_id)
  WHERE status = 'draft';

CREATE INDEX IF NOT EXISTS teacher_evaluations_published_idx
  ON teacher_evaluations(assignment_id, student_id, published_at DESC)
  WHERE status = 'published';

CREATE OR REPLACE FUNCTION protect_submitted_training_attempt()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status = 'submitted' THEN
    RAISE EXCEPTION 'submitted training attempts are immutable';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER protect_submitted_training_attempt_trigger
  BEFORE UPDATE ON training_attempts
  FOR EACH ROW EXECUTE FUNCTION protect_submitted_training_attempt();

CREATE OR REPLACE FUNCTION protect_published_teacher_evaluation()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status = 'published' THEN
    RAISE EXCEPTION 'published teacher evaluations are immutable';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER protect_published_teacher_evaluation_trigger
  BEFORE UPDATE ON teacher_evaluations
  FOR EACH ROW EXECUTE FUNCTION protect_published_teacher_evaluation();
