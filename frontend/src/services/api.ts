export const SESSION_TOKEN_KEY = 'drone-lite-access-token';

export interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface UserPayload {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'teacher';
  classId: string | null;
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

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  const response = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  const payload = (await response.json()) as ApiEnvelope<T>;
  if (!response.ok || !payload.success || payload.data === undefined) {
    if (response.status === 401) {
      clearAccessToken();
      unauthorizedHandler?.();
    }

    throw new Error(payload.message ?? payload.error ?? '请求失败');
  }

  return payload.data;
}

export function loginRequest(email: string, password: string): Promise<LoginPayload> {
  return request<LoginPayload>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function fetchCurrentUser(): Promise<UserPayload> {
  return request<UserPayload>('/api/users/me');
}

export function fetchDashboard(): Promise<DashboardPayload> {
  return request<DashboardPayload>('/api/dashboard');
}

export function fetchModuleSnapshot(key: string): Promise<ModuleSnapshot> {
  return request<ModuleSnapshot>(`/api/modules/${key}`);
}

export function fetchLearningSummary(): Promise<{
  summary: { completed: number; total: number; average: number; duration: number };
  modules: [string, number, string][];
  records: [string, string, string, string][];
  suggestions: string[];
}> {
  return request('/api/learning/summary');
}
