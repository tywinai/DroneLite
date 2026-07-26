import type { AssignmentAvailability, AssignmentStatus } from './types.js';

export function deriveAvailability(
  status: AssignmentStatus,
  opensAt: Date,
  dueAt: Date,
  now = new Date()
): AssignmentAvailability {
  if (status === 'draft') return 'draft';
  if (status === 'closed') return 'closed';
  if (now.getTime() < opensAt.getTime()) return 'scheduled';
  if (now.getTime() >= dueAt.getTime()) return 'overdue';
  return 'open';
}
