import { useEffect, useState, type RefCallback, type RefObject } from 'react';
import styled from '@emotion/styled';
import {
  CornersIn,
  CornersOut,
  List,
  SidebarSimple,
  SignIn,
  SignOut,
  SquaresFour,
  Timer,
  UserCircle,
} from '@phosphor-icons/react';
import { useLocation, useNavigate } from 'react-router-dom';
import { IconButton, Inline } from '@/components/ui/primitives';
import { getRouteMeta } from './navigation';
import { useStore } from '@/store';

const HeaderBar = styled.header<{ $training: boolean; $labTheme: boolean }>`
  grid-area: header;
  position: ${({ $training }) => ($training ? 'static' : 'sticky')};
  top: 0;
  z-index: ${({ theme }) => theme.zIndex.sticky};
  min-width: 0;
  height: ${({ theme, $training }) => ($training ? theme.sizes.trainingTopbar : theme.sizes.topbar)};
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ $training }) => ($training ? '2px' : '0')} ${({ theme }) => theme.spacing[4]};
  border-bottom: 1px solid
    ${({ theme, $labTheme }) => ($labTheme ? theme.lab.border : theme.colors.border)};
  background: ${({ $labTheme }) =>
    $labTheme
      ? `linear-gradient(180deg, rgba(10, 18, 31, 0.96) 0%, rgba(7, 13, 23, 0.94) 100%)`
      : 'rgba(255, 255, 255, 0.94)'};
  color: ${({ theme, $labTheme }) => ($labTheme ? theme.lab.text : theme.colors.text)};
  box-shadow: ${({ $labTheme }) =>
    $labTheme ? '0 1px 0 rgba(34, 211, 238, 0.08), 0 8px 24px rgba(2, 6, 14, 0.36)' : 'none'};
  backdrop-filter: blur(16px);

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: ${({ theme }) => theme.sizes.topbar};
    height: auto;
    grid-template-areas:
      'leading account'
      'training training';
    grid-template-columns: minmax(0, 1fr) auto;
    gap: ${({ theme, $training }) => ($training ? theme.spacing[2] : '0')} ${({ theme }) => theme.spacing[2]};
    padding: ${({ theme, $training }) => ($training ? theme.spacing[2] : '0')} ${({ theme }) => theme.spacing[3]};
  }
`;

const Leading = styled.div`
  grid-column: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-area: leading;
  }
`;

const TrainingSlot = styled.div<{ $active: boolean }>`
  grid-column: 2;
  min-width: 0;
  display: ${({ $active }) => ($active ? 'flex' : 'none')};
  align-items: center;

  & > * {
    width: 100%;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-area: training;
  }
`;

const Account = styled(Inline)`
  grid-column: 3;
  justify-self: end;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-area: account;
  }
`;

const HudIconButton = styled(IconButton)<{ $labTheme: boolean }>`
  width: 36px;
  min-height: 36px;
  color: ${({ theme, $labTheme }) => ($labTheme ? theme.lab.textMuted : theme.colors.text)};
  border-color: ${({ $labTheme }) => ($labTheme ? 'rgba(148, 163, 184, 0.14)' : 'transparent')};
  background: ${({ $labTheme }) => ($labTheme ? 'rgba(15, 25, 41, 0.6)' : 'transparent')};

  &:hover:not(:disabled) {
    color: ${({ theme, $labTheme }) => ($labTheme ? theme.lab.accent : theme.colors.text)};
    border-color: ${({ theme, $labTheme }) => ($labTheme ? theme.lab.borderBright : 'transparent')};
    background: ${({ $labTheme }) => ($labTheme ? 'rgba(34, 211, 238, 0.12)' : '#edf2f5')};
  }
`;

const NineGridTrigger = styled.button<{ $active: boolean }>`
  height: 36px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border: 1px solid ${({ $active }) => ($active ? 'rgba(34, 211, 238, 0.68)' : 'rgba(56, 189, 248, 0.3)')};
  border-radius: 8px;
  background: ${({ $active }) =>
    $active
      ? 'linear-gradient(135deg, rgba(34, 211, 238, 0.28), rgba(14, 116, 144, 0.4))'
      : 'rgba(14, 24, 40, 0.86)'};
  color: ${({ $active }) => ($active ? '#e0faff' : '#cbd5e1')};
  box-shadow: ${({ $active }) => ($active ? '0 0 18px rgba(34, 211, 238, 0.28)' : 'none')};
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.03em;
  cursor: pointer;
  transition: border-color 140ms ease, background-color 140ms ease, color 140ms ease, box-shadow 140ms ease;

  &:hover {
    border-color: rgba(34, 211, 238, 0.68);
    background: rgba(34, 211, 238, 0.16);
    color: #f8fafc;
    box-shadow: 0 0 16px rgba(34, 211, 238, 0.22);
  }

  span {
    @media (max-width: 768px) {
      display: none;
    }
  }
`;

