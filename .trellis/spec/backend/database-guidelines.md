# Database Guidelines

## Overview

Use `pg` directly through `database.getPool()`. PostgreSQL is the only
runtime dependency for this MVP; Redis is not initialized.

## Query Patterns

- Use parameterized SQL with positional placeholders, for example
  `WHERE email = $1`.
- Map database rows to application objects in repository modules.
- Use a checked-out client and explicit `BEGIN`/`COMMIT`/`ROLLBACK` for
  multi-statement writes such as seed data.
- Teacher class/student management writes append an allowlisted audit event
  before `COMMIT`. CSV import deliberately uses one transaction per legal row
  so a duplicate row does not roll back other valid students.

## Migrations

Migration files are ordered SQL files under `backend/migrations/`. Run them
with `npm run migrate`; applied filenames are recorded in
`schema_migrations`. The runner holds a PostgreSQL advisory lock before
initialization so concurrent local commands cannot race to create migration
metadata.

## Naming Conventions

Use plural snake_case table names, snake_case database columns, UUID primary
keys, and `created_at`/`updated_at` timestamps. Foreign-key columns use the
`<entity>_id` form. A teacher can own multiple classes; do not add a unique
constraint to `classes.teacher_id`.

Active class names are unique by `(teacher_id, LOWER(name))`; archived names
may coexist until a restore makes one active. Non-null student numbers are
globally unique. Teacher resource queries always include the teacher ID from
the verified JWT and return no row for another teacher's resource.

`audit_events.before_state` and `after_state` use explicit projections. Never
store password plaintext/hash, JWTs, complete CSV input, or arbitrary request
bodies in audit JSON.

Published single-module assignments store immutable versioned course JSON in
`assignments.course_snapshot`; ordinary list/detail queries must not select that
column. Recipient history is keyed by `(assignment_id, student_id)` and must not
be reconstructed only from the student's current `class_id`. See
[`assignment-contract.md`](./assignment-contract.md).

## Common Mistakes

- Do not concatenate values into SQL.
- Do not add course catalog data to the database unless a task explicitly
  changes that boundary.
- Do not start the HTTP server before `database.initialize()` succeeds.
- When a uniqueness constraint becomes an expression/partial index, update
  seed `ON CONFLICT` inference to the same expression and predicate;
  `ON CONFLICT (name)` is invalid after `classes_name_key` is removed.
