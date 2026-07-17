import { describe, expect, it } from 'vitest';
import type { FaultCourseContent } from './model';
import {
  applyRemedy,
  createWorld,
  explainInconsistency,
  isVerified,
  measure,
} from './simulation';

/**
 * Minimal inline course fixture (no backend import).
 * Gold: power-module-5v-loss + non-power imu-uncalibrated.
 */
const courseFixture: FaultCourseContent = {
  version: '2026.07.1',
  profile: {
    id: 'generic-quad-x-fault-lab',
    title: '通用 Quad X 故障诊断实训',
    aircraftType: 'quad-x',
    referencePlatform: 'px4',
    estimatedMinutes: 45,
    passScore: 80,
    disclaimer: '教学简化模型。',
  },
  systems: [
    { id: 'node.battery', label: '动力电池', layer: 'power' },
    { id: 'node.pdb', label: '配电板', layer: 'power', parentId: 'node.battery' },
    { id: 'node.power-module', label: '电源模块', layer: 'power', parentId: 'node.pdb' },
    {
      id: 'node.flight-controller',
      label: '飞控',
      layer: 'signal',
      parentId: 'node.power-module',
    },
    { id: 'node.esc1', label: 'ESC1', layer: 'power', parentId: 'node.pdb' },
    { id: 'node.esc2', label: 'ESC2', layer: 'power', parentId: 'node.pdb' },
    { id: 'node.esc3', label: 'ESC3', layer: 'power', parentId: 'node.pdb' },
    { id: 'node.esc4', label: 'ESC4', layer: 'power', parentId: 'node.pdb' },
    { id: 'node.motors', label: '电机组', layer: 'power', parentId: 'node.esc1' },
    { id: 'node.gps', label: 'GPS', layer: 'sensor', parentId: 'node.flight-controller' },
    { id: 'node.receiver', label: '接收机', layer: 'rf', parentId: 'node.flight-controller' },
    { id: 'node.vtx', label: '图传', layer: 'rf', parentId: 'node.pdb' },
    { id: 'node.usb', label: 'USB', layer: 'signal', parentId: 'node.flight-controller' },
  ],
  probes: [
    {
      id: 'probe.battery.main',
      label: '电池输出端',
      nodeId: 'node.battery',
      kind: 'voltage-dc',
      diagramAnchor: { x: 0.08, y: 0.55 },
      compatibleInstrumentIds: ['dmm-vdc'],
    },
    {
      id: 'probe.power-module.input',
      label: '电源模块输入端',
      nodeId: 'node.power-module',
      kind: 'voltage-dc',
      diagramAnchor: { x: 0.34, y: 0.42 },
      compatibleInstrumentIds: ['dmm-vdc'],
    },
    {
      id: 'probe.power-module.5v-out',
      label: '电源模块 5V 输出端',
      nodeId: 'node.power-module',
      kind: 'voltage-dc',
      diagramAnchor: { x: 0.42, y: 0.32 },
      compatibleInstrumentIds: ['dmm-vdc'],
    },
    {
      id: 'probe.esc1.vbat',
      label: '电调供电端',
      nodeId: 'node.esc1',
      kind: 'voltage-dc',
      diagramAnchor: { x: 0.34, y: 0.72 },
      compatibleInstrumentIds: ['dmm-vdc', 'dmm-cont'],
    },
    {
      id: 'probe.fc.usb',
      label: 'USB 替代供电',
      nodeId: 'node.usb',
      kind: 'usb-enum',
      diagramAnchor: { x: 0.62, y: 0.2 },
      compatibleInstrumentIds: ['usb-host'],
    },
    {
      id: 'probe.fc.prearm',
      label: '预飞/解锁状态',
      nodeId: 'node.flight-controller',
      kind: 'prearm-flag',
      diagramAnchor: { x: 0.58, y: 0.45 },
      compatibleInstrumentIds: ['prearm-view'],
    },
    {
      id: 'probe.imu.status',
      label: 'IMU 校准/健康',
      nodeId: 'node.flight-controller',
      kind: 'sensor-status',
      diagramAnchor: { x: 0.55, y: 0.5 },
      compatibleInstrumentIds: ['prearm-view'],
    },
    {
      id: 'probe.receiver.sbus',
      label: '接收机 SBUS 链路',
      nodeId: 'node.receiver',
      kind: 'rf-link',
      diagramAnchor: { x: 0.72, y: 0.42 },
      compatibleInstrumentIds: ['prearm-view', 'dmm-cont'],
    },
  ],
  instruments: [
    { id: 'dmm-vdc', label: '万用表直流电压', kind: 'multimeter', modes: ['vdc'] },
    { id: 'dmm-cont', label: '万用表通断', kind: 'multimeter', modes: ['continuity'] },
    { id: 'usb-host', label: 'USB 主机', kind: 'usb-host', modes: ['enum'] },
    { id: 'prearm-view', label: '预飞状态', kind: 'prearm-view', modes: ['flags'] },
  ],
  remedies: [
    {
      id: 'replace-power-module',
      label: '更换电源模块',
      description: '更换失效电源模块。',
      targetNodeIds: ['node.power-module'],
    },
    {
      id: 'calibrate-imu',
      label: '执行 IMU 校准',
      description: '完成加速度计校准。',
      targetNodeIds: ['node.flight-controller'],
    },
    {
      id: 'reseat-battery',
      label: '重新插接电池',
      description: '排除虚接。',
      targetNodeIds: ['node.battery'],
    },
  ],
  scenarios: [
    {
      id: 'power-module-5v-loss',
      domain: 'power',
      difficulty: 'basic',
      title: '电源模块 5V 稳压失效',
      summary: '主电正常，5V 丢失。',
      symptoms: ['飞控指示灯不亮。', '无法解锁。'],
      injectedFaults: [
        {
          id: 'fault.pm-5v-open',
          type: 'open',
          targetNodeId: 'node.power-module',
          params: { rail: '5v', stage: 'regulator' },
        },
      ],
      visibleProbeIds: [
        'probe.battery.main',
        'probe.power-module.input',
        'probe.power-module.5v-out',
        'probe.esc1.vbat',
        'probe.fc.usb',
      ],
      hypothesisOptions: [
        { id: 'hyp-pm', label: '电源模块稳压级失效' },
        { id: 'hyp-battery', label: '电池异常' },
      ],
      causeOptions: [
        { id: 'battery-pack', label: '电池损坏或压降严重' },
        { id: 'power-module', label: '电源模块稳压级失效' },
        { id: 'controller', label: '飞控板本体损坏' },
      ],
      correctCauseIds: ['power-module'],
      requiredProbeIds: [
        'probe.battery.main',
        'probe.power-module.input',
        'probe.power-module.5v-out',
        'probe.fc.usb',
      ],
      allowedRemedyIds: ['replace-power-module', 'reseat-battery'],
      correctRemedyIds: ['replace-power-module'],
      verification: {
        requiredProbeIds: ['probe.power-module.5v-out', 'probe.fc.prearm'],
        expectHealthy: true,
      },
      hintLadder: ['先从电源入口开始测量。'],
    },
    {
      id: 'imu-uncalibrated',
      domain: 'sensor',
      difficulty: 'basic',
      title: 'IMU 未校准/异常无法解锁',
      summary: '加速度计未校准导致预飞失败。',
      symptoms: ['地面站提示 IMU 校准相关预飞失败。'],
      injectedFaults: [
        {
          id: 'fault.imu-missing-cal',
          type: 'sensor-missing',
          targetNodeId: 'node.flight-controller',
          params: { sensor: 'accel', issue: 'uncalibrated' },
        },
      ],
      visibleProbeIds: [
        'probe.imu.status',
        'probe.fc.prearm',
        'probe.power-module.5v-out',
        'probe.receiver.sbus',
      ],
      hypothesisOptions: [
        { id: 'hyp-imu', label: 'IMU 未校准' },
        { id: 'hyp-power', label: '飞控供电异常' },
      ],
      causeOptions: [
        { id: 'imu-uncalibrated', label: 'IMU/加速度计未校准' },
        { id: 'power-module', label: '电源模块 5V 异常' },
      ],
      correctCauseIds: ['imu-uncalibrated'],
      requiredProbeIds: ['probe.imu.status', 'probe.fc.prearm', 'probe.power-module.5v-out'],
      allowedRemedyIds: ['calibrate-imu', 'replace-power-module'],
      correctRemedyIds: ['calibrate-imu'],
      verification: {
        requiredProbeIds: ['probe.imu.status', 'probe.fc.prearm'],
        expectHealthy: true,
      },
      hintLadder: ['供电正常时优先查看传感器与预飞标志。'],
    },
  ],
};

