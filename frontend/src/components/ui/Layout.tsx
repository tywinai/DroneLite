import React, { createContext, useContext, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useStore } from '@/store';
import { useTranslation } from 'react-i18next';
import { cn } from '@/utils/cn';

interface LayoutContextType {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
}

const LayoutContext = createContext<LayoutContextType | undefined>(undefined);

export function useLayout() {
  const context = useContext(LayoutContext);
  if (!context) {
    throw new Error('useLayout must be used within a LayoutProvider');
  }
  return context;
}

export function LayoutProvider({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <LayoutContext.Provider value={{ sidebarOpen, setSidebarOpen }}>
      <Layout>{children}</Layout>
    </LayoutContext.Provider>
  );
}

function Layout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useStore();
  const { sidebarOpen, setSidebarOpen } = useLayout();
  const { t } = useTranslation('nav');

  return (
    <div className="min-h-screen bg-secondary-50">
      {/* 顶部导航栏 */}
      {isAuthenticated && (
        <header className="bg-white border-b border-secondary-200 h-16 fixed top-0 left-0 right-0 z-50">
          <div className="flex items-center h-full px-4">
            {/* Logo */}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 hover:bg-secondary-100 rounded-lg mr-4"
            >
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                {sidebarOpen ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M11 19l-7-7 7-7m8 14l-7-7 7-7"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 5l7 7-7 7M5 5l7 7-7 7"
                  />
                )}
              </svg>
            </button>

            <div className="text-xl font-bold text-gradient">DroneLite</div>

            <div className="flex-1" />

            {/* 用户信息 */}
            <div className="flex items-center gap-4">
              {user && (
                <div className="text-sm">
                  <span className="text-secondary-600 mr-2">{user.name}</span>
                  <span className="badge badge-primary">{user.role}</span>
                </div>
              )}
              <button
                onClick={() => useStore.getState().logout()}
                className="btn btn-ghost text-sm"
              >
                {t('logout')}
              </button>
            </div>
          </div>
        </header>
      )}

      {/* 侧边栏 */}
      {isAuthenticated && (
        <aside
          className={cn(
            'fixed top-16 left-0 bottom-0 bg-white border-r border-secondary-200 transition-all duration-300 z-40',
            sidebarOpen ? 'w-64' : 'w-0 overflow-hidden'
          )}
        >
          <nav className="p-4 space-y-2">
            {[
              { key: 'home', path: '/' },
              { key: 'structure', path: '/structure' },
              { key: 'circuit', path: '/circuit' },
              { key: 'assembly', path: '/assembly' },
              { key: 'diagnostics', path: '/diagnostics' },
              { key: 'flight', path: '/flight' },
              { key: 'learning', path: '/learning' },
            ].map((item) => (
              <button
                key={item.key}
                onClick={() => navigate(item.path)}
                className="w-full text-left px-4 py-2 rounded-lg hover:bg-secondary-100 transition-colors"
              >
                {t(item.key as any)}
              </button>
            ))}
          </nav>
        </aside>
      )}

      {/* 主内容区 */}
      <main
        className={cn('transition-all duration-300', isAuthenticated && 'pt-16', isAuthenticated && sidebarOpen && 'pl-64')}
      >
        <div className="container mx-auto px-4 py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
