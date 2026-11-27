import {
  escStations,
  materialColors,
  motorStations,
} from '@/components/structure/scene/constants';
import { addVectors, type AssemblyRenderItem, type Vector3Tuple } from '../model';

export const WORKBENCH_GLB_URL = '/models/structure/assembly_workbench.glb';
export const WORKBENCH_SURFACE_Y = -1.24;

const DRONE_ROT_Y = -0.22;

export interface AssemblyWireBundle {
  id: string;
  label: string;
  targetLabel: string;
  color: string;
  plugOrigin: Vector3Tuple;
  loosePlugPos: Vector3Tuple;
  socketPos: Vector3Tuple;
  strands: Array<{ color: string; radius: number; points: Vector3Tuple[] }>;
}

/**
 * Compute the exact world-space 3D position of a mounting slot on the central drone,
 * accounting for AssemblyModel's Y-rotation, exploded/assembled scale, and M1–M4 arm station offsets.
 */
export function getSlotWorldPosition(
  item: AssemblyRenderItem,
  exploded: boolean
): Vector3Tuple {
  const modelScale = exploded ? 0.88 : 1.04;
  const explodedOffset = addVectors(item.scene.explodedOffset, item.target.explodedOffset);
  const base = addVectors(item.scene.position, exploded ? explodedOffset : [0, 0, 0]);

  let meshOffset: Vector3Tuple = [0, 0.06, 0];
  if (item.target.stationId) {
    if (item.scene.primitive === 'motor-group') {
      const st = motorStations.find((s) => s.id === item.target.stationId);
      if (st) meshOffset = [st.position[0], 0.14, st.position[2]];
    } else if (item.scene.primitive === 'esc-group') {
      const st = escStations.find((s) => s.id === item.target.stationId);
      if (st) meshOffset = [st.position[0], 0.11, st.position[2]];
    }
  }

  const lx = base[0] + meshOffset[0];
  const ly = base[1] + meshOffset[1];
  const lz = base[2] + meshOffset[2];

  const cosY = Math.cos(DRONE_ROT_Y);
  const sinY = Math.sin(DRONE_ROT_Y);
  return [
    (lx * cosY + lz * sinY) * modelScale,
    ly * modelScale,
    (-lx * sinY + lz * cosY) * modelScale,
  ];
}

function itemOrigin(item: AssemblyRenderItem, exploded: boolean): Vector3Tuple {
  if (!exploded) return item.scene.position;
  return addVectors(
    item.scene.position,
    addVectors(item.scene.explodedOffset, item.target.explodedOffset)
  );
}

/**
 * Derive all interactive wire harnesses unlocked by the currently installed components.
 */
