import { useMemo } from 'react';
import styled from '@emotion/styled';
import type { FaultCourseContent, FaultProbe, FaultScenario, FaultSystemNode } from './model';

type BusKind = 'vbat' | 'fiveV' | 'signal' | 'rf' | 'sensor';

const Shell = styled.div`
  position: relative;
  height: 100%;
  min-height: 360px;
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.md};
  background:
    radial-gradient(circle at 12% 0%, rgba(23, 105, 170, 0.08), transparent 34%),
    linear-gradient(180deg, #f7fafc 0%, #eef3f7 100%);
`;

const Svg = styled.svg`
  display: block;
  width: 100%;
  height: calc(100% - 44px);
  min-height: 320px;
`;

const Legend = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[3]};
  align-items: center;
  min-height: 44px;
  padding: 0 ${({ theme }) => theme.spacing[3]};
  border-top: 1px solid ${({ theme }) => theme.colors.border};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
  background: rgba(255, 255, 255, 0.72);
`;

const Swatch = styled.span<{ color: string; dashed?: boolean }>`
  display: inline-block;
  width: 18px;
  height: 0;
  margin-right: 6px;
  border-top: 3px ${({ dashed }) => (dashed ? 'dashed' : 'solid')} ${({ color }) => color};
  vertical-align: middle;
`;

const Dot = styled.span<{ color: string }>`
  display: inline-block;
  width: 10px;
  height: 10px;
  margin-right: 6px;
  border-radius: 999px;
  background: ${({ color }) => color};
  vertical-align: -1px;
