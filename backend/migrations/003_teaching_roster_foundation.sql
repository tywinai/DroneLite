ALTER TABLE users
  ADD COLUMN IF NOT EXISTS student_number TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS password_reset_required BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_status_check'
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT users_status_check CHECK (status IN ('active', 'inactive'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS users_student_number_key
  ON users(student_number)
  WHERE student_number IS NOT NULL;

ALTER TABLE classes
  DROP CONSTRAINT IF EXISTS classes_name_key;

ALTER TABLE classes
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'classes_status_check'
  ) THEN
    ALTER TABLE classes
      ADD CONSTRAINT classes_status_check CHECK (status IN ('active', 'archived'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS classes_teacher_active_name_key
  ON classes(teacher_id, LOWER(name))
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  reason TEXT,
  before_state JSONB,
  after_state JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS audit_events_actor_created_idx
  ON audit_events(actor_id, created_at DESC);

CREATE INDEX IF NOT EXISTS audit_events_entity_created_idx
  ON audit_events(entity_type, entity_id, created_at DESC);
