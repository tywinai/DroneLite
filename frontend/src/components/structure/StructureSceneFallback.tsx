import styled from '@emotion/styled';
import type { StructureComponentDefinition, StructureViewMode } from './model';

const Scene = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radii.md};
  background:
    linear-gradient(rgba(134, 170, 197, 0.11) 1px, transparent 1px),
    linear-gradient(90deg, rgba(134, 170, 197, 0.11) 1px, transparent 1px),
    #102333;
  background-size: 24px 24px;
`;

const Drone = styled.div<{ $exploded: boolean }>`
  position: absolute;
  top: 52%;
  left: 50%;
  width: ${({ $exploded }) => ($exploded ? '330px' : '280px')};
  height: ${({ $exploded }) => ($exploded ? '330px' : '280px')};
  max-width: 78vw;
  max-height: 78vw;
  transform: translate(-50%, -50%);
`;

const Arm = styled.div<{ $rotate: number }>`
  position: absolute;
  top: 50%;
  left: 50%;
  width: 92%;
  height: 12px;
  border-radius: 999px;
  background: #718596;
  transform: translate(-50%, -50%) rotate(${({ $rotate }) => $rotate}deg);
`;

const Part = styled.button<{ $x: number; $y: number; $active: boolean; $color: string }>`
  position: absolute;
  top: ${({ $y }) => `${$y}%`};
  left: ${({ $x }) => `${$x}%`};
  z-index: 3;
  min-width: 54px;
  min-height: 44px;
  padding: 6px 8px;
  border: 2px solid ${({ $active }) => ($active ? '#f4cf76' : 'rgba(238, 246, 250, 0.72)')};
  border-radius: 10px;
  background: ${({ $color }) => $color};
  color: #fff;
  font-size: 11px;
  font-weight: 750;
  transform: translate(-50%, -50%);
  cursor: pointer;
`;

const Notice = styled.div`
  position: absolute;
  right: 12px;
  bottom: 12px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.1);
  color: rgba(240, 247, 250, 0.76);
  font-size: 11px;
`;

const MotorTag = styled.span<{ $top: string; $left: string }>`
  position: absolute; top: ${({ $top }) => $top}; left: ${({ $left }) => $left}; z-index: 5;
  padding: 4px 6px; border-radius: 6px; background: rgba(8, 24, 35, .86); color: #f3f7f9; font-size: 10px; transform: translate(-50%, -50%);
`;

const positions: Record<string, [number, number]> = {
  'flight-controller': [50, 45], battery: [50, 64], 'gps-compass': [50, 24], receiver: [67, 47],
  'power-module': [32, 51], 'payload-camera': [50, 79], 'power-distribution': [50, 54],
  'motor-group': [82, 23], 'propeller-group': [18, 23], 'esc-group': [79, 76], frame: [20, 76],
};

export function StructureSceneFallback({
  components,
  selectedComponentId,
  selectedSystemId,
  viewMode,
  onSelect,
}: {
  components: StructureComponentDefinition[];
  selectedComponentId: string;
  selectedSystemId: string | null;
  viewMode: StructureViewMode;
  onSelect: (id: string, anchor?: { x: number; y: number }) => void;
}) {
  const visible = components.filter((component) => positions[component.id]);
  return (
    <Scene aria-label="Quad X 结构教学替代视图">
      <Drone $exploded={viewMode === 'exploded'}>
        <Arm $rotate={45} />
        <Arm $rotate={-45} />
        <MotorTag $top="8%" $left="92%">M1 前右</MotorTag><MotorTag $top="92%" $left="8%">M2 后左</MotorTag>
        <MotorTag $top="8%" $left="8%">M3 前左</MotorTag><MotorTag $top="92%" $left="92%">M4 后右</MotorTag>
        {visible.map((component) => {
          const [x, y] = positions[component.id];
          const active = component.id === selectedComponentId;
          const dimmed = selectedSystemId && component.systemId !== selectedSystemId;
          return (
            <Part
              key={component.id}
              type="button"
              $x={x}
              $y={y}
              $active={active}
              $color={component.scene.color}
              style={{ opacity: dimmed ? 0.3 : 1 }}
              aria-pressed={active}
              onClick={(event) => onSelect(component.id, { x: event.clientX, y: event.clientY })}
            >
              {component.name}
            </Part>
          );
        })}
      </Drone>
      <Notice>当前设备使用简化视图；所有课程操作仍可完成。</Notice>
    </Scene>
  );
}
