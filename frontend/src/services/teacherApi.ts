import { apiRequest } from './api';

export type ClassStatus = 'active' | 'archived';
export type StudentStatus = 'active' | 'inactive';

export interface TeacherClass {
  id: string;
  name: string;
  teacherId: string;
  status: ClassStatus;
  activeStudentCount: number;
  totalStudentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ManagedStudent {
  id: string;
  name: string;
  email: string;
  studentNumber: string | null;
  classId: string;
  className: string;
  status: StudentStatus;
  passwordResetRequired: boolean;
  deactivatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStudentInput {
  name: string;
  email: string;
  studentNumber?: string;
  temporaryPassword: string;
}

export interface StudentImportResult {
  created: number;
  failed: number;
  rows: Array<{
    row: number;
    status: 'created' | 'failed';
    userId?: string;
    error?: string;
    message: string;
  }>;
}

export function listTeacherClasses(): Promise<TeacherClass[]> {
  return apiRequest('/api/teacher/classes');
}

export function getTeacherClass(classId: string): Promise<TeacherClass> {
  return apiRequest(`/api/teacher/classes/${classId}`);
}

export function createTeacherClass(name: string): Promise<TeacherClass> {
  return apiRequest('/api/teacher/classes', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export function updateTeacherClass(
  classId: string,
  input: { name?: string; status?: ClassStatus; reason?: string }
): Promise<TeacherClass> {
  return apiRequest(`/api/teacher/classes/${classId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function listClassStudents(classId: string): Promise<ManagedStudent[]> {
  return apiRequest(`/api/teacher/classes/${classId}/students`);
}

export function createClassStudent(
  classId: string,
  input: CreateStudentInput
): Promise<ManagedStudent> {
  return apiRequest(`/api/teacher/classes/${classId}/students`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateManagedStudent(
  studentId: string,
  input: {
    name?: string;
    email?: string;
    studentNumber?: string | null;
    classId?: string;
    status?: StudentStatus;
    reason?: string;
  }
): Promise<ManagedStudent> {
  return apiRequest(`/api/teacher/students/${studentId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function resetManagedStudentPassword(
  studentId: string,
  input: { temporaryPassword: string; reason: string }
): Promise<{ reset: true }> {
  return apiRequest(`/api/teacher/students/${studentId}/password-reset`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function importClassStudents(
  classId: string,
  csv: string
): Promise<StudentImportResult> {
  return apiRequest(`/api/teacher/classes/${classId}/students/import`, {
    method: 'POST',
    body: JSON.stringify({ csv }),
  });
}

export function changeAccountPassword(
  currentPassword: string,
  newPassword: string
): Promise<{ changed: true }> {
  return apiRequest('/api/account/password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}
