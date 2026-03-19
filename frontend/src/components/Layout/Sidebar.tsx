import React from 'react';
import styled from '@emotion/styled';
import { NavLink, useLocation } from 'react-router-dom';
import { moduleNavItems } from './navigation';

const SidebarShell = styled.aside<{ open: boolean }>`
  width: ${({ open }) => (open ? '280px' : '96px')};
  flex: 0 0 ${({ open }) => (open ? '280px' : '96px')};
  transition: width 220ms ease, flex-basis 220ms ease;
`;

const SidebarInner = styled.div`
  position: sticky;
  top: 92px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: calc(100vh - 116px);
  padding: 18px 14px;
  border-radius: 28px;
  background: rgba(10, 27, 42, 0.94);
  box-shadow: 0 24px 48px rgba(6, 18, 29, 0.22);
`;

const SectionLabel = styled.div<{ open: boolean }>`
  padding: 0 10px 8px;
  color: rgba(205, 219, 229, 0.62);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  display: ${({ open }) => (open ? 'block' : 'none')};
`;

const Item = styled(NavLink)<{ open: boolean }>`
  display: grid;
  grid-template-columns: 44px 1fr;
  align-items: center;
  gap: 12px;
  padding: 12px 12px;
  border-radius: 18px;
  color: rgba(226, 235, 241, 0.78);
  transition: all 160ms ease;

  &:hover {
    background: rgba(255, 255, 255, 0.06);
  }

  &.active {
    background: linear-gradient(135deg, rgba(31, 110, 180, 0.32), rgba(189, 139, 63, 0.2));
    color: #f8f4ed;
  }

  ${({ open }) =>
    !open &&
    `
      grid-template-columns: 1fr;
      justify-items: center;
      padding-inline: 8px;
    `}
`;

const ItemIndex = styled.div`
  width: 44px;
  height: 44px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-family: 'Bahnschrift', 'Segoe UI', sans-serif;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
`;

const ItemLabel = styled.div<{ open: boolean }>`
  display: ${({ open }) => (open ? 'block' : 'none')};
`;

const ItemTitle = styled.div`
  font-size: 14px;
  font-weight: 700;
  margin-bottom: 4px;
`;

const ItemText = styled.div`
  font-size: 12px;
  line-height: 1.5;
  color: rgba(216, 227, 234, 0.64);
`;

const Footer = styled.div<{ open: boolean }>`
  margin-top: auto;
  padding: 14px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.05);
  color: rgba(223, 232, 238, 0.78);
  display: ${({ open }) => (open ? 'block' : 'none')};
`;

interface SidebarProps {
  open: boolean;
}

const Sidebar: React.FC<SidebarProps> = ({ open }) => {
  const location = useLocation();

  return (
    <SidebarShell open={open}>
      <SidebarInner>
        <SectionLabel open={open}>Simulation Modules</SectionLabel>
        {moduleNavItems.map((item) => (
          <Item
            key={item.key}
            to={item.path}
            open={open}
            className={location.pathname === item.path ? 'active' : ''}
          >
            <ItemIndex>{item.icon}</ItemIndex>
            <ItemLabel open={open}>
              <ItemTitle>{item.label}</ItemTitle>
              <ItemText>{item.description}</ItemText>
            </ItemLabel>
          </Item>
        ))}
        <Footer open={open}>
          当前版本把六个实验板块统一收口为同一套交互框架，便于继续扩展评分、后端记录和三维可视化。
        </Footer>
      </SidebarInner>
    </SidebarShell>
  );
};

export default Sidebar;
