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
             updated_at = NOW()
         RETURNING id`,
        ['李老师', 'teacher@example.com', passwordHash]
      );
      const teacherId = teacherResult.rows[0].id;

      const classResult = await client.query<{ id: string }>(
        `INSERT INTO classes (name, teacher_id)
         VALUES ($1, $2)
         ON CONFLICT (name) DO UPDATE
         SET teacher_id = EXCLUDED.teacher_id,
             updated_at = NOW()
         RETURNING id`,
        ['无人机实训一班', teacherId]
      );
      const classId = classResult.rows[0].id;

      await client.query(
        `INSERT INTO users (name, email, password_hash, role, class_id)
         VALUES ($1, $2, $3, 'student', $4)
         ON CONFLICT (email) DO UPDATE
         SET name = EXCLUDED.name,
             password_hash = EXCLUDED.password_hash,
             role = EXCLUDED.role,
             class_id = EXCLUDED.class_id,
             updated_at = NOW()`,
        ['张三', 'student@example.com', passwordHash, classId]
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