const MobileMenuButton = styled(HudIconButton)`
  display: none;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    display: inline-flex;
  }
`;

const DesktopToggle = styled(HudIconButton)`
  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    display: none;
  }
`;

const FullscreenButton = styled(HudIconButton)`
  @media (max-width: 900px) {
    display: none;
  }
`;

const Brand = styled.button<{ $labTheme: boolean }>`
  position: relative;
  width: 38px;
  height: 34px;
  flex: 0 0 auto;
  border: 1px solid ${({ theme, $labTheme }) => ($labTheme ? theme.lab.borderBright : 'transparent')};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, $labTheme }) =>
    $labTheme
      ? 'linear-gradient(135deg, rgba(34, 211, 238, 0.22) 0%, rgba(14, 116, 144, 0.34) 100%)'
      : theme.colors.surfaceInverse};
  color: ${({ theme, $labTheme }) => ($labTheme ? '#e0faff' : theme.colors.textInverse)};
  box-shadow: ${({ $labTheme }) =>
    $labTheme ? '0 0 16px rgba(34, 211, 238, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.14)' : 'none'};
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.1em;
  cursor: pointer;
  transition: transform ${({ theme }) => theme.transitions.fast}, box-shadow ${({ theme }) => theme.transitions.fast};

  &:hover {
    transform: translateY(-1px);
    box-shadow: ${({ $labTheme }) =>
      $labTheme ? '0 0 22px rgba(34, 211, 238, 0.38)' : '0 4px 12px rgba(16, 35, 51, 0.2)'};
  }
`;

const TitleBlock = styled.div`
  min-width: 0;
`;

const Title = styled.div<{ $labTheme: boolean }>`
  overflow: hidden;
  color: ${({ theme, $labTheme }) => ($labTheme ? theme.lab.text : theme.colors.text)};
  font-size: 14px;
  font-weight: 700;
  letter-spacing: ${({ $labTheme }) => ($labTheme ? '0.02em' : '0')};
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const Subtitle = styled.div<{ $labTheme: boolean }>`
  overflow: hidden;
  margin-top: 1px;
  color: ${({ theme, $labTheme }) => ($labTheme ? theme.lab.textMuted : theme.colors.textMuted)};
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;

  @media (max-width: 900px) {
    display: none;
  }
`;

const SessionClock = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid rgba(34, 211, 238, 0.24);
  border-radius: 6px;
  background: rgba(8, 17, 30, 0.85);
  color: #67e8f9;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.06em;

  @media (max-width: 1100px) {
    display: none;
  }
`;

const LiveDot = styled.span`
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #10b981;
  box-shadow: 0 0 8px #10b981;
`;

const AccountPill = styled.div<{ $labTheme: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: ${({ $labTheme }) => ($labTheme ? '3px 4px 3px 10px' : '0')};
  border: 1px solid ${({ $labTheme }) => ($labTheme ? 'rgba(148, 163, 184, 0.16)' : 'transparent')};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ $labTheme }) => ($labTheme ? 'rgba(15, 25, 41, 0.72)' : 'transparent')};
`;

const UserMeta = styled.div<{ $labTheme: boolean }>`
  text-align: right;

  strong,
  span {
    display: block;
  }

  strong {
    color: ${({ theme, $labTheme }) => ($labTheme ? theme.lab.text : theme.colors.text)};
    font-size: 12px;
    line-height: 1.2;
  }

  span {
    margin-top: 1px;
    color: ${({ theme, $labTheme }) => ($labTheme ? theme.lab.textMuted : theme.colors.textMuted)};
    font-size: 10px;
    line-height: 1.2;
  }

  @media (max-width: 680px) {
    display: none;
  }
