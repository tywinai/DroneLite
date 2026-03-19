import { database } from '@/config/database.js';
import { NotFoundError } from '@/types/errors.js';

export interface Experiment {
  id: string;
  class_id?: string;
  title: string;
  description?: string;
  module_type: string;
  difficulty: string;
  allowed_attempts: number;
  time_limit?: number;
  scoring_rules: any;
  initial_state: any;
  created_by: string;
  is_published: boolean;
  created_at: Date;
  updated_at: Date;
}

export const experimentRepository = {
  async findById(id: string): Promise<Experiment | null> {
    const pool = database.getPool();
    const result = await pool.query('SELECT * FROM experiments WHERE id = $1', [id]);
    return result.rows[0] || null;
  },

  async findAll(
    classId?: string,
    moduleType?: string
  ): Promise<Experiment[]> {
    const pool = database.getPool();
    let query = 'SELECT * FROM experiments WHERE 1=1';
    const params: string[] = [];
    let paramIndex = 1;

    if (classId) {
      query += ` AND class_id = $${paramIndex}`;
      params.push(classId);
      paramIndex++;
    }

    if (moduleType) {
      query += ` AND module_type = $${paramIndex}`;
      params.push(moduleType);
      paramIndex++;
    }

    query += ' ORDER BY created_at DESC';

    const result = await pool.query(query, params);
    return result.rows;
  },

  async findForUser(userId: string): Promise<Experiment[]> {
    const pool = database.getPool();
    const result = await pool.query(
      `SELECT e.* FROM experiments e
       WHERE e.is_published = true
         AND (e.class_id IS NULL
           OR e.class_id = (SELECT class_id FROM users WHERE id = $1))
       ORDER BY e.created_at DESC`,
      [userId]
    );
    return result.rows;
  },

  async create(data: Omit<Experiment, 'id' | 'created_at' | 'updated_at'>): Promise<Experiment> {
    const pool = database.getPool();
    const result = await pool.query(
      `INSERT INTO experiments
       (class_id, title, description, module_type, difficulty, scoring_rules, initial_state, created_by, is_published, allowed_attempts)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        data.class_id,
        data.title,
        data.description,
        data.module_type,
        data.difficulty,
        JSON.stringify(data.scoring_rules),
        JSON.stringify(data.initial_state),
        data.created_by,
        data.is_published,
        data.allowed_attempts || 3,
      ]
    );
    return result.rows[0];
  },

  async update(
    id: string,
    data: Partial<
      Omit<Experiment, 'id' | 'created_at' | 'updated_at' | 'created_by'>
    >
  ): Promise<Experiment> {
    const pool = database.getPool();
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.title) {
      updates.push(`title = $${paramIndex}`);
      values.push(data.title);
      paramIndex++;
    }

    if (data.description !== undefined) {
      updates.push(`description = $${paramIndex}`);
      values.push(data.description);
      paramIndex++;
    }

    if (data.module_type) {
      updates.push(`module_type = $${paramIndex}`);
      values.push(data.module_type);
      paramIndex++;
    }

    if (data.difficulty) {
      updates.push(`difficulty = $${paramIndex}`);
      values.push(data.difficulty);
      paramIndex++;
    }

    if (data.scoring_rules) {
      updates.push(`scoring_rules = $${paramIndex}`);
      values.push(JSON.stringify(data.scoring_rules));
      paramIndex++;
    }

    if (data.initial_state !== undefined) {
      updates.push(`initial_state = $${paramIndex}`);
      values.push(JSON.stringify(data.initial_state));
      paramIndex++;
    }

    if (data.is_published !== undefined) {
      updates.push(`is_published = $${paramIndex}`);
      values.push(data.is_published);
      paramIndex++;
    }

    if (data.allowed_attempts !== undefined) {
      updates.push(`allowed_attempts = $${paramIndex}`);
      values.push(data.allowed_attempts);
      paramIndex++;
    }

    if (data.time_limit !== undefined) {
      updates.push(`time_limit = $${paramIndex}`);
      values.push(data.time_limit);
      paramIndex++;
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const query = `
      UPDATE experiments
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await pool.query(query, values);
    const experiment = result.rows[0];

    if (!experiment) {
      throw new NotFoundError('实验不存在');
    }

    return experiment;
  },

  async delete(id: string): Promise<void> {
    const pool = database.getPool();
    await pool.query('DELETE FROM experiments WHERE id = $1', [id]);
  },
};
