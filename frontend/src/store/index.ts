import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import {
  clearAccessToken,
  fetchCurrentUser,
  getAccessToken,
  loginRequest,
  setAccessToken,
  type UserPayload,
} from '@/services/api';

export type ModuleType = 'structure' | 'circuit' | 'assembly' | 'diagnostics' | 'flight';
export type UserRole = UserPayload['role'];
export type User = UserPayload;

interface AppState {
  user: User | null;
  isAuthenticated: boolean;
  authInitialized: boolean;
  currentModule: ModuleType | null;
  sidebarCollapsed: boolean;
  theme: 'light' | 'dark';
  componentsCategory: string | null;
  selectedComponent: string | null;
  setUser: (user: User | null) => void;
  initializeSession: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
  setCurrentModule: (module: ModuleType | null) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  setComponentsCategory: (category: string | null) => void;
  setSelectedComponent: (id: string | null) => void;
  reset: () => void;
}

const clearSessionState = {
  user: null,
  isAuthenticated: false,
  currentModule: null,
};

export const useStore = create<AppState>()(
  devtools(
    persist(
      (set) => ({
        user: null,
        isAuthenticated: false,
        authInitialized: false,
        currentModule: null,
        sidebarCollapsed: false,
        theme: 'light',
        componentsCategory: null,
        selectedComponent: null,

        setUser: (user) => {
          set({
            user,
            isAuthenticated: Boolean(user),
          });
        },

        initializeSession: async () => {
          if (!getAccessToken()) {
            set({ ...clearSessionState, authInitialized: true });
            return;
          }

          try {
            const user = await fetchCurrentUser();
            set({ user, isAuthenticated: true, authInitialized: true });
          } catch {
            clearAccessToken();
            set({ ...clearSessionState, authInitialized: true });
          }
        },

        login: async (email, password) => {
          const result = await loginRequest(email, password);
          setAccessToken(result.accessToken);
          set({
            user: result.user,
            isAuthenticated: true,
            authInitialized: true,
          });
          return result.user;
        },

        logout: () => {
          clearAccessToken();
          set({
            ...clearSessionState,
            authInitialized: true,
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
            ...clearSessionState,
            authInitialized: true,
            componentsCategory: null,
            selectedComponent: null,
          }),
      }),
      {
        name: 'drone-sim-preferences',
        partialize: (state) => ({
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
