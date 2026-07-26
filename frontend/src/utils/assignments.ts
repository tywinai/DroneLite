import type {
  AssignmentAvailability,
  AssignmentMode,
  AssignmentStatus,
  TrainingModuleKey,
} from '@/services/assignmentApi';

export const assignmentModules: Array<{ key: TrainingModuleKey; label: string }> = [
  { key: 'structure', label: '结构认知' },
  { key: 'circuit', label: '电路连接' },
  { key: 'assembly', label: '装配实训' },
  { key: 'fault', label: '故障诊断' },
  { key: 'flight', label: '飞行仿真' },
];

export function assignmentModeLabel(mode: AssignmentMode): string {
  return mode === 'practice' ? '练习' : '考核';
}

export function assignmentStatusLabel(status: AssignmentStatus): string {
  if (status === 'draft') return '草稿';
  if (status === 'published') return '已发布';
  return '已关闭';
}

export function assignmentAvailabilityLabel(status: AssignmentAvailability): string {
  const labels: Record<AssignmentAvailability, string> = {
    draft: '草稿',
    scheduled: '待开放',
    open: '进行中',
    overdue: '已截止',
    closed: '已关闭',
  };
  return labels[status];
}

export function assignmentTone(
  status: AssignmentAvailability
): 'neutral' | 'info' | 'success' | 'warning' | 'danger' {
  if (status === 'open') return 'success';
  if (status === 'scheduled') return 'info';
  if (status === 'overdue') return 'warning';
  if (status === 'closed') return 'danger';
  return 'neutral';
}

const shanghaiFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function formatAssignmentDate(value: string): string {
  return shanghaiFormatter.format(new Date(value));
}

export function toDateTimeLocal(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function dateTimeLocalToIso(value: string): string {
  return new Date(value).toISOString();
}
