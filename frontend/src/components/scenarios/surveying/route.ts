import {
  SURVEY_AREA,
  SURVEY_BOUNDS,
  computeLineSpacing,
  computeShutterSpacing,
  isPointInSurveyArea,
  terrainElevation,
  type SurveyParams,
} from './params';

export interface SurveyWaypoint {
  x: number;
  y: number;
  z: number;
  passIndex: number;
  axis: 'ns' | 'ew';
}

export interface SurveyRoute {
  waypoints: SurveyWaypoint[];
  passCount: number;
  totalLength: number;
  estimatedCaptures: number;
}

function buildSweepLines(
  params: SurveyParams,
  axis: 'ns' | 'ew',
  startPassIndex: number
): { points: SurveyWaypoint[]; passCount: number } {
  const spacing = computeLineSpacing(params);
  const minCoordinate = axis === 'ns' ? SURVEY_BOUNDS.minX : SURVEY_BOUNDS.minZ;
  const maxCoordinate = axis === 'ns' ? SURVEY_BOUNDS.maxX : SURVEY_BOUNDS.maxZ;
  const span = maxCoordinate - minCoordinate;
  const count = Math.max(3, Math.ceil(span / (spacing * (axis === 'ew' ? 1.15 : 1))));
  const points: SurveyWaypoint[] = [];
  let passIndex = startPassIndex;

  for (let i = 0; i < count; i++) {
    const coordinate = minCoordinate + ((i + 0.5) / count) * span;
    const intervals = getSurveyIntervals(axis, coordinate);
    const orderedIntervals = i % 2 === 0 ? intervals : [...intervals].reverse();

    for (const [start, end] of orderedIntervals) {
      const reverse = passIndex % 2 === 1;
      const from = reverse ? end : start;
      const to = reverse ? start : end;
      const segments = Math.max(6, Math.ceil(Math.abs(to - from) / 4));

      for (let segment = 0; segment <= segments; segment++) {
        const t = segment / segments;
        const along = from + (to - from) * t;
        const x = axis === 'ns' ? coordinate : along;
        const z = axis === 'ns' ? along : coordinate;
        if (!isPointInSurveyArea(x, z)) continue;

        const ground = params.terrainFollowing ? terrainElevation(x, z) : 0;
        points.push({
          x: Number(x.toFixed(2)),
          y: Number((params.altitude + ground).toFixed(2)),
          z: Number(z.toFixed(2)),
          passIndex,
          axis,
        });
      }

      passIndex += 1;
    }
  }

  return { points, passCount: passIndex - startPassIndex };
}

function getSurveyIntervals(axis: 'ns' | 'ew', coordinate: number): Array<[number, number]> {
  const intersections: number[] = [];

  for (let index = 0; index < SURVEY_AREA.length; index++) {
    const start = SURVEY_AREA[index];
    const end = SURVEY_AREA[(index + 1) % SURVEY_AREA.length];
    const startFixed = axis === 'ns' ? start.x : start.z;
    const endFixed = axis === 'ns' ? end.x : end.z;

    if ((startFixed <= coordinate && endFixed > coordinate) || (endFixed <= coordinate && startFixed > coordinate)) {
      const ratio = (coordinate - startFixed) / (endFixed - startFixed);
      const startAlong = axis === 'ns' ? start.z : start.x;
      const endAlong = axis === 'ns' ? end.z : end.x;
      intersections.push(startAlong + ratio * (endAlong - startAlong));
    }
  }

  intersections.sort((left, right) => left - right);
  const intervals: Array<[number, number]> = [];
  for (let index = 0; index + 1 < intersections.length; index += 2) {
    if (intersections[index + 1] - intersections[index] > 0.1) {
      intervals.push([intersections[index], intersections[index + 1]]);
    }
  }

  return intervals;
}

export function buildSurveyRoute(params: SurveyParams): SurveyRoute {
  const first = buildSweepLines(params, 'ns', 0);
  let waypoints = first.points;
  let passCount = first.passCount;

  // Oblique 5-lens photogrammetry runs a double-grid criss-cross pattern!
  if (params.payload === 'oblique') {
    const cross = buildSweepLines(params, 'ew', passCount);
    waypoints = [...waypoints, ...cross.points];
    passCount += cross.passCount;
  }

  let totalLength = 0;
  for (let i = 1; i < waypoints.length; i++) {
    const prev = waypoints[i - 1];
    const curr = waypoints[i];
    totalLength += Math.hypot(curr.x - prev.x, curr.y - prev.y, curr.z - prev.z);
  }

  const shutterSpacing = computeShutterSpacing(params);
  const multiplier = params.payload === 'oblique' ? 5 : 1;
  const estimatedCaptures = Math.max(12, Math.round((totalLength / shutterSpacing) * multiplier));

  return {
    waypoints,
    passCount,
    totalLength: Number(totalLength.toFixed(1)),
    estimatedCaptures,
  };
}
