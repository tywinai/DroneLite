import { database } from '../config/database.js';
import type { UserRole } from '../middleware/auth.js';

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  class_id: string | null;
  student_number: string | null;
  status: UserStatus;
  password_reset_required: boolean;
  deactivated_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export type UserStatus = 'active' | 'inactive';

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  classId: string | null;
  studentNumber: string | null;
  status: UserStatus;
  passwordResetRequired: boolean;
  deactivatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  classId: string | null;
  studentNumber: string | null;
  status: UserStatus;
  passwordResetRequired: boolean;
}

function mapUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    classId: row.class_id,
    studentNumber: row.student_number ?? null,
    status: row.status ?? 'active',
    passwordResetRequired: row.password_reset_required ?? false,
    deactivatedAt: row.deactivated_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    classId: user.classId,
    studentNumber: user.studentNumber,
    status: user.status,
    passwordResetRequired: user.passwordResetRequired,
  };
}

const userColumns = `id, name, email, password_hash, role, class_id, student_number,
  status, password_reset_required, deactivated_at, created_at, updated_at`;

export const userRepository = {
  async findById(id: string): Promise<User | null> {
    const result = await database.getPool().query<UserRow>(
      `SELECT ${userColumns}
       FROM users
       WHERE id = $1`,
      [id]
    );

    return result.rows[0] ? mapUser(result.rows[0]) : null;
  },

  async findByEmail(email: string): Promise<User | null> {
    const result = await database.getPool().query<UserRow>(
      `SELECT ${userColumns}
       FROM users
       WHERE email = $1`,
      [email]
    );

    return result.rows[0] ? mapUser(result.rows[0]) : null;
  },
};
