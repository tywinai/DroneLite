import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import styled from '@emotion/styled';
import Sidebar from './Sidebar';
import Header from './Header';
import { TrainingHeaderPortalContext } from './TrainingHeaderPortal';
import { isTrainingRoute } from './navigation';
import { useStore } from '@/store';

const Shell = styled.div<{ collapsed: boolean; $training: boolean }>`
  min-height: 100dvh;
  display: grid;
  grid-template-areas:
    'header header'
    'sidebar main';
  grid-template-columns: ${({ theme, collapsed }) =>
      collapsed ? theme.sizes.sidebarCollapsed : theme.sizes.sidebarExpanded}
    minmax(0, 1fr);
  grid-template-rows: ${({ theme, $training }) => ($training ? theme.sizes.trainingTopbar : theme.sizes.topbar)} minmax(0, 1fr);
  background: ${({ theme }) => theme.colors.canvas};

  @media (min-width: ${({ theme }) => theme.breakpoints.mobile}) and (max-width: 1199px) {
    grid-template-columns: ${({ theme }) => theme.sizes.sidebarCollapsed} minmax(0, 1fr);
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-areas:
      'header'
      'main';
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }
`;

const Main = styled.main`
  grid-area: main;
  min-width: 0;
  padding: ${({ theme }) => theme.spacing[5]};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    padding: ${({ theme }) => theme.spacing[3]};
  }
`;

const Content = styled.div`
  width: 100%;
  max-width: ${({ theme }) => theme.sizes.contentMax};
  margin: 0 auto;
`;

const Backdrop = styled.button<{ open: boolean }>`
  position: fixed;
  inset: 0;
  z-index: ${({ theme }) => theme.zIndex.drawerBackdrop};
  display: none;
  border: 0;
  background: ${({ theme }) => theme.colors.overlay};
  opacity: ${({ open }) => (open ? 1 : 0)};
  cursor: default;
  transition: opacity ${({ theme }) => theme.transitions.normal};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    display: ${({ open }) => (open ? 'block' : 'none')};
  }
`;

const SkipLink = styled.a`
  position: fixed;
  top: 8px;
  left: 8px;
  z-index: 100;
  padding: 10px 14px;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surfaceInverse};
  color: ${({ theme }) => theme.colors.textInverse};
  transform: translateY(-160%);

  &:focus {
    transform: translateY(0);
  }
`;

const MainLayout = () => {
  const location = useLocation();
  const sidebarCollapsed = useStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useStore((state) => state.toggleSidebar);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [trainingHeaderTarget, setTrainingHeaderTarget] = useState<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileNavOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sidebarRef.current?.querySelector<HTMLAnchorElement>('a')?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileNavOpen(false);
        menuButtonRef.current?.focus();
        return;
      }

      if (event.key === 'Tab') {
        const focusable = Array.from(
          sidebarRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])') ?? []
        );
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first || !last) {
          return;
        }
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileNavOpen]);

  const closeMobileNav = () => setMobileNavOpen(false);
  const training = isTrainingRoute(location.pathname);

  return (
    <TrainingHeaderPortalContext.Provider value={trainingHeaderTarget}>
      <Shell collapsed={sidebarCollapsed} $training={training}>
        <SkipLink href="#main-content">跳到主要内容</SkipLink>
        <Header
          sidebarCollapsed={sidebarCollapsed}
          mobileNavOpen={mobileNavOpen}
          training={training}
          onToggleSidebar={toggleSidebar}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          menuButtonRef={menuButtonRef}
          trainingHeaderRef={setTrainingHeaderTarget}
        />
        <Sidebar ref={sidebarRef} collapsed={sidebarCollapsed} mobileOpen={mobileNavOpen} training={training} onNavigate={closeMobileNav} />
        <Backdrop open={mobileNavOpen} onClick={closeMobileNav} aria-label="关闭主导航" />
        <Main id="main-content" tabIndex={-1}>
          <Content>
            <Outlet />
          </Content>
        </Main>
      </Shell>
    </TrainingHeaderPortalContext.Provider>
  );
};

export default MainLayout;
