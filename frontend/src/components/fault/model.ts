export type FaultDomain = 'power' | 'propulsion' | 'sensor' | 'comms' | 'assembly';
export type FaultDifficulty = 'basic' | 'intermediate' | 'advanced';
export type FaultSystemLayer = 'power' | 'signal' | 'sensor' | 'rf' | 'structure';
export type FaultProbeKind =
  | 'voltage-dc'
  | 'continuity'
  | 'usb-enum'
  | 'prearm-flag'
  | 'motor-spin'
  | 'rf-link'
  | 'sensor-status';
export type InjectedFaultType =
  | 'open'
  | 'short'
  | 'voltage-drop'
  | 'reverse-polarity'
  | 'high-resistance'
  | 'sensor-bias'
  | 'sensor-missing'
  | 'signal-loss'
  | 'wrong-orientation'
  | 'miswired';

export interface FaultSystemNode {
  id: string;
  label: string;
  layer: FaultSystemLayer;
  parentId?: string;
  relatedPartIds?: string[];
}

export interface FaultProbe {
  id: string;
  label: string;
  nodeId: string;
  kind: FaultProbeKind;
  diagramAnchor: { x: number; y: number };
  sceneAnchor?: { partId: string; offset: [number, number, number] };
  compatibleInstrumentIds: string[];
}

export interface FaultInstrument {
  id: string;
  label: string;
  kind: 'multimeter' | 'usb-host' | 'prearm-view' | 'link-monitor';
  modes: string[];
}

export interface FaultRemedy {
  id: string;
  label: string;
  description: string;
  targetNodeIds: string[];
}

export interface LabeledOption {
  id: string;
  label: string;
}

export interface InjectedFault {
  id: string;
  type: InjectedFaultType;
  targetNodeId: string;
  params?: Record<string, number | string | boolean>;
}

export interface FaultScenario {
  id: string;
  domain: FaultDomain;
  difficulty: FaultDifficulty;
  title: string;
  summary: string;
  symptoms: string[];
  injectedFaults: InjectedFault[];
  visibleProbeIds: string[];
  hypothesisOptions: LabeledOption[];
  causeOptions: LabeledOption[];
  correctCauseIds: string[];
  requiredProbeIds: string[];
  allowedRemedyIds: string[];
  correctRemedyIds: string[];
  verification: {
    requiredProbeIds: string[];
    expectHealthy: boolean;
    clearedSymptomIds?: string[];
  };
  hintLadder: string[];
  exam?: {
    minRequiredProbes?: number;
    hintsEnabled?: boolean;
  };
  referenceMeasurements?: Record<string, string>;
}

export interface FaultCourseContent {
  version: string;
  profile: {
    id: 'generic-quad-x-fault-lab';
    title: string;
    aircraftType: 'quad-x';
    referencePlatform: 'px4';
    estimatedMinutes: number;
    passScore: number;
    disclaimer: string;
  };
  systems: FaultSystemNode[];
  probes: FaultProbe[];
  instruments: FaultInstrument[];
  remedies: FaultRemedy[];
  scenarios: FaultScenario[];
}

