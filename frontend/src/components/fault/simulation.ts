import {
  getProbe,
  getScenario,
  type FaultCourseContent,
  type FaultProbe,
  type FaultScenario,
  type InjectedFault,
  type InjectedFaultType,
} from './model';

/** Teaching baseline voltages (simplified Quad X lab). */
export const BASELINE = {
  batteryV: 11.4,
  pdbV: 11.3,
  powerModuleInV: 11.3,
  rail5v: 5.0,
  escVbat: 11.3,
} as const;

export interface NodeRuntime {
  id: string;
  vbatPresent: boolean;
  vbatVolts: number;
  rail5vPresent: boolean;
  rail5vVolts: number;
  signalOk: boolean;
  sensorOk: boolean;
  rfOk: boolean;
  orientationOk: boolean;
  motorDirectionOk: boolean;
  /** FC core board USB enumeration is independent of main 5V rail. */
  usbEnumOk: boolean;
}

export interface FaultWorldDerived {
  symptomsActive: string[];
  prearmFlags: Record<string, boolean>;
  unsupportedFaultIds: string[];
}

export interface FaultWorldState {
  scenarioId: string;
  nodes: Record<string, NodeRuntime>;
  faults: InjectedFault[];
  appliedRemedies: string[];
  derived: FaultWorldDerived;
}

export interface MeasurementResult {
  ok: boolean;
  valueText: string;
  numeric?: number;
  unit?: string;
  warning?: string;
  probeId: string;
  instrumentId: string;
  healthy?: boolean;
}

const KNOWN_FAULT_TYPES = new Set<InjectedFaultType>([
  'open',
  'short',
  'voltage-drop',
  'reverse-polarity',
  'high-resistance',
  'sensor-bias',
  'sensor-missing',
  'signal-loss',
  'wrong-orientation',
  'miswired',
]);

const POWER_NODE_IDS = [
  'node.battery',
  'node.pdb',
  'node.power-module',
  'node.flight-controller',
  'node.esc1',
  'node.esc2',
  'node.esc3',
  'node.esc4',
  'node.motors',
  'node.gps',
  'node.receiver',
  'node.vtx',
  'node.usb',
] as const;

function cloneFaults(faults: InjectedFault[]): InjectedFault[] {
  return faults.map((fault) => ({
    ...fault,
    params: fault.params ? { ...fault.params } : undefined,
  }));
}

function createHealthyNode(id: string): NodeRuntime {
  return {
    id,
    vbatPresent: false,
    vbatVolts: 0,
    rail5vPresent: false,
    rail5vVolts: 0,
    signalOk: true,
    sensorOk: true,
    rfOk: true,
    orientationOk: true,
    motorDirectionOk: true,
    usbEnumOk: id === 'node.usb' || id === 'node.flight-controller',
  };
}

function formatVolts(value: number): string {
  return value.toFixed(1);
}

function isRail5v(fault: InjectedFault): boolean {
  return fault.params?.rail === '5v';
}

function isRailVbat(fault: InjectedFault): boolean {
  const rail = fault.params?.rail;
  return rail === undefined || rail === 'vbat' || rail === 'main';
}

/**
 * Explicit remedy → fault match table (design §4).
 * Unknown remedy ids clear nothing (safe no-op beyond recording).
 */
