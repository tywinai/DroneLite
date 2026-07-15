import styled from '@emotion/styled';
import { Panel, Stack, StatusBadge } from '@/components/ui/primitives';
import type { StructureComponentDefinition, SystemDefinition } from './model';
import { sourceLabels } from './model';

const Box = styled(Panel)`padding: ${({ theme }) => theme.spacing[4]};`;
const List = styled.ul`margin: 8px 0 0; padding-left: 20px; color: ${({ theme }) => theme.colors.textMuted}; font-size: 13px; line-height: 1.7;`;
const ParameterCard = styled.div`
  padding: 10px;
  border-radius: 8px;
  background: ${({ theme }) => theme.colors.surfaceSubtle};
`;
export function ComponentInspector({ component, system }: { component: StructureComponentDefinition; system?: SystemDefinition }) {
  return <Box><Stack gap={4}><div><StatusBadge tone="info">{system?.name ?? component.systemId}</StatusBadge><StatusBadge style={{ marginLeft: 8 }}>{sourceLabels[component.sourceType]}</StatusBadge><h2 style={{ margin: '12px 0 0', fontSize: 19 }}>{component.name}</h2><p style={{ margin: '7px 0 0', lineHeight: 1.65 }}>{component.role}</p></div><div><strong>标准安装位置</strong><p style={{ margin: '6px 0 0' }}>{component.location}</p></div><div><strong>关键参数</strong><Stack gap={2} style={{ marginTop: 8 }}>{component.parameters.map((item) => <ParameterCard key={item.label}><strong>{item.label}：{item.value}</strong><div style={{ marginTop: 4, fontSize: 12 }}>{item.meaning}</div></ParameterCard>)}</Stack></div><div><strong>安装检查</strong><List>{component.installation.map((item) => <li key={item}>{item}</li>)}</List></div><div><strong>常见错误</strong><List>{component.commonMistakes.map((item) => <li key={item}>{item}</li>)}</List></div></Stack></Box>;
}
