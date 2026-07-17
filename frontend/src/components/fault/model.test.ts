import { describe, expect, it } from 'vitest';
import {
  getDefaultScenario,
  getProbe,
  getScenario,
  listScenariosByDomain,
  parseFaultCourse,
  type FaultCourseContent,
} from './model';

const validCourse: FaultCourseContent = {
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
    { id: 'node.power-module', label: '电源模块', layer: 'power', parentId: 'node.battery' },
    { id: 'node.flight-controller', label: '飞控', layer: 'signal', parentId: 'node.power-module' },
    { id: 'node.esc1', label: 'ESC1', layer: 'power', parentId: 'node.battery' },
    { id: 'node.usb', label: 'USB', layer: 'signal', parentId: 'node.flight-controller' },
  ],
  probes: [
    {
      id: 'probe.battery.main',
      label: '电池输出端',
      nodeId: 'node.battery',
      kind: 'voltage-dc',
      diagramAnchor: { x: 0.1, y: 0.5 },
      compatibleInstrumentIds: ['dmm-vdc'],
    },
    {
      id: 'probe.power-module.input',
      label: '电源模块输入端',
      nodeId: 'node.power-module',
      kind: 'voltage-dc',
      diagramAnchor: { x: 0.3, y: 0.4 },
      compatibleInstrumentIds: ['dmm-vdc'],
    },
    {
      id: 'probe.power-module.5v-out',
      label: '电源模块 5V 输出端',
      nodeId: 'node.power-module',
      kind: 'voltage-dc',
      diagramAnchor: { x: 0.4, y: 0.3 },
      compatibleInstrumentIds: ['dmm-vdc'],
    },
    {
      id: 'probe.esc1.vbat',
      label: '电调供电端',
      nodeId: 'node.esc1',
      kind: 'voltage-dc',
      diagramAnchor: { x: 0.3, y: 0.7 },
      compatibleInstrumentIds: ['dmm-vdc'],
    },
    {
      id: 'probe.fc.usb',
      label: 'USB 替代供电',
      nodeId: 'node.usb',
      kind: 'usb-enum',
      diagramAnchor: { x: 0.6, y: 0.2 },
      compatibleInstrumentIds: ['usb-host'],
    },
  ],
  instruments: [
    { id: 'dmm-vdc', label: '万用表直流电压', kind: 'multimeter', modes: ['vdc'] },
    { id: 'usb-host', label: 'USB 主机', kind: 'usb-host', modes: ['enum'] },
  ],
  remedies: [
    {
      id: 'replace-power-module',
      label: '更换电源模块',
      description: '更换失效电源模块。',
      targetNodeIds: ['node.power-module'],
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
          params: { rail: '5v' },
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
        { id: 'hyp-pm', label: '电源模块失效' },
        { id: 'hyp-battery', label: '电池异常' },
      ],
      causeOptions: [
        { id: 'battery-pack', label: '电池损坏或压降严重' },
        { id: 'power-module', label: '电源模块稳压级失效' },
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
        requiredProbeIds: ['probe.power-module.5v-out'],
        expectHealthy: true,
      },
      hintLadder: ['先测上游电源。'],
      exam: { minRequiredProbes: 4, hintsEnabled: false },
      referenceMeasurements: {
        'probe.battery.main': '11.4 V，电池端正常。',
        'probe.power-module.input': '主电输入 11.3 V，进入电源模块前正常。',
        'probe.power-module.5v-out': '稳压输出 0.0 V，控制链路未得到 5V。',
        'probe.esc1.vbat': 'ESC 供电存在，但飞控无 5V 输出。',
        'probe.fc.usb': 'USB 接入后飞控可枚举，说明核心板不一定损坏。',
      },
    },
    {
      id: 'esc1-no-main-power',
      domain: 'propulsion',
      difficulty: 'basic',
      title: '单路 ESC 无动力电',
      summary: 'ESC1 主电开路。',
      symptoms: ['前右电机不转。'],
      injectedFaults: [
        {
          id: 'fault.esc1-open',
          type: 'open',
          targetNodeId: 'node.esc1',
        },
      ],
      visibleProbeIds: ['probe.esc1.vbat', 'probe.battery.main'],
      hypothesisOptions: [{ id: 'hyp-esc', label: 'ESC 无电' }],
      causeOptions: [{ id: 'esc1-power-open', label: 'ESC1 主电正极开路' }],
      correctCauseIds: ['esc1-power-open'],
      requiredProbeIds: ['probe.esc1.vbat'],
      allowedRemedyIds: ['replace-power-module'],
      correctRemedyIds: ['replace-power-module'],
      verification: {
        requiredProbeIds: ['probe.esc1.vbat'],
        expectHealthy: true,
      },
      hintLadder: ['比较 PDB 与 ESC 供电。'],
    },
  ],
};