export const remedyClears: Record<string, (fault: InjectedFault) => boolean> = {
  'replace-power-module': (fault) =>
    fault.targetNodeId === 'node.power-module' &&
    (fault.type === 'open' ||
      fault.type === 'voltage-drop' ||
      fault.type === 'high-resistance' ||
      (fault.type === 'short' && isRail5v(fault))),
  'reseat-battery': (fault) =>
    fault.targetNodeId === 'node.battery' &&
    (fault.type === 'high-resistance' || fault.type === 'voltage-drop' || fault.type === 'open'),
  'clear-5v-short': (fault) =>
    fault.type === 'short' &&
    (isRail5v(fault) ||
      fault.targetNodeId === 'node.receiver' ||
      fault.targetNodeId === 'node.flight-controller' ||
      fault.targetNodeId === 'node.power-module'),
  'repair-esc1-power': (fault) =>
    fault.targetNodeId === 'node.esc1' && (fault.type === 'open' || fault.type === 'high-resistance'),
  'swap-motor-phases': (fault) =>
    fault.targetNodeId === 'node.motors' && fault.type === 'miswired',
  'relocate-gps-mast': (fault) =>
    fault.targetNodeId === 'node.gps' &&
    (fault.type === 'sensor-bias' || fault.type === 'sensor-missing'),
  'calibrate-imu': (fault) =>
    fault.targetNodeId === 'node.flight-controller' &&
    (fault.type === 'sensor-missing' || fault.type === 'sensor-bias') &&
    (fault.params?.sensor === 'accel' ||
      fault.params?.sensor === 'imu' ||
      fault.params?.sensor === undefined ||
      fault.params?.issue === 'uncalibrated'),
  'rebind-receiver': (fault) =>
    fault.targetNodeId === 'node.receiver' &&
    (fault.type === 'signal-loss' || fault.type === 'miswired'),
  'repair-vtx-video': (fault) =>
    fault.targetNodeId === 'node.vtx' &&
    (fault.type === 'signal-loss' || fault.type === 'open'),
  'reorient-flight-controller': (fault) =>
    fault.targetNodeId === 'node.flight-controller' && fault.type === 'wrong-orientation',
};

