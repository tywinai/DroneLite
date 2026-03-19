import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import styled from '@emotion/styled';
import Sidebar from './Sidebar';
import Header from './Header';

const Shell = styled.div`
  min-height: 100vh;
  background: transparent;
`;

const Body = styled.div`
  display: flex;
  gap: 18px;
  padding: 18px 20px 24px;

  @media (max-width: 960px) {
    flex-direction: column;
  }
`;

const Content = styled.main`
  flex: 1;
  min-width: 0;
`;

const ContentCard = styled.div`
  min-height: calc(100vh - 126px);
  padding: 8px;
`;

const MainLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <Shell>
      <Header
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((value) => !value)}
      />
      <Body>
        <Sidebar open={sidebarOpen} />
        <Content>
          <ContentCard>
            <Outlet />
          </ContentCard>
        </Content>
      </Body>
    </Shell>
  );
};

export default MainLayout;
