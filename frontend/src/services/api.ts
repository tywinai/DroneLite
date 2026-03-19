export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const payload = (await response.json()) as ApiEnvelope<T> & {
    error?: string;
    message?: string;
  };

  if (!response.ok || !payload.success) {
    throw new Error(payload.message ?? payload.error ?? '请求失败');
  }

  return payload.data;
}

export interface LoginPayload {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: 'student' | 'teacher' | 'admin';
  };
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

export function loginRequest(email: string, password: string) {
  return request<LoginPayload>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function fetchDashboard() {
  return request<DashboardPayload>('/api/dashboard');
}

export function fetchModuleSnapshot(key: string) {
  return request<ModuleSnapshot>(`/api/modules/${key}`);
}

export function fetchLearningSummary() {
  return request<{
    summary: { completed: number; total: number; average: number; duration: number };
    modules: [string, number, string][];
    records: [string, string, string, string][];
    suggestions: string[];
  }>('/api/learning/summary');
}