function applyPowerTopology(nodes: Record<string, NodeRuntime>, faults: InjectedFault[]): string[] {
  const unsupported: string[] = [];

  // Healthy baseline propagation: battery → pdb → branches
  const battery = nodes['node.battery'];
  battery.vbatPresent = true;
  battery.vbatVolts = BASELINE.batteryV;

  const pdb = nodes['node.pdb'];
  pdb.vbatPresent = battery.vbatPresent;
  pdb.vbatVolts = battery.vbatPresent ? BASELINE.pdbV : 0;

  const powerModule = nodes['node.power-module'];
  powerModule.vbatPresent = pdb.vbatPresent;
  powerModule.vbatVolts = pdb.vbatPresent ? BASELINE.powerModuleInV : 0;
  powerModule.rail5vPresent = powerModule.vbatPresent;
  powerModule.rail5vVolts = powerModule.vbatPresent ? BASELINE.rail5v : 0;

  const fc = nodes['node.flight-controller'];
  fc.vbatPresent = powerModule.vbatPresent;
  fc.vbatVolts = powerModule.vbatVolts;
  fc.rail5vPresent = powerModule.rail5vPresent;
  fc.rail5vVolts = powerModule.rail5vVolts;
  fc.usbEnumOk = true;

  for (const escId of ['node.esc1', 'node.esc2', 'node.esc3', 'node.esc4'] as const) {
    const esc = nodes[escId];
    esc.vbatPresent = pdb.vbatPresent;
    esc.vbatVolts = pdb.vbatPresent ? BASELINE.escVbat : 0;
    esc.signalOk = true;
  }

  const motors = nodes['node.motors'];
  motors.vbatPresent = nodes['node.esc1'].vbatPresent;
  motors.vbatVolts = nodes['node.esc1'].vbatVolts;
  motors.motorDirectionOk = true;
  motors.signalOk = true;

  const vtx = nodes['node.vtx'];
  vtx.vbatPresent = pdb.vbatPresent;
  vtx.vbatVolts = pdb.vbatPresent ? BASELINE.escVbat : 0;
  vtx.rfOk = true;
  vtx.signalOk = true;

  const receiver = nodes['node.receiver'];
  receiver.rail5vPresent = fc.rail5vPresent;
  receiver.rail5vVolts = fc.rail5vVolts;
  receiver.vbatPresent = false;
  receiver.vbatVolts = 0;
  receiver.signalOk = true;
  receiver.rfOk = true;

  const gps = nodes['node.gps'];
  gps.rail5vPresent = fc.rail5vPresent;
  gps.rail5vVolts = fc.rail5vVolts;
  gps.sensorOk = true;
  gps.signalOk = true;

  const usb = nodes['node.usb'];
  usb.usbEnumOk = true;
  usb.rail5vPresent = false;
  usb.rail5vVolts = 0;

  // Fault effects (order is teaching-simplified, not SPICE priority)
  for (const fault of faults) {
    if (!KNOWN_FAULT_TYPES.has(fault.type)) {
      unsupported.push(fault.id);
      continue;
    }

    const target = nodes[fault.targetNodeId];
    if (!target) {
      unsupported.push(fault.id);
      continue;
    }

    switch (fault.type) {
      case 'open': {
        if (fault.targetNodeId === 'node.power-module' && isRail5v(fault)) {
          // Gold case: cut 5V regulator only; main power input remains.
          powerModule.rail5vPresent = false;
          powerModule.rail5vVolts = 0;
          fc.rail5vPresent = false;
          fc.rail5vVolts = 0;
          receiver.rail5vPresent = false;
          receiver.rail5vVolts = 0;
          gps.rail5vPresent = false;
          gps.rail5vVolts = 0;
        } else if (fault.targetNodeId === 'node.esc1' || (isRailVbat(fault) && fault.targetNodeId.startsWith('node.esc'))) {
          target.vbatPresent = false;
          target.vbatVolts = 0;
          if (fault.targetNodeId === 'node.esc1') {
            motors.vbatPresent = false;
            motors.vbatVolts = 0;
          }
        } else if (fault.targetNodeId === 'node.battery' || fault.targetNodeId === 'node.pdb') {
          // Cut whole main path downstream
          for (const id of Object.keys(nodes)) {
            if (id === 'node.battery' && fault.targetNodeId === 'node.pdb') {
              continue;
            }
            if (id === 'node.usb') continue;
            const node = nodes[id];
            if (fault.targetNodeId === 'node.battery' || id !== 'node.battery') {
              if (id === 'node.battery' && fault.targetNodeId === 'node.battery') {
                // open at battery connector still shows some open-circuit voltage at pack
                // but teaching model: high-resistance handles sag; open on battery = no load path
                node.vbatPresent = fault.type === 'open' && isRailVbat(fault) ? false : node.vbatPresent;
                if (!node.vbatPresent) node.vbatVolts = 0;
              } else if (id !== 'node.battery') {
                node.vbatPresent = false;
                node.vbatVolts = 0;
                node.rail5vPresent = false;
                node.rail5vVolts = 0;
              }
            }
          }
          usb.usbEnumOk = true;
          fc.usbEnumOk = true;
        } else if (isRail5v(fault)) {
          target.rail5vPresent = false;
          target.rail5vVolts = 0;
        } else {
          target.vbatPresent = false;
          target.vbatVolts = 0;
          target.rail5vPresent = false;
          target.rail5vVolts = 0;
        }
        break;
      }
      case 'short': {
        // 5V bus protection: rail collapses on target and shared 5V consumers
        powerModule.rail5vPresent = false;
        powerModule.rail5vVolts = 0;
        fc.rail5vPresent = false;
        fc.rail5vVolts = 0;
        receiver.rail5vPresent = false;
        receiver.rail5vVolts = 0;
        gps.rail5vPresent = false;
        gps.rail5vVolts = 0;
        target.rail5vPresent = false;
        target.rail5vVolts = 0;
        break;
      }
      case 'voltage-drop':
      case 'high-resistance': {
        const factor =
          typeof fault.params?.factor === 'number'
            ? fault.params.factor
            : fault.type === 'high-resistance'
              ? 0.6
              : 0.55;
        const sag =
          typeof fault.params?.sag === 'number' ? fault.params.sag : BASELINE.batteryV * (1 - factor);

        if (fault.targetNodeId === 'node.battery') {
          battery.vbatPresent = true;
          battery.vbatVolts = Math.max(0, BASELINE.batteryV - sag);
          // Downstream follows sag
          pdb.vbatVolts = Math.max(0, battery.vbatVolts - 0.1);
          pdb.vbatPresent = pdb.vbatVolts > 1;
          powerModule.vbatVolts = pdb.vbatVolts;
          powerModule.vbatPresent = pdb.vbatPresent;
          // Unstable low pack may still produce weak 5V or drop out — teaching: scaled 5V
          if (powerModule.vbatPresent && powerModule.vbatVolts >= 8) {
            powerModule.rail5vPresent = true;
            powerModule.rail5vVolts = BASELINE.rail5v * (powerModule.vbatVolts / BASELINE.powerModuleInV);
          } else {
            powerModule.rail5vPresent = false;
            powerModule.rail5vVolts = 0;
          }
          fc.vbatVolts = powerModule.vbatVolts;
          fc.vbatPresent = powerModule.vbatPresent;
          fc.rail5vPresent = powerModule.rail5vPresent;
          fc.rail5vVolts = powerModule.rail5vVolts;
          for (const escId of ['node.esc1', 'node.esc2', 'node.esc3', 'node.esc4'] as const) {
            nodes[escId].vbatVolts = pdb.vbatVolts;
            nodes[escId].vbatPresent = pdb.vbatPresent;
          }
          motors.vbatVolts = nodes['node.esc1'].vbatVolts;
          motors.vbatPresent = nodes['node.esc1'].vbatPresent;
          vtx.vbatVolts = pdb.vbatVolts;
          vtx.vbatPresent = pdb.vbatPresent;
          receiver.rail5vPresent = fc.rail5vPresent;
          receiver.rail5vVolts = fc.rail5vVolts;
          gps.rail5vPresent = fc.rail5vPresent;
          gps.rail5vVolts = fc.rail5vVolts;
        } else {
          target.vbatPresent = true;
          target.vbatVolts = Math.max(0, (target.vbatVolts || BASELINE.pdbV) * factor);
          if (isRail5v(fault) || target.rail5vPresent) {
            target.rail5vVolts = Math.max(0, target.rail5vVolts * factor);
            if (target.rail5vVolts < 4.5) {
              target.rail5vPresent = target.rail5vVolts > 0.5;
            }
          }
        }
        break;
      }
      case 'reverse-polarity': {
        target.vbatPresent = false;
        target.vbatVolts = 0;
        target.rail5vPresent = false;
        target.rail5vVolts = 0;
        target.signalOk = false;
        break;
      }
      case 'sensor-bias':
      case 'sensor-missing': {
        target.sensorOk = false;
        if (fault.targetNodeId === 'node.flight-controller') {
          fc.sensorOk = false;
        }
        if (fault.targetNodeId === 'node.gps') {
          gps.sensorOk = false;
        }
        break;
      }
      case 'signal-loss': {
        target.signalOk = false;
        if (fault.targetNodeId === 'node.receiver') {
          receiver.rfOk = false;
          receiver.signalOk = false;
        }
        if (fault.targetNodeId === 'node.vtx') {
          vtx.rfOk = false;
          vtx.signalOk = false;
        }
        if (fault.targetNodeId === 'node.esc1') {
          nodes['node.esc1'].signalOk = false;
          motors.signalOk = false;
        }
        break;
      }
      case 'wrong-orientation': {
        target.orientationOk = false;
        if (fault.targetNodeId === 'node.flight-controller') {
          fc.orientationOk = false;
        }
        break;
      }
      case 'miswired': {
        if (fault.targetNodeId === 'node.motors' || fault.params?.issue === 'phase-swap') {
          motors.motorDirectionOk = false;
          motors.signalOk = true;
        } else {
          target.signalOk = false;
          target.motorDirectionOk = false;
        }
        break;
      }
      default: {
        unsupported.push(fault.id);
      }
    }
  }

  return unsupported;
}

