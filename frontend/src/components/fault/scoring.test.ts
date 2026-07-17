import { describe, expect, it } from 'vitest';
import type { FaultScenario } from './model';
import {
  hintsEnabled,
  isEvidenceSufficient,
  requiredProbeThreshold,
  scoreSession,
} from './scoring';
import { applyRemedy, createWorld, isVerified } from './simulation';
import type { FaultCourseContent } from './model';

const baseScenario: FaultScenario = {
  id: 'power-module-5v-loss',
  domain: 'power',
  difficulty: 'basic',
  title: '电源模块 5V 稳压失效',
  summary: 'test',
  symptoms: ['a'],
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
  hypothesisOptions: [{ id: 'h1', label: 'h' }],
  causeOptions: [
    { id: 'battery-pack', label: '电池' },
    { id: 'power-module', label: '电源模块' },
  ],
  correctCauseIds: ['power-module'],
  requiredProbeIds: [
    'probe.battery.main',
    'probe.power-module.input',
    'probe.power-module.5v-out',
    'probe.fc.usb',
  ],
  allowedRemedyIds: ['replace-power-module'],
  correctRemedyIds: ['replace-power-module'],
  verification: {
    requiredProbeIds: ['probe.power-module.5v-out', 'probe.fc.prearm'],
    expectHealthy: true,
  },
  hintLadder: ['hint1', 'hint2'],
  exam: { minRequiredProbes: 5, hintsEnabled: false },
};

const courseFixture: FaultCourseContent = {
  version: '2026.07.1',
  profile: {
    id: 'generic-quad-x-fault-lab',
    title: 't',
    aircraftType: 'quad-x',
    referencePlatform: 'px4',
    estimatedMinutes: 10,
    passScore: 80,
    disclaimer: 't',
  },
  systems: [
    { id: 'node.battery', label: 'b', layer: 'power' },
    { id: 'node.pdb', label: 'p', layer: 'power' },
    { id: 'node.power-module', label: 'pm', layer: 'power' },
    { id: 'node.flight-controller', label: 'fc', layer: 'signal' },
    { id: 'node.esc1', label: 'e1', layer: 'power' },
    { id: 'node.esc2', label: 'e2', layer: 'power' },
    { id: 'node.esc3', label: 'e3', layer: 'power' },
    { id: 'node.esc4', label: 'e4', layer: 'power' },
    { id: 'node.motors', label: 'm', layer: 'power' },
    { id: 'node.gps', label: 'g', layer: 'sensor' },
    { id: 'node.receiver', label: 'r', layer: 'rf' },
    { id: 'node.vtx', label: 'v', layer: 'rf' },
    { id: 'node.usb', label: 'u', layer: 'signal' },
  ],
  probes: [
    {
      id: 'probe.battery.main',
      label: '电池',
      nodeId: 'node.battery',
      kind: 'voltage-dc',
      diagramAnchor: { x: 0.1, y: 0.5 },
      compatibleInstrumentIds: ['dmm-vdc'],
    },
    {
      id: 'probe.power-module.input',
      label: '输入',
      nodeId: 'node.power-module',
      kind: 'voltage-dc',
      diagramAnchor: { x: 0.3, y: 0.4 },
      compatibleInstrumentIds: ['dmm-vdc'],
    },
    {
      id: 'probe.power-module.5v-out',
      label: '5V',
      nodeId: 'node.power-module',
      kind: 'voltage-dc',
      diagramAnchor: { x: 0.4, y: 0.3 },
      compatibleInstrumentIds: ['dmm-vdc'],
    },
    {
      id: 'probe.esc1.vbat',
      label: 'ESC',
      nodeId: 'node.esc1',
      kind: 'voltage-dc',
      diagramAnchor: { x: 0.3, y: 0.7 },
      compatibleInstrumentIds: ['dmm-vdc'],
    },
    {
      id: 'probe.fc.usb',
      label: 'USB',
      nodeId: 'node.usb',
      kind: 'usb-enum',
      diagramAnchor: { x: 0.6, y: 0.2 },
      compatibleInstrumentIds: ['usb-host'],
    },
    {
      id: 'probe.fc.prearm',
      label: '预飞',
      nodeId: 'node.flight-controller',
      kind: 'prearm-flag',
      diagramAnchor: { x: 0.55, y: 0.45 },
      compatibleInstrumentIds: ['prearm-view'],
    },
    {
      id: 'probe.imu.status',
      label: 'IMU',
      nodeId: 'node.flight-controller',
      kind: 'sensor-status',
      diagramAnchor: { x: 0.5, y: 0.5 },
      compatibleInstrumentIds: ['prearm-view'],
    },
  ],
  instruments: [
    { id: 'dmm-vdc', label: 'V', kind: 'multimeter', modes: ['vdc'] },
    { id: 'usb-host', label: 'U', kind: 'usb-host', modes: ['enum'] },
    { id: 'prearm-view', label: 'P', kind: 'prearm-view', modes: ['flags'] },
  ],
  remedies: [
    {
      id: 'replace-power-module',
      label: '换电源',
      description: 'd',
      targetNodeIds: ['node.power-module'],
    },
    {
      id: 'calibrate-imu',
      label: '校准',
      description: 'd',
      targetNodeIds: ['node.flight-controller'],
    },
  ],
  scenarios: [
    baseScenario,
    {
      ...baseScenario,
      id: 'imu-uncalibrated',
      domain: 'sensor',
      injectedFaults: [
        {
          id: 'fault.imu',
          type: 'sensor-missing',
          targetNodeId: 'node.flight-controller',
          params: { sensor: 'imu', issue: 'uncalibrated' },
        },
      ],
      visibleProbeIds: ['probe.power-module.5v-out', 'probe.imu.status', 'probe.fc.prearm'],
      requiredProbeIds: ['probe.power-module.5v-out', 'probe.imu.status'],
      correctCauseIds: ['imu-uncalibrated'],
      causeOptions: [
        { id: 'imu-uncalibrated', label: 'IMU' },
        { id: 'power-module', label: '电源' },
      ],
      allowedRemedyIds: ['calibrate-imu'],
      correctRemedyIds: ['calibrate-imu'],
      verification: {
        requiredProbeIds: ['probe.imu.status', 'probe.fc.prearm'],
        expectHealthy: true,
      },
    },
  ],
};

