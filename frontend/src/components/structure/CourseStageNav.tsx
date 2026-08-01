import styled from '@emotion/styled';
import type { CourseStage } from './model';

const Nav = styled.nav`
  width: 100%;
  max-width: 100%;
  min-width: 0;
  display: flex;
  gap: ${({ theme }) => theme.spacing[2]};
  overflow-x: auto;
  overscroll-behavior-inline: contain;
  padding-bottom: 6px;
  scroll-snap-type: x proximity;
  scrollbar-width: thin;
  scrollbar-color: ${({ theme }) => `${theme.colors.borderStrong} transparent`};

  &::-webkit-scrollbar {
    height: 6px;
  }

  &::-webkit-scrollbar-thumb {
    border-radius: ${({ theme }) => theme.radii.full};
    background: ${({ theme }) => theme.colors.borderStrong};
  }
`;

const Stage = styled.button<{ $active: boolean }>`
  width: 168px;
  min-width: 168px;
  min-height: 40px;
  flex: 0 0 168px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: 5px 9px;
  border: 1px solid
    ${({ theme, $active }) => ($active ? theme.colors.accent : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, $active }) =>
    $active ? theme.colors.accentSubtle : theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  scroll-snap-align: start;
  text-align: left;
  cursor: pointer;

  &:disabled {
    cursor: not-allowed;
    opacity: 0.52;
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.focusRing};
    outline-offset: 2px;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 156px;
    min-width: 156px;
    min-height: 44px;
    flex-basis: 156px;
  }
`;

const StageName = styled.strong`
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;

  @media (min-width: ${({ theme }) => theme.breakpoints.mobile}) {
    font-size: 12px;
  }
`;

const StageState = styled.span<{ $active: boolean; $completed: boolean }>`
  flex: 0 0 auto;
  color: ${({ theme, $active, $completed }) =>
    $completed ? theme.colors.success : $active ? theme.colors.accent : theme.colors.textMuted};
  font-size: 11px;
  font-weight: 650;
  white-space: nowrap;
`;

export function CourseStageNav({
  stages,
  activeId,
  completedIds,
  maxUnlockedIndex,
  onSelect,
}: {
  stages: CourseStage[];
  activeId: string;
  completedIds: Set<string>;
  maxUnlockedIndex: number;
  onSelect: (id: string) => void;
}) {
  return (
    <Nav aria-label="课程阶段">
      {stages.map((stage, index) => {
        const active = stage.id === activeId;
        const completed = completedIds.has(stage.id);
        const locked = index > maxUnlockedIndex;
        const state = completed ? '完成' : locked ? '锁定' : active ? '当前' : `${stage.estimatedMinutes}分钟`;

        return (
          <Stage
            key={stage.id}
            type="button"
            $active={active}
            disabled={locked}
            aria-current={active ? 'step' : undefined}
            aria-label={`${index + 1}. ${stage.shortTitle}，${state}`}
            onClick={() => onSelect(stage.id)}
          >
            <StageName>{index + 1}. {stage.shortTitle}</StageName>
            <StageState $active={active} $completed={completed}>{state}</StageState>
          </Stage>
        );
      })}
    </Nav>
  );
}
