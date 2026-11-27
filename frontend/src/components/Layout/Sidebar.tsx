import { forwardRef } from 'react';
import styled from '@emotion/styled';
import { NavLink, useLocation } from 'react-router-dom';
import { homeNavItem, moduleNavItems, scenarioNavItem, teacherNavItems, type ModuleNavItem } from './navigation';
import { useStore } from '@/store';

const SidebarShell = styled.aside<{ collapsed: boolean; mobileOpen: boolean; $training: boolean; $labTheme: boolean }>`
  grid-area: sidebar;
  position: sticky;
  top: ${({ theme, $training }) => ($training ? theme.sizes.trainingTopbar : theme.sizes.topbar)};
  height: calc(100dvh - ${({ theme, $training }) => ($training ? theme.sizes.trainingTopbar : theme.sizes.topbar)});
  width: ${({ theme, collapsed }) => (collapsed ? theme.sizes.sidebarCollapsed : theme.sizes.sidebarExpanded)};
  border-right: 1px solid ${({ theme, $labTheme }) => ($labTheme ? theme.lab.border : theme.colors.border)};
  background: ${({ theme, $labTheme }) =>
    $labTheme
      ? 'linear-gradient(180deg, #09111d 0%, #070d17 100%)'
      : theme.colors.surface};
  transition: width ${({ theme }) => theme.transitions.normal}, transform ${({ theme }) => theme.transitions.normal};

  @media (min-width: ${({ theme }) => theme.breakpoints.mobile}) and (max-width: 1199px) {
    width: ${({ theme }) => theme.sizes.sidebarCollapsed};
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    position: fixed;
    z-index: ${({ theme }) => theme.zIndex.drawer};
    top: 0;
    left: 0;
    width: min(84vw, 300px);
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
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[2]};
`;

const NavSection = styled.div<{ $labTheme: boolean }>`
  & + & {
    margin-top: ${({ theme }) => theme.spacing[4]};
    padding-top: ${({ theme }) => theme.spacing[3]};
    border-top: 1px solid ${({ theme, $labTheme }) => ($labTheme ? theme.lab.borderMuted : theme.colors.border)};
  }
`;

const SectionLabel = styled.div<{ $hidden: boolean; $labTheme: boolean }>`
  display: ${({ $hidden }) => ($hidden ? 'none' : 'block')};
  padding: 0 ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[2]};
  color: ${({ theme, $labTheme }) => ($labTheme ? theme.lab.textSubtle : theme.colors.textSubtle)};
  font-family: ${({ theme, $labTheme }) => ($labTheme ? theme.typography.mono : theme.typography.sans)};
  font-size: 10px;
  font-weight: 700;
  letter-spacing: ${({ $labTheme }) => ($labTheme ? '0.12em' : '0')};
  text-transform: uppercase;

  @media (min-width: ${({ theme }) => theme.breakpoints.mobile}) and (max-width: 1199px) {
    display: none;
  }
`;

