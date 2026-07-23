import { describe, expect, it } from 'vitest';
import { getHybridObstaclePath, getOrthogonalObstaclePath } from './orthogonalRouting';

function pathPoints(path: string) {
  return Array.from(path.matchAll(/(-?[\d.]+),(-?[\d.]+)/g), (match) => ({
    x: Number(match[1]),
    y: Number(match[2]),
  }));
}

function sampledPathPoints(path: string) {
  const commands = Array.from(
    path.matchAll(/([ML]) (-?[\d.]+),(-?[\d.]+)|Q (-?[\d.]+),(-?[\d.]+) (-?[\d.]+),(-?[\d.]+)/g)
  );
  const sampled: Array<{ x: number; y: number }> = [];
  let current = { x: 0, y: 0 };
  for (const command of commands) {
    if (command[1]) {
      const end = { x: Number(command[2]), y: Number(command[3]) };
      if (command[1] === 'M') sampled.push(end);
      else {
        for (let step = 1; step <= 20; step += 1) {
          const ratio = step / 20;
          sampled.push({
            x: current.x + (end.x - current.x) * ratio,
            y: current.y + (end.y - current.y) * ratio,
          });
        }
      }
      current = end;
      continue;
    }

    const control = { x: Number(command[4]), y: Number(command[5]) };
    const end = { x: Number(command[6]), y: Number(command[7]) };
    for (let step = 1; step <= 20; step += 1) {
      const ratio = step / 20;
      const inverse = 1 - ratio;
      sampled.push({
        x: inverse * inverse * current.x + 2 * inverse * ratio * control.x + ratio * ratio * end.x,
        y: inverse * inverse * current.y + 2 * inverse * ratio * control.y + ratio * ratio * end.y,
      });
    }
    current = end;
  }
  return sampled;
}

function entersObstacle(
  path: string,
  obstacle: { left: number; top: number; right: number; bottom: number }
) {
  return sampledPathPoints(path).some(
    ({ x, y }) => x > obstacle.left && x < obstacle.right && y > obstacle.top && y < obstacle.bottom
  );
}

function crossesObstacle(
  path: string,
  obstacle: { left: number; top: number; right: number; bottom: number }
) {
  const points = pathPoints(path);
  return points.slice(1).some((point, index) => {
    const previous = points[index];
    if (previous.y === point.y) {
      return (
        previous.y > obstacle.top &&
        previous.y < obstacle.bottom &&
        Math.max(previous.x, point.x) > obstacle.left &&
        Math.min(previous.x, point.x) < obstacle.right
      );
    }
    if (previous.x === point.x) {
      return (
        previous.x > obstacle.left &&
        previous.x < obstacle.right &&
        Math.max(previous.y, point.y) > obstacle.top &&
        Math.min(previous.y, point.y) < obstacle.bottom
      );
    }
    return false;
  });
}