function recomputeDerived(
  nodes: Record<string, NodeRuntime>,
  _faults: InjectedFault[],
  unsupportedFaultIds: string[]
): FaultWorldDerived {
  const fc = nodes['node.flight-controller'];
  const receiver = nodes['node.receiver'];
  const gps = nodes['node.gps'];
  const motors = nodes['node.motors'];

  const powerOk = fc.rail5vPresent && fc.rail5vVolts >= 4.7;
  const sensorOk = fc.sensorOk && gps.sensorOk;
  const orientationOk = fc.orientationOk;
  const rcOk = receiver.signalOk && receiver.rfOk;
  const prearmOk = powerOk && sensorOk && orientationOk && rcOk;

  const symptomsActive: string[] = [];
  if (!powerOk) {
    symptomsActive.push('fc-dark', 'no-arm');
  }
  if (!sensorOk) {
    symptomsActive.push('sensor-fail', 'no-arm');
  }
  if (!orientationOk) {
    symptomsActive.push('attitude-mismatch', 'no-arm');
  }
  if (!rcOk) {
    symptomsActive.push('rc-loss', 'no-arm');
  }
  if (!motors.motorDirectionOk) {
    symptomsActive.push('motor-direction');
  }
  if (!nodes['node.esc1'].vbatPresent) {
    symptomsActive.push('esc1-no-power');
  }
  if (!nodes['node.vtx'].rfOk) {
    symptomsActive.push('no-video');
  }

  return {
    symptomsActive: [...new Set(symptomsActive)],
    prearmFlags: {
      power: powerOk,
      sensors: sensorOk,
      orientation: orientationOk,
      rc: rcOk,
      ready: prearmOk,
    },
    unsupportedFaultIds,
  };
}