const Item = styled(NavLink, {
  shouldForwardProp: (prop) => prop !== '$compact' && prop !== '$labTheme',
})<{ $compact: boolean; $labTheme: boolean }>`
  position: relative;
  min-height: 42px;
  display: grid;
  grid-template-columns: ${({ $compact }) => ($compact ? '1fr' : '22px minmax(0, 1fr)')};
  align-items: center;
  justify-items: ${({ $compact }) => ($compact ? 'center' : 'stretch')};
  gap: ${({ theme }) => theme.spacing[3]};
  margin-bottom: 4px;
  padding: 0 ${({ $compact, theme }) => ($compact ? theme.spacing[2] : theme.spacing[3])};
  border: 1px solid transparent;
  border-radius: ${({ theme }) => theme.radii.sm};
  color: ${({ theme, $labTheme }) => ($labTheme ? theme.lab.textMuted : theme.colors.textMuted)};
  transition:
    background-color ${({ theme }) => theme.transitions.fast},
    border-color ${({ theme }) => theme.transitions.fast},
    color ${({ theme }) => theme.transitions.fast},
    box-shadow ${({ theme }) => theme.transitions.fast};

  &:hover {
    background: ${({ theme, $labTheme }) => ($labTheme ? 'rgba(34, 211, 238, 0.08)' : theme.colors.surfaceSubtle)};
    border-color: ${({ $labTheme }) => ($labTheme ? 'rgba(34, 211, 238, 0.16)' : 'transparent')};
    color: ${({ theme, $labTheme }) => ($labTheme ? theme.lab.text : theme.colors.text)};
  }

  &[aria-current='page'] {
    background: ${({ theme, $labTheme }) => ($labTheme ? 'rgba(34, 211, 238, 0.14)' : theme.colors.accentSubtle)};
    border-color: ${({ $labTheme }) => ($labTheme ? 'rgba(34, 211, 238, 0.34)' : 'transparent')};
    color: ${({ theme, $labTheme }) => ($labTheme ? '#67e8f9' : theme.colors.accent)};
    box-shadow: ${({ $labTheme }) =>
      $labTheme ? 'inset 3px 0 0 #22d3ee, 0 0 18px rgba(34, 211, 238, 0.12)' : 'none'};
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
  font-size: 13px;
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
  labTheme: boolean;
  onNavigate: () => void;
}

function NavItem({
  item,
  compact,
  labTheme,
  onNavigate,
}: {
  item: ModuleNavItem;
  compact: boolean;
  labTheme: boolean;
  onNavigate: () => void;
}) {
  const Icon = item.icon;
  const location = useLocation();
  const isStructureAlias = item.key === 'structure' && location.pathname === '/components';

  return (
    <Item
      to={item.path}
      end={item.key === 'home' || item.key === 'teacher-home'}
      $compact={compact}
      $labTheme={labTheme}
      aria-current={isStructureAlias ? 'page' : undefined}
      aria-label={item.label}
      title={item.label}
      onClick={onNavigate}
    >
      <Icon size={20} weight={labTheme ? 'duotone' : 'regular'} aria-hidden="true" />
      <Label $hidden={compact}>{item.label}</Label>
    </Item>
  );
}

const Sidebar = forwardRef<HTMLElement, SidebarProps>(({ collapsed, mobileOpen, training, labTheme, onNavigate }, ref) => {
  const role = useStore((state) => state.user?.role);
  const trainingItems = moduleNavItems.filter((item) => item.group === 'training');
  const recordItems = moduleNavItems.filter((item) => item.group === 'records');

  const compact = mobileOpen ? false : collapsed;

  return (
    <SidebarShell
      id="app-navigation"
      ref={ref}
      collapsed={collapsed}
      mobileOpen={mobileOpen}
      $training={training}
      $labTheme={labTheme}
    >
      <Nav aria-label="主导航">
        {role === 'teacher' ? (
          <NavSection $labTheme={labTheme}>
            <SectionLabel $hidden={compact} $labTheme={labTheme}>教师工作台</SectionLabel>
            {teacherNavItems.map((item) => (
              <NavItem key={item.key} item={item} compact={compact} labTheme={labTheme} onNavigate={onNavigate} />
            ))}
          </NavSection>
        ) : (
          <>
            <NavSection $labTheme={labTheme}>
              <SectionLabel $hidden={compact} $labTheme={labTheme}>LAB LOBBY</SectionLabel>
              <NavItem item={homeNavItem} compact={compact} labTheme={labTheme} onNavigate={onNavigate} />
            </NavSection>
            <NavSection $labTheme={labTheme}>
              <SectionLabel $hidden={compact} $labTheme={labTheme}>SIMULATION PODS</SectionLabel>
              {trainingItems.map((item) => (
                <NavItem key={item.key} item={item} compact={compact} labTheme={labTheme} onNavigate={onNavigate} />
              ))}
              <NavItem item={scenarioNavItem} compact={compact} labTheme={labTheme} onNavigate={onNavigate} />
            </NavSection>
            <NavSection $labTheme={labTheme}>
              <SectionLabel $hidden={compact} $labTheme={labTheme}>TELEMETRY</SectionLabel>
              {recordItems.map((item) => (
                <NavItem key={item.key} item={item} compact={compact} labTheme={labTheme} onNavigate={onNavigate} />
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
