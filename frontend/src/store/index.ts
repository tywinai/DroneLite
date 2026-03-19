import create from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { loginRequest } from '@/services/api';

export type ModuleType = 'structure' | 'circuit' | 'assembly' | 'diagnostics' | 'flight';
export type UserRole = 'student' | 'teacher' | 'admin';

interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  classId?: string;
}

interface AppState {
  user: User | null;
  isAuthenticated: boolean;
  currentModule: ModuleType | null;
  sidebarCollapsed: boolean;
  theme: 'light' | 'dark';
  componentsCategory: string | null;
  selectedComponent: string | null;
  setUser: (user: User | null) => void;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  setCurrentModule: (module: ModuleType | null) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  setComponentsCategory: (category: string | null) => void;
  setSelectedComponent: (id: string | null) => void;
  reset: () => void;
}

export const useStore = create<AppState>()(
  devtools(
    persist(
      (set, get) => ({
        user: null,
        isAuthenticated: false,
        currentModule: null,
        sidebarCollapsed: false,
        theme: 'light',
        componentsCategory: null,
        selectedComponent: null,

        setUser: (user) => {
          set({
            user,
            isAuthenticated: !!user,
          });
        },

        login: async (email, password) => {
          const result = await loginRequest(email, password);
          get().setUser({
            id: result.user.id,
            name: result.user.name,
            email: result.user.email,
            role: result.user.role,
          });
        },

        logout: () => {
          set({
            user: null,
            isAuthenticated: false,
            currentModule: null,
          });
        },

        setCurrentModule: (module) => set({ currentModule: module }),
        toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
        setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
        setTheme: (theme) => set({ theme }),
        setComponentsCategory: (category) => set({ componentsCategory: category }),
        setSelectedComponent: (id) => set({ selectedComponent: id }),
        reset: () =>
          set({
            user: null,
            isAuthenticated: false,
            currentModule: null,
            componentsCategory: null,
            selectedComponent: null,
          }),
      }),
      {
        name: 'drone-sim-storage',
        partialize: (state) => ({
          user: state.user,
          isAuthenticated: state.isAuthenticated,
          theme: state.theme,
          sidebarCollapsed: state.sidebarCollapsed,
        }),
      }
    ),
    { name: 'DroneLite Store' }
  )
);

export const selectUser = (state: AppState) => state.user;
export const selectIsAuthenticated = (state: AppState) => state.isAuthenticated;
export const selectUserRole = (state: AppState) => state.user?.role;
export const selectIsTeacher = (state: AppState) => state.user?.role === 'teacher';
export const selectIsAdmin = (state: AppState) => state.user?.role === 'admin';
