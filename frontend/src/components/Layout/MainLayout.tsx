import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import styled from '@emotion/styled';
import Sidebar from './Sidebar';
import Header from './Header';
import { LabGridMenu } from './LabGridMenu';
import { TrainingHeaderPortalContext } from './TrainingHeaderPortal';
import { isDarkLabCanvasRoute, isFullBleedLabRoute, isTeacherRoute, isTrainingRoute } from './navigation';
import { useStore } from '@/store';

const Shell = styled.div<{ collapsed: boolean; $training: boolean; $labDark: boolean; $hasSidebar: boolean }>`
  min-height: 100dvh;
  display: grid;
  grid-template-areas: ${({ $hasSidebar }) =>
    $hasSidebar
      ? `'header header'
         'sidebar main'`
      : `'header'
         'main'`};
  grid-template-columns: ${({ theme, collapsed, $hasSidebar }) =>
    $hasSidebar
      ? `${collapsed ? theme.sizes.sidebarCollapsed : theme.sizes.sidebarExpanded} minmax(0, 1fr)`
      : 'minmax(0, 1fr)'};
  grid-template-rows: ${({ theme, $training }) => ($training ? theme.sizes.trainingTopbar : theme.sizes.topbar)} minmax(0, 1fr);
  background: ${({ theme, $labDark }) => ($labDark ? theme.lab.canvas : theme.colors.canvas)};
  color: ${({ theme, $labDark }) => ($labDark ? theme.lab.text : theme.colors.text)};

  @media (min-width: ${({ theme }) => theme.breakpoints.mobile}) and (max-width: 1199px) {
    grid-template-columns: ${({ theme, $hasSidebar }) =>
      $hasSidebar ? `${theme.sizes.sidebarCollapsed} minmax(0, 1fr)` : 'minmax(0, 1fr)'};
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-areas:
      'header'
      'main';
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }
`;

const Main = styled.main<{ $fullBleed: boolean; $labDark: boolean }>`
  grid-area: main;
  min-width: 0;
  padding: ${({ theme, $fullBleed }) => ($fullBleed ? '0' : theme.spacing[5])};
  background: ${({ theme, $labDark }) =>
    $labDark
      ? `radial-gradient(circle at 72% 12%, rgba(34, 211, 238, 0.08), transparent 42%),
         radial-gradient(circle at 18% 82%, rgba(16, 185, 129, 0.06), transparent 44%),
         linear-gradient(${theme.lab.gridLine} 1px, transparent 1px),
         linear-gradient(90deg, ${theme.lab.gridLine} 1px, transparent 1px),
         ${theme.lab.canvas}`
      : 'transparent'};
  background-size: ${({ $labDark }) => ($labDark ? 'auto, auto, 40px 40px, 40px 40px, auto' : 'auto')};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    padding: ${({ theme, $fullBleed }) => ($fullBleed ? '0' : theme.spacing[3])};
  }
`;

const Content = styled.div<{ $fullBleed: boolean }>`
  width: 100%;
  height: ${({ $fullBleed }) => ($fullBleed ? '100%' : 'auto')};
  max-width: ${({ theme, $fullBleed }) => ($fullBleed ? 'none' : theme.sizes.contentMax)};
  margin: ${({ $fullBleed }) => ($fullBleed ? '0' : '0 auto')};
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
  const role = useStore((state) => state.user?.role);
  const sidebarCollapsed = useStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useStore((state) => state.toggleSidebar);
  const [navOverlayOpen, setNavOverlayOpen] = useState(false);
  const [trainingHeaderTarget, setTrainingHeaderTarget] = useState<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  const isTeacher = role === 'teacher';
  const training = isTrainingRoute(location.pathname);
  const fullBleed = isFullBleedLabRoute(location.pathname);
  const labDark = isDarkLabCanvasRoute(location.pathname);
  const chromeDark = !isTeacherRoute(location.pathname) && !isTeacher;

  useEffect(() => {
    if (!navOverlayOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sidebarRef.current?.querySelector<HTMLAnchorElement>('a')?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNavOverlayOpen(false);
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
  }, [navOverlayOpen]);

  const closeNav = () => setNavOverlayOpen(false);

  return (
    <TrainingHeaderPortalContext.Provider value={trainingHeaderTarget}>
      <Shell collapsed={sidebarCollapsed} $training={training} $labDark={labDark} $hasSidebar={isTeacher}>
        <SkipLink href="#main-content">跳到主要内容</SkipLink>
        <Header
          sidebarCollapsed={sidebarCollapsed}
          mobileNavOpen={navOverlayOpen}
          training={training}
          labTheme={chromeDark}
          useNineGridMenu={!isTeacher}
          onToggleSidebar={toggleSidebar}
          onOpenMobileNav={() => setNavOverlayOpen((prev) => !prev)}
          menuButtonRef={menuButtonRef}
          trainingHeaderRef={setTrainingHeaderTarget}
        />

        {isTeacher ? (
          <>
            <Sidebar
              ref={sidebarRef}
              collapsed={sidebarCollapsed}
              mobileOpen={navOverlayOpen}
              training={training}
              labTheme={chromeDark}
              onNavigate={closeNav}
            />
            <Backdrop open={navOverlayOpen} onClick={closeNav} aria-label="关闭主导航" />
          </>
        ) : (
          <LabGridMenu ref={sidebarRef} open={navOverlayOpen} onClose={closeNav} />
        )}

        <Main id="main-content" tabIndex={-1} $fullBleed={fullBleed} $labDark={labDark}>
          <Content $fullBleed={fullBleed}>
            <Outlet />
          </Content>
        </Main>
      </Shell>
    </TrainingHeaderPortalContext.Provider>
  );
};

export default MainLayout;
