export const trainingModuleKeys = [
  'structure',
  'circuit',
  'assembly',
  'fault',
  'flight',
] as const;

export type TrainingModuleKey = (typeof trainingModuleKeys)[number];
export type AssignmentMode = 'practice' | 'exam';
export type AssignmentStatus = 'draft' | 'published' | 'closed';
export type AssignmentAvailability =
  | 'draft'
  | 'scheduled'
  | 'open'
  | 'overdue'
  | 'closed';

export const trainingModuleLabels: Record<TrainingModuleKey, string> = {
  structure: '结构认知',
  circuit: '电路连接',
  assembly: '装配实训',
  fault: '故障诊断',
  flight: '飞行仿真',
};

export interface AssignmentRecord {
  id: string;
  teacherId: string;
  classId: string;
  className: string;
  classStatus: 'active' | 'archived';
  title: string;
  moduleKey: TrainingModuleKey;
  mode: AssignmentMode;
  status: AssignmentStatus;
  passScore: number;
  maxAttempts: number | null;
  opensAt: Date;
  dueAt: Date;
  courseVersion: string | null;
  scoringVersion: string | null;
  publishedAt: Date | null;
  closedAt: Date | null;
  recipientCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface TeacherAssignment extends AssignmentRecord {
  moduleLabel: string;
  availability: AssignmentAvailability;
}

export interface AssignmentRecipientRecord {
  studentId: string;
  name: string;
  email: string;
  studentNumber: string | null;
  currentClassId: string | null;
  status: 'active' | 'inactive';
  classIdSnapshot: string;
  dueAtOverride: Date | null;
  extraAttempts: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface TeacherAssignmentRecipient extends AssignmentRecipientRecord {
  effectiveDueAt: Date;
  availability: AssignmentAvailability;
  allowedAttempts: number | null;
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

export interface StudentAssignmentRecord {
  id: string;
  title: string;
  classId: string;
  className: string;
  moduleKey: TrainingModuleKey;
  mode: AssignmentMode;
  status: Exclude<AssignmentStatus, 'draft'>;
  passScore: number;
  maxAttempts: number | null;
  opensAt: Date;
  dueAt: Date;
  dueAtOverride: Date | null;
  extraAttempts: number;
  courseVersion: string;
  scoringVersion: string;
  publishedAt: Date;
  closedAt: Date | null;
  updatedAt: Date;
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
  opensAt: Date;
  dueAt: Date;
  dueAtOverride: Date | null;
  effectiveDueAt: Date;
  courseVersion: string;
  scoringVersion: string;
  publishedAt: Date;
  closedAt: Date | null;
  updatedAt: Date;
  trainingAvailable: boolean;
}