`;

const LAYOUT: Record<string, { x: number; y: number; w?: number; h?: number }> = {
  'node.battery': { x: 36, y: 150, w: 120, h: 56 },
  'node.pdb': { x: 200, y: 150, w: 120, h: 56 },
  'node.power-module': { x: 364, y: 88, w: 128, h: 56 },
  'node.flight-controller': { x: 540, y: 88, w: 132, h: 56 },
  'node.esc1': { x: 364, y: 220, w: 110, h: 48 },
  'node.esc2': { x: 490, y: 220, w: 110, h: 48 },
  'node.esc3': { x: 364, y: 286, w: 110, h: 48 },
  'node.esc4': { x: 490, y: 286, w: 110, h: 48 },
  'node.motors': { x: 640, y: 250, w: 100, h: 48 },
  'node.receiver': { x: 700, y: 88, w: 110, h: 48 },
  'node.gps': { x: 700, y: 28, w: 110, h: 44 },
  'node.vtx': { x: 200, y: 48, w: 110, h: 48 },
  'node.usb': { x: 540, y: 28, w: 100, h: 40 },
};

const EDGES: Array<{ from: string; to: string; kind: BusKind }> = [
  { from: 'node.battery', to: 'node.pdb', kind: 'vbat' },
  { from: 'node.pdb', to: 'node.power-module', kind: 'vbat' },
  { from: 'node.power-module', to: 'node.flight-controller', kind: 'fiveV' },
  { from: 'node.pdb', to: 'node.esc1', kind: 'vbat' },
  { from: 'node.pdb', to: 'node.esc2', kind: 'vbat' },
  { from: 'node.pdb', to: 'node.esc3', kind: 'vbat' },
  { from: 'node.pdb', to: 'node.esc4', kind: 'vbat' },
  { from: 'node.esc1', to: 'node.motors', kind: 'signal' },
  { from: 'node.pdb', to: 'node.vtx', kind: 'vbat' },
  { from: 'node.flight-controller', to: 'node.receiver', kind: 'signal' },
  { from: 'node.flight-controller', to: 'node.gps', kind: 'sensor' },
  { from: 'node.flight-controller', to: 'node.usb', kind: 'signal' },
];

function busStyle(kind: BusKind): { color: string; width: number; dash?: string } {
  switch (kind) {
    case 'vbat':
      return { color: '#c2410c', width: 3.5 };
    case 'fiveV':
      return { color: '#dc2626', width: 3, dash: '6 3' };
    case 'signal':
      return { color: '#2563eb', width: 2.5 };
    case 'rf':
      return { color: '#7c3aed', width: 2.5, dash: '2 3' };
    case 'sensor':
      return { color: '#059669', width: 2.5, dash: '4 3' };
    default:
      return { color: '#64748b', width: 2 };
  }
}

function layerTone(layer: FaultSystemNode['layer']): string {
  switch (layer) {
    case 'power':
      return '#9a3412';
    case 'signal':
      return '#1d4ed8';
    case 'sensor':
      return '#047857';
    case 'rf':
      return '#6d28d9';
    default:
      return '#475569';
  }
}

function centerOf(id: string) {
  const box = LAYOUT[id] ?? { x: 40, y: 40, w: 100, h: 40 };
  return { x: box.x + (box.w ?? 100) / 2, y: box.y + (box.h ?? 40) / 2, box };
}

function relatedNodeIds(probe: FaultProbe | undefined, course: FaultCourseContent): Set<string> {
  const set = new Set<string>();
  if (!probe) return set;
  set.add(probe.nodeId);
  const node = course.systems.find((item) => item.id === probe.nodeId);
  if (node?.parentId) set.add(node.parentId);
  course.systems.forEach((item) => {
    if (item.parentId === probe.nodeId) set.add(item.id);
  });
  return set;
}

export function SystemDiagram2D({
  course,
  scenario,
  selectedProbeId,
  measuredProbeIds,
  onSelectProbe,
}: {
  course: FaultCourseContent;
  scenario: FaultScenario;
  selectedProbeId: string | null;
  measuredProbeIds: string[];
  onSelectProbe: (probeId: string) => void;
}) {
  const measured = useMemo(() => new Set(measuredProbeIds), [measuredProbeIds]);
  const selectedProbe = course.probes.find((probe) => probe.id === selectedProbeId);
  const highlightNodes = relatedNodeIds(selectedProbe, course);

  const visibleProbes = useMemo(() => {
    const set = new Set(scenario.visibleProbeIds);
    return course.probes.filter((probe) => set.has(probe.id));
  }, [course.probes, scenario.visibleProbeIds]);

  const systems = useMemo(() => {
    const ids = new Set<string>();
    visibleProbes.forEach((probe) => ids.add(probe.nodeId));
    EDGES.forEach((edge) => {
      ids.add(edge.from);
      ids.add(edge.to);
    });
    return course.systems.filter((system) => ids.has(system.id) && LAYOUT[system.id]);
  }, [course.systems, visibleProbes]);

  const width = 840;
  const height = 360;

  return (
    <Shell aria-label="系统框图测点视图">
      <Svg viewBox={`0 0 ${width} ${height}`} role="img">
        <title>故障诊断工程系统框图</title>
        <defs>
          <marker id="bus-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
            <path d="M0,0 L7,3 L0,6 Z" fill="#64748b" />
          </marker>
          <filter id="node-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1" stdDeviation="1.2" floodOpacity="0.16" />
          </filter>
        </defs>

        <text x="20" y="28" fontSize="13" fontWeight="700" fill="#0f172a">
          供电 → 配电 → 稳压/飞控 / 动力支路
        </text>
        <text x="20" y="46" fontSize="11" fill="#64748b">
          点击端子测点选中探针；高亮路径表示当前关注链路
        </text>

        {EDGES.map((edge) => {
          const from = centerOf(edge.from);
          const to = centerOf(edge.to);
          const style = busStyle(edge.kind);
          const active =
            highlightNodes.has(edge.from) && highlightNodes.has(edge.to) && Boolean(selectedProbeId);
          return (
            <line
              key={`${edge.from}-${edge.to}-${edge.kind}`}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke={active ? style.color : style.color}
              strokeWidth={active ? style.width + 1.2 : style.width}
              strokeDasharray={style.dash}
              opacity={selectedProbeId && !active ? 0.28 : 0.9}
              markerEnd="url(#bus-arrow)"
            />
          );
        })}

        {systems.map((system) => {
          const box = LAYOUT[system.id];
          if (!box) return null;
          const active = highlightNodes.has(system.id);
          const tone = layerTone(system.layer);
          return (
            <g key={system.id} filter="url(#node-shadow)">
              <rect
                x={box.x}
                y={box.y}
                width={box.w ?? 120}
                height={box.h ?? 48}
                rx={10}
                fill={active ? '#fff7ed' : '#ffffff'}
                stroke={active ? tone : '#cbd5e1'}
                strokeWidth={active ? 2.2 : 1.4}
              />
              <rect x={box.x} y={box.y} width={6} height={box.h ?? 48} rx={3} fill={tone} />
              <text
                x={box.x + (box.w ?? 120) / 2 + 2}
                y={box.y + (box.h ?? 48) / 2 + 4}
                textAnchor="middle"
                fontSize={12}
                fontWeight={600}
                fill="#0f172a"
              >
                {system.label}
              </text>
            </g>
          );
        })}

        {visibleProbes.map((probe) => {
          const host = LAYOUT[probe.nodeId] ?? { x: 40, y: 40, w: 100, h: 40 };
          // Place terminal around host using diagramAnchor as local bias
          const ax = probe.diagramAnchor?.x ?? 0.5;
          const ay = probe.diagramAnchor?.y ?? 0.5;
          const cx = host.x + (host.w ?? 100) * Math.min(1, Math.max(0.08, ax));
          const cy = host.y + (host.h ?? 40) + 14 + (ay - 0.5) * 10;
          const selected = selectedProbeId === probe.id;
          const isMeasured = measured.has(probe.id);
          const fill = selected ? '#2563eb' : isMeasured ? '#059669' : '#ea580c';

          return (
            <g key={probe.id}>
              <rect
                x={cx - 11}
                y={cy - 8}
                width={22}
                height={16}
                rx={3}
                fill="#0f172a"
                stroke={fill}
                strokeWidth={selected ? 2 : 1.2}
                role="button"
                tabIndex={0}
                aria-label={`测点：${probe.label}${isMeasured ? '（已测）' : ''}${selected ? '（已选中）' : ''}`}
                style={{ cursor: 'pointer' }}
                onClick={() => onSelectProbe(probe.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelectProbe(probe.id);
                  }
                }}
              />
              <circle cx={cx} cy={cy} r={3.2} fill={fill} style={{ pointerEvents: 'none' }} />
              <text
                x={cx + 14}
                y={cy + 4}
                fontSize={11}
                fontWeight={600}
                fill="#334155"
                style={{ pointerEvents: 'none' }}
              >
                {probe.label}
              </text>
            </g>
          );
        })}
      </Svg>
      <Legend>
        <span>
          <Swatch color="#c2410c" />
          主电 VBAT
        </span>
        <span>
          <Swatch color="#dc2626" dashed />
          5V 稳压
        </span>
        <span>
          <Swatch color="#2563eb" />
          信号
        </span>
        <span>
          <Swatch color="#059669" dashed />
          传感
        </span>
        <span>
          <Dot color="#ea580c" />
          未测端子
        </span>
        <span>
          <Dot color="#059669" />
          已测
        </span>
        <span>
          <Dot color="#2563eb" />
          选中
        </span>
      </Legend>
    </Shell>
  );
}
