import { forwardRef } from 'react';
import styled from '@emotion/styled';
import { NavLink, useLocation } from 'react-router-dom';
import { homeNavItem, moduleNavItems, scenarioNavItem, teacherNavItems, type ModuleNavItem } from './navigation';
import { useStore } from '@/store';

const SidebarShell = styled.aside<{ collapsed: boolean; mobileOpen: boolean; $training: boolean }>`
  grid-area: sidebar;
  position: sticky;
  top: ${({ theme, $training }) => ($training ? theme.sizes.trainingTopbar : theme.sizes.topbar)};
  height: calc(100dvh - ${({ theme, $training }) => ($training ? theme.sizes.trainingTopbar : theme.sizes.topbar)});
  width: ${({ theme, collapsed }) => (collapsed ? theme.sizes.sidebarCollapsed : theme.sizes.sidebarExpanded)};
  border-right: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.surface};
  transition: transform ${({ theme }) => theme.transitions.normal};

  @media (min-width: ${({ theme }) => theme.breakpoints.mobile}) and (max-width: 1199px) {
    width: ${({ theme }) => theme.sizes.sidebarCollapsed};
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    position: fixed;
    z-index: ${({ theme }) => theme.zIndex.drawer};
    top: 0;
    left: 0;
    width: min(84vw, 320px);
    height: 100dvh;
    box-shadow: ${({ theme }) => theme.shadows.overlay};
    transform: translateX(${({ mobileOpen }) => (mobileOpen ? '0' : '-105%')});
    visibility: ${({ mobileOpen }) => (mobileOpen ? 'visible' : 'hidden')};
    pointer-events: ${({ mobileOpen }) => (mobileOpen ? 'auto' : 'none')};
  }
`;

const Nav = styled.nav`
  height: 100%;
  overflow-y: auto;
  padding: ${({ theme }) => theme.spacing[4]} ${({ theme }) => theme.spacing[3]};
`;

const NavSection = styled.div`
  & + & {
    margin-top: ${({ theme }) => theme.spacing[5]};
    padding-top: ${({ theme }) => theme.spacing[4]};
    border-top: 1px solid ${({ theme }) => theme.colors.border};
  }
`;

const SectionLabel = styled.div<{ $hidden: boolean }>`
  display: ${({ $hidden }) => ($hidden ? 'none' : 'block')};
  padding: 0 ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[2]};
  color: ${({ theme }) => theme.colors.textSubtle};
  font-size: 11px;
  font-weight: 700;

  @media (min-width: ${({ theme }) => theme.breakpoints.mobile}) and (max-width: 1199px) {
    display: none;
  }
`;

const Item = styled(NavLink, {
  shouldForwardProp: (prop) => prop !== '$compact',
})<{ $compact: boolean }>`
  min-height: 48px;
  display: grid;
  grid-template-columns: ${({ $compact }) => ($compact ? '1fr' : '24px minmax(0, 1fr)')};
  align-items: center;
  justify-items: ${({ $compact }) => ($compact ? 'center' : 'stretch')};
  gap: ${({ theme }) => theme.spacing[3]};
  margin-bottom: ${({ theme }) => theme.spacing[1]};
  padding: 0 ${({ $compact, theme }) => ($compact ? theme.spacing[2] : theme.spacing[3])};
  border-radius: ${({ theme }) => theme.radii.sm};
  color: ${({ theme }) => theme.colors.textMuted};
  transition:
    background-color ${({ theme }) => theme.transitions.fast},
    color ${({ theme }) => theme.transitions.fast};

  &:hover {
    background: ${({ theme }) => theme.colors.surfaceSubtle};
    color: ${({ theme }) => theme.colors.text};
  }

  &[aria-current='page'] {
    background: ${({ theme }) => theme.colors.accentSubtle};
    color: ${({ theme }) => theme.colors.accent};
  }

  @media (min-width: ${({ theme }) => theme.breakpoints.mobile}) and (max-width: 1199px) {
    grid-template-columns: 1fr;
    justify-items: center;
    padding-inline: ${({ theme }) => theme.spacing[2]};
  }
`;

const Label = styled.span<{ $hidden: boolean }>`
  display: ${({ $hidden }) => ($hidden ? 'none' : 'block')};
  overflow: hidden;
  font-size: 14px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;

  @media (min-width: ${({ theme }) => theme.breakpoints.mobile}) and (max-width: 1199px) {
    display: none;
  }
`;

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  training: boolean;
  onNavigate: () => void;
}

function NavItem({ item, compact, onNavigate }: { item: ModuleNavItem; compact: boolean; onNavigate: () => void }) {
  const Icon = item.icon;
  const location = useLocation();
  const isStructureAlias = item.key === 'structure' && location.pathname === '/components';

  return (
    <Item
      to={item.path}
      end={item.key === 'home' || item.key === 'teacher-home'}
      $compact={compact}
      aria-current={isStructureAlias ? 'page' : undefined}
      aria-label={item.label}
      title={item.label}
      onClick={onNavigate}
    >
      <Icon size={21} weight="regular" aria-hidden="true" />
      <Label $hidden={compact}>{item.label}</Label>
    </Item>
  );
}

const Sidebar = forwardRef<HTMLElement, SidebarProps>(({ collapsed, mobileOpen, training, onNavigate }, ref) => {
  const role = useStore((state) => state.user?.role);
  const trainingItems = moduleNavItems.filter((item) => item.group === 'training');
  const recordItems = moduleNavItems.filter((item) => item.group === 'records');

  const compact = mobileOpen ? false : collapsed;

  return (
    <SidebarShell id="app-navigation" ref={ref} collapsed={collapsed} mobileOpen={mobileOpen} $training={training}>
      <Nav aria-label="主导航">
        {role === 'teacher' ? (
          <NavSection>
            <SectionLabel $hidden={compact}>教师工作台</SectionLabel>
            {teacherNavItems.map((item) => (
              <NavItem key={item.key} item={item} compact={compact} onNavigate={onNavigate} />
            ))}
          </NavSection>
        ) : (
          <>
            <NavSection>
              <SectionLabel $hidden={compact}>工作台</SectionLabel>
              <NavItem item={homeNavItem} compact={compact} onNavigate={onNavigate} />
            </NavSection>
            <NavSection>
              <SectionLabel $hidden={compact}>实训模块</SectionLabel>
              {trainingItems.map((item) => (
                <NavItem key={item.key} item={item} compact={compact} onNavigate={onNavigate} />
              ))}
              <NavItem item={scenarioNavItem} compact={compact} onNavigate={onNavigate} />
            </NavSection>
            <NavSection>
              <SectionLabel $hidden={compact}>学习记录</SectionLabel>
              {recordItems.map((item) => (
                <NavItem key={item.key} item={item} compact={compact} onNavigate={onNavigate} />
              ))}
            </NavSection>
          </>
        )}
      </Nav>
    </SidebarShell>
  );
});

Sidebar.displayName = 'Sidebar';

export default Sidebar;
