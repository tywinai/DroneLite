import type { PoolClient } from 'pg';
import { database } from '../../config/database.js';
import type { UserStatus } from '../../repositories/userRepository.js';
import type { ClassStatus, ManagedStudent, TeacherClass } from './types.js';

interface ClassRow {
  id: string;
  name: string;
  teacher_id: string;
  status: ClassStatus;
  active_student_count: string;
  total_student_count: string;
  created_at: Date;
  updated_at: Date;
}

interface StudentRow {
  id: string;
  name: string;
  email: string;
  student_number: string | null;
  class_id: string;
  class_name: string;
  status: UserStatus;
  password_reset_required: boolean;
  deactivated_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

function mapClass(row: ClassRow): TeacherClass {
  return {
    id: row.id,
    name: row.name,
    teacherId: row.teacher_id,
    status: row.status,
    activeStudentCount: Number(row.active_student_count),
    totalStudentCount: Number(row.total_student_count),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapStudent(row: StudentRow): ManagedStudent {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    studentNumber: row.student_number,
    classId: row.class_id,
    className: row.class_name,
    status: row.status,
    passwordResetRequired: row.password_reset_required,
    deactivatedAt: row.deactivated_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const classSelect = `
  SELECT c.id, c.name, c.teacher_id, c.status, c.created_at, c.updated_at,
    COUNT(u.id) FILTER (WHERE u.status = 'active')::text AS active_student_count,
    COUNT(u.id)::text AS total_student_count
  FROM classes c
  LEFT JOIN users u ON u.class_id = c.id AND u.role = 'student'
`;

const studentSelect = `
  SELECT u.id, u.name, u.email, u.student_number, u.class_id, c.name AS class_name,
    u.status, u.password_reset_required, u.deactivated_at, u.created_at, u.updated_at
  FROM users u
  JOIN classes c ON c.id = u.class_id
`;

export const classRepository = {
  async listByTeacher(teacherId: string): Promise<TeacherClass[]> {
    const result = await database.getPool().query<ClassRow>(
      `${classSelect}
       WHERE c.teacher_id = $1
       GROUP BY c.id
       ORDER BY (c.status = 'active') DESC, c.updated_at DESC, c.name`,
      [teacherId]
    );
    return result.rows.map(mapClass);
  },

  async findOwned(classId: string, teacherId: string): Promise<TeacherClass | null> {
    const result = await database.getPool().query<ClassRow>(
      `${classSelect}
       WHERE c.id = $1 AND c.teacher_id = $2
       GROUP BY c.id`,
      [classId, teacherId]
    );
    return result.rows[0] ? mapClass(result.rows[0]) : null;
  },

  async create(client: PoolClient, teacherId: string, name: string): Promise<TeacherClass> {
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO classes (name, teacher_id, status)
       VALUES ($1, $2, 'active') RETURNING id`,
      [name, teacherId]
    );
    const result = await client.query<ClassRow>(
      `${classSelect} WHERE c.id = $1 GROUP BY c.id`,
      [inserted.rows[0].id]
    );
    return mapClass(result.rows[0]);
  },

  async update(
    client: PoolClient,
    classId: string,
    name: string,
    status: ClassStatus
  ): Promise<TeacherClass> {
    await client.query(
      `UPDATE classes SET name = $2, status = $3, updated_at = NOW() WHERE id = $1`,
      [classId, name, status]
    );
    const result = await client.query<ClassRow>(
      `${classSelect} WHERE c.id = $1 GROUP BY c.id`,
      [classId]
    );
    return mapClass(result.rows[0]);
  },

  async listStudents(classId: string, teacherId: string): Promise<ManagedStudent[]> {
    const result = await database.getPool().query<StudentRow>(
      `${studentSelect}
       WHERE u.class_id = $1 AND c.teacher_id = $2 AND u.role = 'student'
       ORDER BY (u.status = 'active') DESC, u.name, u.email`,
      [classId, teacherId]
    );
    return result.rows.map(mapStudent);
  },

  async findOwnedStudent(studentId: string, teacherId: string): Promise<ManagedStudent | null> {
    const result = await database.getPool().query<StudentRow>(
      `${studentSelect}
       WHERE u.id = $1 AND c.teacher_id = $2 AND u.role = 'student'`,
      [studentId, teacherId]
    );
    return result.rows[0] ? mapStudent(result.rows[0]) : null;
  },

  async createStudent(
    client: PoolClient,
    input: {
      name: string;
      email: string;
      studentNumber: string | null;
      classId: string;
      passwordHash: string;
    }
  ): Promise<ManagedStudent> {
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO users (
        name, email, password_hash, role, class_id, student_number, status,
        password_reset_required
      ) VALUES ($1, $2, $3, 'student', $4, $5, 'active', TRUE)
      RETURNING id`,
      [input.name, input.email, input.passwordHash, input.classId, input.studentNumber]
    );
    const result = await client.query<StudentRow>(
      `${studentSelect} WHERE u.id = $1`,
      [inserted.rows[0].id]
    );
    return mapStudent(result.rows[0]);
  },

  async updateStudent(
    client: PoolClient,
    studentId: string,
    input: {
      name: string;
      email: string;
      studentNumber: string | null;
      classId: string;
      status: UserStatus;
    }
  ): Promise<ManagedStudent> {
    await client.query(
      `UPDATE users SET
        name = $2,
        email = $3,
        student_number = $4,
        class_id = $5,
        status = $6,
        deactivated_at = CASE WHEN $6 = 'inactive' THEN COALESCE(deactivated_at, NOW()) ELSE NULL END,
        updated_at = NOW()
       WHERE id = $1 AND role = 'student'`,
      [studentId, input.name, input.email, input.studentNumber, input.classId, input.status]
    );
    const result = await client.query<StudentRow>(
      `${studentSelect} WHERE u.id = $1`,
      [studentId]
    );
    return mapStudent(result.rows[0]);
  },

  async setPassword(
    client: PoolClient,
    userId: string,
    passwordHash: string,
    resetRequired: boolean
  ): Promise<void> {
    await client.query(
      `UPDATE users SET password_hash = $2, password_reset_required = $3, updated_at = NOW()
       WHERE id = $1`,
      [userId, passwordHash, resetRequired]
    );
  },

  async appendAudit(
    client: PoolClient,
    input: {
      actorId: string;
      action: string;
      entityType: string;
      entityId: string;
      reason?: string;
      beforeState?: Record<string, unknown>;
      afterState?: Record<string, unknown>;
    }
  ): Promise<void> {
    await client.query(
      `INSERT INTO audit_events (
        actor_id, action, entity_type, entity_id, reason, before_state, after_state
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        input.actorId,
        input.action,
        input.entityType,
        input.entityId,
        input.reason ?? null,
        input.beforeState ? JSON.stringify(input.beforeState) : null,
        input.afterState ? JSON.stringify(input.afterState) : null,
      ]
    );
  },
};