describe('fault scoring', () => {
  it('practice uses required probes; exam can raise threshold', () => {
    expect(requiredProbeThreshold(baseScenario, 'practice')).toHaveLength(4);
    expect(requiredProbeThreshold(baseScenario, 'exam').length).toBeGreaterThanOrEqual(5);
    expect(
      isEvidenceSufficient(baseScenario, 'practice', baseScenario.requiredProbeIds)
    ).toBe(true);
    expect(
      isEvidenceSufficient(baseScenario, 'exam', baseScenario.requiredProbeIds)
    ).toBe(false);
  });

  it('hides progressive hints in exam by default', () => {
    expect(hintsEnabled(baseScenario, 'practice')).toBe(true);
    expect(hintsEnabled(baseScenario, 'exam')).toBe(false);
  });

  it('scores full correct path near 100 and pass', () => {
    const score = scoreSession({
      mode: 'practice',
      scenario: baseScenario,
      passScore: 80,
      measuredProbeIds: baseScenario.requiredProbeIds,
      submittedCauseId: 'power-module',
      causeSubmitted: true,
      appliedRemedies: ['replace-power-module'],
      verified: true,
      hintsUsed: 0,
    });
    expect(score.total).toBe(100);
    expect(score.passed).toBe(true);
    expect(score.cause).toBe(40);
  });

  it('exam penalizes hints and weights probes higher', () => {
    const practice = scoreSession({
      mode: 'practice',
      scenario: baseScenario,
      passScore: 80,
      measuredProbeIds: baseScenario.requiredProbeIds.slice(0, 2),
      submittedCauseId: 'power-module',
      causeSubmitted: true,
      appliedRemedies: [],
      verified: false,
      hintsUsed: 2,
    });
    const exam = scoreSession({
      mode: 'exam',
      scenario: baseScenario,
      passScore: 80,
      measuredProbeIds: baseScenario.requiredProbeIds.slice(0, 2),
      submittedCauseId: 'power-module',
      causeSubmitted: true,
      appliedRemedies: [],
      verified: false,
      hintsUsed: 2,
    });
    expect(exam.penalties).toBeGreaterThan(0);
    expect(exam.total).toBeLessThan(practice.total);
    expect(exam.probes).not.toBe(practice.probes); // different max weight scale
  });
});

describe('multi-domain verify integration', () => {
  it('verifies power gold after correct remedy', () => {
    const world = createWorld(courseFixture, 'power-module-5v-loss');
    const fixed = applyRemedy(world, courseFixture, 'replace-power-module');
    expect(isVerified(fixed, courseFixture, baseScenario)).toBe(true);
  });

  it('verifies sensor imu case after calibrate', () => {
    const scenario = courseFixture.scenarios[1];
    const world = createWorld(courseFixture, 'imu-uncalibrated');
    expect(isVerified(world, courseFixture, scenario)).toBe(false);
    const fixed = applyRemedy(world, courseFixture, 'calibrate-imu');
    expect(isVerified(fixed, courseFixture, scenario)).toBe(true);
  });
});
