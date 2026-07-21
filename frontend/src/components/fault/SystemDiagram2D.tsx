import { useId, useMemo, useState } from 'react';
import styled from '@emotion/styled';
import type { FaultCourseContent, FaultProbe, FaultScenario, FaultSystemNode } from './model';

type BusKind = 'vbat' | 'fiveV' | 'signal' | 'rf' | 'sensor';
type ProbeSide = 'top' | 'right' | 'bottom' | 'left';

interface BoardBox {
  x: number;
  y: number;
  w: number;
  h: number;
  reference: string;
}

const BOARD = { x: 24, y: 54, w: 912, h: 500 };

const Shell = styled.div`
  position: relative;
  height: 100%;
  min-height: 360px;
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.md};
  background: #dfe8eb;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: 270px;
  }
`;

const Svg = styled.svg`
  display: block;
  width: 100%;
  height: calc(100% - 44px);
  min-height: 316px;
  outline: none;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: 0;
  }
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
  background: #f8fafb;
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

const LAYOUT: Record<string, BoardBox> = {
  'node.battery': { x: 42, y: 302, w: 134, h: 74, reference: 'B1' },
  'node.pdb': { x: 204, y: 260, w: 154, h: 130, reference: 'J1 / PDB' },
  'node.power-module': { x: 394, y: 178, w: 144, h: 88, reference: 'U1' },
  'node.flight-controller': { x: 580, y: 170, w: 154, h: 112, reference: 'U2 / FC' },
  'node.esc1': { x: 394, y: 314, w: 112, h: 66, reference: 'ESC1' },
  'node.esc2': { x: 526, y: 314, w: 112, h: 66, reference: 'ESC2' },
  'node.esc3': { x: 394, y: 414, w: 112, h: 66, reference: 'ESC3' },
  'node.esc4': { x: 526, y: 414, w: 112, h: 66, reference: 'ESC4' },
  'node.motors': { x: 756, y: 330, w: 142, h: 98, reference: 'M1 - M4' },
  'node.receiver': { x: 758, y: 150, w: 140, h: 70, reference: 'RX1' },
  'node.gps': { x: 764, y: 72, w: 134, h: 54, reference: 'GPS1' },
  'node.vtx': { x: 204, y: 92, w: 142, h: 72, reference: 'VTX1' },
  'node.usb': { x: 574, y: 86, w: 126, h: 42, reference: 'J2 / USB' },
};

const BOARD_VIAS = [
  [68, 92],
  [92, 92],
  [176, 128],
  [186, 178],
  [372, 110],
  [372, 146],
  [558, 150],
  [552, 292],
  [664, 318],
  [688, 346],
  [716, 374],
  [730, 450],
  [908, 242],
  [908, 278],
] as const;

const PASSIVE_BANKS = [
  { x: 78, y: 144, columns: 3, rows: 2, tone: '#d8c08c' },
  { x: 112, y: 244, columns: 4, rows: 2, tone: '#b8d4cf' },
  { x: 410, y: 104, columns: 4, rows: 2, tone: '#d8c08c' },
  { x: 666, y: 304, columns: 3, rows: 3, tone: '#b8d4cf' },
  { x: 676, y: 444, columns: 4, rows: 2, tone: '#d8c08c' },
] as const;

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

const EDGE_ROUTES: Record<string, string> = {
  'node.battery->node.pdb': 'M 176 339 H 204',
  'node.pdb->node.power-module': 'M 358 286 H 376 V 222 H 394',
  'node.power-module->node.flight-controller': 'M 538 222 H 580',
  'node.pdb->node.esc1': 'M 358 316 H 376 V 347 H 394',
  'node.pdb->node.esc2': 'M 358 326 H 376 V 296 H 516 V 347 H 526',
  'node.pdb->node.esc3': 'M 358 340 H 376 V 447 H 394',
  'node.pdb->node.esc4': 'M 358 350 H 376 V 496 H 512 V 447 H 526',
  'node.esc1->node.motors': 'M 506 347 V 398 H 724 V 379 H 756',
  'node.pdb->node.vtx': 'M 281 260 V 164',
  'node.flight-controller->node.receiver': 'M 734 210 H 746 V 185 H 758',
  'node.flight-controller->node.gps': 'M 734 188 H 746 V 99 H 764',
  'node.flight-controller->node.usb': 'M 637 170 V 128',
};

function busStyle(kind: BusKind): { color: string; width: number; dash?: string } {
  switch (kind) {
    case 'vbat':
      return { color: '#e07b32', width: 2.7 };
    case 'fiveV':
      return { color: '#ef6262', width: 2.3, dash: '7 4' };
    case 'signal':
      return { color: '#56a3ff', width: 2.1 };
    case 'rf':
      return { color: '#c084fc', width: 2.1, dash: '2 3' };
    case 'sensor':
      return { color: '#47c58c', width: 2.1, dash: '4 3' };
    default:
      return { color: '#94a3b8', width: 2 };
  }
}

function layerTone(layer: FaultSystemNode['layer']): string {
  switch (layer) {
    case 'power':
      return '#e07b32';
    case 'signal':
      return '#56a3ff';
    case 'sensor':
      return '#47c58c';
    case 'rf':
      return '#c084fc';
    default:
      return '#b6c5cb';
  }
}

function centerOf(id: string) {
  const box = LAYOUT[id] ?? { x: 40, y: 100, w: 100, h: 40, reference: '' };
  return { x: box.x + box.w / 2, y: box.y + box.h / 2, box };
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

function edgePath(fromId: string, toId: string): string {
  const routed = EDGE_ROUTES[`${fromId}->${toId}`];
  if (routed) return routed;

  const from = centerOf(fromId);
  const to = centerOf(toId);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const horizontal = Math.abs(dx) >= Math.abs(dy);
  const start = horizontal
    ? { x: from.box.x + (dx >= 0 ? from.box.w : 0), y: from.y + dy * 0.18 }
    : { x: from.x + dx * 0.18, y: from.box.y + (dy >= 0 ? from.box.h : 0) };
  const end = horizontal
    ? { x: to.box.x + (dx >= 0 ? 0 : to.box.w), y: to.y - dy * 0.12 }
    : { x: to.x - dx * 0.12, y: to.box.y + (dy >= 0 ? 0 : to.box.h) };
  const bend = horizontal ? start.x + (end.x - start.x) * 0.52 : start.y + (end.y - start.y) * 0.52;
  return horizontal
    ? `M ${start.x} ${start.y} C ${bend} ${start.y}, ${bend} ${end.y}, ${end.x} ${end.y}`
    : `M ${start.x} ${start.y} C ${start.x} ${bend}, ${end.x} ${bend}, ${end.x} ${end.y}`;
}

function sideForProbe(probe: FaultProbe): ProbeSide {
  const { x, y } = probe.diagramAnchor;
  if (x <= 0.25) return 'left';
  if (x >= 0.7) return 'right';
  if (y <= 0.34) return 'top';
  if (y >= 0.68) return 'bottom';
  return x < 0.5 ? 'left' : 'right';
}

function terminalPosition(box: BoardBox, probe: FaultProbe, siblings: FaultProbe[]) {
  const side = sideForProbe(probe);
  const ordered = [...siblings].sort((a, b) => {
    const aValue = side === 'top' || side === 'bottom' ? a.diagramAnchor.x : a.diagramAnchor.y;
    const bValue = side === 'top' || side === 'bottom' ? b.diagramAnchor.x : b.diagramAnchor.y;
    return aValue - bValue;
  });
  const index = Math.max(
    0,
    ordered.findIndex((item) => item.id === probe.id)
  );
  const ratio =
    siblings.length === 1 ? 0.5 : 0.22 + (index / Math.max(1, siblings.length - 1)) * 0.56;
  if (side === 'top') return { x: box.x + box.w * ratio, y: box.y - 10, side };
  if (side === 'right') return { x: box.x + box.w + 10, y: box.y + box.h * ratio, side };
  if (side === 'left') return { x: box.x - 10, y: box.y + box.h * ratio, side };
  return { x: box.x + box.w * ratio, y: box.y + box.h + 10, side };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function calloutPosition(x: number, y: number, side: ProbeSide, width: number, height: number) {
  const gap = 14;
  const xOffset = side === 'right' ? gap : side === 'left' ? -width - gap : -width / 2;
  const yOffset = side === 'bottom' ? gap : side === 'top' ? -height - gap : -height / 2;
  return {
    x: clamp(x + xOffset, BOARD.x + 8, BOARD.x + BOARD.w - width - 8),
    y: clamp(y + yOffset, BOARD.y + 8, BOARD.y + BOARD.h - height - 8),
  };
}

function PackageFrame({
  box,
  tone,
  active,
  dimmed,
}: {
  box: BoardBox;
  tone: string;
  active: boolean;
  dimmed: boolean;
}) {
  return (
    <>
      <rect
        x={box.x}
        y={box.y}
        width={box.w}
        height={box.h}
        rx={active ? 10 : 8}
        fill={active ? '#1e5c53' : '#164a45'}
        stroke={active ? '#d7fff2' : tone}
        strokeWidth={active ? 2.2 : 1.2}
        opacity={dimmed ? 0.36 : 1}
      />
      <rect
        x={box.x + 7}
        y={box.y + 7}
        width={box.w - 14}
        height={box.h - 14}
        rx={5}
        fill="none"
        stroke="#8cc5b5"
        strokeOpacity={active ? 0.55 : 0.22}
      />
      <circle cx={box.x + 10} cy={box.y + 10} r={2.3} fill={tone} opacity={dimmed ? 0.35 : 0.9} />
    </>
  );
}

function NodePackage({
  system,
  box,
  active,
  dimmed,
}: {
  system: FaultSystemNode;
  box: BoardBox;
  active: boolean;
  dimmed: boolean;
}) {
  const tone = layerTone(system.layer);
  const opacity = dimmed ? 0.36 : 1;
  const label = system.label;
  const labelY = box.y + box.h - 10;

  return (
    <g key={system.id} aria-label={label} opacity={opacity}>
      <PackageFrame box={box} tone={tone} active={active} dimmed={dimmed} />
      <text x={box.x + 13} y={box.y + 16} fontSize="8" letterSpacing="0.7" fill="#b9d8d0">
        {box.reference}
      </text>
      {system.id === 'node.battery' ? (
        <>
          {[0, 1, 2, 3].map((cell) => (
            <rect
              key={cell}
              x={box.x + 16 + cell * 26}
              y={box.y + 27}
              width={20}
              height={26}
              rx={3}
              fill="#243f4b"
              stroke="#a8c1c6"
              strokeOpacity="0.45"
            />
          ))}
          <rect
            x={box.x + box.w - 22}
            y={box.y + 28}
            width={10}
            height={24}
            rx={2}
            fill="#0a1b25"
            stroke="#e07b32"
          />
          <circle cx={box.x + box.w - 17} cy={box.y + 34} r={2.5} fill="#e07b32" />
          <circle cx={box.x + box.w - 17} cy={box.y + 46} r={2.5} fill="#56a3ff" />
        </>
      ) : null}
      {system.id === 'node.pdb' ? (
        <>
          <rect
            x={box.x + 17}
            y={box.y + 28}
            width={box.w - 34}
            height={box.h - 52}
            rx={4}
            fill="#215b51"
            stroke="#e07b32"
            strokeOpacity="0.42"
          />
          {[0, 1, 2, 3, 4].map((pad) => (
            <circle
              key={pad}
              cx={box.x + 30 + pad * 25}
              cy={box.y + 48}
              r={4.2}
              fill="#e7a258"
              stroke="#ffe0a3"
              strokeWidth="1"
            />
          ))}
          {[0, 1, 2, 3].map((pad) => (
            <circle key={pad} cx={box.x + 34 + pad * 28} cy={box.y + 86} r={3.4} fill="#d87534" />
          ))}
          <path
            d={`M ${box.x + 22} ${box.y + 70} H ${box.x + box.w - 22}`}
            stroke="#e07b32"
            strokeWidth="1.3"
            opacity="0.75"
          />
        </>
      ) : null}
      {system.id === 'node.power-module' ? (
        <>
          <rect
            x={box.x + 17}
            y={box.y + 28}
            width={box.w - 34}
            height={34}
            rx={4}
            fill="#274856"
            stroke="#b7d3d5"
            strokeOpacity="0.55"
          />
          <rect
            x={box.x + 28}
            y={box.y + 35}
            width={30}
            height={20}
            rx={2}
            fill="#162a37"
            stroke="#ef6262"
          />
          {[0, 1, 2].map((coil) => (
            <path
              key={coil}
              d={`M ${box.x + 70 + coil * 15} ${box.y + 34} v 20`}
              stroke="#e07b32"
              strokeWidth="5"
              opacity="0.8"
            />
          ))}
        </>
      ) : null}
      {system.id === 'node.flight-controller' ? (
        <>
          {[0, 1, 2, 3].map((pin) => (
            <circle
              key={`pin-left-${pin}`}
              cx={box.x + 18}
              cy={box.y + 34 + pin * 13}
              r={2.2}
              fill="#e8bd76"
            />
          ))}
          {[0, 1, 2, 3].map((pin) => (
            <circle
              key={`pin-right-${pin}`}
              cx={box.x + box.w - 18}
              cy={box.y + 34 + pin * 13}
              r={2.2}
              fill="#e8bd76"
            />
          ))}
          <rect
            x={box.x + 43}
            y={box.y + 30}
            width={box.w - 86}
            height={48}
            rx={3}
            fill="#1a2731"
            stroke="#d6e3df"
            strokeOpacity="0.42"
          />
          <rect
            x={box.x + 61}
            y={box.y + 43}
            width={28}
            height={22}
            rx={2}
            fill="#0c161e"
            stroke="#56a3ff"
          />
          <path
            d={`M ${box.x + 21} ${box.y + 19} l 11 0 l -5 -4 M ${box.x + 32} ${box.y + 19} l -5 4`}
            fill="none"
            stroke="#f3d28f"
            strokeWidth="1.2"
          />
        </>
      ) : null}
      {system.id.startsWith('node.esc') ? (
        <>
          <rect
            x={box.x + 18}
            y={box.y + 29}
            width={box.w - 36}
            height={20}
            rx={3}
            fill="#202e36"
            stroke="#b6c5cb"
            strokeOpacity="0.42"
          />
          {[0, 1, 2].map((chip) => (
            <rect
              key={chip}
              x={box.x + 27 + chip * 22}
              y={box.y + 33}
              width={12}
              height={12}
              rx={2}
              fill="#101a22"
              stroke="#d87534"
              strokeOpacity="0.8"
            />
          ))}
          <circle cx={box.x + 12} cy={box.y + box.h / 2} r={3} fill="#e07b32" />
          <circle cx={box.x + box.w - 12} cy={box.y + box.h / 2} r={3} fill="#56a3ff" />
        </>
      ) : null}
      {system.id === 'node.motors' ? (
        <>
          {[0, 1, 2, 3].map((motor) => {
            const positions = [
              [box.x + 34, box.y + 34],
              [box.x + box.w - 34, box.y + 34],
              [box.x + 34, box.y + box.h - 24],
              [box.x + box.w - 34, box.y + box.h - 24],
            ];
            const [cx, cy] = positions[motor];
            return (
              <circle
                key={motor}
                cx={cx}
                cy={cy}
                r={14}
                fill="#283a43"
                stroke="#d4e4e0"
                strokeOpacity="0.58"
              />
            );
          })}
        </>
      ) : null}
      {system.id === 'node.gps' ? (
        <>
          <circle
            cx={box.x + box.w / 2}
            cy={box.y + 30}
            r={17}
            fill="#1c3a55"
            stroke="#d7e7f0"
            strokeOpacity="0.65"
          />
          <circle cx={box.x + box.w / 2} cy={box.y + 30} r={8} fill="#83b7d4" fillOpacity="0.55" />
          <path
            d={`M ${box.x + box.w / 2} ${box.y + 12} v 36 M ${box.x + box.w / 2 - 17} ${box.y + 30} h 34`}
            stroke="#d7e7f0"
            strokeOpacity="0.48"
          />
        </>
      ) : null}
      {system.id === 'node.receiver' ? (
        <>
          <rect
            x={box.x + 16}
            y={box.y + 28}
            width={box.w - 32}
            height={23}
            rx={3}
            fill="#3a2751"
            stroke="#d5b6f6"
            strokeOpacity="0.54"
          />
          {[0, 1, 2, 3, 4].map((pin) => (
            <circle key={pin} cx={box.x + 27 + pin * 18} cy={box.y + 39} r={2.6} fill="#e4bd7b" />
          ))}
          <path
            d={`M ${box.x + box.w - 23} ${box.y + 28} q 16 -18 8 -28 M ${box.x + box.w - 18} ${box.y + 29} q 20 -20 12 -31`}
            fill="none"
            stroke="#c084fc"
            strokeWidth="1.4"
          />
        </>
      ) : null}
      {system.id === 'node.vtx' ? (
        <>
          {[0, 1, 2, 3].map((bar) => (
            <rect
              key={bar}
              x={box.x + 21 + bar * 18}
              y={box.y + 27}
              width={12}
              height={27}
              rx={2}
              fill="#263b45"
              stroke="#b6c5cb"
              strokeOpacity="0.45"
            />
          ))}
          <circle cx={box.x + box.w - 22} cy={box.y + 40} r={8} fill="#172a36" stroke="#c084fc" />
        </>
      ) : null}
      {system.id === 'node.usb' ? (
        <rect
          x={box.x + 18}
          y={box.y + 21}
          width={box.w - 36}
          height={13}
          rx={3}
          fill="#0a1620"
          stroke="#b6c5cb"
          strokeOpacity="0.7"
        />
      ) : null}
      <text x={box.x + 13} y={labelY} fontSize="10" fontWeight="700" fill="#effaf5">
        {label}
      </text>
    </g>
  );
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
  const [hoveredProbeId, setHoveredProbeId] = useState<string | null>(null);
  const [focusedProbeId, setFocusedProbeId] = useState<string | null>(null);
  const defsId = useId().replace(/:/g, '');
  const selectedProbe = course.probes.find((probe) => probe.id === selectedProbeId);
  const highlightNodes = relatedNodeIds(selectedProbe, course);

  const visibleProbes = useMemo(() => {
    const visible = new Set(scenario.visibleProbeIds);
    return course.probes.filter((probe) => visible.has(probe.id) && LAYOUT[probe.nodeId]);
  }, [course.probes, scenario.visibleProbeIds]);

  const probesByNode = useMemo(() => {
    const map = new Map<string, FaultProbe[]>();
    visibleProbes.forEach((probe) => {
      const probes = map.get(probe.nodeId) ?? [];
      probes.push(probe);
      map.set(probe.nodeId, probes);
    });
    return map;
  }, [visibleProbes]);

  const systems = useMemo(() => {
    const ids = new Set<string>();
    visibleProbes.forEach((probe) => ids.add(probe.nodeId));
    EDGES.forEach((edge) => {
      ids.add(edge.from);
      ids.add(edge.to);
    });
    return course.systems.filter((system) => ids.has(system.id) && LAYOUT[system.id]);
  }, [course.systems, visibleProbes]);

  const expandedProbeId = selectedProbeId ?? focusedProbeId ?? hoveredProbeId;
  const boardGradient = `${defsId}-board-gradient`;
  const boardPattern = `${defsId}-board-grid`;
  const glowFilter = `${defsId}-glow`;

  return (
    <Shell aria-label="系统框图测点视图">
      <Svg
        viewBox={`${BOARD.x} ${BOARD.y} ${BOARD.w} ${BOARD.h}`}
        role="img"
        preserveAspectRatio="xMidYMid meet"
      >
        <title>通用无人机 PCB 故障诊断系统框图</title>
        <desc>
          供电、稳压、飞控、动力和外设连接关系。测点以端子形式布置，选择后显示完整测量标签。
        </desc>
        <defs>
          <linearGradient id={boardGradient} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#0f3b3a" />
            <stop offset="0.52" stopColor="#174d45" />
            <stop offset="1" stopColor="#0d3035" />
          </linearGradient>
          <pattern id={boardPattern} width="18" height="18" patternUnits="userSpaceOnUse">
            <path
              d="M 18 0 L 0 0 0 18"
              fill="none"
              stroke="#b7e5d8"
              strokeOpacity="0.08"
              strokeWidth="1"
            />
            <circle cx="9" cy="9" r="1" fill="#9fe1cc" fillOpacity="0.12" />
          </pattern>
          <filter id={glowFilter} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect
          x={BOARD.x}
          y={BOARD.y}
          width={BOARD.w}
          height={BOARD.h}
          rx="26"
          fill={`url(#${boardGradient})`}
          stroke="#0a292e"
          strokeWidth="3"
        />
        <rect
          x={BOARD.x + 11}
          y={BOARD.y + 11}
          width={BOARD.w - 22}
          height={BOARD.h - 22}
          rx="19"
          fill={`url(#${boardPattern})`}
          stroke="#79b9aa"
          strokeOpacity="0.35"
        />

        {[0, 1, 2, 3].map((hole) => {
          const positions = [
            [BOARD.x + 23, BOARD.y + 23],
            [BOARD.x + BOARD.w - 23, BOARD.y + 23],
            [BOARD.x + 23, BOARD.y + BOARD.h - 23],
            [BOARD.x + BOARD.w - 23, BOARD.y + BOARD.h - 23],
          ];
          const [cx, cy] = positions[hole];
          return (
            <g key={hole} aria-hidden="true">
              <circle cx={cx} cy={cy} r="10" fill="#0a2027" stroke="#d9a35b" strokeWidth="1.5" />
              <circle cx={cx} cy={cy} r="4" fill="#1b5a56" stroke="#6fa393" />
            </g>
          );
        })}
        <text
          x={BOARD.x + 24}
          y={BOARD.y + BOARD.h - 17}
          fontSize="9"
          letterSpacing="1.4"
          fill="#9bd1c2"
          fillOpacity="0.8"
        >
          UAS TRAINING BOARD / REV 2.1
        </text>
        <text
          x={BOARD.x + BOARD.w - 128}
          y={BOARD.y + BOARD.h - 17}
          fontSize="9"
          letterSpacing="1.2"
          fill="#9bd1c2"
          fillOpacity="0.8"
        >
          VBAT · 5V · IO
        </text>

        <g aria-hidden="true">
          <path
            d="M 54 118 H 168 V 198 H 188 M 58 214 H 180 M 364 86 V 164 M 548 98 V 156 M 650 296 V 486 H 742 M 742 236 H 916"
            fill="none"
            stroke="#7fc2b0"
            strokeWidth="1.1"
            strokeOpacity="0.28"
          />
          <path
            d="M 64 126 H 160 V 190 H 188 M 370 92 V 158 M 656 302 V 478 H 736"
            fill="none"
            stroke="#d7a557"
            strokeWidth="0.8"
            strokeOpacity="0.38"
            strokeDasharray="3 3"
          />

          {BOARD_VIAS.map(([cx, cy]) => (
            <g key={`${cx}-${cy}`}>
              <circle cx={cx} cy={cy} r="3.2" fill="#d39a4b" fillOpacity="0.92" />
              <circle cx={cx} cy={cy} r="1.45" fill="#0b2d31" />
            </g>
          ))}

          {PASSIVE_BANKS.map((bank) =>
            Array.from({ length: bank.columns * bank.rows }, (_, index) => {
              const column = index % bank.columns;
              const row = Math.floor(index / bank.columns);
              const x = bank.x + column * 17;
              const y = bank.y + row * 14;
              return (
                <g key={`${bank.x}-${bank.y}-${index}`}>
                  <rect x={x} y={y} width="12" height="6" rx="1.5" fill="#233c42" />
                  <rect x={x} y={y + 1} width="3" height="4" rx="0.8" fill={bank.tone} />
                  <rect x={x + 9} y={y + 1} width="3" height="4" rx="0.8" fill={bank.tone} />
                </g>
              );
            })
          )}

          <g>
            <text x="56" y="108" fontSize="7" fill="#a9cfc5">J3 AUX POWER</text>
            {Array.from({ length: 8 }, (_, index) => (
              <g key={`aux-header-${index}`}>
                <rect
                  x={58 + (index % 2) * 16}
                  y={114 + Math.floor(index / 2) * 14}
                  width="10"
                  height="10"
                  rx="1.5"
                  fill="#13262d"
                  stroke="#c99b51"
                  strokeWidth="1"
                />
                <circle
                  cx={63 + (index % 2) * 16}
                  cy={119 + Math.floor(index / 2) * 14}
                  r="2"
                  fill="#d7aa63"
                />
              </g>
            ))}
          </g>

          <g>
            <text x="76" y="232" fontSize="7" fill="#a9cfc5">F1  20A</text>
            <rect x="74" y="236" width="28" height="12" rx="2" fill="#28383e" stroke="#e07b32" />
            <rect x="80" y="239" width="16" height="6" rx="1" fill="#c88742" fillOpacity="0.8" />
          </g>

          <g>
            <text x="814" y="454" fontSize="7" fill="#a9cfc5">J8 MOTOR OUT</text>
            {Array.from({ length: 8 }, (_, index) => (
              <g key={`motor-header-${index}`}>
                <rect
                  x={816 + (index % 4) * 18}
                  y={462 + Math.floor(index / 4) * 18}
                  width="13"
                  height="13"
                  rx="2"
                  fill="#13262d"
                  stroke="#c99b51"
                />
                <circle
                  cx={822.5 + (index % 4) * 18}
                  cy={468.5 + Math.floor(index / 4) * 18}
                  r="2.6"
                  fill="#d7aa63"
                />
              </g>
            ))}
          </g>

          <text x="78" y="180" fontSize="7" fill="#8db9ae">R12 C18 C19</text>
          <text x="410" y="98" fontSize="7" fill="#8db9ae">FB1 C7 C8</text>
          <text x="666" y="298" fontSize="7" fill="#8db9ae">R31 C24</text>
          <text x="676" y="438" fontSize="7" fill="#8db9ae">Q3 Q4 GATE</text>
        </g>

        {EDGES.map((edge) => {
          const style = busStyle(edge.kind);
          const active =
            highlightNodes.has(edge.from) &&
            highlightNodes.has(edge.to) &&
            Boolean(selectedProbeId);
          const path = edgePath(edge.from, edge.to);
          return (
            <g
              key={`${edge.from}-${edge.to}-${edge.kind}`}
              opacity={selectedProbeId && !active ? 0.18 : active ? 1 : 0.72}
            >
              <path
                d={path}
                fill="none"
                stroke="#061b23"
                strokeWidth={style.width + 2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.28"
              />
              <path
                d={path}
                fill="none"
                stroke={style.color}
                strokeWidth={active ? style.width + 1.8 : style.width}
                strokeDasharray={style.dash}
                strokeLinecap="round"
                strokeLinejoin="round"
                filter={active ? `url(#${glowFilter})` : undefined}
              />
            </g>
          );
        })}

        {systems.map((system) => {
          const box = LAYOUT[system.id];
          if (!box) return null;
          const active = highlightNodes.has(system.id);
          return (
            <NodePackage
              key={system.id}
              system={system}
              box={box}
              active={active}
              dimmed={Boolean(selectedProbeId) && !active}
            />
          );
        })}

        {visibleProbes.map((probe) => {
          const host = LAYOUT[probe.nodeId];
          if (!host) return null;
          const terminal = terminalPosition(host, probe, probesByNode.get(probe.nodeId) ?? [probe]);
          const selected = selectedProbeId === probe.id;
          const isMeasured = measured.has(probe.id);
          const expanded = expandedProbeId === probe.id;
          const statusColor = selected ? '#8bd8ff' : isMeasured ? '#47d79b' : '#f29a55';
          const calloutWidth = 166;
          const calloutHeight = 43;
          const callout = calloutPosition(
            terminal.x,
            terminal.y,
            terminal.side,
            calloutWidth,
            calloutHeight
          );
          const leaderX = clamp(terminal.x, callout.x + 12, callout.x + calloutWidth - 12);
          const leaderY = clamp(terminal.y, callout.y + 10, callout.y + calloutHeight - 10);
          return (
            <g
              key={probe.id}
              onMouseEnter={() => setHoveredProbeId(probe.id)}
              onMouseLeave={() =>
                setHoveredProbeId((current) => (current === probe.id ? null : current))
              }
              onFocus={() => setFocusedProbeId(probe.id)}
              onBlur={() => setFocusedProbeId((current) => (current === probe.id ? null : current))}
            >
              {expanded ? (
                <path
                  d={`M ${terminal.x} ${terminal.y} L ${leaderX} ${leaderY}`}
                  stroke={statusColor}
                  strokeWidth="1.2"
                  strokeDasharray="2 2"
                  opacity="0.8"
                />
              ) : null}
              {expanded ? (
                <g pointerEvents="none">
                  <rect
                    x={callout.x}
                    y={callout.y}
                    width={calloutWidth}
                    height={calloutHeight}
                    rx="6"
                    fill="#f7fbfc"
                    stroke={statusColor}
                    strokeWidth={selected ? 2 : 1.2}
                  />
                  <text
                    x={callout.x + 10}
                    y={callout.y + 17}
                    fontSize="11"
                    fontWeight="700"
                    fill="#18343f"
                  >
                    {probe.label}
                  </text>
                  <text x={callout.x + 10} y={callout.y + 33} fontSize="10" fill="#5a7180">
                    {isMeasured ? '已测 · 可在万用表中复测' : '未测 · 选择后执行测量'}
                  </text>
                </g>
              ) : null}
              <rect
                x={terminal.x - 11}
                y={terminal.y - 11}
                width="22"
                height="22"
                rx="5"
                fill="#091c25"
                stroke={statusColor}
                strokeWidth={selected ? 2.4 : 1.4}
                role="button"
                tabIndex={0}
                aria-label={`测点：${probe.label}${isMeasured ? '（已测）' : ''}${selected ? '（已选中）' : ''}`}
                style={{ cursor: 'pointer', outline: 'none' }}
                onClick={() => onSelectProbe(probe.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelectProbe(probe.id);
                  }
                }}
              />
              <circle
                cx={terminal.x}
                cy={terminal.y}
                r={selected ? 6 : 5}
                fill={statusColor}
                filter={selected ? `url(#${glowFilter})` : undefined}
                pointerEvents="none"
              />
              {isMeasured ? (
                <path
                  d={`M ${terminal.x - 3} ${terminal.y} l 2.2 2.4 l 4.2 -5`}
                  fill="none"
                  stroke="#08221f"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pointerEvents="none"
                />
              ) : null}
              {selected ? (
                <circle
                  cx={terminal.x}
                  cy={terminal.y}
                  r="9"
                  fill="none"
                  stroke="#f3fbff"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                  pointerEvents="none"
                />
              ) : null}
            </g>
          );
        })}
      </Svg>
      <Legend>
        <span>
          <Swatch color="#e07b32" />
          主电 VBAT
        </span>
        <span>
          <Swatch color="#ef6262" dashed />
          5V 稳压
        </span>
        <span>
          <Swatch color="#56a3ff" />
          信号
        </span>
        <span>
          <Swatch color="#47c58c" dashed />
          传感
        </span>
        <span>
          <Dot color="#f29a55" />
          未测端子
        </span>
        <span>
          <Dot color="#47d79b" />
          已测（带勾线）
        </span>
        <span>
          <Dot color="#8bd8ff" />
          选中（焦点环）
        </span>
      </Legend>
    </Shell>
  );
}
