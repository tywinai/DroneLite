import type { PoolClient } from 'pg';
import { database } from '../../config/database.js';
import type {
  AssignmentListQuery,
  CreateAssignmentInput,
} from './schemas.js';
import type {
  AssignmentRecipientRecord,
  AssignmentRecord,
  AssignmentStatus,
  EligibleAssignmentStudent,
  StudentAssignmentRecord,
  TrainingModuleKey,
} from './types.js';

interface AssignmentRow {
  id: string;
  teacher_id: string;
  class_id: string;
  class_name: string;
  class_status: 'active' | 'archived';
  title: string;
  module_key: TrainingModuleKey;
  mode: 'practice' | 'exam';
  status: AssignmentStatus;
  pass_score: number;
  max_attempts: number | null;
  opens_at: Date;
  due_at: Date;
  course_version: string | null;
  scoring_version: string | null;
  published_at: Date | null;
  closed_at: Date | null;
  recipient_count: string;
  created_at: Date;
  updated_at: Date;
}

interface RecipientRow {
  student_id: string;
  name: string;
  email: string;
  student_number: string | null;
  current_class_id: string | null;
  status: 'active' | 'inactive';
  class_id_snapshot: string;
  due_at_override: Date | null;
  extra_attempts: number;
  created_at: Date;
  updated_at: Date;
}

interface EligibleStudentRow {
  student_id: string;
  name: string;
  email: string;
  student_number: string | null;
}

interface StudentAssignmentRow {
  id: string;
  title: string;
  class_id: string;
  class_name: string;
  module_key: TrainingModuleKey;
  mode: 'practice' | 'exam';
  status: 'published' | 'closed';
  pass_score: number;
  max_attempts: number | null;
  opens_at: Date;
  due_at: Date;
  due_at_override: Date | null;
  extra_attempts: number;
  course_version: string;
  scoring_version: string;
  published_at: Date;
  closed_at: Date | null;
  updated_at: Date;
}

