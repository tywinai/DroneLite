export const SESSION_TOKEN_KEY = 'drone-lite-access-token';

export interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  details?: Record<string, string | number | boolean | null>;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly details?: Record<string, string | number | boolean | null>
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface UserPayload {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'teacher';
  classId: string | null;
  studentNumber: string | null;
  status: 'active' | 'inactive';
  passwordResetRequired: boolean;
}

export interface LoginPayload {
  accessToken: string;
  user: UserPayload;
}

export interface DashboardPayload {
  modules: Array<{
    key: string;
    title: string;
    description: string;
    progress: number;
  }>;
}

export interface ModuleSnapshot {
  key: string;
  title: string;
  summary: string;
  status: string;
  metrics: Array<{ label: string; value: string | number }>;
  content: Record<string, unknown>;
}

let unauthorizedHandler: (() => void) | undefined;

export function getAccessToken(): string | null {
  return sessionStorage.getItem(SESSION_TOKEN_KEY);
}

export function setAccessToken(token: string): void {
  sessionStorage.setItem(SESSION_TOKEN_KEY, token);
}

export function clearAccessToken(): void {
  sessionStorage.removeItem(SESSION_TOKEN_KEY);
}

export function setUnauthorizedHandler(handler: (() => void) | undefined): void {
  unauthorizedHandler = handler;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  const response = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  const payload = (await response.json().catch(() => ({ success: false }))) as ApiEnvelope<T>;
  if (!response.ok || !payload.success || payload.data === undefined) {
    if (response.status === 401) {
      clearAccessToken();
      unauthorizedHandler?.();
    }

    throw new ApiError(
      payload.message ?? payload.error ?? '请求失败',
      response.status,
      payload.error ?? 'HTTP_ERROR',
      payload.details
    );
  }

  return payload.data;
}

export function loginRequest(email: string, password: string): Promise<LoginPayload> {
  return apiRequest<LoginPayload>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function fetchCurrentUser(): Promise<UserPayload> {
  return apiRequest<UserPayload>('/api/users/me');
}

export function fetchDashboard(): Promise<DashboardPayload> {
  return apiRequest<DashboardPayload>('/api/dashboard');
}

export function fetchModuleSnapshot(key: string): Promise<ModuleSnapshot> {
  return apiRequest<ModuleSnapshot>(`/api/modules/${key}`);
}

export interface StudentLearningModuleRow {
  moduleKey: string;
  label: string;
  attemptCount: number;
  submittedCount: number;
  bestAutomaticScore: number | null;
  durationSeconds: number;
}

export interface StudentLearningRecord {
  attemptId: string;
  moduleKey: string;
  label: string;
  automaticScore: number;
  submittedAt: string;
}

export interface StudentLearningSummary {
  summary: {
    practicedModules: number;
    totalModules: number;
    averageBestScore: number | null;
    totalDurationSeconds: number;
  };
  modules: StudentLearningModuleRow[];
  recentRecords: StudentLearningRecord[];
}

export function fetchLearningSummary(): Promise<StudentLearningSummary> {
  return apiRequest('/api/learning/summary');
}