function rebuildWorld(
  scenarioId: string,
  course: FaultCourseContent,
  faults: InjectedFault[],
  appliedRemedies: string[]
): FaultWorldState {
  const nodes: Record<string, NodeRuntime> = {};
  const systemIds = course.systems.map((system) => system.id);
  const ids = systemIds.length > 0 ? systemIds : [...POWER_NODE_IDS];

  for (const id of ids) {
    nodes[id] = createHealthyNode(id);
  }
  // Ensure topology nodes exist even if fixture is minimal
  for (const id of POWER_NODE_IDS) {
    if (!nodes[id]) {
      nodes[id] = createHealthyNode(id);
    }
  }

  const unsupported = applyPowerTopology(nodes, faults);
  const derived = recomputeDerived(nodes, faults, unsupported);

  return {
    scenarioId,
    nodes,
    faults: cloneFaults(faults),
    appliedRemedies: [...appliedRemedies],
    derived,
  };
}

export function createWorld(course: FaultCourseContent, scenarioId: string): FaultWorldState {
  const scenario = getScenario(course, scenarioId);
  if (!scenario) {
    throw new Error(`Unknown fault scenario: ${scenarioId}`);
  }
  return rebuildWorld(scenarioId, course, scenario.injectedFaults, []);
}

function defaultInstrumentForProbe(probe: FaultProbe): string | undefined {
  return probe.compatibleInstrumentIds[0];
}

function measureVoltage(
  probe: FaultProbe,
  node: NodeRuntime,
  probeId: string,
  instrumentId: string
): MeasurementResult {
  // Probe-specific rail selection
  let volts = 0;
  let present = false;
  let note = '';

  switch (probeId) {
    case 'probe.battery.main':
      volts = node.vbatVolts;
      present = node.vbatPresent || volts > 0;
      note = present && volts >= 10.5 ? '电池端正常。' : present ? '电池端电压偏低。' : '电池端无有效电压。';
      break;
    case 'probe.pdb.vbat':
      volts = node.vbatVolts;
      present = node.vbatPresent;
      note = present ? 'PDB 主电输出存在。' : 'PDB 主电输出丢失。';
      break;
    case 'probe.power-module.input':
      volts = node.vbatVolts;
      present = node.vbatPresent;
      note = present && volts >= 10 ? '进入电源模块前正常。' : '电源模块输入异常。';
      break;
    case 'probe.power-module.5v-out':
      volts = node.rail5vVolts;
      present = node.rail5vPresent;
      note = present && volts >= 4.7 ? '5V 稳压输出正常。' : '稳压输出异常，控制链路可能未得到 5V。';
      break;
    case 'probe.fc.5v-in':
      volts = node.rail5vVolts;
      present = node.rail5vPresent;
      note = present && volts >= 4.7 ? '飞控 5V 供电正常。' : '飞控 5V 供电异常。';
      break;
    case 'probe.esc1.vbat':
      volts = node.vbatVolts;
      present = node.vbatPresent;
      note = present ? 'ESC 供电存在。' : 'ESC 供电丢失。';
      break;
    case 'probe.receiver.5v':
      volts = node.rail5vVolts;
      present = node.rail5vPresent;
      note = present && volts >= 4.7 ? '接收机 5V 正常。' : '接收机 5V 异常。';
      break;
    case 'probe.vtx.vbat':
      volts = node.vbatVolts;
      present = node.vbatPresent;
      note = present ? '图传供电存在。' : '图传供电丢失。';
      break;
    default:
      // Prefer 5V if probe label/id hints, else vbat
      if (probeId.includes('5v') || probe.kind === 'voltage-dc' && probeId.includes('5v')) {
        volts = node.rail5vVolts;
        present = node.rail5vPresent;
      } else {
        volts = node.vbatVolts || node.rail5vVolts;
        present = node.vbatPresent || node.rail5vPresent;
      }
      note = present ? '测点有电压。' : '测点无有效电压。';
  }

  const healthy =
    present &&
    (probeId.includes('5v')
      ? volts >= 4.7 && volts <= 5.4
      : volts >= 10.0);

  // reverse-polarity danger note
  if (!present && node.signalOk === false && volts === 0) {
    // keep generic
  }

  const valueText =
    probeId === 'probe.power-module.input'
      ? `主电输入 ${formatVolts(volts)} V，${note}`
      : probeId === 'probe.power-module.5v-out'
        ? `稳压输出 ${formatVolts(volts)} V，${note}`
        : probeId === 'probe.esc1.vbat'
          ? present
            ? `${formatVolts(volts)} V，${note}`
            : `0.0 V，${note}`
          : `${formatVolts(volts)} V，${note}`;

  return {
    ok: true,
    valueText,
    numeric: volts,
    unit: 'V',
    probeId,
    instrumentId,
    healthy,
  };
}

