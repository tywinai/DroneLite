import { apiRequest } from './api';

export type TrainingModuleKey = 'structure' | 'circuit' | 'assembly' | 'fault' | 'flight';
export type AssignmentMode = 'practice' | 'exam';
export type AssignmentStatus = 'draft' | 'published' | 'closed';
export type AssignmentAvailability =
  | 'draft'
  | 'scheduled'
  | 'open'
  | 'overdue'
  | 'closed';

export interface TeacherAssignment {
  id: string;
  teacherId: string;
  classId: string;
  className: string;
  classStatus: 'active' | 'archived';
  title: string;
  moduleKey: TrainingModuleKey;
  moduleLabel: string;
  mode: AssignmentMode;
  status: AssignmentStatus;
  availability: AssignmentAvailability;
  passScore: number;
  maxAttempts: number | null;
  opensAt: string;
  dueAt: string;
  courseVersion: string | null;
  scoringVersion: string | null;
  publishedAt: string | null;
  closedAt: string | null;
  recipientCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherAssignmentRecipient {
  studentId: string;
  name: string;
  email: string;
  studentNumber: string | null;
  currentClassId: string | null;
  status: 'active' | 'inactive';
  classIdSnapshot: string;
  dueAtOverride: string | null;
  effectiveDueAt: string;
  extraAttempts: number;
  allowedAttempts: number | null;
  availability: AssignmentAvailability;
  createdAt: string;
  updatedAt: string;
}

export interface EligibleAssignmentStudent {
  studentId: string;
  name: string;
  email: string;
  studentNumber: string | null;
}

export interface TeacherAssignmentDetail extends TeacherAssignment {
  recipients: TeacherAssignmentRecipient[];
  eligibleStudents: EligibleAssignmentStudent[];
}

export interface StudentAssignment {
  id: string;
  title: string;
  classId: string;
  className: string;
  moduleKey: TrainingModuleKey;
  moduleLabel: string;
  mode: AssignmentMode;
  status: Exclude<AssignmentStatus, 'draft'>;
  availability: AssignmentAvailability;
  passScore: number;
  maxAttempts: number | null;
  extraAttempts: number;
  allowedAttempts: number | null;
  opensAt: string;
  dueAt: string;
  dueAtOverride: string | null;
  effectiveDueAt: string;
  courseVersion: string;
  scoringVersion: string;
  publishedAt: string;
  closedAt: string | null;
  updatedAt: string;
  trainingAvailable: boolean;
}

export interface AssignmentDraftInput {
  title: string;
  classId: string;
  moduleKey: TrainingModuleKey;
  mode: AssignmentMode;
  passScore: number;
  maxAttempts: number | null;
  opensAt: string;
  dueAt: string;
}

export interface AssignmentFilters {
  status?: AssignmentStatus;
  moduleKey?: TrainingModuleKey;
  classId?: string;
}

function queryString(filters: AssignmentFilters): string {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.moduleKey) params.set('moduleKey', filters.moduleKey);
  if (filters.classId) params.set('classId', filters.classId);
  const value = params.toString();
  return value ? `?${value}` : '';
}

export function listTeacherAssignments(
  filters: AssignmentFilters = {}
): Promise<TeacherAssignment[]> {
  return apiRequest(`/api/teacher/assignments${queryString(filters)}`);
}

export function getTeacherAssignment(assignmentId: string): Promise<TeacherAssignmentDetail> {
  return apiRequest(`/api/teacher/assignments/${assignmentId}`);
}

export function createAssignmentDraft(
  input: AssignmentDraftInput
): Promise<TeacherAssignmentDetail> {
  return apiRequest('/api/teacher/assignments', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateAssignmentDraft(
  assignmentId: string,
  input: Partial<AssignmentDraftInput>
): Promise<TeacherAssignmentDetail> {
  return apiRequest(`/api/teacher/assignments/${assignmentId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function publishAssignment(assignmentId: string): Promise<TeacherAssignmentDetail> {
  return apiRequest(`/api/teacher/assignments/${assignmentId}/publish`, { method: 'POST' });
}

export function closeAssignment(
  assignmentId: string,
  reason: string
): Promise<TeacherAssignmentDetail> {
  return apiRequest(`/api/teacher/assignments/${assignmentId}/close`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function reopenAssignment(
  assignmentId: string,
  input: { reason: string; dueAt?: string }
): Promise<TeacherAssignmentDetail> {
  return apiRequest(`/api/teacher/assignments/${assignmentId}/reopen`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function extendAssignment(
  assignmentId: string,
  input: { reason: string; dueAt: string }
): Promise<TeacherAssignmentDetail> {
  return apiRequest(`/api/teacher/assignments/${assignmentId}/extend`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function syncAssignmentRecipients(
  assignmentId: string,
  input: { reason: string; studentIds: string[] }
): Promise<{ assignment: TeacherAssignmentDetail; added: number }> {
  return apiRequest(`/api/teacher/assignments/${assignmentId}/recipients`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function overrideAssignmentRecipient(
  assignmentId: string,
  studentId: string,
  input: { reason: string; dueAtOverride?: string | null; extraAttempts?: number }
): Promise<TeacherAssignmentDetail> {
  return apiRequest(`/api/teacher/assignments/${assignmentId}/students/${studentId}/override`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function listStudentAssignments(): Promise<StudentAssignment[]> {
  return apiRequest('/api/student/assignments');
}

export function getStudentAssignment(assignmentId: string): Promise<StudentAssignment> {
  return apiRequest(`/api/student/assignments/${assignmentId}`);
}