function cloneCourse(): FaultCourseContent {
  return structuredClone(validCourse);
}

describe('parseFaultCourse', () => {
  it('accepts a complete course payload', () => {
    const course = parseFaultCourse(validCourse);
    expect(course).not.toBeNull();
    expect(course?.version).toBe('2026.07.1');
    expect(course?.scenarios).toHaveLength(2);
    expect(getScenario(course!, 'power-module-5v-loss')?.correctCauseIds).toEqual(['power-module']);
    expect(getDefaultScenario(course!)?.id).toBe('power-module-5v-loss');
    expect(getProbe(course!, 'probe.power-module.5v-out')?.label).toContain('5V');
    expect(listScenariosByDomain(course!, 'propulsion')).toHaveLength(1);
  });

  it('rejects missing version or invalid profile', () => {
    const missingVersion = cloneCourse() as unknown as Record<string, unknown>;
    delete missingVersion.version;
    expect(parseFaultCourse(missingVersion)).toBeNull();

    const badProfile = cloneCourse();
    (badProfile.profile as { id: string }).id = 'wrong-lab';
    expect(parseFaultCourse(badProfile)).toBeNull();
  });

  it('rejects broken cause references and unknown domains', () => {
    const badCause = cloneCourse();
    badCause.scenarios[0].correctCauseIds = ['not-in-options'];
    expect(parseFaultCourse(badCause)).toBeNull();

    const badDomain = cloneCourse();
    (badDomain.scenarios[0] as { domain: string }).domain = 'thermal';
    expect(parseFaultCourse(badDomain)).toBeNull();
  });

  it('rejects required probes outside visible set and duplicate ids', () => {
    const badRequired = cloneCourse();
    badRequired.scenarios[0].requiredProbeIds = ['probe.battery.main', 'probe.missing'];
    expect(parseFaultCourse(badRequired)).toBeNull();

    const duplicate = cloneCourse();
    duplicate.scenarios.push({ ...duplicate.scenarios[0] });
    expect(parseFaultCourse(duplicate)).toBeNull();

    const duplicateCauseOption = cloneCourse();
    duplicateCauseOption.scenarios[0].causeOptions.push({
      id: 'power-module',
      label: '重复根因选项',
    });
    expect(parseFaultCourse(duplicateCauseOption)).toBeNull();
  });

  it('rejects empty injected faults or empty correct remedies', () => {
    const emptyFaults = cloneCourse();
    emptyFaults.scenarios[0].injectedFaults = [];
    expect(parseFaultCourse(emptyFaults)).toBeNull();

    const emptyRemedies = cloneCourse();
    emptyRemedies.scenarios[0].correctRemedyIds = [];
    expect(parseFaultCourse(emptyRemedies)).toBeNull();
  });

  it('requires the gold power-module scenario shape when present', () => {
    const course = parseFaultCourse(validCourse);
    const gold = getScenario(course!, 'power-module-5v-loss');
    expect(gold?.referenceMeasurements?.['probe.power-module.5v-out']).toContain('0.0 V');
    expect(gold?.visibleProbeIds).toEqual(
      expect.arrayContaining([
        'probe.battery.main',
        'probe.power-module.input',
        'probe.power-module.5v-out',
        'probe.esc1.vbat',
        'probe.fc.usb',
      ])
    );
  });
});
