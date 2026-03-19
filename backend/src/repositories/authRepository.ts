import { database } from '@/config/database.js';
import { NotFoundError } from '@/types/errors.js';

export interface User {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: string;
  class_id?: string;
  student_number?: string;
  created_at: Date;
  updated_at: Date;
}

export const userRepository = {
  async findById(id: string): Promise<User | null> {
    const pool = database.getPool();
    const result = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
    return result.rows[0] || null;
  },

  async findByEmail(email: string): Promise<User | null> {
    const pool = database.getPool();
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    return result.rows[0] || null;
  },

  async create(data: {
    name: string;
    email: string;
    passwordHash: string;
    role: string;
    classId?: string;
  }): Promise<User> {
    const pool = database.getPool();
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, class_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [data.name, data.email, data.passwordHash, data.role, data.classId]
    );
    return result.rows[0];
  },

  async update(id: string, data: Partial<{ name: string; email: string }>): Promise<User> {
    const pool = database.getPool();
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.name) {
      updates.push(`name = $${paramIndex}`);
      values.push(data.name);
      paramIndex++;
    }

    if (data.email) {
      updates.push(`email = $${paramIndex}`);
      values.push(data.email);
      paramIndex++;
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);

    values.push(id);

    const query = `
      UPDATE users
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await pool.query(query, values);
    const user = result.rows[0];

    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    return user;
  },

  async findAll(): Promise<User[]> {
    const pool = database.getPool();
    const result = await pool.query('SELECT * FROM users ORDER BY created_at DESC');
    return result.rows;
  },

  async getStudentsByClass(teacherId: string): Promise<User[]> {
    const pool = database.getPool();
    const result = await pool.query(
      `SELECT u.* FROM users u
       JOIN classes c ON u.class_id = c.id
       WHERE c.teacher_id = $1 AND u.role = 'student'
       ORDER BY u.name`,
      [teacherId]
    );
    return result.rows;
  },
};
