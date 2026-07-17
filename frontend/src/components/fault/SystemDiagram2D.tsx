import { useMemo } from 'react';
import styled from '@emotion/styled';
import type { FaultCourseContent, FaultProbe, FaultScenario, FaultSystemNode } from './model';

const Shell = styled.div`
  position: relative;
  min-height: 320px;
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.md};
  background:
    linear-gradient(180deg, rgba(12, 34, 49, 0.04), transparent 40%),
    ${({ theme }) => theme.colors.surface};
`;

const Svg = styled.svg`
  display: block;
  width: 100%;
  height: auto;
  min-height: 320px;
`;

const Legend = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ theme }) => theme.spacing[3]};
  border-top: 1px solid ${({ theme }) => theme.colors.border};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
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

function layerColor(layer: FaultSystemNode['layer']): string {
  switch (layer) {
    case 'power':
      return '#d97706';
    case 'signal':
      return '#2563eb';
    case 'sensor':
      return '#059669';
    case 'rf':
      return '#7c3aed';
    case 'structure':
      return '#64748b';
    default:
      return '#64748b';
  }
}

function resolveVisibleSystems(
  course: FaultCourseContent,
  _scenario: FaultScenario,
  probes: FaultProbe[]
): FaultSystemNode[] {
  const nodeIds = new Set(probes.map((probe) => probe.nodeId));
  // Also include parents for basic path context
  const systems = course.systems.filter((system) => nodeIds.has(system.id));
  for (const system of [...systems]) {
    if (system.parentId) {
      const parent = course.systems.find((item) => item.id === system.parentId);
      if (parent && !systems.some((item) => item.id === parent.id)) {
        systems.push(parent);
      }
    }
  }
  // Prefer power chain order if present
  const preferred = [
    'node.battery',
    'node.pdb',
    'node.power-module',
    'node.flight-controller',
    'node.esc1',
    'node.usb',
  ];
  return systems.sort((a, b) => {
    const ai = preferred.indexOf(a.id);
    const bi = preferred.indexOf(b.id);
    if (ai === -1 && bi === -1) return a.label.localeCompare(b.label, 'zh');
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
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
  const visibleProbes = useMemo(() => {
    const set = new Set(scenario.visibleProbeIds);
    return course.probes.filter((probe) => set.has(probe.id));
  }, [course.probes, scenario.visibleProbeIds]);

  const systems = useMemo(
    () => resolveVisibleSystems(course, scenario, visibleProbes),
    [course, scenario, visibleProbes]
  );

  const measured = useMemo(() => new Set(measuredProbeIds), [measuredProbeIds]);

  const width = 720;
  const height = 340;
  const nodeW = 118;
  const nodeH = 44;

  const nodePositions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const count = Math.max(systems.length, 1);
    systems.forEach((system, index) => {
      const col = index % 4;
      const row = Math.floor(index / 4);
      const x = 48 + col * 170;
      const y = 36 + row * 100;
      map.set(system.id, { x, y });
    });
    // fallback if empty
    if (count === 0) {
      map.set('empty', { x: 40, y: 40 });
    }
    return map;
  }, [systems]);

  const edges = useMemo(() => {
    return systems
      .filter((system) => system.parentId && nodePositions.has(system.parentId))
      .map((system) => ({
        from: system.parentId as string,
        to: system.id,
      }));
  }, [nodePositions, systems]);

  return (
    <Shell aria-label="系统框图测点视图">
      <Svg viewBox={`0 0 ${width} ${height}`} role="img">
        <title>故障诊断系统框图</title>
        {/* path highlight: power chain edges */}
        {edges.map((edge) => {
          const from = nodePositions.get(edge.from);
          const to = nodePositions.get(edge.to);
          if (!from || !to) return null;
          const x1 = from.x + nodeW;
          const y1 = from.y + nodeH / 2;
          const x2 = to.x;
          const y2 = to.y + nodeH / 2;
          return (
            <line
              key={`${edge.from}-${edge.to}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#94a3b8"
              strokeWidth={2}
              strokeDasharray="4 3"
            />
          );
        })}

        {systems.map((system) => {
          const pos = nodePositions.get(system.id);
          if (!pos) return null;
          const color = layerColor(system.layer);
          return (
            <g key={system.id}>
              <rect
                x={pos.x}
                y={pos.y}
                width={nodeW}
                height={nodeH}
                rx={8}
                fill="#f8fafc"
                stroke={color}
                strokeWidth={1.5}
              />
              <text
                x={pos.x + nodeW / 2}
                y={pos.y + nodeH / 2 + 4}
                textAnchor="middle"
                fontSize={12}
                fill="#0f172a"
              >
                {system.label}
              </text>
            </g>
          );
        })}

        {visibleProbes.map((probe) => {
          const ax = probe.diagramAnchor?.x ?? 0.5;
          const ay = probe.diagramAnchor?.y ?? 0.5;
          // diagramAnchor is normalized 0–1 across the full diagram
          const cx = 36 + Math.min(1, Math.max(0, ax)) * (width - 72);
          const cy = 28 + Math.min(1, Math.max(0, ay)) * (height - 72);
          const selected = selectedProbeId === probe.id;
          const isMeasured = measured.has(probe.id);
          const fill = selected ? '#2563eb' : isMeasured ? '#059669' : '#f59e0b';
          const r = selected ? 10 : 8;

          return (
            <g key={probe.id}>
              <circle
                cx={cx}
                cy={cy}
                r={r + 6}
                fill={fill}
                opacity={0.18}
                style={{ pointerEvents: 'none' }}
              />
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill={fill}
                stroke="#fff"
                strokeWidth={2}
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
              <text
                x={cx + 12}
                y={cy - 10}
                fontSize={11}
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
          <Dot color="#f59e0b" />
          未测测点
        </span>
        <span>
          <Dot color="#059669" />
          已测
        </span>
        <span>
          <Dot color="#2563eb" />
          当前选中
        </span>
        <span>点击热点选择测点，再用虚拟仪表测量</span>
      </Legend>
    </Shell>
  );
}