export function buildAssemblyWireBundles(
  installed: AssemblyRenderItem[],
  exploded: boolean
): AssemblyWireBundle[] {
  const bySlot = new Map(installed.map((item) => [item.target.slotId, item]));
  const bundles: AssemblyWireBundle[] = [];

  const pdbItem = bySlot.get('pdb');
  const pdbPos = pdbItem ? itemOrigin(pdbItem, exploded) : ([0, -0.06, 0] as Vector3Tuple);
  const fcItem = bySlot.get('controller');
  const fcPos = fcItem ? itemOrigin(fcItem, exploded) : ([0, 0.22, 0] as Vector3Tuple);

  const escSlotMap: Array<{
    slotId: string;
    motorSlotId: string;
    stationId: 'M1' | 'M2' | 'M3' | 'M4';
  }> = [
    { slotId: 'esc-front-right', motorSlotId: 'motors-front-right', stationId: 'M1' },
    { slotId: 'esc-rear-left', motorSlotId: 'motors-rear-left', stationId: 'M2' },
    { slotId: 'esc-front-left', motorSlotId: 'motors-front-left', stationId: 'M3' },
    { slotId: 'esc-rear-right', motorSlotId: 'motors-rear-right', stationId: 'M4' },
  ];

  escSlotMap.forEach(({ slotId, motorSlotId, stationId }) => {
    const escItem = bySlot.get(slotId);
    if (!escItem) return;
    const escSt = escStations.find((s) => s.id === stationId)!;
    const motSt = motorStations.find((s) => s.id === stationId)!;
    const motorItem = bySlot.get(motorSlotId);

    const escCenter = addVectors(itemOrigin(escItem, exploded), [
      escSt.position[0],
      0.11,
      escSt.position[2],
    ]);
    const motCenter = addVectors(
      motorItem ? itemOrigin(motorItem, exploded) : ([0, 0.1, 0] as Vector3Tuple),
      [motSt.position[0], 0.08, motSt.position[2]]
    );

    const dirX = Math.sign(escSt.position[0]);
    const dirZ = Math.sign(escSt.position[2]);
    const perpX = -dirZ * 0.707;
    const perpZ = dirX * 0.707;
    const midArmY = exploded ? (escCenter[1] + motCenter[1]) * 0.5 : 0.055;
    const midPdbY = exploded ? (pdbPos[1] + escCenter[1]) * 0.5 : -0.02;

    const plugOrigin = addVectors(escCenter, [dirX * 0.18, 0.02, dirZ * 0.18]);
    const loosePlugPos = addVectors(escCenter, [
      dirX * 0.34 + perpX * 0.14,
      0.24,
      dirZ * 0.34 + perpZ * 0.14,
    ]);
    const socketPos = addVectors(motCenter, [-dirX * 0.22, 0.02, -dirZ * 0.22]);

    const strands: AssemblyWireBundle['strands'] = [
      ...(
        [
          { color: materialColors.wirePhaseA, spread: -0.042 },
          { color: materialColors.wirePhaseB, spread: 0 },
          { color: materialColors.wirePhaseC, spread: 0.042 },
        ] as const
      ).map(({ color, spread }) => ({
        color,
        radius: 0.015,
        points: [
          addVectors(escCenter, [dirX * 0.2 + perpX * spread, 0.01, dirZ * 0.2 + perpZ * spread]),
          [
            escCenter[0] * 0.45 + motCenter[0] * 0.55 + perpX * spread,
            midArmY,
            escCenter[2] * 0.45 + motCenter[2] * 0.55 + perpZ * spread,
          ] as Vector3Tuple,
          addVectors(motCenter, [
            -dirX * 0.18 + perpX * spread,
            0.0,
            -dirZ * 0.18 + perpZ * spread,
          ]),
        ],
      })),
      {
        color: materialColors.wireRed,
        radius: 0.022,
        points: [
          addVectors(pdbPos, [dirX * 0.24 + perpX * 0.05, 0.03, dirZ * 0.24 + perpZ * 0.05]),
          [
            (pdbPos[0] + escCenter[0]) * 0.5 + perpX * 0.06,
            midPdbY,
            (pdbPos[2] + escCenter[2]) * 0.5 + perpZ * 0.06,
          ],
          addVectors(escCenter, [-dirX * 0.2 + perpX * 0.04, -0.01, -dirZ * 0.2 + perpZ * 0.04]),
        ],
      },
      {
        color: materialColors.wireBlack,
        radius: 0.022,
        points: [
          addVectors(pdbPos, [dirX * 0.24 - perpX * 0.05, 0.02, dirZ * 0.24 - perpZ * 0.05]),
          [
            (pdbPos[0] + escCenter[0]) * 0.5 - perpX * 0.06,
            midPdbY - 0.01,
            (pdbPos[2] + escCenter[2]) * 0.5 - perpZ * 0.06,
          ],
          addVectors(escCenter, [-dirX * 0.2 - perpX * 0.04, -0.02, -dirZ * 0.2 - perpZ * 0.04]),
        ],
      },
    ];

    bundles.push({
      id: `wire-esc-${stationId}`,
      label: `${stationId} 动力/三相线`,
      targetLabel: `${stationId} 电机三相口`,
      color: materialColors.wirePhaseA,
      plugOrigin,
      loosePlugPos,
      socketPos,
      strands,
    });
  });

  if (fcItem) {
    const loosePlugPos = addVectors(fcPos, [0.36, 0.3, 0.42]);
    const socketPos = addVectors(fcPos, [0.0, 0.08, 0.25]);
    const strands: AssemblyWireBundle['strands'] = escStations.map((st, idx) => {
      const escItem = bySlot.get(escSlotMap[idx].slotId);
      const escBase = escItem ? itemOrigin(escItem, exploded) : ([0, 0.02, 0] as Vector3Tuple);
      const escPt = addVectors(escBase, [st.position[0], 0.12, st.position[2]]);
      const dirX = Math.sign(st.position[0]);
      const dirZ = Math.sign(st.position[2]);
      return {
        color: materialColors.wireSignal,
        radius: 0.011,
        points: [
          addVectors(fcPos, [(idx - 1.5) * 0.075, 0.07, 0.24]),
          addVectors(fcPos, [dirX * 0.34, 0.0, dirZ * 0.34]),
          addVectors(escPt, [-dirX * 0.18, 0.02, -dirZ * 0.18]),
        ],
      };
    });
    bundles.push({
      id: 'wire-fc-pwm',
      label: 'MAIN1-4 电调信号排线',
      targetLabel: '飞控 MAIN1-4 排针',
      color: materialColors.wireSignal,
      plugOrigin: addVectors(fcPos, [0.32, 0.04, 0.32]),
      loosePlugPos,
      socketPos,
      strands,
    });
  }

  const powerItem = bySlot.get('power');
  if (powerItem && fcItem) {
    const powerPos = itemOrigin(powerItem, exploded);
    const plugOrigin = addVectors(powerPos, [0.04, 0.08, 0]);
    const loosePlugPos = addVectors(powerPos, [0.05, 0.34, -0.06]);
    const socketPos = addVectors(fcPos, [-0.165, 0.08, -0.24]);
    bundles.push({
      id: 'wire-power-5v',
      label: 'POWER1 5V 稳压供电线',
      targetLabel: '飞控 POWER1 接口',
      color: materialColors.wireRed,
      plugOrigin,
      loosePlugPos,
      socketPos,
      strands: [
        {
          color: materialColors.wireRed,
          radius: 0.02,
          points: [
            addVectors(pdbPos, [-0.22, 0.03, 0.14]),
            addVectors(pdbPos, [-0.48, 0.02, 0.22]),
            addVectors(powerPos, [-0.26, 0.08, 0.02]),
          ],
        },
        {
          color: materialColors.wireBlack,
          radius: 0.02,
          points: [
            addVectors(pdbPos, [-0.22, 0.02, 0.2]),
            addVectors(pdbPos, [-0.48, 0.01, 0.26]),
            addVectors(powerPos, [-0.26, 0.07, -0.02]),
          ],
        },
        {
          color: '#e8a23a',
          radius: 0.013,
          points: [plugOrigin, addVectors(powerPos, [0.18, 0.12, -0.22]), socketPos],
        },
      ],
    });
  }

  const rxItem = bySlot.get('receiver');
  if (rxItem && fcItem) {
    const rxPos = itemOrigin(rxItem, exploded);
    const plugOrigin = addVectors(rxPos, [0.02, 0.0, 0.08]);
    const loosePlugPos = addVectors(rxPos, [0.08, 0.28, 0.16]);
    const socketPos = addVectors(fcPos, [0.165, 0.08, 0.24]);
    bundles.push({
      id: 'wire-rx-sbus',
      label: 'S.BUS 遥控信号线',
      targetLabel: '飞控 RC IN 接口',
      color: '#a380db',
      plugOrigin,
      loosePlugPos,
      socketPos,
      strands: [
        {
          color: '#a380db',
          radius: 0.012,
          points: [
            plugOrigin,
            [(rxPos[0] + fcPos[0]) * 0.55, fcPos[1] + 0.1, rxPos[2] + 0.1],
            socketPos,
          ],
        },
      ],
    });
  }

  const gpsItem = bySlot.get('gps');
  if (gpsItem && fcItem) {
    const gpsPos = itemOrigin(gpsItem, exploded);
    const plugOrigin = addVectors(gpsPos, [0.04, -0.54, -0.16]);
    const loosePlugPos = addVectors(gpsPos, [0.18, -0.32, -0.18]);
    const socketPos = addVectors(fcPos, [0.055, 0.08, -0.24]);
    bundles.push({
      id: 'wire-gps-mast',
      label: 'GPS1 + I2C 导航组合线',
      targetLabel: '飞控 GPS1 接口',
      color: '#34d1a0',
      plugOrigin,
      loosePlugPos,
      socketPos,
      strands: [
        {
          color: '#34d1a0',
          radius: 0.013,
          points: [
            addVectors(gpsPos, [0.04, -0.02, -0.16]),
            addVectors(gpsPos, [0.04, -0.36, -0.15]),
            plugOrigin,
            socketPos,
          ],
        },
      ],
    });
  }

  return bundles;
}