const domains = new Set<FaultDomain>(['power', 'propulsion', 'sensor', 'comms', 'assembly']);
const difficulties = new Set<FaultDifficulty>(['basic', 'intermediate', 'advanced']);
const layers = new Set<FaultSystemLayer>(['power', 'signal', 'sensor', 'rf', 'structure']);
const probeKinds = new Set<FaultProbeKind>([
  'voltage-dc',
  'continuity',
  'usb-enum',
  'prearm-flag',
  'motor-spin',
  'rf-link',
  'sensor-status',
]);
const faultTypes = new Set<InjectedFaultType>([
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
const instrumentKinds = new Set<FaultInstrument['kind']>([
  'multimeter',
  'usb-host',
  'prearm-view',
  'link-monitor',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function hasStrings(value: unknown, keys: string[]): value is Record<string, string> {
  return isRecord(value) && keys.every((key) => typeof value[key] === 'string');
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isUnique(values: string[]) {
  return new Set(values).size === values.length;
}

function isLabeledOption(value: unknown): value is LabeledOption {
  return hasStrings(value, ['id', 'label']);
}

function isAnchor(value: unknown): value is { x: number; y: number } {
  return isRecord(value) && typeof value.x === 'number' && typeof value.y === 'number';
}

function isSystem(value: unknown): value is FaultSystemNode {
  if (!hasStrings(value, ['id', 'label', 'layer']) || !layers.has(value.layer as FaultSystemLayer)) {
    return false;
  }
  if (value.parentId !== undefined && typeof value.parentId !== 'string') {
    return false;
  }
  if (value.relatedPartIds !== undefined && !isStringArray(value.relatedPartIds)) {
    return false;
  }
  return true;
}

function isProbe(value: unknown): value is FaultProbe {
  if (
    !hasStrings(value, ['id', 'label', 'nodeId', 'kind']) ||
    !probeKinds.has(value.kind as FaultProbeKind) ||
    !isAnchor(value.diagramAnchor) ||
    !isStringArray(value.compatibleInstrumentIds)
  ) {
    return false;
  }
  if (value.sceneAnchor !== undefined) {
    if (!isRecord(value.sceneAnchor) || typeof value.sceneAnchor.partId !== 'string') {
      return false;
    }
    const offset = value.sceneAnchor.offset;
    if (!Array.isArray(offset) || offset.length !== 3 || !offset.every((item) => typeof item === 'number')) {
      return false;
    }
  }
  return true;
}

function isInstrument(value: unknown): value is FaultInstrument {
  return (
    hasStrings(value, ['id', 'label', 'kind']) &&
    instrumentKinds.has(value.kind as FaultInstrument['kind']) &&
    isStringArray(value.modes)
  );
}

function isRemedy(value: unknown): value is FaultRemedy {
  return (
    hasStrings(value, ['id', 'label', 'description']) && isStringArray(value.targetNodeIds)
  );
}

function isInjectedFault(value: unknown): value is InjectedFault {
  if (
    !hasStrings(value, ['id', 'type', 'targetNodeId']) ||
    !faultTypes.has(value.type as InjectedFaultType)
  ) {
    return false;
  }
  if (value.params === undefined) {
    return true;
  }
  if (!isRecord(value.params)) {
    return false;
  }
  return Object.values(value.params).every(
    (item) => typeof item === 'number' || typeof item === 'string' || typeof item === 'boolean'
  );
}

function isScenario(value: unknown): value is FaultScenario {
  if (
    !hasStrings(value, ['id', 'domain', 'difficulty', 'title', 'summary']) ||
    !domains.has(value.domain as FaultDomain) ||
    !difficulties.has(value.difficulty as FaultDifficulty) ||
    !isStringArray(value.symptoms) ||
    value.symptoms.length === 0 ||
    !Array.isArray(value.injectedFaults) ||
    !value.injectedFaults.every(isInjectedFault) ||
    !isStringArray(value.visibleProbeIds) ||
    !Array.isArray(value.hypothesisOptions) ||
    !value.hypothesisOptions.every(isLabeledOption) ||
    !Array.isArray(value.causeOptions) ||
    !value.causeOptions.every(isLabeledOption) ||
    !isStringArray(value.correctCauseIds) ||
    value.correctCauseIds.length === 0 ||
    !isStringArray(value.requiredProbeIds) ||
    !isStringArray(value.allowedRemedyIds) ||
    !isStringArray(value.correctRemedyIds) ||
    !Array.isArray(value.hintLadder) ||
    !value.hintLadder.every((item) => typeof item === 'string') ||
    !isRecord(value.verification) ||
    !isStringArray(value.verification.requiredProbeIds) ||
    typeof value.verification.expectHealthy !== 'boolean'
  ) {
    return false;
  }

  if (
    value.verification.clearedSymptomIds !== undefined &&
    !isStringArray(value.verification.clearedSymptomIds)
  ) {
    return false;
  }

  if (value.exam !== undefined) {
    if (!isRecord(value.exam)) {
      return false;
    }
    if (
      value.exam.minRequiredProbes !== undefined &&
      typeof value.exam.minRequiredProbes !== 'number'
    ) {
      return false;
    }
    if (value.exam.hintsEnabled !== undefined && typeof value.exam.hintsEnabled !== 'boolean') {
      return false;
    }
  }

  if (value.referenceMeasurements !== undefined) {
    if (!isRecord(value.referenceMeasurements)) {
      return false;
    }
    if (!Object.values(value.referenceMeasurements).every((item) => typeof item === 'string')) {
      return false;
    }
  }

  return true;
}

export function parseFaultCourse(value: unknown): FaultCourseContent | null {
  if (
    !isRecord(value) ||
    typeof value.version !== 'string' ||
    !isRecord(value.profile) ||
    !Array.isArray(value.systems) ||
    !Array.isArray(value.probes) ||
    !Array.isArray(value.instruments) ||
    !Array.isArray(value.remedies) ||
    !Array.isArray(value.scenarios)
  ) {
    return null;
  }

  const { profile } = value;
  if (
    profile.id !== 'generic-quad-x-fault-lab' ||
    typeof profile.title !== 'string' ||
    profile.aircraftType !== 'quad-x' ||
    profile.referencePlatform !== 'px4' ||
    typeof profile.estimatedMinutes !== 'number' ||
    !Number.isFinite(profile.estimatedMinutes) ||
    profile.estimatedMinutes <= 0 ||
    typeof profile.passScore !== 'number' ||
    !Number.isFinite(profile.passScore) ||
    typeof profile.disclaimer !== 'string'
  ) {
    return null;
  }

  if (
    value.systems.length === 0 ||
    !value.systems.every(isSystem) ||
    value.probes.length === 0 ||
    !value.probes.every(isProbe) ||
    value.instruments.length === 0 ||
    !value.instruments.every(isInstrument) ||
    value.remedies.length === 0 ||
    !value.remedies.every(isRemedy) ||
    value.scenarios.length === 0 ||
    !value.scenarios.every(isScenario)
  ) {
    return null;
  }

  const course = value as unknown as FaultCourseContent;
  const systemIds = course.systems.map(({ id }) => id);
  const probeIds = course.probes.map(({ id }) => id);
  const instrumentIds = course.instruments.map(({ id }) => id);
  const remedyIds = course.remedies.map(({ id }) => id);
  const scenarioIds = course.scenarios.map(({ id }) => id);

  if (
    !isUnique(systemIds) ||
    !isUnique(probeIds) ||
    !isUnique(instrumentIds) ||
    !isUnique(remedyIds) ||
    !isUnique(scenarioIds)
  ) {
    return null;
  }

  const systemIdSet = new Set(systemIds);
  const probeIdSet = new Set(probeIds);
  const instrumentIdSet = new Set(instrumentIds);
  const remedyIdSet = new Set(remedyIds);

  const systemsValid = course.systems.every(
    (system) => system.parentId === undefined || systemIdSet.has(system.parentId)
  );
  if (!systemsValid) {
    return null;
  }

  const probesValid = course.probes.every(
    (probe) =>
      systemIdSet.has(probe.nodeId) &&
      probe.compatibleInstrumentIds.every((id) => instrumentIdSet.has(id))
  );
  if (!probesValid) {
    return null;
  }

  const remediesValid = course.remedies.every((remedy) =>
    remedy.targetNodeIds.every((id) => systemIdSet.has(id))
  );
  if (!remediesValid) {
    return null;
  }

  const scenariosValid = course.scenarios.every((scenario) => {
    const causeOptionIds = scenario.causeOptions.map((option) => option.id);
    const causeIds = new Set(causeOptionIds);
    const hypothesisIds = scenario.hypothesisOptions.map((option) => option.id);
    const visible = new Set(scenario.visibleProbeIds);

    if (
      !isUnique(hypothesisIds) ||
      !isUnique(causeOptionIds) ||
      !isUnique(scenario.visibleProbeIds) ||
      !isUnique(scenario.requiredProbeIds) ||
      !isUnique(scenario.correctCauseIds) ||
      !isUnique(scenario.allowedRemedyIds) ||
      !isUnique(scenario.correctRemedyIds)
    ) {
      return false;
    }

    if (!scenario.visibleProbeIds.every((id) => probeIdSet.has(id))) {
      return false;
    }

    if (!scenario.requiredProbeIds.every((id) => visible.has(id) && probeIdSet.has(id))) {
      return false;
    }

    if (
      scenario.correctCauseIds.length === 0 ||
      !scenario.correctCauseIds.every((id) => causeIds.has(id))
    ) {
      return false;
    }

    if (!scenario.allowedRemedyIds.every((id) => remedyIdSet.has(id))) {
      return false;
    }

    if (
      scenario.correctRemedyIds.length === 0 ||
      !scenario.correctRemedyIds.every((id) => scenario.allowedRemedyIds.includes(id))
    ) {
      return false;
    }

    if (
      scenario.injectedFaults.length === 0 ||
      !scenario.injectedFaults.every((fault) => systemIdSet.has(fault.targetNodeId)) ||
      !isUnique(scenario.injectedFaults.map((fault) => fault.id))
    ) {
      return false;
    }

    if (
      !scenario.verification.requiredProbeIds.every((id) => probeIdSet.has(id)) ||
      !isUnique(scenario.verification.requiredProbeIds)
    ) {
      return false;
    }

    if (scenario.referenceMeasurements) {
      const keys = Object.keys(scenario.referenceMeasurements);
      if (!keys.every((id) => visible.has(id))) {
        return false;
      }
    }

    return true;
  });

  if (!scenariosValid) {
    return null;
  }

  return course;
}

export function getScenario(
  course: FaultCourseContent,
  scenarioId: string
): FaultScenario | undefined {
  return course.scenarios.find((scenario) => scenario.id === scenarioId);
}

export function getProbe(course: FaultCourseContent, probeId: string): FaultProbe | undefined {
  return course.probes.find((probe) => probe.id === probeId);
}

export function listScenariosByDomain(
  course: FaultCourseContent,
  domain: FaultDomain
): FaultScenario[] {
  return course.scenarios.filter((scenario) => scenario.domain === domain);
}

export function getDefaultScenario(course: FaultCourseContent): FaultScenario | undefined {
  return (
    course.scenarios.find((scenario) => scenario.id === 'power-module-5v-loss') ??
    course.scenarios.find((scenario) => Boolean(scenario.referenceMeasurements)) ??
    course.scenarios[0]
  );
}

export function buildProbeIndex(course: FaultCourseContent): Map<string, FaultProbe> {
  return new Map(course.probes.map((probe) => [probe.id, probe]));
}