`;

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const secs = (seconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

interface HeaderProps {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  training: boolean;
  labTheme: boolean;
  useNineGridMenu: boolean;
  onToggleSidebar: () => void;
  onOpenMobileNav: () => void;
  menuButtonRef: RefObject<HTMLButtonElement>;
  trainingHeaderRef: RefCallback<HTMLDivElement>;
}

const Header = ({
  sidebarCollapsed,
  mobileNavOpen,
  training,
  labTheme,
  useNineGridMenu,
  onToggleSidebar,
  onOpenMobileNav,
  menuButtonRef,
  trainingHeaderRef,
}: HeaderProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useStore();
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const meta = getRouteMeta(location.pathname) ?? {
    title: '无人机仿真实训平台',
    subtitle: '教学、实训与复盘工作台',
  };

  useEffect(() => {
    document.title = `${meta.title} | DroneLite`;
  }, [meta.title]);

  useEffect(() => {
    if (!training) {
      setElapsedSeconds(0);
      return;
    }
    setElapsedSeconds(0);
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [training, location.pathname]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const handleToggleFullscreen = () => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <HeaderBar $training={training} $labTheme={labTheme}>
      <Leading>
        {useNineGridMenu ? (
          <NineGridTrigger
            ref={menuButtonRef}
            type="button"
            $active={mobileNavOpen}
            onClick={onOpenMobileNav}
            aria-label="打开主导航"
            aria-expanded={mobileNavOpen}
            aria-controls="app-navigation"
            title="打开三维九宫格实验舱导航"
          >
            <SquaresFour size={18} weight="duotone" color="#22d3ee" aria-hidden="true" />
            <span>实验舱矩阵</span>
          </NineGridTrigger>
        ) : (
          <>
            <MobileMenuButton
              ref={menuButtonRef}
              variant="ghost"
              $labTheme={labTheme}
              onClick={onOpenMobileNav}
              aria-label="打开主导航"
              aria-expanded={mobileNavOpen}
              aria-controls="app-navigation"
            >
              <List size={19} aria-hidden="true" />
            </MobileMenuButton>
            <DesktopToggle
              variant="ghost"
              $labTheme={labTheme}
              onClick={onToggleSidebar}
              aria-label={sidebarCollapsed ? '展开主导航' : '收起主导航'}
              aria-expanded={!sidebarCollapsed}
              aria-controls="app-navigation"
            >
              <SidebarSimple size={19} aria-hidden="true" />
            </DesktopToggle>
          </>
        )}

        <Brand
          $labTheme={labTheme}
          onClick={() => navigate(user?.role === 'teacher' ? '/teacher' : '/')}
          aria-label={user?.role === 'teacher' ? '返回 DroneLite 教学总览' : '返回 DroneLite 实训中心'}
        >
          UAS
        </Brand>
        {!training ? (
          <TitleBlock>
            <Title $labTheme={labTheme}>{meta.title}</Title>
            <Subtitle $labTheme={labTheme}>{meta.subtitle}</Subtitle>
          </TitleBlock>
        ) : null}
      </Leading>

      <TrainingSlot ref={trainingHeaderRef} $active={training} data-training-header-slot />

      <Account gap={2}>
        {training && labTheme ? (
          <>
            <SessionClock aria-label="本次实训计时" title="实训计时">
              <LiveDot aria-hidden="true" />
              <Timer size={13} weight="bold" aria-hidden="true" />
              <span>{formatElapsed(elapsedSeconds)}</span>
            </SessionClock>
            <FullscreenButton
              variant="ghost"
              $labTheme={labTheme}
              aria-label={isFullscreen ? '退出全屏模式' : '进入全屏模式'}
              title={isFullscreen ? '退出全屏' : '全屏仿真视图'}
              onClick={handleToggleFullscreen}
            >
              {isFullscreen ? <CornersIn size={17} aria-hidden="true" /> : <CornersOut size={17} aria-hidden="true" />}
            </FullscreenButton>
          </>
        ) : null}

        <AccountPill $labTheme={labTheme}>
          <UserCircle
            size={22}
            color={labTheme ? '#38bdf8' : undefined}
            weight={labTheme ? 'duotone' : 'regular'}
            aria-hidden="true"
          />
          <UserMeta $labTheme={labTheme}>
            <strong>{user?.name ?? '访客'}</strong>
            <span>{isAuthenticated ? (user?.role === 'teacher' ? '教师账号' : '学生账号') : '尚未登录'}</span>
          </UserMeta>
          <HudIconButton
            variant="ghost"
            $labTheme={labTheme}
            aria-label={isAuthenticated ? '退出登录' : '登录账号'}
            title={isAuthenticated ? '退出登录' : '登录账号'}
            onClick={() => {
              if (isAuthenticated) {
                logout();
              }
              navigate('/login');
            }}
          >
            {isAuthenticated ? <SignOut size={18} aria-hidden="true" /> : <SignIn size={18} aria-hidden="true" />}
          </HudIconButton>
        </AccountPill>
      </Account>
    </HeaderBar>
  );
};

export default Header;
