import { forwardRef } from 'react';
import styled from '@emotion/styled';
import { NavLink, useLocation } from 'react-router-dom';
import { SquaresFour, X } from '@phosphor-icons/react';
import { GridStage, NineGridContainer, NineGridTileCard } from '@/components/lobby/LabNineGrid';
import { LAB_BAY_CATALOG, OVERLAY_NINE_GRID_IDS } from '@/components/lobby/nineGridData';

const OverlayRoot = styled.aside<{ $open: boolean }>`
  position: fixed;
  inset: 0;
  z-index: ${({ theme }) => theme.zIndex.popover};
  display: grid;
  place-items: center;
  padding: 24px;
  background:
    radial-gradient(circle at 50% 18%, rgba(34, 211, 238, 0.14), transparent 48%),
    radial-gradient(circle at 20% 85%, rgba(16, 185, 129, 0.1), transparent 44%),
    rgba(4, 9, 18, 0.88);
  backdrop-filter: blur(20px);
  opacity: ${({ $open }) => ($open ? 1 : 0)};
  visibility: ${({ $open }) => ($open ? 'visible' : 'hidden')};
  pointer-events: ${({ $open }) => ($open ? 'auto' : 'none')};
  transition: opacity 200ms cubic-bezier(0.16, 1, 0.3, 1), visibility 200ms ease;

  @media (max-width: 768px) {
    padding: 14px;
    align-items: start;
    overflow-y: auto;
  }
`;

const PanelFrame = styled.div<{ $open: boolean }>`
  width: min(1120px, 100%);
  max-height: calc(100dvh - 48px);
  overflow-y: auto;
  padding: 22px 24px 24px;
  border: 1px solid rgba(56, 189, 248, 0.28);
  border-radius: 20px;
  background:
    linear-gradient(rgba(56, 189, 248, 0.045) 1px, transparent 1px),
    linear-gradient(90deg, rgba(56, 189, 248, 0.045) 1px, transparent 1px),
    rgba(8, 15, 27, 0.94);
  background-size: 32px 32px, 32px 32px, auto;
  box-shadow: 0 32px 84px rgba(2, 6, 14, 0.72), 0 0 44px rgba(34, 211, 238, 0.12);
  transform: ${({ $open }) => ($open ? 'scale(1) translateY(0)' : 'scale(0.96) translateY(10px)')};
  transition: transform 220ms cubic-bezier(0.16, 1, 0.3, 1);

  @media (max-width: 768px) {
    max-height: none;
    padding: 16px;
  }
`;

const HeaderBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
  padding-bottom: 14px;
  border-bottom: 1px solid rgba(56, 189, 248, 0.18);
`;

const TitleGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;

  strong {
    display: block;
    color: #f8fafc;
    font-size: 17px;
    letter-spacing: 0.02em;
  }

  span {
    display: block;
    margin-top: 2px;
    color: #67e8f9;
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 10px;
    letter-spacing: 0.14em;
  }
`;

const IconBadge = styled.div`
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(34, 211, 238, 0.42);
  border-radius: 10px;
  background: rgba(34, 211, 238, 0.14);
  color: #67e8f9;
`;

const CloseRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

const KeyHint = styled.span`
  padding: 4px 8px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  border-radius: 6px;
  background: rgba(15, 25, 41, 0.78);
  color: #94a3b8;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 10px;
  letter-spacing: 0.08em;

  @media (max-width: 640px) {
    display: none;
  }
`;

const CloseButton = styled.button`
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(148, 163, 184, 0.24);
  border-radius: 9px;
  background: rgba(15, 25, 41, 0.82);
  color: #cbd5e1;
  cursor: pointer;
  transition: border-color 140ms ease, color 140ms ease, background-color 140ms ease;

  &:hover {
    border-color: rgba(34, 211, 238, 0.55);
    background: rgba(34, 211, 238, 0.14);
    color: #f8fafc;
  }
`;

const TileLink = styled(NavLink)`
  display: block;
  text-decoration: none;
  border-radius: 15px;

  &:focus-visible {
    outline: 2px solid #22d3ee;
    outline-offset: 3px;
  }
`;

interface LabGridMenuProps {
  open: boolean;
  onClose: () => void;
}

export const LabGridMenu = forwardRef<HTMLElement, LabGridMenuProps>(({ open, onClose }, ref) => {
  const location = useLocation();

  return (
    <OverlayRoot
      id="app-navigation"
      ref={ref}
      $open={open}
      aria-hidden={!open}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <PanelFrame $open={open}>
        <HeaderBar>
          <TitleGroup>
            <IconBadge>
              <SquaresFour size={20} weight="duotone" aria-hidden="true" />
            </IconBadge>
            <div>
              <strong>三维虚拟实验室 · 九宫格传送矩阵</strong>
              <span>3D LAB TELEPORT MATRIX · SELECT CHAMBER</span>
            </div>
          </TitleGroup>

          <CloseRow>
            <KeyHint>ESC 返回场景</KeyHint>
            <CloseButton type="button" onClick={onClose} aria-label="关闭主导航" title="关闭九宫格导航">
              <X size={18} weight="bold" aria-hidden="true" />
            </CloseButton>
          </CloseRow>
        </HeaderBar>

        <nav aria-label="主导航">
          <GridStage>
            <NineGridContainer $compact>
              {OVERLAY_NINE_GRID_IDS.map((bayId) => {
                const bay = LAB_BAY_CATALOG[bayId];
                const isStructureAlias = bay.id === 'structure' && location.pathname === '/components';
                const isExactActive =
                  bay.path === '/'
                    ? location.pathname === '/'
                    : location.pathname === bay.path || isStructureAlias;

                return (
                  <TileLink
                    key={bay.id}
                    to={bay.path}
                    end={bay.path === '/'}
                    aria-current={isExactActive ? 'page' : undefined}
                    aria-label={bay.label}
                    title={bay.label}
                    onClick={onClose}
                  >
                    <NineGridTileCard bay={bay} active={isExactActive} compact />
                  </TileLink>
                );
              })}
            </NineGridContainer>
          </GridStage>
        </nav>
      </PanelFrame>
    </OverlayRoot>
  );
});

LabGridMenu.displayName = 'LabGridMenu';
