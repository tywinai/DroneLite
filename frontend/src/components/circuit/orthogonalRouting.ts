export interface RoutingPoint {
  x: number;
  y: number;
}

export interface RoutingObstacle {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type CircuitRouteChannel = 'bus' | 'arm-m1' | 'arm-m2' | 'arm-m3' | 'arm-m4';

interface OrthogonalRouteOptions {
  source: RoutingPoint;
  target: RoutingPoint;
  sourceDirection: -1 | 1;
  targetDirection: -1 | 1;
  sourceAxis?: Exclude<Axis, 'none'>;
  targetAxis?: Exclude<Axis, 'none'>;
  obstacles: readonly RoutingObstacle[];
  lane?: number;
  preferredXs?: readonly number[];
  preferredYs?: readonly number[];
}

interface HybridRouteOptions extends OrthogonalRouteOptions {
  channel: CircuitRouteChannel;
  armWaypoints?: readonly RoutingPoint[];
}

type Axis = 'horizontal' | 'vertical' | 'none';

interface RouteCost {
  length: number;
  offCorridorLength: number;
  bends: number;
}

const BASE_CLEARANCE = 28;
const LANE_GAP = 16;
const EPSILON = 0.01;
const CORNER_RADIUS = 18;

const pointKey = ({ x, y }: RoutingPoint) => `${x}:${y}`;

function laneSlot(lane: number) {
  if (lane === 0) return 0;
  return lane > 0 ? lane * 2 - 1 : Math.abs(lane) * 2;
}

function endpointStub(
  point: RoutingPoint,
  direction: -1 | 1,
  axis: Exclude<Axis, 'none'>,
  clearance: number
) {
  return axis === 'vertical'
    ? { x: point.x, y: point.y + direction * clearance }
    : { x: point.x + direction * clearance, y: point.y };
}

function uniqueSorted(values: number[]) {
  return Array.from(new Set(values.map((value) => Math.round(value * 100) / 100))).sort(
    (a, b) => a - b
  );
}

function pointInsideObstacle(point: RoutingPoint, obstacle: RoutingObstacle) {
  return (
    point.x > obstacle.left + EPSILON &&
    point.x < obstacle.right - EPSILON &&
    point.y > obstacle.top + EPSILON &&
    point.y < obstacle.bottom - EPSILON
  );
}

function segmentCrossesObstacle(start: RoutingPoint, end: RoutingPoint, obstacle: RoutingObstacle) {
  const bounds = {
    left: obstacle.left + EPSILON,
    top: obstacle.top + EPSILON,
    right: obstacle.right - EPSILON,
    bottom: obstacle.bottom - EPSILON,
  };
  if (bounds.left >= bounds.right || bounds.top >= bounds.bottom) return false;
  if (pointInsideObstacle(start, obstacle) || pointInsideObstacle(end, obstacle)) return true;

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  let entry = 0;
  let exit = 1;
  const checks: Array<[number, number]> = [
    [-dx, start.x - bounds.left],
    [dx, bounds.right - start.x],
    [-dy, start.y - bounds.top],
    [dy, bounds.bottom - start.y],
  ];

  for (const [direction, distance] of checks) {
    if (Math.abs(direction) < EPSILON) {
      if (distance < 0) return false;
      continue;
    }
    const ratio = distance / direction;
    if (direction < 0) {
      if (ratio > exit) return false;
      entry = Math.max(entry, ratio);
    } else {
      if (ratio < entry) return false;
      exit = Math.min(exit, ratio);
    }
  }

  return entry <= exit;
}

function segmentIsClear(
  start: RoutingPoint,
  end: RoutingPoint,
  obstacles: readonly RoutingObstacle[]
) {
  return !obstacles.some((obstacle) => segmentCrossesObstacle(start, end, obstacle));
}

function expandObstacles(
  obstacles: readonly RoutingObstacle[],
  clearance: number,
  endpointStubs: readonly RoutingPoint[]
) {
  return obstacles.map((obstacle) => {
    const expanded = {
      left: obstacle.left - clearance,
      top: obstacle.top - clearance,
      right: obstacle.right + clearance,
      bottom: obstacle.bottom + clearance,
    };

    // Dense connector banks can place a legal endpoint stub inside another
    // card's clearance envelope while it is still outside the physical card.
    // Carve only that envelope side so the route can leave the port safely.
    for (const stub of endpointStubs) {
      if (!pointInsideObstacle(stub, expanded) || pointInsideObstacle(stub, obstacle)) continue;
      if (stub.x <= obstacle.left) expanded.left = Math.max(expanded.left, stub.x + EPSILON);
      else if (stub.x >= obstacle.right)
        expanded.right = Math.min(expanded.right, stub.x - EPSILON);
      else if (stub.y <= obstacle.top) expanded.top = Math.max(expanded.top, stub.y + EPSILON);
      else if (stub.y >= obstacle.bottom)
        expanded.bottom = Math.min(expanded.bottom, stub.y - EPSILON);
    }
    return expanded;
  });
}

function compareRouteCost(first: RouteCost, second: RouteCost) {
  const firstScore = first.length + first.offCorridorLength * 0.12;
  const secondScore = second.length + second.offCorridorLength * 0.12;
  if (Math.abs(firstScore - secondScore) >= EPSILON) return firstScore - secondScore;
  if (Math.abs(first.length - second.length) >= EPSILON) return first.length - second.length;
  if (Math.abs(first.offCorridorLength - second.offCorridorLength) >= EPSILON) {
    return first.offCorridorLength - second.offCorridorLength;
  }
  return first.bends - second.bends;
}

function compressPath(points: RoutingPoint[]) {
  return points.filter((point, index) => {
    if (index === 0 || index === points.length - 1) return true;
    const previous = points[index - 1];
    const next = points[index + 1];
    const sameX = Math.abs(previous.x - point.x) < EPSILON && Math.abs(point.x - next.x) < EPSILON;
    const sameY = Math.abs(previous.y - point.y) < EPSILON && Math.abs(point.y - next.y) < EPSILON;
    return !sameX && !sameY;
  });
}

const formatCoordinate = (value: number) => Math.round(value * 100) / 100;

function toPath(points: RoutingPoint[]) {
  const compressed = compressPath(points);
  if (compressed.length === 0) return '';
  if (compressed.length === 1) return `M ${compressed[0].x},${compressed[0].y}`;

  const commands = [`M ${compressed[0].x},${compressed[0].y}`];
  for (let index = 1; index < compressed.length - 1; index += 1) {
    const previous = compressed[index - 1];
    const corner = compressed[index];
    const next = compressed[index + 1];
    const incoming = { x: corner.x - previous.x, y: corner.y - previous.y };
    const outgoing = { x: next.x - corner.x, y: next.y - corner.y };
    const incomingLength = Math.hypot(incoming.x, incoming.y);
    const outgoingLength = Math.hypot(outgoing.x, outgoing.y);
    if (incomingLength < EPSILON || outgoingLength < EPSILON) continue;
    const radius = Math.min(CORNER_RADIUS, incomingLength / 2, outgoingLength / 2);
    const before = {
      x: corner.x - (incoming.x / incomingLength) * radius,
      y: corner.y - (incoming.y / incomingLength) * radius,
    };
    const after = {
      x: corner.x + (outgoing.x / outgoingLength) * radius,
      y: corner.y + (outgoing.y / outgoingLength) * radius,
    };
    commands.push(
      `L ${formatCoordinate(before.x)},${formatCoordinate(before.y)}`,
      `Q ${formatCoordinate(corner.x)},${formatCoordinate(corner.y)} ${formatCoordinate(after.x)},${formatCoordinate(after.y)}`
    );
  }
  const last = compressed.at(-1)!;
  commands.push(`L ${last.x},${last.y}`);
  return commands.join(' ');
}

/**
 * Builds a Manhattan path through a small visibility grid. Node rectangles are
 * expanded before routing so cable trunks keep clear of cards and connectors.
 */
export function getOrthogonalObstaclePath({
  source,
  target,
  sourceDirection,
  targetDirection,
  sourceAxis = 'horizontal',
  targetAxis = 'horizontal',
  obstacles,
  lane = 0,
  preferredXs = [],
  preferredYs = [],
}: OrthogonalRouteOptions) {
  // Bus lanes are numbered within each device pair, so a modest nested
  // envelope separates GPS/receiver conductors without pushing unrelated
  // systems toward the outer canvas.
  const clearance = BASE_CLEARANCE + laneSlot(lane) * 12;
  const sourceStub = endpointStub(source, sourceDirection, sourceAxis, clearance);
  const targetStub = endpointStub(target, targetDirection, targetAxis, clearance);
  const expandedObstacles = expandObstacles(obstacles, clearance, [sourceStub, targetStub]);

  const obstacleXs = expandedObstacles.flatMap(({ left, right }) => [left, right]);
  const obstacleYs = expandedObstacles.flatMap(({ top, bottom }) => [top, bottom]);
  const preferredLaneOffset = lane * LANE_GAP;
  const lanePreferredXs = [
    ...preferredXs.map((x) => x + preferredLaneOffset),
    ...expandedObstacles.map((obstacle) => (lane > 0 ? obstacle.right : obstacle.left)),
  ];
  const lanePreferredYs = [
    ...preferredYs.map((y) => y + preferredLaneOffset),
    ...expandedObstacles.map((obstacle) => (lane > 0 ? obstacle.bottom : obstacle.top)),
  ];
  const extentXs = [source.x, target.x, sourceStub.x, targetStub.x, ...obstacleXs];
  const extentYs = [source.y, target.y, sourceStub.y, targetStub.y, ...obstacleYs];
  const outerGap = clearance + 24;
  const xs = uniqueSorted([
    sourceStub.x,
    targetStub.x,
    ...lanePreferredXs,
    ...obstacleXs,
    Math.min(...extentXs) - outerGap,
    Math.max(...extentXs) + outerGap,
  ]);
  const ys = uniqueSorted([
    sourceStub.y,
    targetStub.y,
    ...lanePreferredYs,
    ...obstacleYs,
    Math.min(...extentYs) - outerGap,
    Math.max(...extentYs) + outerGap,
  ]);

  const points = new Map<string, RoutingPoint>();
  for (const x of xs) {
    for (const y of ys) {
      const point = { x, y };
      if (!expandedObstacles.some((obstacle) => pointInsideObstacle(point, obstacle))) {
        points.set(pointKey(point), point);
      }
    }
  }
  points.set(pointKey(sourceStub), sourceStub);
  points.set(pointKey(targetStub), targetStub);

  const adjacency = new Map<string, Array<{ point: RoutingPoint; axis: Exclude<Axis, 'none'> }>>();
  const addAdjacent = (first: RoutingPoint, second: RoutingPoint, axis: Exclude<Axis, 'none'>) => {
    if (!segmentIsClear(first, second, expandedObstacles)) return;
    adjacency.set(pointKey(first), [
      ...(adjacency.get(pointKey(first)) ?? []),
      { point: second, axis },
    ]);
    adjacency.set(pointKey(second), [
      ...(adjacency.get(pointKey(second)) ?? []),
      { point: first, axis },
    ]);
  };

  for (const y of ys) {
    const row = xs
      .map((x) => points.get(pointKey({ x, y })))
      .filter((point): point is RoutingPoint => Boolean(point));
    for (let index = 1; index < row.length; index += 1) {
      addAdjacent(row[index - 1], row[index], 'horizontal');
    }
  }
  for (const x of xs) {
    const column = ys
      .map((y) => points.get(pointKey({ x, y })))
      .filter((point): point is RoutingPoint => Boolean(point));
    for (let index = 1; index < column.length; index += 1) {
      addAdjacent(column[index - 1], column[index], 'vertical');
    }
  }

  const startKey = pointKey(sourceStub);
  const endKey = pointKey(targetStub);
  const distances = new Map<string, RouteCost>([
    [`${startKey}|none`, { length: 0, offCorridorLength: 0, bends: 0 }],
  ]);
  const previous = new Map<string, string>();
  const queue = new Set<string>([`${startKey}|none`]);
  let finalState: string | null = null;

  while (queue.size > 0) {
    let currentState = '';
    let currentCost: RouteCost = {
      length: Number.POSITIVE_INFINITY,
      offCorridorLength: Number.POSITIVE_INFINITY,
      bends: Number.POSITIVE_INFINITY,
    };
    for (const state of queue) {
      const cost = distances.get(state);
      if (cost && compareRouteCost(cost, currentCost) < 0) {
        currentState = state;
        currentCost = cost;
      }
    }
    queue.delete(currentState);

    const separator = currentState.lastIndexOf('|');
    const currentKey = currentState.slice(0, separator);
    const previousAxis = currentState.slice(separator + 1) as Axis;
    if (currentKey === endKey) {
      finalState = currentState;
      break;
    }

    const currentPoint = points.get(currentKey);
    if (!currentPoint) continue;
    for (const neighbor of adjacency.get(currentKey) ?? []) {
      const distance =
        Math.abs(neighbor.point.x - currentPoint.x) + Math.abs(neighbor.point.y - currentPoint.y);
      const followsPreferredCorridor =
        neighbor.axis === 'horizontal'
          ? lanePreferredYs.some((y) => Math.abs(y - currentPoint.y) < EPSILON)
          : lanePreferredXs.some((x) => Math.abs(x - currentPoint.x) < EPSILON);
      const bend = previousAxis !== 'none' && previousAxis !== neighbor.axis ? 1 : 0;
      const nextState = `${pointKey(neighbor.point)}|${neighbor.axis}`;
      const nextCost = {
        length: currentCost.length + distance,
        offCorridorLength:
          currentCost.offCorridorLength + (followsPreferredCorridor ? 0 : distance),
        bends: currentCost.bends + bend,
      };
      const knownCost = distances.get(nextState);
      if (knownCost && compareRouteCost(nextCost, knownCost) >= 0) continue;
      distances.set(nextState, nextCost);
      previous.set(nextState, currentState);
      queue.add(nextState);
    }
  }

  if (!finalState) {
    const left = Math.min(...extentXs) - outerGap;
    const right = Math.max(...extentXs) + outerGap;
    const top = Math.min(...extentYs) - outerGap;
    const bottom = Math.max(...extentYs) + outerGap;
    const detours = [
      [sourceStub, { x: left, y: sourceStub.y }, { x: left, y: targetStub.y }, targetStub],
      [sourceStub, { x: right, y: sourceStub.y }, { x: right, y: targetStub.y }, targetStub],
      [sourceStub, { x: sourceStub.x, y: top }, { x: targetStub.x, y: top }, targetStub],
      [sourceStub, { x: sourceStub.x, y: bottom }, { x: targetStub.x, y: bottom }, targetStub],
    ];
    const clearDetour = detours
      .filter((points) =>
        points
          .slice(1)
          .every((point, index) => segmentIsClear(points[index], point, expandedObstacles))
      )
      .sort((first, second) => {
        const length = (points: RoutingPoint[]) =>
          points
            .slice(1)
            .reduce(
              (total, point, index) =>
                total + Math.abs(point.x - points[index].x) + Math.abs(point.y - points[index].y),
              0
            );
        return length(first) - length(second);
      })[0];

    return toPath([source, ...(clearDetour ?? [sourceStub, targetStub]), target]);
  }

  const routed: RoutingPoint[] = [];
  let state: string | undefined = finalState;
  while (state) {
    const separator = state.lastIndexOf('|');
    const key = state.slice(0, separator);
    const point = points.get(key);
    if (point) routed.unshift(point);
    state = previous.get(state);
  }

  return toPath([source, ...routed, target]);
}

/**
 * Finds the shortest clear polyline through expanded rectangle corners. Arm
 * harnesses may stay diagonal, but a blocked direct segment is forced around
 * the measured card bounds instead of being painted underneath a component.
 */
function getShortestObstaclePath({
  source,
  target,
  sourceDirection,
  targetDirection,
  sourceAxis = 'horizontal',
  targetAxis = 'horizontal',
  obstacles,
  lane = 0,
  armWaypoints = [],
}: HybridRouteOptions) {
  // Arm bundles contain only four conductors, so nested local envelopes can
  // keep obstacle corners parallel without creating a large outer detour.
  const clearance = BASE_CLEARANCE + laneSlot(lane) * 14;
  const sourceStub = endpointStub(source, sourceDirection, sourceAxis, clearance);
  const targetStub = endpointStub(target, targetDirection, targetAxis, clearance);
  const expandedObstacles = expandObstacles(obstacles, clearance, [sourceStub, targetStub]);

  const directDx = targetStub.x - sourceStub.x;
  const directDy = targetStub.y - sourceStub.y;
  const directLength = Math.hypot(directDx, directDy) || 1;
  const normal = { x: -directDy / directLength, y: directDx / directLength };
  const laneOffset = lane * 22;
  const parallelCandidate = [
    sourceStub,
    {
      x: sourceStub.x + directDx * 0.22 + normal.x * laneOffset,
      y: sourceStub.y + directDy * 0.22 + normal.y * laneOffset,
    },
    {
      x: sourceStub.x + directDx * 0.78 + normal.x * laneOffset,
      y: sourceStub.y + directDy * 0.78 + normal.y * laneOffset,
    },
    targetStub,
  ];
  if (
    parallelCandidate
      .slice(1)
      .every((point, index) => segmentIsClear(parallelCandidate[index], point, expandedObstacles))
  ) {
    return toPath([source, ...parallelCandidate, target]);
  }

  const firstWaypoint = armWaypoints[0];
  const lastWaypoint = armWaypoints.at(-1);
  const waypointDx = lastWaypoint && firstWaypoint ? lastWaypoint.x - firstWaypoint.x : 0;
  const waypointDy = lastWaypoint && firstWaypoint ? lastWaypoint.y - firstWaypoint.y : 0;
  const waypointLength = Math.hypot(waypointDx, waypointDy) || 1;
  const laneShift = lane * 14;
  const shiftedWaypoints = armWaypoints.map((point) => ({
    x: point.x + (-waypointDy / waypointLength) * laneShift,
    y: point.y + (waypointDx / waypointLength) * laneShift,
  }));
  const candidates = [
    sourceStub,
    targetStub,
    ...shiftedWaypoints,
    ...expandedObstacles.flatMap(({ left, top, right, bottom }) => [
      { x: left, y: top },
      { x: right, y: top },
      { x: right, y: bottom },
      { x: left, y: bottom },
    ]),
  ].filter(
    (point, index, points) =>
      !expandedObstacles.some((obstacle) => pointInsideObstacle(point, obstacle)) &&
      points.findIndex((candidate) => pointKey(candidate) === pointKey(point)) === index
  );

  const sourceIndex = candidates.findIndex((point) => pointKey(point) === pointKey(sourceStub));
  const targetIndex = candidates.findIndex((point) => pointKey(point) === pointKey(targetStub));
  const adjacency = candidates.map(() => [] as Array<{ index: number; distance: number }>);
  for (let first = 0; first < candidates.length; first += 1) {
    for (let second = first + 1; second < candidates.length; second += 1) {
      if (!segmentIsClear(candidates[first], candidates[second], expandedObstacles)) continue;
      const distance = Math.hypot(
        candidates[second].x - candidates[first].x,
        candidates[second].y - candidates[first].y
      );
      adjacency[first].push({ index: second, distance });
      adjacency[second].push({ index: first, distance });
    }
  }

  const distances = candidates.map(() => Number.POSITIVE_INFINITY);
  const hops = candidates.map(() => Number.POSITIVE_INFINITY);
  const previous = candidates.map(() => -1);
  const queue = new Set(candidates.map((_, index) => index));
  distances[sourceIndex] = 0;
  hops[sourceIndex] = 0;

  while (queue.size > 0) {
    let current = -1;
    for (const index of queue) {
      if (
        current < 0 ||
        distances[index] < distances[current] - EPSILON ||
        (Math.abs(distances[index] - distances[current]) < EPSILON && hops[index] < hops[current])
      ) {
        current = index;
      }
    }
    if (current < 0 || !Number.isFinite(distances[current])) break;
    queue.delete(current);
    if (current === targetIndex) break;

    for (const neighbor of adjacency[current]) {
      if (!queue.has(neighbor.index)) continue;
      const nextDistance = distances[current] + neighbor.distance;
      const nextHops = hops[current] + 1;
      if (
        nextDistance > distances[neighbor.index] + EPSILON ||
        (Math.abs(nextDistance - distances[neighbor.index]) < EPSILON &&
          nextHops >= hops[neighbor.index])
      ) {
        continue;
      }
      distances[neighbor.index] = nextDistance;
      hops[neighbor.index] = nextHops;
      previous[neighbor.index] = current;
    }
  }

  if (!Number.isFinite(distances[targetIndex])) {
    return getOrthogonalObstaclePath({
      source,
      target,
      sourceDirection,
      targetDirection,
      sourceAxis,
      targetAxis,
      obstacles,
      lane,
    });
  }

  const routed: RoutingPoint[] = [];
  for (let index = targetIndex; index >= 0; index = previous[index]) {
    routed.unshift(candidates[index]);
    if (index === sourceIndex) break;
  }
  return toPath([source, ...routed, target]);
}

/**
 * Routes ESC harnesses through a stable diagonal arm channel. If the physical
 * channel is blocked by another device, the route falls back to the obstacle
 * avoiding Manhattan grid instead of crossing the card.
 */
export function getHybridObstaclePath(options: HybridRouteOptions) {
  if (options.channel === 'bus') return getOrthogonalObstaclePath(options);
  return getShortestObstaclePath(options);
}
