import styled from '@emotion/styled';

export const PageShell = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-height: 100%;
`;

export const Hero = styled.section`
  position: relative;
  overflow: hidden;
  padding: 28px;
  border-radius: 28px;
  background:
    radial-gradient(circle at top left, rgba(38, 84, 124, 0.42), transparent 32%),
    radial-gradient(circle at bottom right, rgba(173, 127, 61, 0.24), transparent 28%),
    linear-gradient(135deg, #081726 0%, #10253a 54%, #18324c 100%);
  border: 1px solid rgba(135, 164, 191, 0.2);
  box-shadow: 0 22px 48px rgba(6, 17, 28, 0.34);
  color: #f3f5f7;
`;

export const HeroEyebrow = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #cfe2f0;
  font-size: 12px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
`;

export const HeroTitle = styled.h1`
  margin: 16px 0 8px;
  font-size: clamp(28px, 3.6vw, 44px);
  line-height: 1.05;
  font-family: 'Segoe UI Variable Display', 'Bahnschrift', 'Segoe UI', sans-serif;
  font-weight: 700;
  color: #f7f4ee;
`;

export const HeroText = styled.p`
  max-width: 760px;
  margin: 0;
  color: rgba(236, 242, 247, 0.8);
  font-size: 15px;
  line-height: 1.7;
`;

export const StatGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 12px;
  margin-top: 22px;
`;

export const StatCard = styled.div`
  padding: 16px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(12px);
`;

export const StatLabel = styled.div`
  font-size: 12px;
  color: rgba(216, 228, 238, 0.72);
  margin-bottom: 8px;
`;

export const StatValue = styled.div`
  font-family: 'Bahnschrift', 'Segoe UI', sans-serif;
  font-size: 28px;
  font-weight: 700;
  line-height: 1;
`;

export const LayoutGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(320px, 0.9fr);
  gap: 20px;

  @media (max-width: 1180px) {
    grid-template-columns: 1fr;
  }
`;

export const Panel = styled.section<{ tone?: 'light' | 'dark' | 'accent' }>`
  padding: 20px;
  border-radius: 24px;
  border: 1px solid
    ${({ tone }) =>
      tone === 'dark'
        ? 'rgba(143, 170, 192, 0.16)'
        : tone === 'accent'
        ? 'rgba(190, 146, 78, 0.28)'
        : 'rgba(18, 41, 61, 0.08)'};
  background:
    ${({ tone }) =>
      tone === 'dark'
        ? 'linear-gradient(180deg, rgba(7, 22, 35, 0.96), rgba(11, 29, 44, 0.92))'
        : tone === 'accent'
        ? 'linear-gradient(180deg, rgba(252, 247, 239, 0.98), rgba(247, 240, 226, 0.98))'
        : 'linear-gradient(180deg, rgba(255, 255, 255, 0.96), rgba(247, 250, 252, 0.98))'};
  box-shadow:
    ${({ tone }) =>
      tone === 'dark'
        ? '0 24px 42px rgba(6, 18, 29, 0.28)'
        : '0 20px 34px rgba(17, 36, 54, 0.08)'};
  color: ${({ tone }) => (tone === 'dark' ? '#f0f4f7' : '#0d1f2e')};
`;

export const PanelHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 16px;
`;

export const PanelTitle = styled.h2`
  margin: 0;
  font-size: 18px;
  font-family: 'Segoe UI Variable Display', 'Bahnschrift', 'Segoe UI', sans-serif;
  font-weight: 700;
  color: inherit;
`;

export const PanelText = styled.p`
  margin: 6px 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: inherit;
  opacity: 0.72;
`;

export const Badge = styled.span<{ tone?: 'blue' | 'green' | 'amber' | 'red' | 'slate' }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  background:
    ${({ tone }) =>
      tone === 'green'
        ? 'rgba(31, 124, 90, 0.12)'
        : tone === 'amber'
        ? 'rgba(188, 134, 49, 0.14)'
        : tone === 'red'
        ? 'rgba(175, 52, 52, 0.14)'
        : tone === 'slate'
        ? 'rgba(72, 92, 112, 0.12)'
        : 'rgba(43, 102, 180, 0.12)'};
  color:
    ${({ tone }) =>
      tone === 'green'
        ? '#166b4b'
        : tone === 'amber'
        ? '#8c6114'
        : tone === 'red'
        ? '#a03939'
        : tone === 'slate'
        ? '#496278'
        : '#245f9b'};
`;

export const ButtonRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
`;

export const Button = styled.button<{
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
}>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 11px 16px;
  border-radius: 14px;
  border: 1px solid
    ${({ variant }) =>
      variant === 'secondary'
        ? 'rgba(15, 43, 67, 0.16)'
        : variant === 'ghost'
        ? 'transparent'
        : variant === 'danger'
        ? 'rgba(167, 64, 64, 0.18)'
        : 'rgba(28, 85, 143, 0.18)'};
  background:
    ${({ variant }) =>
      variant === 'secondary'
        ? '#f7f8fa'
        : variant === 'ghost'
        ? 'transparent'
        : variant === 'danger'
        ? '#b44747'
        : '#1f6eb4'};
  color:
    ${({ variant }) =>
      variant === 'secondary' || variant === 'ghost' ? '#10263a' : '#f7f5f0'};
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition:
    transform 160ms ease,
    box-shadow 160ms ease,
    background 160ms ease;

  &:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 12px 20px rgba(15, 43, 67, 0.12);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    box-shadow: none;
  }
`;

export const PillTabs = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
`;

export const PillTab = styled.button<{ active?: boolean }>`
  padding: 10px 14px;
  border-radius: 14px;
  border: 1px solid ${({ active }) => (active ? 'rgba(43, 102, 180, 0.3)' : 'rgba(15, 43, 67, 0.1)')};
  background: ${({ active }) => (active ? 'rgba(43, 102, 180, 0.12)' : 'rgba(255, 255, 255, 0.72)')};
  color: ${({ active }) => (active ? '#204f81' : '#28445d')};
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 160ms ease;

  &:hover {
    transform: translateY(-1px);
  }
`;

export const SoftGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
`;

export const SoftCard = styled.div<{ selected?: boolean }>`
  padding: 16px;
  border-radius: 18px;
  border: 1px solid ${({ selected }) => (selected ? 'rgba(43, 102, 180, 0.28)' : 'rgba(15, 43, 67, 0.08)')};
  background: ${({ selected }) => (selected ? 'rgba(240, 246, 251, 0.98)' : 'rgba(255, 255, 255, 0.92)')};
  box-shadow: ${({ selected }) => (selected ? '0 12px 24px rgba(31, 110, 180, 0.12)' : 'none')};
  transition: all 160ms ease;
`;

export const ProgressBar = styled.div`
  width: 100%;
  height: 10px;
  border-radius: 999px;
  overflow: hidden;
  background: rgba(17, 41, 61, 0.08);
`;

export const ProgressFill = styled.div<{ value: number; tone?: 'blue' | 'green' | 'amber' | 'red' }>`
  height: 100%;
  width: ${({ value }) => `${Math.max(0, Math.min(value, 100))}%`};
  border-radius: 999px;
  background:
    ${({ tone }) =>
      tone === 'green'
        ? 'linear-gradient(90deg, #1b8a66, #31b888)'
        : tone === 'amber'
        ? 'linear-gradient(90deg, #b67b22, #e0ab46)'
        : tone === 'red'
        ? 'linear-gradient(90deg, #b44747, #de7575)'
        : 'linear-gradient(90deg, #1f6eb4, #4d93d2)'};
  transition: width 220ms ease;
`;
