import { useEffect, useRef } from 'react';
import { gradeForDose, type DoseGrade } from './metrics';
import { FIELD, GRID_COLUMNS, GRID_ROWS, OBSTACLES, REFILL_POINT } from './params';
import type { CropRoute } from './route';
import type { CropState } from './state';

const WIDTH = 680;
const HEIGHT = 390;
const VIEW = { minX: -23, maxX: 23, minZ: -12, maxZ: 14 } as const;
const GRADE_COLORS: Record<DoseGrade, string> = {
  untreated: '#416b36',
  missed: '#c94f42',
  under: '#e4a936',
  ok: '#29a667',
  over: '#7444a5',
};

const phaseText: Record<CropState['phase'], string> = {
  briefing: '任务简报',
  preflight: '起飞前检查',
  takeoff: '起飞爬升',
  working: '田间作业',
  returning: '返航中',
  refilling: '加药中',
  landing: '降落中',
  summary: '作业总结',
};

export interface CropMinimapProps {
  state: CropState;
  doseGrid: Float32Array;
  route: CropRoute;
  statusText?: string;
}

export function CropMinimap({ state, doseGrid, route, statusText }: CropMinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    const toX = (x: number) => ((x - VIEW.minX) / (VIEW.maxX - VIEW.minX)) * WIDTH;
    const toY = (z: number) => HEIGHT - ((z - VIEW.minZ) / (VIEW.maxZ - VIEW.minZ)) * HEIGHT;
    const cellWidth = (FIELD.maxX - FIELD.minX) / GRID_COLUMNS;
    const cellDepth = (FIELD.maxZ - FIELD.minZ) / GRID_ROWS;

    context.clearRect(0, 0, WIDTH, HEIGHT);
    context.fillStyle = '#213831';
    context.fillRect(0, 0, WIDTH, HEIGHT);
    context.fillStyle = '#b79562';
    context.fillRect(toX(VIEW.minX), toY(14), WIDTH, toY(10.5) - toY(14));

    for (let row = 0; row < GRID_ROWS; row += 1) {
      for (let column = 0; column < GRID_COLUMNS; column += 1) {
        const index = row * GRID_COLUMNS + column;
        context.fillStyle = GRADE_COLORS[gradeForDose(doseGrid[index] ?? 0)];
        const x = FIELD.minX + column * cellWidth;
        const z = FIELD.minZ + row * cellDepth;
        context.fillRect(
          toX(x),
          toY(z + cellDepth),
          Math.ceil(toX(x + cellWidth) - toX(x)) + 0.2,
          Math.ceil(toY(z) - toY(z + cellDepth)) + 0.2
        );
      }
    }

    context.strokeStyle = '#f0c04a';
    context.lineWidth = 2;
    context.strokeRect(
      toX(FIELD.minX),
      toY(FIELD.maxZ),
      toX(FIELD.maxX) - toX(FIELD.minX),
      toY(FIELD.minZ) - toY(FIELD.maxZ)
    );

    route.waypoints.slice(1).forEach((waypoint, index) => {
      const previous = route.waypoints[index];
      context.beginPath();
      context.moveTo(toX(previous.position.x), toY(previous.position.z));
      context.lineTo(toX(waypoint.position.x), toY(waypoint.position.z));
      context.strokeStyle = waypoint.index < state.working.waypointIndex ? '#5ff0a7' : '#d6e9ef';
      context.lineWidth = waypoint.index === state.working.waypointIndex ? 3 : 1.4;
      context.stroke();
    });

    OBSTACLES.forEach((obstacle) => {
      context.beginPath();
      context.arc(
        toX(obstacle.x),
        toY(obstacle.z),
        (obstacle.radius / (VIEW.maxX - VIEW.minX)) * WIDTH,
        0,
        Math.PI * 2
      );
      context.fillStyle = 'rgba(230, 75, 65, 0.2)';
      context.fill();
      context.strokeStyle = '#ef665b';
      context.lineWidth = 2;
      context.stroke();
    });

    context.beginPath();
    context.arc(toX(REFILL_POINT.x), toY(REFILL_POINT.z), 9, 0, Math.PI * 2);
    context.strokeStyle = '#6cb6ff';
    context.lineWidth = 3;
    context.stroke();
    context.fillStyle = '#d9efff';
    context.font = '12px sans-serif';
    context.fillText('H', toX(REFILL_POINT.x) - 4, toY(REFILL_POINT.z) + 4);

    context.save();
    context.translate(toX(state.drone.position.x), toY(state.drone.position.z));
    context.rotate(-state.drone.heading);
    context.beginPath();
    context.moveTo(0, -10);
    context.lineTo(7, 8);
    context.lineTo(0, 5);
    context.lineTo(-7, 8);
    context.closePath();
    context.fillStyle = '#f7d046';
    context.fill();
    context.restore();
  }, [doseGrid, route, state]);

  const status =
    statusText ?? `${phaseText[state.phase]} · ${state.paused ? '已暂停' : '运行正常'}`;

  return (
    <figure style={{ margin: 0 }} data-testid="crop-minimap">
      <canvas
        ref={canvasRef}
        width={WIDTH}
        height={HEIGHT}
        role="img"
        aria-label={`植保作业二维态势图：${status}`}
        style={{ display: 'block', width: '100%', height: 'auto', background: '#213831' }}
      />
      <figcaption role="status" style={{ marginTop: 8, color: '#526776', fontSize: 13 }}>
        {status}；黄标为无人机，H 为起降兼加药点，红圈为障碍安全区。
      </figcaption>
    </figure>
  );
}