function mapAssignment(row: AssignmentRow): AssignmentRecord {
  return {
    id: row.id,
    teacherId: row.teacher_id,
    classId: row.class_id,
    className: row.class_name,
    classStatus: row.class_status,
    title: row.title,
    moduleKey: row.module_key,
    mode: row.mode,
    status: row.status,
    passScore: row.pass_score,
    maxAttempts: row.max_attempts,
    opensAt: row.opens_at,
    dueAt: row.due_at,
    courseVersion: row.course_version,
    scoringVersion: row.scoring_version,
    publishedAt: row.published_at,
    closedAt: row.closed_at,
    recipientCount: Number(row.recipient_count),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRecipient(row: RecipientRow): AssignmentRecipientRecord {
  return {
    studentId: row.student_id,
    name: row.name,
    email: row.email,
    studentNumber: row.student_number,
    currentClassId: row.current_class_id,
    status: row.status,
    classIdSnapshot: row.class_id_snapshot,
    dueAtOverride: row.due_at_override,
    extraAttempts: row.extra_attempts,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapEligibleStudent(row: EligibleStudentRow): EligibleAssignmentStudent {
  return {
    studentId: row.student_id,
    name: row.name,
    email: row.email,
    studentNumber: row.student_number,
  };
}

function mapStudentAssignment(row: StudentAssignmentRow): StudentAssignmentRecord {
  return {
    id: row.id,
    title: row.title,
    classId: row.class_id,
    className: row.class_name,
    moduleKey: row.module_key,
    mode: row.mode,
    status: row.status,
    passScore: row.pass_score,
    maxAttempts: row.max_attempts,
    opensAt: row.opens_at,
    dueAt: row.due_at,
    dueAtOverride: row.due_at_override,
    extraAttempts: row.extra_attempts,
    courseVersion: row.course_version,
    scoringVersion: row.scoring_version,
    publishedAt: row.published_at,
    closedAt: row.closed_at,
    updatedAt: row.updated_at,
  };
}

const assignmentSelect = `
  SELECT a.id, a.teacher_id, a.class_id, c.name AS class_name, c.status AS class_status,
    a.title, a.module_key, a.mode, a.status, a.pass_score, a.max_attempts,
    a.opens_at, a.due_at, a.course_version, a.scoring_version, a.published_at,
    a.closed_at, a.created_at, a.updated_at,
    (SELECT COUNT(*)::text FROM assignment_recipients ar WHERE ar.assignment_id = a.id)
      AS recipient_count
  FROM assignments a
  JOIN classes c ON c.id = a.class_id
`;

const studentAssignmentSelect = `
  SELECT a.id, a.title, a.class_id, c.name AS class_name, a.module_key, a.mode,
    a.status, a.pass_score, a.max_attempts, a.opens_at, a.due_at,
    ar.due_at_override, ar.extra_attempts, a.course_version, a.scoring_version,
    a.published_at, a.closed_at, GREATEST(a.updated_at, ar.updated_at) AS updated_at
  FROM assignment_recipients ar
  JOIN assignments a ON a.id = ar.assignment_id
  JOIN classes c ON c.id = a.class_id
`;

async function findWithClient(
  client: PoolClient,
  assignmentId: string,
  teacherId: string
): Promise<AssignmentRecord | null> {
  const result = await client.query<AssignmentRow>(
    `${assignmentSelect} WHERE a.id = $1 AND a.teacher_id = $2`,
    [assignmentId, teacherId]
  );
  return result.rows[0] ? mapAssignment(result.rows[0]) : null;
}

export const assignmentRepository = {
  async listTeacher(
    teacherId: string,
    filters: AssignmentListQuery
  ): Promise<AssignmentRecord[]> {
    const conditions = ['a.teacher_id = $1'];
    const values: Array<string> = [teacherId];
    if (filters.status) {
      values.push(filters.status);
      conditions.push(`a.status = $${values.length}`);
    }
    if (filters.moduleKey) {
      values.push(filters.moduleKey);
      conditions.push(`a.module_key = $${values.length}`);
    }
    if (filters.classId) {
      values.push(filters.classId);
      conditions.push(`a.class_id = $${values.length}`);
    }

    const result = await database.getPool().query<AssignmentRow>(
      `${assignmentSelect}
       WHERE ${conditions.join(' AND ')}
       ORDER BY (a.status = 'draft') DESC, a.updated_at DESC, a.created_at DESC`,
      values
    );
    return result.rows.map(mapAssignment);
  },

  async findTeacher(assignmentId: string, teacherId: string): Promise<AssignmentRecord | null> {
    const result = await database.getPool().query<AssignmentRow>(
      `${assignmentSelect} WHERE a.id = $1 AND a.teacher_id = $2`,
      [assignmentId, teacherId]
    );
    return result.rows[0] ? mapAssignment(result.rows[0]) : null;
  },

  findTeacherWithClient: findWithClient,

  async findTeacherForUpdate(
    client: PoolClient,
    assignmentId: string,
    teacherId: string
  ): Promise<AssignmentRecord | null> {
    const result = await client.query<AssignmentRow>(
      `${assignmentSelect}
       WHERE a.id = $1 AND a.teacher_id = $2
       FOR UPDATE OF a`,
      [assignmentId, teacherId]
    );
    return result.rows[0] ? mapAssignment(result.rows[0]) : null;
  },

  async findOwnedClassForShare(
    client: PoolClient,
    classId: string,
    teacherId: string
  ): Promise<{ id: string; name: string; status: 'active' | 'archived' } | null> {
    const result = await client.query<{
      id: string;
      name: string;
      status: 'active' | 'archived';
    }>(
      `SELECT id, name, status FROM classes
       WHERE id = $1 AND teacher_id = $2
       FOR SHARE`,
      [classId, teacherId]
    );
    return result.rows[0] ?? null;
  },

  async createDraft(
    client: PoolClient,
    teacherId: string,
    input: CreateAssignmentInput
  ): Promise<AssignmentRecord> {
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO assignments (
        teacher_id, class_id, title, module_key, mode, pass_score, max_attempts,
        opens_at, due_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [
        teacherId,
        input.classId,
        input.title,
        input.moduleKey,
        input.mode,
        input.passScore,
        input.maxAttempts,
        input.opensAt,
        input.dueAt,
      ]
    );
    return (await findWithClient(client, inserted.rows[0].id, teacherId))!;
  },

  async updateDraft(
    client: PoolClient,
    assignmentId: string,
    teacherId: string,
    input: CreateAssignmentInput
  ): Promise<AssignmentRecord> {
    await client.query(
      `UPDATE assignments SET
        class_id = $3, title = $4, module_key = $5, mode = $6, pass_score = $7,
        max_attempts = $8, opens_at = $9, due_at = $10, updated_at = NOW()
       WHERE id = $1 AND teacher_id = $2`,
      [
        assignmentId,
        teacherId,
        input.classId,
        input.title,
        input.moduleKey,
        input.mode,
        input.passScore,
        input.maxAttempts,
        input.opensAt,
        input.dueAt,
      ]
    );
    return (await findWithClient(client, assignmentId, teacherId))!;
  },

  async publish(
    client: PoolClient,
    assignmentId: string,
    courseVersion: string,
    scoringVersion: string,
    snapshot: Record<string, unknown>
  ): Promise<void> {
    await client.query(
      `UPDATE assignments SET
        status = 'published', course_version = $2, scoring_version = $3,
        course_snapshot = $4::jsonb, published_at = NOW(), updated_at = NOW()
       WHERE id = $1`,
      [assignmentId, courseVersion, scoringVersion, JSON.stringify(snapshot)]
    );
  },

  async insertCurrentRecipients(
    client: PoolClient,
    assignmentId: string,
    classId: string
  ): Promise<number> {
    const result = await client.query(
      `INSERT INTO assignment_recipients (assignment_id, student_id, class_id_snapshot)
       SELECT $1, u.id, $2
       FROM users u
       WHERE u.class_id = $2 AND u.role = 'student' AND u.status = 'active'
       ON CONFLICT (assignment_id, student_id) DO NOTHING`,
      [assignmentId, classId]
    );
    return result.rowCount ?? 0;
  },

  async setClosed(client: PoolClient, assignmentId: string, closed: boolean): Promise<void> {
    await client.query(
      `UPDATE assignments SET
        status = $2,
        closed_at = CASE WHEN $2 = 'closed' THEN NOW() ELSE NULL END,
        updated_at = NOW()
       WHERE id = $1`,
      [assignmentId, closed ? 'closed' : 'published']
    );
  },

  async setDueAt(client: PoolClient, assignmentId: string, dueAt: Date): Promise<void> {
    await client.query(
      `UPDATE assignments SET due_at = $2, updated_at = NOW() WHERE id = $1`,
      [assignmentId, dueAt]
    );
  },

  async listRecipients(
    assignmentId: string,
    teacherId: string
  ): Promise<AssignmentRecipientRecord[]> {
    const result = await database.getPool().query<RecipientRow>(
      `SELECT ar.student_id, u.name, u.email, u.student_number,
        u.class_id AS current_class_id, u.status, ar.class_id_snapshot,
        ar.due_at_override, ar.extra_attempts, ar.created_at, ar.updated_at
       FROM assignment_recipients ar
       JOIN assignments a ON a.id = ar.assignment_id
       JOIN users u ON u.id = ar.student_id
       WHERE ar.assignment_id = $1 AND a.teacher_id = $2
       ORDER BY (u.status = 'active') DESC, u.name, u.email`,
      [assignmentId, teacherId]
    );
    return result.rows.map(mapRecipient);
  },

  async listEligibleStudents(
    assignmentId: string,
    teacherId: string
  ): Promise<EligibleAssignmentStudent[]> {
    const result = await database.getPool().query<EligibleStudentRow>(
      `SELECT u.id AS student_id, u.name, u.email, u.student_number
       FROM assignments a
       JOIN users u ON u.class_id = a.class_id
       LEFT JOIN assignment_recipients ar
         ON ar.assignment_id = a.id AND ar.student_id = u.id
       WHERE a.id = $1 AND a.teacher_id = $2
         AND a.status IN ('published', 'closed')
         AND u.role = 'student' AND u.status = 'active' AND ar.student_id IS NULL
       ORDER BY u.name, u.email`,
      [assignmentId, teacherId]
    );
    return result.rows.map(mapEligibleStudent);
  },

  async listCurrentClassStudentsByIds(
    client: PoolClient,
    classId: string,
    studentIds: string[]
  ): Promise<EligibleAssignmentStudent[]> {
    const result = await client.query<EligibleStudentRow>(
      `SELECT id AS student_id, name, email, student_number
       FROM users
       WHERE class_id = $1 AND role = 'student' AND status = 'active'
         AND id = ANY($2::uuid[])`,
      [classId, studentIds]
    );
    return result.rows.map(mapEligibleStudent);
  },

  async syncRecipients(
    client: PoolClient,
    assignmentId: string,
    classId: string,
    studentIds: string[]
  ): Promise<number> {
    const result = await client.query(
      `INSERT INTO assignment_recipients (assignment_id, student_id, class_id_snapshot)
       SELECT $1, requested.student_id, $2
       FROM UNNEST($3::uuid[]) AS requested(student_id)
       ON CONFLICT (assignment_id, student_id) DO NOTHING`,
      [assignmentId, classId, studentIds]
    );
    return result.rowCount ?? 0;
  },

  async findRecipientForUpdate(
    client: PoolClient,
    assignmentId: string,
    studentId: string,
    teacherId: string
  ): Promise<AssignmentRecipientRecord | null> {
    const result = await client.query<RecipientRow>(
      `SELECT ar.student_id, u.name, u.email, u.student_number,
        u.class_id AS current_class_id, u.status, ar.class_id_snapshot,
        ar.due_at_override, ar.extra_attempts, ar.created_at, ar.updated_at
       FROM assignment_recipients ar
       JOIN assignments a ON a.id = ar.assignment_id
       JOIN users u ON u.id = ar.student_id
       WHERE ar.assignment_id = $1 AND ar.student_id = $2 AND a.teacher_id = $3
       FOR UPDATE OF ar`,
      [assignmentId, studentId, teacherId]
    );
    return result.rows[0] ? mapRecipient(result.rows[0]) : null;
  },

  async updateRecipient(
    client: PoolClient,
    assignmentId: string,
    studentId: string,
    dueAtOverride: Date | null,
    extraAttemptsToAdd: number
  ): Promise<void> {
    await client.query(
      `UPDATE assignment_recipients SET
        due_at_override = $3,
        extra_attempts = extra_attempts + $4,
        updated_at = NOW()
       WHERE assignment_id = $1 AND student_id = $2`,
      [assignmentId, studentId, dueAtOverride, extraAttemptsToAdd]
    );
  },

  async listStudent(studentId: string): Promise<StudentAssignmentRecord[]> {
    const result = await database.getPool().query<StudentAssignmentRow>(
      `${studentAssignmentSelect}
       WHERE ar.student_id = $1 AND a.status IN ('published', 'closed')
       ORDER BY (a.status = 'published') DESC, a.due_at, a.updated_at DESC`,
      [studentId]
    );
    return result.rows.map(mapStudentAssignment);
  },

  async findStudent(
    assignmentId: string,
    studentId: string
  ): Promise<StudentAssignmentRecord | null> {
    const result = await database.getPool().query<StudentAssignmentRow>(
      `${studentAssignmentSelect}
       WHERE a.id = $1 AND ar.student_id = $2 AND a.status IN ('published', 'closed')`,
      [assignmentId, studentId]
    );
    return result.rows[0] ? mapStudentAssignment(result.rows[0]) : null;
  },
};
