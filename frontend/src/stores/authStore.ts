import { create } from 'zustand';

interface User {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'teacher' | 'admin';
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: {
    id: '1',
    name: '张三',
    email: 'student@example.com',
    role: 'student',
  },
  isAuthenticated: true,
  login: async (email: string, password: string) => {
    // 模拟登录
    const user: User = {
      id: '1',
      name: '张三',
      email,
      role: email.includes('teacher') ? 'teacher' : 'student',
    };
    set({ user, isAuthenticated: true });
  },
  logout: () => {
    set({ user: null, isAuthenticated: false });
  },
}));