describe('orthogonal circuit routing', () => {
  it('rounds right-angle corners and routes around component bounds', () => {
    const path = getOrthogonalObstaclePath({
      source: { x: 0, y: 50 },
      target: { x: 300, y: 50 },
      sourceDirection: 1,
      targetDirection: -1,
      obstacles: [{ left: 100, top: 20, right: 200, bottom: 80 }],
    });
    const points = pathPoints(path);

    expect(path).toContain('Q ');
    expect(path).not.toContain('C ');
    expect(points.length).toBeGreaterThan(4);
    expect(points.some((point) => point.y <= 20 || point.y >= 80)).toBe(true);
  });

  it('gives parallel wires different clearance lanes', () => {
    const route = (lane: number) =>
      getOrthogonalObstaclePath({
        source: { x: 0, y: 40 },
        target: { x: 280, y: 120 },
        sourceDirection: 1,
        targetDirection: -1,
        obstacles: [{ left: 110, top: 20, right: 180, bottom: 140 }],
        lane,
      });

    expect(route(1)).not.toBe(route(-1));
  });

  it('prefers a shared bus corridor when it remains clear', () => {
    const path = getOrthogonalObstaclePath({
      source: { x: 0, y: 20 },
      target: { x: 320, y: 160 },
      sourceDirection: 1,
      targetDirection: -1,
      obstacles: [],
      preferredYs: [90],
    });

    expect(pathPoints(path).some(({ y }) => y === 90)).toBe(true);
  });

  it('offsets preferred bus corridors for parallel lanes', () => {
    const route = (lane: number) =>
      getOrthogonalObstaclePath({
        source: { x: 0, y: 20 },
        target: { x: 320, y: 160 },
        sourceDirection: 1,
        targetDirection: -1,
        obstacles: [],
        preferredYs: [90],
        lane,
      });

    expect(pathPoints(route(1)).some(({ y }) => y === 106)).toBe(true);
    expect(pathPoints(route(-1)).some(({ y }) => y === 74)).toBe(true);
    expect(route(1)).not.toBe(route(-1));
  });

  it('does not trade a shorter route for a distant preferred corridor', () => {
    const path = getOrthogonalObstaclePath({
      source: { x: 0, y: 20 },
      target: { x: 320, y: 160 },
      sourceDirection: 1,
      targetDirection: -1,
      obstacles: [],
      preferredYs: [500],
    });

    expect(pathPoints(path).some(({ y }) => y === 500)).toBe(false);
  });

  it.each([
    ['arm-m1', { x: 360, y: -220 }],
    ['arm-m2', { x: -360, y: 220 }],
    ['arm-m3', { x: -360, y: -220 }],
    ['arm-m4', { x: 360, y: 220 }],
  ] as const)('routes %s through a diagonal arm channel', (channel, target) => {
    const path = getHybridObstaclePath({
      channel,
      source: { x: 0, y: 0 },
      target,
      sourceDirection: target.x > 0 ? 1 : -1,
      targetDirection: target.x > 0 ? -1 : 1,
      obstacles: [],
    });
    const points = pathPoints(path);

    expect(
      points.some((point, index) => {
        if (index === 0) return false;
        const previous = points[index - 1];
        return previous.x !== point.x && previous.y !== point.y;
      })
    ).toBe(true);
  });

  it('falls back to an orthogonal route when an arm channel is obstructed', () => {
    const path = getHybridObstaclePath({
      channel: 'arm-m1',
      source: { x: 0, y: 0 },
      target: { x: 360, y: -220 },
      sourceDirection: 1,
      targetDirection: -1,
      obstacles: [{ left: 140, top: -150, right: 240, bottom: -40 }],
    });

    expect(path).toContain('Q ');
    expect(path).not.toContain('C ');
  });

  it('uses the shortest clear arm route instead of forcing longer fixed waypoints', () => {
    const obstacle = { left: 20, top: 20, right: 180, bottom: 180 };
    const path = getHybridObstaclePath({
      channel: 'arm-m3',
      source: { x: 240, y: 220 },
      target: { x: -420, y: -260 },
      sourceDirection: 1,
      targetDirection: 1,
      obstacles: [obstacle],
      armWaypoints: [
        { x: -220, y: -210 },
        { x: -330, y: -250 },
      ],
    });
    const points = pathPoints(path);

    expect(points).not.toEqual(expect.arrayContaining([{ x: -220, y: -210 }]));
    expect(entersObstacle(path, obstacle)).toBe(false);
    expect(
      points.some((point, index) => {
        if (index === 0) return false;
        const previous = points[index - 1];
        return previous.x !== point.x && previous.y !== point.y;
      })
    ).toBe(true);
  });

  it('keeps endpoint cards as obstacles after the wire leaves its outward stub', () => {
    const sourceCard = { left: 0, top: 0, right: 100, bottom: 100 };
    const targetCard = { left: -300, top: 140, right: -200, bottom: 240 };
    const path = getOrthogonalObstaclePath({
      source: { x: 100, y: 50 },
      target: { x: -200, y: 190 },
      sourceDirection: 1,
      targetDirection: 1,
      obstacles: [sourceCard, targetCard],
    });

    expect(entersObstacle(path, sourceCard)).toBe(false);
    expect(entersObstacle(path, targetCard)).toBe(false);
  });

  it('supports top and bottom endpoint stubs without re-entering ESC cards', () => {
    const topEsc = { left: 0, top: 0, right: 160, bottom: 100 };
    const bottomEsc = { left: 260, top: 260, right: 420, bottom: 360 };
    const path = getHybridObstaclePath({
      channel: 'arm-m4',
      source: { x: 80, y: 100 },
      target: { x: 340, y: 260 },
      sourceDirection: 1,
      targetDirection: -1,
      sourceAxis: 'vertical',
      targetAxis: 'vertical',
      obstacles: [topEsc, bottomEsc],
    });

    expect(entersObstacle(path, topEsc)).toBe(false);
    expect(entersObstacle(path, bottomEsc)).toBe(false);
  });

  it('keeps hybrid routes deterministic for the same inputs', () => {
    const options = {
      channel: 'arm-m4' as const,
      source: { x: 20, y: 30 },
      target: { x: 420, y: 280 },
      sourceDirection: 1 as const,
      targetDirection: -1 as const,
      obstacles: [] as const,
      lane: 1,
    };

    expect(getHybridObstaclePath(options)).toBe(getHybridObstaclePath(options));
  });

  it('offsets clear arm harnesses into parallel lanes instead of overlapping', () => {
    const route = (lane: number) =>
      getHybridObstaclePath({
        channel: 'arm-m1',
        source: { x: 0, y: 0 },
        target: { x: 420, y: -280 },
        sourceDirection: 1,
        targetDirection: -1,
        obstacles: [],
        lane,
      });

    expect(route(0)).not.toBe(route(1));
    expect(route(1)).not.toBe(route(-1));
  });

  it.each([
    [{ x: 1115, y: 887 }, { x: 1735, y: 311 }, 1, 1, -1],
    [{ x: 1115, y: 1062 }, { x: 1175, y: 226 }, 1, 1, -2],
    [{ x: 1115, y: 1097 }, { x: 1175, y: 261 }, 1, 1, 3],
  ] as const)(
    'does not cross a tightly adjacent measured card from %o to %o',
    (source, target, sourceDirection, targetDirection, lane) => {
      const pdb = { left: 1190, top: 700, right: 1550, bottom: 1035 };
      const path = getOrthogonalObstaclePath({
        source,
        target,
        sourceDirection,
        targetDirection,
        lane,
        obstacles: [pdb],
        preferredXs: [650, 1140, 1600],
        preferredYs: [570, 1220, 1430],
      });

      expect(crossesObstacle(path, pdb)).toBe(false);
    }
  );
});
