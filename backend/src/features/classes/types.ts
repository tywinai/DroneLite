import type { UserStatus } from '../../repositories/userRepository.js';

export type ClassStatus = 'active' | 'archived';

export interface TeacherClass {
  id: string;
  name: string;
  teacherId: string;
  status: ClassStatus;
  activeStudentCount: number;
  totalStudentCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ManagedStudent {
  id: string;
  name: string;
  email: string;
  studentNumber: string | null;
  classId: string;
  className: string;
  status: UserStatus;
  passwordResetRequired: boolean;
  deactivatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StudentImportRowResult {
  row: number;
  status: 'created' | 'failed';
  userId?: string;
  error?: string;
  message: string;
}