function isMeasurementHealthy(result: MeasurementResult, probe: FaultProbe): boolean {
  if (!result.ok || result.warning) return false;
  if (typeof result.healthy === 'boolean') return result.healthy;

  switch (probe.kind) {
    case 'voltage-dc':
      if (probe.id.includes('5v')) {
        return typeof result.numeric === 'number' && result.numeric >= 4.7 && result.numeric <= 5.4;
      }
      return typeof result.numeric === 'number' && result.numeric >= 10;
    case 'usb-enum':
      return result.valueText.includes('可枚举') || result.valueText.includes('识别成功');
    case 'prearm-flag':
      return result.valueText.includes('通过') || result.valueText.includes('允许解锁');
    case 'sensor-status':
      return result.valueText.includes('健康') || result.valueText.includes('正常');
    case 'rf-link':
      return result.valueText.includes('正常') || result.valueText.includes('锁定');
    case 'motor-spin':
      return result.valueText.includes('正常') || result.valueText.includes('符合');
    case 'continuity':
      return result.valueText.includes('导通') || result.valueText.includes('连续');
    default:
      return false;
  }
}

export function measure(
  world: FaultWorldState,
  course: FaultCourseContent,
  probeId: string,
  instrumentId: string
): MeasurementResult {
  const probe = getProbe(course, probeId);
  if (!probe) {
    return {
      ok: false,
      valueText: '',
      warning: `未知测点：${probeId}`,
      probeId,
      instrumentId,
      healthy: false,
    };
  }

  if (!probe.compatibleInstrumentIds.includes(instrumentId)) {
    return {
      ok: false,
      valueText: '',
      warning: `仪表档位不匹配：${instrumentId} 不能测量 ${probe.label}。请改用兼容档位，勿在错误档位读取结论性数值。`,
      probeId,
      instrumentId,
      healthy: false,
    };
  }

  const node = world.nodes[probe.nodeId] ?? createHealthyNode(probe.nodeId);

  switch (probe.kind) {
    case 'voltage-dc':
      return measureVoltage(probe, node, probeId, instrumentId);

    case 'usb-enum': {
      const ok = node.usbEnumOk || world.nodes['node.flight-controller']?.usbEnumOk === true;
      return {
        ok: true,
        valueText: ok
          ? 'USB 接入后飞控可枚举，说明核心板不一定损坏。'
          : 'USB 主机未识别到飞控设备。',
        probeId,
        instrumentId,
        healthy: ok,
      };
    }

    case 'prearm-flag': {
      const ready = world.derived.prearmFlags.ready === true;
      const fails = Object.entries(world.derived.prearmFlags)
        .filter(([key, value]) => key !== 'ready' && !value)
        .map(([key]) => key);
      return {
        ok: true,
        valueText: ready
          ? '预飞检查通过，允许解锁。'
          : `预飞失败：${fails.length > 0 ? fails.join('、') : '存在未清除故障'}，无法解锁。`,
        probeId,
        instrumentId,
        healthy: ready,
      };
    }

    case 'sensor-status': {
      if (probeId === 'probe.imu.status') {
        const ok = world.nodes['node.flight-controller']?.sensorOk !== false;
        return {
          ok: true,
          valueText: ok ? 'IMU 健康，校准有效。' : 'IMU 未校准或健康检查失败。',
          probeId,
          instrumentId,
          healthy: ok,
        };
      }
      if (probeId === 'probe.fc.orientation') {
        const ok = world.nodes['node.flight-controller']?.orientationOk !== false;
        return {
          ok: true,
          valueText: ok ? '飞控安装朝向正常（箭头朝前）。' : '飞控安装朝向异常，姿态轴映射可能错误。',
          probeId,
          instrumentId,
          healthy: ok,
        };
      }
      if (probeId === 'probe.gps.compass') {
        const ok = world.nodes['node.gps']?.sensorOk !== false;
        return {
          ok: true,
          valueText: ok ? '罗盘健康正常。' : '罗盘健康异常，可能存在磁干扰。',
          probeId,
          instrumentId,
          healthy: ok,
        };
      }
      if (probeId === 'probe.gps.fix') {
        const ok = world.nodes['node.gps']?.sensorOk !== false && world.nodes['node.gps']?.signalOk !== false;
        return {
          ok: true,
          valueText: ok ? 'GPS 定位状态正常。' : 'GPS 定位状态异常。',
          probeId,
          instrumentId,
          healthy: ok,
        };
      }
      const ok = node.sensorOk;
      return {
        ok: true,
        valueText: ok ? '传感器状态正常。' : '传感器状态异常。',
        probeId,
        instrumentId,
        healthy: ok,
      };
    }

    case 'rf-link': {
      if (probeId === 'probe.receiver.sbus') {
        const ok = world.nodes['node.receiver']?.signalOk !== false && world.nodes['node.receiver']?.rfOk !== false;
        return {
          ok: true,
          valueText: ok ? 'SBUS 链路正常，遥控通道锁定。' : 'SBUS 链路丢失或接收机未绑定。',
          probeId,
          instrumentId,
          healthy: ok,
        };
      }
      if (probeId === 'probe.vtx.rf') {
        const ok = world.nodes['node.vtx']?.rfOk !== false && world.nodes['node.vtx']?.signalOk !== false;
        return {
          ok: true,
          valueText: ok ? '图传射频输出正常。' : '图传有电但射频/视频链路中断。',
          probeId,
          instrumentId,
          healthy: ok,
        };
      }
      const ok = node.rfOk && node.signalOk;
      return {
        ok: true,
        valueText: ok ? '链路正常。' : '链路异常。',
        probeId,
        instrumentId,
        healthy: ok,
      };
    }

    case 'motor-spin': {
      const motors = world.nodes['node.motors'] ?? node;
      const powered = motors.vbatPresent || world.nodes['node.esc1']?.vbatPresent;
      if (!powered) {
        return {
          ok: true,
          valueText: '电机无动力电，无法转动。',
          probeId,
          instrumentId,
          healthy: false,
        };
      }
      if (!motors.motorDirectionOk) {
        return {
          ok: true,
          valueText: '电机可转但转向/相序不符合 Quad X 映射。',
          probeId,
          instrumentId,
          healthy: false,
        };
      }
      if (!motors.signalOk) {
        return {
          ok: true,
          valueText: '有电但无有效控制信号，电机不转。',
          probeId,
          instrumentId,
          healthy: false,
        };
      }
      return {
        ok: true,
        valueText: '电机转向与转动正常，符合映射。',
        probeId,
        instrumentId,
        healthy: true,
      };
    }

    case 'continuity': {
      if (probeId === 'probe.esc1.signal') {
        const ok = world.nodes['node.esc1']?.signalOk !== false;
        return {
          ok: true,
          valueText: ok ? 'ESC1 信号通路导通。' : 'ESC1 信号通路不通。',
          probeId,
          instrumentId,
          healthy: ok,
        };
      }
      const ok = node.signalOk;
      return {
        ok: true,
        valueText: ok ? '通路导通。' : '通路不通。',
        probeId,
        instrumentId,
        healthy: ok,
      };
    }

    default:
      return {
        ok: false,
        valueText: '',
        warning: `未支持的测点类型：${probe.kind}`,
        probeId,
        instrumentId,
        healthy: false,
      };
  }
}

