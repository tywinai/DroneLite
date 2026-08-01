import styled from '@emotion/styled';
import { Stack, StatusBadge } from '@/components/ui/primitives';
import type { StructureComponentDefinition, SystemDefinition } from './model';
import { sourceLabels } from './model';

const Box = styled.div`
  color: rgba(230, 245, 250, 0.82);
  font-size: 12px;

  p {
    font-size: 12px;
    color: rgba(230, 245, 250, 0.76);
  }

  & > div > div > strong {
    color: #aeeeff;
    font-size: 12px;
  }

`;
const CompactBadge = styled(StatusBadge)`
  min-height: 20px;
  padding: 1px 6px;
  font-size: 10px;
`;
const List = styled.ul`
  margin: 5px 0 0;
  padding-left: 17px;
  color: rgba(218, 238, 245, 0.76);
  font-size: 12px;
  line-height: 1.55;

  li::marker {
    color: #72d7ef;
  }
`;
const ParameterCard = styled.div`
  padding: 7px 8px;
  border-radius: 6px;
  border: 1px solid rgba(125, 219, 241, 0.14);
  background: rgba(35, 84, 105, 0.28);

  strong {
    color: #c9f5ff;
    font-size: 12px;
  }

  div {
    color: rgba(218, 238, 245, 0.7);
  }
`;
export function ComponentInspector({ component, system }: { component: StructureComponentDefinition; system?: SystemDefinition }) {
  return <Box><Stack gap={2}><div><CompactBadge tone="info">{system?.name ?? component.systemId}</CompactBadge><CompactBadge style={{ marginLeft: 6 }}>{sourceLabels[component.sourceType]}</CompactBadge><p style={{ margin: '6px 0 0', lineHeight: 1.5 }}>{component.role}</p></div><div><strong>标准安装位置</strong><p style={{ margin: '3px 0 0' }}>{component.location}</p></div><div><strong>关键参数</strong><Stack gap={1} style={{ marginTop: 5 }}>{component.parameters.map((item) => <ParameterCard key={item.label}><strong>{item.label}：{item.value}</strong><div style={{ marginTop: 3, fontSize: 11 }}>{item.meaning}</div></ParameterCard>)}</Stack></div><div><strong>安装检查</strong><List>{component.installation.map((item) => <li key={item}>{item}</li>)}</List></div><div><strong>常见错误</strong><List>{component.commonMistakes.map((item) => <li key={item}>{item}</li>)}</List></div></Stack></Box>;
}
