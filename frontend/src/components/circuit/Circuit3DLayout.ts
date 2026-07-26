import * as THREE from 'three';
import type { CircuitComponent, CircuitPort } from '@/components/circuit/model';

export type Circuit3DVector = [number, number, number];

export interface Circuit3DDeviceSpec {
  position: Circuit3DVector;
  size: Circuit3DVector;
  kind: string;
}

export interface Circuit3DPortPlacement {
  component: CircuitComponent;
  port: CircuitPort;
  position: THREE.Vector3;
  side: CircuitPort['side'];
}

export interface Circuit3DLayout {
  specs: Map<string, Circuit3DDeviceSpec>;
  positions: Map<string, THREE.Vector3>;
  ports: Circuit3DPortPlacement[];
}

const WORKBENCH_LAYOUT: Record<string, Circuit3DDeviceSpec> = {
  controller: { position: [-1.7, 0.48, 0], size: [1.78, 0.3, 1.32], kind: 'controller' },
  pdb: { position: [1.75, 0.27, 0], size: [1.58, 0.13, 1.34], kind: 'pdb' },
  'power-module': { position: [0.05, 0.34, -1.65], size: [1.16, 0.28, 0.7], kind: 'power' },
  battery: { position: [4.25, 0.4, 0.65], size: [1.75, 0.54, 0.98], kind: 'battery' },
  receiver: { position: [0.35, 0.29, -3.02], size: [0.92, 0.22, 0.62], kind: 'receiver' },
  gps: { position: [0, 0.3, 2.9], size: [0.96, 0.22, 0.96], kind: 'gps' },
  esc1: { position: [2.35, 0.29, 2.25], size: [1.08, 0.22, 0.58], kind: 'esc' },
  esc2: { position: [-2.38, 0.29, 2.25], size: [1.08, 0.22, 0.58], kind: 'esc' },
  esc3: { position: [2.35, 0.29, -2.25], size: [1.08, 0.22, 0.58], kind: 'esc' },
  esc4: { position: [-2.38, 0.29, -2.25], size: [1.08, 0.22, 0.58], kind: 'esc' },
};

function genericSpec(index: number): Circuit3DDeviceSpec {
  const column = index % 3;
  const row = Math.floor(index / 3);
  return {
    position: [-2.6 + column * 2.6, 0.28, -1.6 + row * 2.4],
    size: [1.55, 0.3, 0.95],
    kind: 'generic',
  };
}

export function getCircuit3DPortSpan(depth: number, count: number) {
  // Dense connector rows may extend slightly beyond the board, but remain
  // physically anchored to its edge instead of floating beside the device.
  return Math.min(depth + 0.52, Math.max(depth - 0.16, count * 0.2));
}

export function getCircuit3DDeviceSpecs(components: CircuitComponent[]) {
  return new Map(
    components.map((component, index) => [
      component.id,
      WORKBENCH_LAYOUT[component.id] ?? genericSpec(index),
    ])
  );
}

export function getCircuit3DVisualPortSide(
  component: CircuitComponent,
  spec: Circuit3DDeviceSpec,
  port: CircuitPort
): CircuitPort['side'] {
  // ESC control/power terminals face the center avionics bay. Repositioning the
  // connector never changes the course port ID or its electrical semantics.
  if (component.id.startsWith('esc')) return spec.position[0] > 0 ? 'left' : 'right';
  return port.side;
}

export function buildCircuit3DLayout(components: CircuitComponent[]): Circuit3DLayout {
  const specs = getCircuit3DDeviceSpecs(components);
  const positions = new Map<string, THREE.Vector3>();
  const ports: Circuit3DPortPlacement[] = [];

  components.forEach((component) => {
    const spec = specs.get(component.id);
    if (!spec) return;

    const left = component.ports.filter(
      (port) => getCircuit3DVisualPortSide(component, spec, port) === 'left'
    );
    const right = component.ports.filter(
      (port) => getCircuit3DVisualPortSide(component, spec, port) === 'right'
    );

    ([left, right] as const).forEach((sidePorts, sideIndex) => {
      sidePorts.forEach((port, index) => {
        const fraction = sidePorts.length === 1 ? 0.5 : index / (sidePorts.length - 1);
        const side = sideIndex === 0 ? 'left' : 'right';
        const x =
          spec.position[0] +
          (side === 'left' ? -spec.size[0] / 2 - 0.08 : spec.size[0] / 2 + 0.08);
        const y = spec.position[1] + spec.size[1] / 2 + 0.03;
        const span = getCircuit3DPortSpan(spec.size[2], sidePorts.length);
        const z = spec.position[2] - span / 2 + 0.08 + fraction * (span - 0.16);
        const position = new THREE.Vector3(x, y, z);

        positions.set(port.id, position);
        ports.push({ component, port, position, side });
      });
    });
  });

  return { specs, positions, ports };
}