export function applyRemedy(
  world: FaultWorldState,
  course: FaultCourseContent,
  remedyId: string
): FaultWorldState {
  const clearer = remedyClears[remedyId];
  const remaining = clearer
    ? world.faults.filter((fault) => !clearer(fault))
    : [...world.faults];

  const appliedRemedies = world.appliedRemedies.includes(remedyId)
    ? world.appliedRemedies
    : [...world.appliedRemedies, remedyId];

  return rebuildWorld(world.scenarioId, course, remaining, appliedRemedies);
}

export function isVerified(
  world: FaultWorldState,
  course: FaultCourseContent,
  scenario: FaultScenario
): boolean {
  if (!scenario.verification.expectHealthy) {
    // Non-healthy expectation: not used by current course; treat as faults still present.
    return world.faults.length > 0;
  }

  // Correct remedies should leave no active teaching faults for verification path.
  // Allow residual unsupported stubs but require required probes healthy.
  for (const probeId of scenario.verification.requiredProbeIds) {
    const probe = getProbe(course, probeId);
    if (!probe) return false;
    const instrumentId = defaultInstrumentForProbe(probe);
    if (!instrumentId) return false;
    const result = measure(world, course, probeId, instrumentId);
    if (!isMeasurementHealthy(result, probe)) {
      return false;
    }
  }

  // If original injected faults that affect verification still remain, fail.
  // After correct remedy, faults list should be empty for single-fault scenarios.
  if (world.faults.length > 0) {
    // Soft check: if probes are healthy, still require no remaining faults of known types
    // (prevents "lucky" healthy while wrong root cause remains)
    return false;
  }

  return true;
}

