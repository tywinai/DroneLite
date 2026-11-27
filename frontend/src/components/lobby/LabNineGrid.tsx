import { useState, type MouseEvent, type ReactNode } from 'react';
import styled from '@emotion/styled';
import { ArrowUpRight } from '@phosphor-icons/react';
import type { NineGridBayDefinition } from './nineGridData';

const GridStage = styled.div`
  position: relative;
  perspective: 1400px;
`;

const NineGridContainer = styled.div<{ $compact?: boolean }>`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${({ $compact }) => ($compact ? '14px' : '18px')};
  transform-style: preserve-3d;

  @media (max-width: 980px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @media (max-width: 620px) {
    grid-template-columns: 1fr;
  }
`;

const RenderBackdrop = styled.img`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 44%;
  transform: scale(1.01);
  transition: transform 360ms cubic-bezier(0.16, 1, 0.3, 1), filter 260ms ease;
  pointer-events: none;
`;

const TileSurface = styled.div<{
  $accent: string;
  $active: boolean;
  $compact?: boolean;
}>`
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: ${({ $compact }) => ($compact ? '190px' : '244px')};
  padding: ${({ $compact }) => ($compact ? '12px 14px' : '14px 16px')};
  border: 1px solid
    ${({ $accent, $active }) => ($active ? $accent : 'rgba(148, 163, 184, 0.24)')};
  border-radius: 15px;
  background: #070d18;
  box-shadow: ${({ $accent, $active }) =>
    $active
      ? `0 20px 42px rgba(2, 6, 14, 0.62), 0 0 26px ${$accent}42, inset 0 1px 0 rgba(255,255,255,0.16)`
      : '0 16px 34px rgba(2, 6, 14, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.08)'};
  color: #f8fafc;
  transform-style: preserve-3d;
  transition:
    transform 180ms cubic-bezier(0.16, 1, 0.3, 1),
    border-color 180ms ease,
    box-shadow 180ms ease;
  cursor: pointer;
  overflow: hidden;

  &::before,
  &::after {
    content: '';
    position: absolute;
    z-index: 4;
    width: 12px;
    height: 12px;
    border-color: ${({ $accent, $active }) => ($active ? $accent : 'rgba(226, 232, 240, 0.42)')};
    border-style: solid;
    pointer-events: none;
    transition: border-color 180ms ease;
  }

  &::before {
    top: 8px;
    left: 8px;
    border-width: 2px 0 0 2px;
  }

  &::after {
    right: 8px;
    bottom: 8px;
    border-width: 0 2px 2px 0;
  }

  &:hover {
    border-color: ${({ $accent }) => $accent};
    box-shadow: ${({ $accent }) =>
      `0 26px 52px rgba(2, 6, 14, 0.68), 0 0 32px ${$accent}42, inset 0 1px 0 rgba(255,255,255,0.18)`};

    &::before,
    &::after {
      border-color: ${({ $accent }) => $accent};
    }

    img {
      transform: scale(1.08);
      filter: brightness(1.08) contrast(1.04);
    }
  }
`;

const CinematicScrim = styled.div<{ $accent: string }>`
  position: absolute;
  inset: 0;
  z-index: 1;
  background:
    radial-gradient(
      circle at var(--mx, 50%) var(--my, 30%),
      ${({ $accent }) => `${$accent}26`},
      transparent 52%
    ),
    linear-gradient(
      180deg,
      rgba(5, 10, 19, 0.42) 0%,
      rgba(5, 10, 19, 0.06) 34%,
      rgba(5, 10, 19, 0.62) 68%,
      rgba(5, 10, 19, 0.95) 100%
    );
  pointer-events: none;
`;

const TopMeta = styled.div`
  position: relative;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  transform: translateZ(18px);
`;

const BayCode = styled.span<{ $accent: string }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 6px;
  background: rgba(6, 12, 22, 0.72);
  color: ${({ $accent }) => $accent};
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.1em;
  backdrop-filter: blur(8px);

  &::before {
    content: '';
    width: 6px;
    height: 6px;
    border-radius: 999px;
    background: ${({ $accent }) => $accent};
    box-shadow: 0 0 8px ${({ $accent }) => $accent};
  }
`;

const BayTag = styled.span<{ $accent: string; $active: boolean }>`
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid ${({ $accent, $active }) => ($active ? $accent : 'rgba(255, 255, 255, 0.16)')};
  background: ${({ $accent, $active }) => ($active ? `${$accent}33` : 'rgba(6, 12, 22, 0.72)')};
  color: ${({ $active }) => ($active ? '#f8fafc' : '#e2e8f0')};
  font-size: 10px;
  font-weight: 700;
  backdrop-filter: blur(8px);
`;

const FooterBlock = styled.div`
  position: relative;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 8px;
  transform: translateZ(20px);
`;

const TitleRow = styled.div`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
`;

const BayTitle = styled.div`
  font-size: 17px;
  font-weight: 800;
  color: #f8fafc;
  letter-spacing: 0.01em;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.65);
`;

const BaySubtitle = styled.div`
  margin-top: 2px;
  color: rgba(226, 232, 240, 0.84);
  font-size: 12px;
  line-height: 1.4;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.65);
`;

const EnterIcon = styled.span<{ $accent: string }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid ${({ $accent }) => `${$accent}55`};
  border-radius: 7px;
  background: rgba(6, 12, 22, 0.74);
  color: ${({ $accent }) => $accent};
  backdrop-filter: blur(8px);
  flex-shrink: 0;
`;

export interface NineGridTileCardProps {
  bay: NineGridBayDefinition;
  active?: boolean;
  compact?: boolean;
  footerSlot?: ReactNode;
  onHover?: () => void;
  onLeave?: () => void;
}

export function NineGridTileCard({
  bay,
  active = false,
  compact = false,
  footerSlot,
  onHover,
  onLeave,
}: NineGridTileCardProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 30, hovered: false });

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - y) * 10,
      ry: (x - 0.5) * 11,
      mx: Math.round(x * 100),
      my: Math.round(y * 100),
      hovered: true,
    });
  };

  const handleMouseEnter = () => {
    setTilt((prev) => ({ ...prev, hovered: true }));
    onHover?.();
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, mx: 50, my: 30, hovered: false });
    onLeave?.();
  };

  const transformStyle = tilt.hovered
    ? `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) translateY(-4px) scale(1.015)`
    : 'rotateX(0deg) rotateY(0deg) translateY(0px) scale(1)';

  return (
    <TileSurface
      $accent={bay.accent}
      $active={active}
      $compact={compact}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={
        {
          transform: transformStyle,
          '--mx': `${tilt.mx}%`,
          '--my': `${tilt.my}%`,
        } as React.CSSProperties
      }
    >
      <RenderBackdrop src={bay.previewImage} alt="" aria-hidden="true" loading="eager" />
      <CinematicScrim $accent={bay.accent} />

      <TopMeta>
        <BayCode $accent={bay.accent}>{bay.code}</BayCode>
        <BayTag $accent={bay.accent} $active={active}>
          {active ? '当前实验舱' : bay.tag}
        </BayTag>
      </TopMeta>

      <FooterBlock>
        <TitleRow>
          <div>
            <BayTitle>{bay.label}</BayTitle>
            <BaySubtitle>{bay.subtitle}</BaySubtitle>
          </div>
          <EnterIcon $accent={bay.accent}>
            <ArrowUpRight size={15} weight="bold" aria-hidden="true" />
          </EnterIcon>
        </TitleRow>
        {footerSlot}
      </FooterBlock>
    </TileSurface>
  );
}

export { GridStage, NineGridContainer };
