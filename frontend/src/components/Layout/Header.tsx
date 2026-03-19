import React from 'react';
import styled from '@emotion/styled';
import { useLocation, useNavigate } from 'react-router-dom';
import { routeTitles } from './navigation';
import { useStore } from '@/store';

const HeaderBar = styled.header`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 18px 24px;
  border-bottom: 1px solid rgba(16, 38, 58, 0.08);
  background: rgba(246, 249, 251, 0.82);
  backdrop-filter: blur(16px);
  position: sticky;
  top: 0;
  z-index: 20;
`;

const TitleBlock = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
`;

const Brand = styled.button`
  width: 48px;
  height: 48px;
  border-radius: 16px;
  border: 1px solid rgba(31, 110, 180, 0.18);
  background: linear-gradient(135deg, #0f2438 0%, #1f6eb4 100%);
  color: #f8f4ed;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.1em;
`;

const Title = styled.div`
  font-family: 'Segoe UI Variable Display', 'Bahnschrift', 'Segoe UI', sans-serif;
  font-size: 22px;
  font-weight: 700;
  color: #10263a;
`;

const Subtitle = styled.div`
  margin-top: 2px;
  font-size: 13px;
  color: #587188;
`;

const ActionRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

const Chip = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.78);
  border: 1px solid rgba(16, 38, 58, 0.08);
  color: #23455f;
  font-size: 13px;
  font-weight: 600;
`;

const GhostButton = styled.button`
  padding: 10px 14px;
  border-radius: 14px;
  border: 1px solid rgba(16, 38, 58, 0.1);
  background: rgba(255, 255, 255, 0.74);
  color: #18324c;
  font-size: 13px;
  font-weight: 600;
`;

interface HeaderProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}

const Header: React.FC<HeaderProps> = ({ sidebarOpen, onToggleSidebar }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useStore();
  const meta = routeTitles[location.pathname] ?? {
    title: '无人机仿真实训平台',
    subtitle: '教学、实训与考核一体化工作台',
  };

  return (
    <HeaderBar>
      <TitleBlock>
        <Brand onClick={() => navigate('/')}>UAS</Brand>
        <div>
          <Title>{meta.title}</Title>
          <Subtitle>{meta.subtitle}</Subtitle>
        </div>
      </TitleBlock>

      <ActionRow>
        <Chip>{sidebarOpen ? '导航已展开' : '导航已收起'}</Chip>
        <GhostButton onClick={onToggleSidebar}>{sidebarOpen ? '收起导航' : '展开导航'}</GhostButton>
        <Chip>{isAuthenticated ? `当前用户 ${user?.name ?? '学员'}` : '访客模式'}</Chip>
        {isAuthenticated ? (
          <GhostButton
            onClick={() => {
              logout();
              navigate('/');
            }}
          >
            退出登录
          </GhostButton>
        ) : (
          <GhostButton onClick={() => navigate('/login')}>进入平台</GhostButton>
        )}
      </ActionRow>
    </HeaderBar>
  );
};

export default Header;
