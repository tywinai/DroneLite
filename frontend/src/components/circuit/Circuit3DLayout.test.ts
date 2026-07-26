import { describe, expect, it } from 'vitest';
import { circuitCourse } from '../../../../backend/src/content/circuitCourse';
import { buildCircuit3DLayout } from './Circuit3DLayout';
import {
  getConnectionPortIds,
  parseCircuitCourse,
  type CircuitCourseContent,
} from './model';

const course: CircuitCourseContent = circuitCourse;

describe('Circuit3DLayout interface completeness', () => {
  it('accepts the production course without losing topology endpoint components', () => {
    expect(parseCircuitCourse(course)).toBe(course);
  });

  it('creates one finite 3D placement for every interface in the real course', () => {
    const layout = buildCircuit3DLayout(course.components);
    const sourcePortIds = course.components.flatMap((component) =>
      component.ports.map((port) => port.id)
    );
    const renderedPortIds = layout.ports.map(({ port }) => port.id);

    expect(new Set(sourcePortIds).size).toBe(sourcePortIds.length);
    expect(renderedPortIds.sort()).toEqual([...sourcePortIds].sort());
    expect(Array.from(layout.positions.keys()).sort()).toEqual([...sourcePortIds].sort());

    layout.ports.forEach(({ port, position, side }) => {
      expect(layout.positions.get(port.id)).toBe(position);
      expect(['left', 'right']).toContain(side);
      expect(position.toArray().every(Number.isFinite)).toBe(true);
    });
  });

  it('contains every topology and simulation interface from every stage and group', () => {
    const { positions } = buildCircuit3DLayout(course.components);
    const threeDimensionalPortIds = new Set(positions.keys());

    [...course.stages, ...course.groups].forEach((view) => {
      const viewPortIds = getConnectionPortIds(course, view.connectionIds);
      viewPortIds.forEach((portId) => {
        expect(threeDimensionalPortIds.has(portId), `${view.id} 缺少 3D 接口 ${portId}`).toBe(true);
      });
    });
  });

  it('keeps both endpoints of every simulated connection in the 3D position map', () => {
    const { positions } = buildCircuit3DLayout(course.components);

    course.connections.forEach((connection) => {
      expect(
        positions.has(connection.fromPortId),
        `${connection.id} 缺少起点 ${connection.fromPortId}`
      ).toBe(true);
      expect(
        positions.has(connection.toPortId),
        `${connection.id} 缺少终点 ${connection.toPortId}`
      ).toBe(true);
    });
  });
});