export function explainInconsistency(
  world: FaultWorldState,
  course: FaultCourseContent,
  scenario: FaultScenario,
  selectedCauseId: string
): string {
  if (scenario.correctCauseIds.includes(selectedCauseId)) {
    return '当前根因与案例证据一致。请继续完成处置与复测验证。';
  }

  const selected =
    scenario.causeOptions.find((option) => option.id === selectedCauseId)?.label ?? selectedCauseId;

  const abnormal: string[] = [];
  const stillHealthy: string[] = [];

  for (const probeId of scenario.requiredProbeIds) {
    const probe = getProbe(course, probeId);
    if (!probe) continue;
    const instrumentId = defaultInstrumentForProbe(probe);
    if (!instrumentId) continue;
    const result = measure(world, course, probeId, instrumentId);
    if (!result.ok) continue;
    if (isMeasurementHealthy(result, probe)) {
      stillHealthy.push(`${probe.label}（${result.valueText}）`);
    } else {
      abnormal.push(`${probe.label}（${result.valueText}）`);
    }
  }

  const parts: string[] = [
    `假设「${selected}」不能同时解释全部关键证据。`,
  ];

  if (abnormal.length > 0) {
    parts.push(`仍异常、需要被根因解释的测点：${abnormal.join('；')}。`);
  }
  if (stillHealthy.length > 0) {
    parts.push(
      `仍健康、却会被该假设错误否定的测点：${stillHealthy.join('；')}。`
    );
  }
  if (abnormal.length === 0 && stillHealthy.length === 0) {
    parts.push('请先完成关键测点取证，再对照证据修订根因。');
  }

  return parts.join(' ');
}

/** @internal exported for advanced callers / tests */
export function listActiveFaultTypes(world: FaultWorldState): InjectedFaultType[] {
  return world.faults.map((fault) => fault.type);
}
