import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { database } from '../src/config/database.js';

const password = 'password';

async function seed(): Promise<void> {
  await database.initialize();

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const client = await database.getPool().connect();

    try {
      await client.query('BEGIN');

      const teacherResult = await client.query<{ id: string }>(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'teacher')
         ON CONFLICT (email) DO UPDATE
         SET name = EXCLUDED.name,
             password_hash = EXCLUDED.password_hash,
             role = EXCLUDED.role,
             class_id = NULL,
             status = 'active',
             password_reset_required = FALSE,
             deactivated_at = NULL,
             updated_at = NOW()
         RETURNING id`,
        ['李老师', 'teacher@example.com', passwordHash]
      );
      const teacherId = teacherResult.rows[0].id;

      const classResult = await client.query<{ id: string }>(
        `INSERT INTO classes (name, teacher_id, status)
         VALUES ($1, $2, 'active')
         ON CONFLICT (teacher_id, LOWER(name)) WHERE status = 'active' DO UPDATE
         SET name = EXCLUDED.name,
             updated_at = NOW()
         RETURNING id`,
        ['无人机实训一班', teacherId]
      );
      const classId = classResult.rows[0].id;

      await client.query(
        `INSERT INTO users (
           name, email, password_hash, role, class_id, student_number, status,
           password_reset_required, deactivated_at
         )
         VALUES ($1, $2, $3, 'student', $4, $5, 'active', FALSE, NULL)
         ON CONFLICT (email) DO UPDATE
         SET name = EXCLUDED.name,
             password_hash = EXCLUDED.password_hash,
             role = EXCLUDED.role,
             class_id = EXCLUDED.class_id,
             student_number = EXCLUDED.student_number,
             status = 'active',
             password_reset_required = FALSE,
             deactivated_at = NULL,
             updated_at = NOW()`,
        ['张三', 'student@example.com', passwordHash, classId, 'DL2026001']
      );

      await client.query('COMMIT');
      console.log('Seeded teacher@example.com and student@example.com.');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } finally {
    await database.disconnect();
  }
}

seed().catch((error: unknown) => {
  console.error('Seed failed:', error);
  process.exitCode = 1;
});
