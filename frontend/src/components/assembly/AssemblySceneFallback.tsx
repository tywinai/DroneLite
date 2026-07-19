import styled from '@emotion/styled';
import type { AssemblyRenderItem } from './model';

const Scene = styled.div`
  position: relative;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  height: 100%;
  min-height: 560px;
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radii.md};
  background:
    linear-gradient(rgba(134, 170, 197, 0.11) 1px, transparent 1px),
    linear-gradient(90deg, rgba(134, 170, 197, 0.11) 1px, transparent 1px), #102333;
  background-size: 24px 24px;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: 540px;
  }
`;

const Arm = styled.div<{ $rotate: number }>`
  position: absolute;
  top: 50%;
  left: 50%;
  width: min(58vw, 280px);
  height: 10px;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(230, 239, 245, 0.88), rgba(92, 148, 193, 0.82));
  opacity: 0.84;
  transform: translate(-50%, -50%) rotate(${({ $rotate }) => $rotate}deg);
`;

const Core = styled.div<{ $installed: boolean }>`
  position: absolute;
  top: 50%;
  left: 50%;
  width: clamp(94px, 22vw, 120px);
  height: clamp(94px, 22vw, 120px);
  transform: translate(-50%, -50%);
  border: 2px solid ${({ $installed }) => ($installed ? '#6d96b5' : 'rgba(168, 196, 220, 0.32)')};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ $installed }) =>
    $installed ? 'rgba(219, 230, 237, 0.94)' : 'rgba(120, 148, 171, 0.2)'};
`;

const SlotButton = styled.button<{
  $x: number;
  $y: number;
  $active: boolean;
  $filled: boolean;
  $color: string;
}>`
  position: absolute;
  top: ${({ $y }) => `${$y}%`};
  left: ${({ $x }) => `${$x}%`};
  z-index: 3;
  min-width: 84px;
  min-height: 58px;
  padding: 6px 8px;
  transform: translate(-50%, -50%);
  border: 1px ${({ $filled }) => ($filled ? 'solid' : 'dashed')}
    ${({ $active, $filled }) =>
      $filled
        ? 'rgba(55, 163, 114, 0.55)'
        : $active
          ? 'rgba(244, 208, 139, 0.95)'
          : 'rgba(218, 233, 244, 0.38)'};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ $active, $filled, $color }) =>
    $filled ? `${$color}dd` : $active ? 'rgba(244, 208, 139, 0.18)' : 'rgba(228, 238, 245, 0.12)'};
  color: ${({ $filled }) => ($filled ? '#fff' : '#eef4f7')};
  cursor: ${({ $filled }) => ($filled ? 'default' : 'pointer')};
  text-align: left;
  font-size: 11px;
  font-weight: 700;

  &:focus-visible {
    outline: 2px solid #f4cf76;
    outline-offset: 2px;
  }
`;

const Notice = styled.div`
  position: absolute;
  right: 12px;
  bottom: 126px;
  max-width: min(360px, calc(100% - 120px));
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.1);
  color: rgba(240, 247, 250, 0.76);
  font-size: 11px;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    bottom: 132px;
    max-width: calc(100% - 24px);
  }
`;

export function AssemblySceneFallback({
  installed,
  pending,
  currentStepId,
  activeSlotId,
  onSelectSlot,
}: {
  installed: AssemblyRenderItem[];
  pending: AssemblyRenderItem[];
  currentStepId: string | null;
  activeSlotId: string | null;
  onSelectSlot: (slotId: string) => void;
}) {
  const frameInstalled = installed.some((item) => item.scene.stepId === 'frame');
  const parts = [...installed, ...pending.filter((item) => item.scene.stepId === currentStepId)];

  return (
    <Scene aria-label="装配工位简化视图">
      <Arm $rotate={0} />
      <Arm $rotate={90} />
      <Arm $rotate={45} />
      <Arm $rotate={-45} />
      <Core $installed={frameInstalled} />
      {parts.map((item) => {
        const [x, y] = item.target.fallback;
        const filled = installed.some((installedItem) => installedItem.id === item.id);
        const active =
          item.scene.stepId === currentStepId &&
          (!activeSlotId || item.target.slotId === activeSlotId);
        return (
          <SlotButton
            key={item.id}
            type="button"
            $x={x}
            $y={y}
            $active={active}
            $filled={filled}
            $color={item.scene.color}
            disabled={filled}
            aria-label={`${item.target.label}安装位${active ? '，当前步骤目标' : ''}${filled ? '，已安装' : ''}`}
            onClick={() => onSelectSlot(item.target.slotId)}
          >
            <div>{item.target.label}</div>
            <div style={{ marginTop: 4, fontWeight: 500, opacity: 0.86 }}>
              {filled ? '已安装' : active ? '当前目标，点击安装' : '可选择安装'}
            </div>
          </SlotButton>
        );
      })}
      <Notice>当前环境使用简化视图；物料选择、目标点击和键盘安装仍保持同一校验路径。</Notice>
    </Scene>
  );
}