const goldScenario = courseFixture.scenarios[0];
const imuScenario = courseFixture.scenarios[1];

describe('fault simulation kernel', () => {
  it('gold case: pre-repair measurements match teaching facts', () => {
    const world = createWorld(courseFixture, 'power-module-5v-loss');

    const battery = measure(world, courseFixture, 'probe.battery.main', 'dmm-vdc');
    const pmIn = measure(world, courseFixture, 'probe.power-module.input', 'dmm-vdc');
    const fiveV = measure(world, courseFixture, 'probe.power-module.5v-out', 'dmm-vdc');
    const esc = measure(world, courseFixture, 'probe.esc1.vbat', 'dmm-vdc');
    const usb = measure(world, courseFixture, 'probe.fc.usb', 'usb-host');

    expect(battery.ok).toBe(true);
    expect(battery.numeric).toBeCloseTo(11.4, 1);
    expect(battery.healthy).toBe(true);

    expect(pmIn.ok).toBe(true);
    expect(pmIn.numeric).toBeCloseTo(11.3, 1);
    expect(pmIn.healthy).toBe(true);

    expect(fiveV.ok).toBe(true);
    expect(fiveV.numeric).toBeCloseTo(0.0, 1);
    expect(fiveV.healthy).toBe(false);
    expect(fiveV.valueText).toMatch(/0\.0/);

    expect(esc.ok).toBe(true);
    expect(esc.numeric).toBeGreaterThan(10);
    expect(esc.healthy).toBe(true);

    expect(usb.ok).toBe(true);
    expect(usb.healthy).toBe(true);
    expect(usb.valueText).toMatch(/可枚举/);
  });

  it('gold case: unrepaired world is not verified', () => {
    const world = createWorld(courseFixture, 'power-module-5v-loss');
    expect(isVerified(world, courseFixture, goldScenario)).toBe(false);
  });

  it('gold case: replace-power-module restores 5V and verifies', () => {
    const world = createWorld(courseFixture, 'power-module-5v-loss');
    const repaired = applyRemedy(world, courseFixture, 'replace-power-module');

    const fiveV = measure(repaired, courseFixture, 'probe.power-module.5v-out', 'dmm-vdc');
    expect(fiveV.ok).toBe(true);
    expect(fiveV.numeric).toBeCloseTo(5.0, 1);
    expect(fiveV.healthy).toBe(true);

    const prearm = measure(repaired, courseFixture, 'probe.fc.prearm', 'prearm-view');
    expect(prearm.healthy).toBe(true);

    expect(repaired.faults).toHaveLength(0);
    expect(repaired.appliedRemedies).toContain('replace-power-module');
    expect(isVerified(repaired, courseFixture, goldScenario)).toBe(true);
  });

  it('wrong instrument returns warning without leaking true voltage', () => {
    const world = createWorld(courseFixture, 'power-module-5v-loss');
    const wrong = measure(world, courseFixture, 'probe.power-module.5v-out', 'usb-host');

    expect(wrong.ok).toBe(false);
    expect(wrong.warning).toBeTruthy();
    expect(wrong.numeric).toBeUndefined();
    expect(wrong.valueText).toBe('');
    expect(wrong.warning).not.toMatch(/0\.0|5\.0|11\./);
  });

  it('wrong cause explains inconsistency; correct cause is consistent', () => {
    const world = createWorld(courseFixture, 'power-module-5v-loss');
    const wrong = explainInconsistency(world, courseFixture, goldScenario, 'battery-pack');
    expect(wrong).toMatch(/不能同时解释/);
    expect(wrong.length).toBeGreaterThan(20);

    const right = explainInconsistency(world, courseFixture, goldScenario, 'power-module');
    expect(right).toMatch(/一致/);
  });

  it('wrong remedy does not verify gold case', () => {
    const world = createWorld(courseFixture, 'power-module-5v-loss');
    const wrongFix = applyRemedy(world, courseFixture, 'reseat-battery');
    const fiveV = measure(wrongFix, courseFixture, 'probe.power-module.5v-out', 'dmm-vdc');
    expect(fiveV.numeric).toBeCloseTo(0.0, 1);
    expect(isVerified(wrongFix, courseFixture, goldScenario)).toBe(false);
  });

  it('non-power imu-uncalibrated: measure abnormal then calibrate verifies', () => {
    const world = createWorld(courseFixture, 'imu-uncalibrated');

    const imu = measure(world, courseFixture, 'probe.imu.status', 'prearm-view');
    const prearm = measure(world, courseFixture, 'probe.fc.prearm', 'prearm-view');
    const fiveV = measure(world, courseFixture, 'probe.power-module.5v-out', 'dmm-vdc');

    expect(imu.healthy).toBe(false);
    expect(imu.valueText).toMatch(/未校准|失败/);
    expect(prearm.healthy).toBe(false);
    expect(fiveV.healthy).toBe(true);
    expect(fiveV.numeric).toBeCloseTo(5.0, 1);
    expect(isVerified(world, courseFixture, imuScenario)).toBe(false);

    const fixed = applyRemedy(world, courseFixture, 'calibrate-imu');
    const imuAfter = measure(fixed, courseFixture, 'probe.imu.status', 'prearm-view');
    const prearmAfter = measure(fixed, courseFixture, 'probe.fc.prearm', 'prearm-view');

    expect(imuAfter.healthy).toBe(true);
    expect(prearmAfter.healthy).toBe(true);
    expect(fixed.faults).toHaveLength(0);
    expect(isVerified(fixed, courseFixture, imuScenario)).toBe(true);
  });

  it('createWorld throws on unknown scenario', () => {
    expect(() => createWorld(courseFixture, 'does-not-exist')).toThrow(/Unknown fault scenario/);
  });
});
