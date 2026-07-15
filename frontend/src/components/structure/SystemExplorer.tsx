import styled from '@emotion/styled';
import type { SystemDefinition } from './model';

const Grid = styled.div`display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: ${({ theme }) => theme.spacing[2]};`;
const Card = styled.button<{ $active: boolean; $color: string }>`
  min-height: 92px; padding: 12px; border: 1px solid ${({ theme, $active }) => $active ? theme.colors.accent : theme.colors.border}; border-left: 5px solid ${({ $color }) => $color};
  border-radius: ${({ theme }) => theme.radii.sm}; background: ${({ theme, $active }) => $active ? theme.colors.accentSubtle : theme.colors.surface}; color: ${({ theme }) => theme.colors.text}; text-align: left; cursor: pointer;
`;
export function SystemExplorer({ systems, selectedId, visitedIds, onSelect }: { systems: SystemDefinition[]; selectedId: string | null; visitedIds: Set<string>; onSelect: (id: string) => void }) {
  return <Grid>{systems.map((system) => <Card key={system.id} type="button" $active={selectedId === system.id} $color={system.color} aria-pressed={selectedId === system.id} onClick={() => onSelect(system.id)}><strong>{system.name}</strong><div style={{ marginTop: 6, fontSize: 12, lineHeight: 1.55 }}>{system.summary}</div><div style={{ marginTop: 7, fontSize: 11 }}>{visitedIds.has(system.id) ? '已查看' : '点击查看所属部件'}</div></Card>)}</Grid>;
}
