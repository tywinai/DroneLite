CREATE TABLE IF NOT EXISTS assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  class_id UUID NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  module_key TEXT NOT NULL,
  mode TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  pass_score SMALLINT NOT NULL DEFAULT 80,
  max_attempts INTEGER,
  opens_at TIMESTAMPTZ NOT NULL,
  due_at TIMESTAMPTZ NOT NULL,
  course_version TEXT,
  scoring_version TEXT,
  course_snapshot JSONB,
  published_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT assignments_title_check CHECK (char_length(BTRIM(title)) BETWEEN 2 AND 120),
  CONSTRAINT assignments_module_key_check CHECK (
    module_key IN ('structure', 'circuit', 'assembly', 'fault', 'flight')
  ),
  CONSTRAINT assignments_mode_check CHECK (mode IN ('practice', 'exam')),
  CONSTRAINT assignments_status_check CHECK (status IN ('draft', 'published', 'closed')),
  CONSTRAINT assignments_pass_score_check CHECK (pass_score BETWEEN 0 AND 100),
  CONSTRAINT assignments_attempt_policy_check CHECK (
    (mode = 'practice' AND max_attempts IS NULL)
    OR (mode = 'exam' AND max_attempts > 0)
  ),
  CONSTRAINT assignments_time_window_check CHECK (due_at > opens_at),
  CONSTRAINT assignments_snapshot_state_check CHECK (
    (
      status = 'draft'
      AND course_version IS NULL
      AND scoring_version IS NULL
      AND course_snapshot IS NULL
      AND published_at IS NULL
    )
    OR (
      status IN ('published', 'closed')
      AND course_version IS NOT NULL
      AND scoring_version IS NOT NULL
      AND course_snapshot IS NOT NULL
      AND published_at IS NOT NULL
    )
  ),
  CONSTRAINT assignments_closed_state_check CHECK (
    (status = 'closed' AND closed_at IS NOT NULL)
    OR (status <> 'closed' AND closed_at IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS assignment_recipients (
  assignment_id UUID NOT NULL REFERENCES assignments(id) ON DELETE RESTRICT,
  student_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  class_id_snapshot UUID NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
  due_at_override TIMESTAMPTZ,
  extra_attempts INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (assignment_id, student_id),
  CONSTRAINT assignment_recipients_extra_attempts_check CHECK (extra_attempts >= 0)
);

CREATE INDEX IF NOT EXISTS assignments_teacher_status_updated_idx
  ON assignments(teacher_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS assignments_class_status_due_idx
  ON assignments(class_id, status, due_at);

CREATE INDEX IF NOT EXISTS assignments_published_due_idx
  ON assignments(due_at)
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS assignment_recipients_student_assignment_idx
  ON assignment_recipients(student_id, assignment_id);
