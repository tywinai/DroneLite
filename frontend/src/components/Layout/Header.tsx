import { useEffect, type RefObject } from 'react';
import styled from '@emotion/styled';
import { List, SidebarSimple, SignIn, SignOut, UserCircle } from '@phosphor-icons/react';
import { useLocation, useNavigate } from 'react-router-dom';
import { IconButton, Inline } from '@/components/ui/primitives';
import { routeTitles } from './navigation';
import { useStore } from '@/store';

const HeaderBar = styled.header`
  grid-area: header;
  position: sticky;
  top: 0;
  z-index: ${({ theme }) => theme.zIndex.sticky};
  min-width: 0;
  height: ${({ theme }) => theme.sizes.topbar};
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[4]};
  padding: 0 ${({ theme }) => theme.spacing[4]};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(12px);
`;

const Leading = styled.div`
  min-width: 0;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
`;

const MobileMenuButton = styled(IconButton)`
  display: none;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    display: inline-flex;
  }
`;

const DesktopToggle = styled(IconButton)`
  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    display: none;
  }
`;

const Brand = styled.button`
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  border: 0;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surfaceInverse};
  color: ${({ theme }) => theme.colors.textInverse};
  font-size: 12px;
  font-weight: 750;
  letter-spacing: 0.08em;
  cursor: pointer;
`;

const TitleBlock = styled.div`
  min-width: 0;
`;

const Title = styled.div`
  overflow: hidden;
  color: ${({ theme }) => theme.colors.text};
  font-size: 15px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const Subtitle = styled.div`
  overflow: hidden;
  margin-top: 1px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;

  @media (max-width: 900px) {
    display: none;
  }
`;

const UserMeta = styled.div`
  text-align: right;

  strong,
  span {
    display: block;
  }

  strong {
    font-size: 13px;
  }

  span {
    margin-top: 1px;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 11px;
  }

  @media (max-width: 680px) {
    display: none;
  }
`;

interface HeaderProps {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  onToggleSidebar: () => void;
  onOpenMobileNav: () => void;
  menuButtonRef: RefObject<HTMLButtonElement>;
}

const Header = ({ sidebarCollapsed, mobileNavOpen, onToggleSidebar, onOpenMobileNav, menuButtonRef }: HeaderProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useStore();
  const meta = routeTitles[location.pathname] ?? {
    title: '无人机仿真实训平台',
    subtitle: '教学、实训与复盘工作台',
  };

  useEffect(() => {
    document.title = `${meta.title} | DroneLite`;
  }, [meta.title]);

  return (
    <HeaderBar>
      <Leading>
        <MobileMenuButton
          ref={menuButtonRef}
          variant="ghost"
          onClick={onOpenMobileNav}
          aria-label="打开主导航"
          aria-expanded={mobileNavOpen}
          aria-controls="app-navigation"
        >
          <List size={21} aria-hidden="true" />
        </MobileMenuButton>
        <DesktopToggle
          variant="ghost"
          onClick={onToggleSidebar}
          aria-label={sidebarCollapsed ? '展开主导航' : '收起主导航'}
          aria-expanded={!sidebarCollapsed}
          aria-controls="app-navigation"
        >
          <SidebarSimple size={21} aria-hidden="true" />
        </DesktopToggle>
        <Brand onClick={() => navigate('/')} aria-label="返回 DroneLite 任务总览">UAS</Brand>
        <TitleBlock>
          <Title>{meta.title}</Title>
          <Subtitle>{meta.subtitle}</Subtitle>
        </TitleBlock>
      </Leading>

      <Inline gap={2}>
        <UserCircle size={24} aria-hidden="true" />
        <UserMeta>
          <strong>{user?.name ?? '访客'}</strong>
          <span>{isAuthenticated ? (user?.role === 'teacher' ? '教师账号' : '学生账号') : '尚未登录'}</span>
        </UserMeta>
        <IconButton
          variant="ghost"
          aria-label={isAuthenticated ? '退出登录' : '登录账号'}
          title={isAuthenticated ? '退出登录' : '登录账号'}
          onClick={() => {
            if (isAuthenticated) {
              logout();
            }
            navigate('/login');
          }}
        >
          {isAuthenticated ? <SignOut size={20} aria-hidden="true" /> : <SignIn size={20} aria-hidden="true" />}
        </IconButton>
      </Inline>
    </HeaderBar>
  );
};

export default Header;
