import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { css, keyframes } from '@emotion/react';
import styled from '@emotion/styled';
import { IconButton } from '@/components/ui/primitives';

const backdropFadeIn = keyframes`
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
`;

const dialogEnter = keyframes`
  from {
    opacity: 0;
    transform: translate(-50%, -48%) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
`;

const drawerEnter = keyframes`
  from {
    opacity: 0;
    transform: translateX(18px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
`;

export const LabOverlayBackdrop = styled.button`
  position: fixed;
  inset: ${({ theme }) => theme.sizes.trainingTopbar} 0 0;
  z-index: ${({ theme }) => theme.zIndex.drawerBackdrop};
  border: 0;
  background:
    radial-gradient(circle at 50% 24%, rgba(34, 211, 238, 0.08), transparent 52%),
    rgba(3, 8, 17, 0.72);
  backdrop-filter: blur(10px);
  cursor: default;
  animation: ${backdropFadeIn} 180ms cubic-bezier(0.16, 1, 0.3, 1) both;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    inset: 0;
  }
`;

const StyledLabOverlaySurface = styled('aside', {
  shouldForwardProp: (prop) =>
    prop !== '$dialog' && prop !== '$dialogWidth' && prop !== '$drawerWidth',
})<{
  $dialog: boolean;
  $dialogWidth?: string;
  $drawerWidth?: string;
}>`
  position: fixed;
  z-index: ${({ theme }) => theme.zIndex.drawer};
  display: flex;
  min-width: 0;
  flex-direction: column;
  overflow: hidden;
  background:
    linear-gradient(180deg, rgba(34, 211, 238, 0.045) 0%, transparent 120px),
    rgba(9, 17, 30, 0.95);
  color: ${({ theme }) => theme.lab.text};
  backdrop-filter: blur(20px);
  box-shadow:
    0 28px 72px rgba(2, 6, 14, 0.72),
    0 0 36px rgba(34, 211, 238, 0.08),
    inset 0 1px 0 rgba(103, 232, 249, 0.14);

  ${({ $dialog, $dialogWidth = '580px', $drawerWidth = '460px', theme }) =>
    $dialog
      ? css`
          top: 50%;
          left: 50%;
          width: min(${$dialogWidth}, calc(100vw - 32px));
          max-height: calc(100dvh - 32px);
          border: 1px solid rgba(56, 189, 248, 0.32);
          border-radius: ${theme.radii.lg};
          transform: translate(-50%, -50%);
          animation: ${dialogEnter} 200ms cubic-bezier(0.16, 1, 0.3, 1) both;

          &::before {
            content: '';
            position: absolute;
            top: 0;
            left: 20px;
            right: 20px;
            height: 1px;
            background: linear-gradient(
              90deg,
              transparent,
              rgba(34, 211, 238, 0.65),
              transparent
            );
            pointer-events: none;
          }
        `
      : css`
          top: ${theme.sizes.trainingTopbar};
          right: 0;
          bottom: 0;
          width: min(${$drawerWidth}, calc(100vw - ${theme.sizes.sidebarCollapsed}));
          border-left: 1px solid rgba(56, 189, 248, 0.28);
          animation: ${drawerEnter} 200ms cubic-bezier(0.16, 1, 0.3, 1) both;
        `}

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    ${({ $dialog, theme }) =>
      $dialog
        ? null
        : css`
            top: auto;
            left: 0;
            width: 100%;
            max-height: min(82dvh, 720px);
            border-top: 1px solid rgba(56, 189, 248, 0.3);
            border-left: 0;
            border-radius: ${theme.radii.lg} ${theme.radii.lg} 0 0;
            animation: none;
          `}
  }
`;

export interface LabOverlaySurfaceProps extends ComponentPropsWithoutRef<'aside'> {
  $dialog: boolean;
  $dialogWidth?: string;
  $drawerWidth?: string;
}

export const LabOverlaySurface = forwardRef<HTMLElement, LabOverlaySurfaceProps>(
  function LabOverlaySurface(props, ref) {
    return <StyledLabOverlaySurface ref={ref} data-lab-overlay="true" {...props} />;
  }
);

export const LabOverlayHeader = styled.div`
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: 14px 20px;
  border-bottom: 1px solid rgba(56, 189, 248, 0.16);
  background: rgba(14, 23, 38, 0.62);

  strong,
  h2 {
    margin: 0;
    color: #f8fafc;
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.01em;
  }

  p {
    margin: 3px 0 0;
    color: ${({ theme }) => theme.lab.textMuted};
    font-size: 12px;
    line-height: 1.4;
  }
`;

export const LabOverlayClose = styled(IconButton)`
  width: 34px;
  height: 34px;
  min-height: 34px;
  flex-shrink: 0;
  border: 1px solid rgba(148, 163, 184, 0.22);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(15, 25, 41, 0.78);
  color: #cbd5e1;

  &:hover:not(:disabled) {
    border-color: ${({ theme }) => theme.lab.accent};
    background: rgba(34, 211, 238, 0.12);
    color: #f8fafc;
  }
`;

export const LabOverlayBody = styled.div`
  min-height: 0;
  flex: 1;
  overflow: auto;
  padding: 20px;
  scrollbar-width: thin;
  scrollbar-color: rgba(56, 189, 248, 0.32) transparent;

  &::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  &::-webkit-scrollbar-thumb {
    border-radius: 999px;
    background: rgba(56, 189, 248, 0.28);
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }
`;

export const LabOverlayFooter = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: 14px 20px;
  border-top: 1px solid rgba(56, 189, 248, 0.16);
  background: rgba(6, 12, 22, 0.76);
`;
