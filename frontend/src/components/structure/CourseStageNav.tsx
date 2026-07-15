import styled from '@emotion/styled';
import { StatusBadge } from '@/components/ui/primitives';
import type { CourseStage } from './model';

const Nav = styled.nav`
  width: 100%; max-width: 100%; min-width: 0;
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  @media (max-width: 1100px) { display: flex; overflow-x: auto; padding-bottom: 4px; }
`;
const Stage = styled.button<{ $active: boolean }>`
  min-height: 64px; padding: 10px 12px; border: 1px solid ${({ theme, $active }) => $active ? theme.colors.accent : theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.sm}; background: ${({ theme, $active }) => $active ? theme.colors.accentSubtle : theme.colors.surface};
  color: ${({ theme }) => theme.colors.text}; text-align: left; cursor: pointer;
  &:disabled { cursor: not-allowed; opacity: .52; }
  @media (max-width: 1100px) { min-width: 180px; flex: 0 0 180px; }
`;

export function CourseStageNav({ stages, activeId, completedIds, maxUnlockedIndex, onSelect }: {
  stages: CourseStage[]; activeId: string; completedIds: Set<string>; maxUnlockedIndex: number; onSelect: (id: string) => void;
}) {
  return <Nav aria-label="课程阶段">{stages.map((stage, index) => <Stage key={stage.id} type="button" $active={stage.id === activeId} disabled={index > maxUnlockedIndex} aria-current={stage.id === activeId ? 'step' : undefined} onClick={() => onSelect(stage.id)}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><strong>{index + 1}. {stage.shortTitle}</strong><StatusBadge tone={completedIds.has(stage.id) ? 'success' : stage.id === activeId ? 'info' : 'neutral'}>{completedIds.has(stage.id) ? '已完成' : `${stage.estimatedMinutes} 分钟`}</StatusBadge></div>
    <div style={{ marginTop: 6, fontSize: 12 }}>{stage.objective}</div>
  </Stage>)}</Nav>;
}
