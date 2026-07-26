export type CircuitPortType =
  | 'vbat'
  | 'regulated-5v'
  | 'power-ground'
  | 'signal-ground'
  | 'pwm'
  | 'uart-tx'
  | 'uart-rx'
  | 'i2c-sda'
  | 'i2c-scl';

export interface CircuitPort {
  id: string;
  label: string;
  type: CircuitPortType;
  side: 'left' | 'right';
  pin: string;
}

export interface CircuitComponent {
  id: string;
  name: string;
  role: string;
  location: string;
  ports: CircuitPort[];
}

export interface CircuitConnectionRule {
  id: string;
  stageId: string;
  fromPortId: string;
  toPortId: string;
  wireType: CircuitPortType;
  instruction: string;
  verification: string;
  risk: string;
}

export interface CircuitChecklistItem {
  id: string;
  stageId: string;
  label: string;
  detail: string;
  risk: string;
}

export interface CircuitStage {
  id: string;
  title: string;
  shortTitle: string;
  objective: string;
  instruction: string;
  componentIds: string[];
  connectionIds: string[];
  checklistIds: string[];
}

export interface CircuitConnectionGroup {
  id: string;
  title: string;
  shortTitle: string;
  objective: string;
  componentIds: string[];
  connectionIds: string[];
}

export interface CircuitCourseContent {
  version: string;
  profile: {
    id: 'generic-quad-x-px4-wiring';
    title: string;
    aircraftType: 'quad-x';
    referencePlatform: 'px4';
    estimatedMinutes: number;
    disclaimer: string;
  };
  stages: CircuitStage[];
  groups: CircuitConnectionGroup[];
  components: CircuitComponent[];
  connections: CircuitConnectionRule[];
  checklists: CircuitChecklistItem[];
  legend: Array<{ type: CircuitPortType; label: string; symbol: string }>;
  standards: Array<{ id: string; label: string; scope: string }>;
}

export interface CircuitIndex {
  components: Map<string, CircuitComponent>;
  ports: Map<string, { component: CircuitComponent; port: CircuitPort }>;
  connections: Map<string, CircuitConnectionRule>;
  checklists: Map<string, CircuitChecklistItem>;
}

export type ConnectionInvalidReason =
  | 'incomplete'
  | 'unknown-port'
  | 'same-port'
  | 'same-component'
  | 'occupied'
  | 'cross-stage'
  | 'locked'
  | 'polarity'
  | 'incompatible-type'
  | 'wrong-mapping';

export type ConnectionAttemptResult =
  | { status: 'correct'; rule: CircuitConnectionRule; title: string; explanation: string; risk: string }
  | { status: 'invalid'; reason: ConnectionInvalidReason; title: string; explanation: string; risk: string };

const portTypes = new Set<CircuitPortType>([
  'vbat',
  'regulated-5v',
  'power-ground',
  'signal-ground',
  'pwm',
  'uart-tx',
  'uart-rx',
  'i2c-sda',
  'i2c-scl',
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

function isPort(value: unknown): value is CircuitPort {
  return (
    hasStrings(value, ['id', 'label', 'type', 'side', 'pin']) &&
    portTypes.has(value.type as CircuitPortType) &&
    (value.side === 'left' || value.side === 'right')
  );
}

function isComponent(value: unknown): value is CircuitComponent {
  return (
    hasStrings(value, ['id', 'name', 'role', 'location']) &&
    Array.isArray(value.ports) &&
    value.ports.length > 0 &&
    value.ports.every(isPort) &&
    isUnique(value.ports.map((port) => port.id))
  );
}

function isConnection(value: unknown): value is CircuitConnectionRule {
  return (
    hasStrings(value, [
      'id',
      'stageId',
      'fromPortId',
      'toPortId',
      'wireType',
      'instruction',
      'verification',
      'risk',
    ]) && portTypes.has(value.wireType as CircuitPortType)
  );
}

function isChecklist(value: unknown): value is CircuitChecklistItem {
  return hasStrings(value, ['id', 'stageId', 'label', 'detail', 'risk']);
}

function isStage(value: unknown): value is CircuitStage {
  return (
    hasStrings(value, ['id', 'title', 'shortTitle', 'objective', 'instruction']) &&
    isStringArray(value.componentIds) &&
    isStringArray(value.connectionIds) &&
    isStringArray(value.checklistIds) &&
    isUnique(value.componentIds) &&
    isUnique(value.connectionIds) &&
    isUnique(value.checklistIds)
  );
}

function isGroup(value: unknown): value is CircuitConnectionGroup {
  return (
    hasStrings(value, ['id', 'title', 'shortTitle', 'objective']) &&
    isStringArray(value.componentIds) &&
    isStringArray(value.connectionIds) &&
    isUnique(value.componentIds) &&
    isUnique(value.connectionIds)
  );
}

function isLegendItem(value: unknown): value is CircuitCourseContent['legend'][number] {
  return hasStrings(value, ['type', 'label', 'symbol']) && portTypes.has(value.type as CircuitPortType);
}

function isStandard(value: unknown): value is CircuitCourseContent['standards'][number] {
  return hasStrings(value, ['id', 'label', 'scope']);
}

export function buildCircuitIndex(course: CircuitCourseContent): CircuitIndex {
  const components = new Map(course.components.map((component) => [component.id, component]));
  const ports = new Map<string, { component: CircuitComponent; port: CircuitPort }>();
  course.components.forEach((component) => {
    component.ports.forEach((port) => ports.set(port.id, { component, port }));
  });
  return {
    components,
    ports,
    connections: new Map(course.connections.map((connection) => [connection.id, connection])),
    checklists: new Map(course.checklists.map((item) => [item.id, item])),
  };
}

export function parseCircuitCourse(value: unknown): CircuitCourseContent | null {
  if (
    !isRecord(value) ||
    typeof value.version !== 'string' ||
    !isRecord(value.profile) ||
    !Array.isArray(value.stages) ||
    !Array.isArray(value.groups) ||
    !Array.isArray(value.components) ||
    !Array.isArray(value.connections) ||
    !Array.isArray(value.checklists) ||
    !Array.isArray(value.legend) ||
    !Array.isArray(value.standards)
  ) {
    return null;
  }

  const { profile } = value;
  if (
    profile.id !== 'generic-quad-x-px4-wiring' ||
    typeof profile.title !== 'string' ||
    profile.aircraftType !== 'quad-x' ||
    profile.referencePlatform !== 'px4' ||
    typeof profile.estimatedMinutes !== 'number' ||
    !Number.isFinite(profile.estimatedMinutes) ||
    profile.estimatedMinutes <= 0 ||
    typeof profile.disclaimer !== 'string'
  ) {
    return null;
  }

  if (
    value.stages.length === 0 ||
    !value.stages.every(isStage) ||
    !value.groups.every(isGroup) ||
    !value.components.every(isComponent) ||
    !value.connections.every(isConnection) ||
    !value.checklists.every(isChecklist) ||
    !value.legend.every(isLegendItem) ||
    !value.standards.every(isStandard)
  ) {
    return null;
  }

  const course = value as unknown as CircuitCourseContent;
  const stageIds = course.stages.map(({ id }) => id);
  const groupIds = course.groups.map(({ id }) => id);
  const componentIds = course.components.map(({ id }) => id);
  const connectionIds = course.connections.map(({ id }) => id);
  const checklistIds = course.checklists.map(({ id }) => id);
  const portIds = course.components.flatMap((component) => component.ports.map(({ id }) => id));
  const standardIds = course.standards.map(({ id }) => id);
  if (
    !isUnique(stageIds) ||
    !isUnique(groupIds) ||
    !isUnique(componentIds) ||
    !isUnique(connectionIds) ||
    !isUnique(checklistIds) ||
    !isUnique(portIds) ||
    !isUnique(standardIds)
  ) {
    return null;
  }

  const index = buildCircuitIndex(course);
  const referencedPorts = new Set<string>();
  const connectionsValid = course.connections.every((rule) => {
    const from = index.ports.get(rule.fromPortId);
    const to = index.ports.get(rule.toPortId);
    if (
      !from ||
      !to ||
      from.component.id === to.component.id ||
      referencedPorts.has(rule.fromPortId) ||
      referencedPorts.has(rule.toPortId)
    ) {
      return false;
    }
    referencedPorts.add(rule.fromPortId);
    referencedPorts.add(rule.toPortId);
    return true;
  });
  if (!connectionsValid) {
    return null;
  }

  const allStageConnections = course.stages.flatMap((stage) => stage.connectionIds);
  const allStageChecklists = course.stages.flatMap((stage) => stage.checklistIds);
  const viewContainsConnectionEndpoints = (view: {
    componentIds: string[];
    connectionIds: string[];
  }) =>
    view.connectionIds.every((id) => {
      const rule = index.connections.get(id);
      const from = rule ? index.ports.get(rule.fromPortId) : null;
      const to = rule ? index.ports.get(rule.toPortId) : null;
      return Boolean(
        from &&
          to &&
          view.componentIds.includes(from.component.id) &&
          view.componentIds.includes(to.component.id)
      );
    });
  const stagesValid = course.stages.every((stage) =>
    stage.componentIds.every((id) => index.components.has(id)) &&
    stage.connectionIds.every((id) => index.connections.get(id)?.stageId === stage.id) &&
    stage.checklistIds.every((id) => index.checklists.get(id)?.stageId === stage.id) &&
    viewContainsConnectionEndpoints(stage)
  );
  if (
    !stagesValid ||
    !isUnique(allStageConnections) ||
    !isUnique(allStageChecklists) ||
    allStageConnections.length !== course.connections.length ||
    allStageChecklists.length !== course.checklists.length
  ) {
    return null;
  }

  const wiringStage = course.stages.find(({ id }) => id === 'wiring');
  const groupedConnectionIds = course.groups.flatMap((group) => group.connectionIds);
  const groupsValid = Boolean(wiringStage) && course.groups.length > 0 && course.groups.every((group) =>
    group.componentIds.every((id) => index.components.has(id)) &&
    group.connectionIds.every((id) => wiringStage?.connectionIds.includes(id)) &&
    viewContainsConnectionEndpoints(group)
  );
  if (
    !groupsValid ||
    !isUnique(groupedConnectionIds) ||
    groupedConnectionIds.length !== wiringStage?.connectionIds.length
  ) {
    return null;
  }

  const usedTypes = new Set(course.components.flatMap((component) => component.ports.map(({ type }) => type)));
  const legendTypes = new Set(course.legend.map(({ type }) => type));
  if (Array.from(usedTypes).some((type) => !legendTypes.has(type))) {
    return null;
  }

  return course;
}

export function normalizePortPair(fromPortId: string, toPortId: string) {
  return [fromPortId, toPortId].sort().join('::');
}

export function isCircuitStageComplete(
  stage: CircuitStage,
  connectedRuleIds: ReadonlySet<string>,
  checkedChecklistIds: ReadonlySet<string>
) {
  return (
    stage.connectionIds.every((id) => connectedRuleIds.has(id)) &&
    stage.checklistIds.every((id) => checkedChecklistIds.has(id))
  );
}

export function getUnlockedStageIndex(
  course: CircuitCourseContent,
  connectedRuleIds: ReadonlySet<string>,
  checkedChecklistIds: ReadonlySet<string>
) {
  const firstIncomplete = course.stages.findIndex(
    (stage) => !isCircuitStageComplete(stage, connectedRuleIds, checkedChecklistIds)
  );
  return firstIncomplete === -1 ? course.stages.length - 1 : firstIncomplete;
}

export function getCircuitProgress(
  course: CircuitCourseContent,
  connectedRuleIds: ReadonlySet<string>,
  checkedChecklistIds: ReadonlySet<string>
) {
  const total = course.connections.length + course.checklists.length;
  const completed = connectedRuleIds.size + checkedChecklistIds.size;
  return total === 0 ? 0 : Math.round((completed / total) * 100);
}

export function getStagePortIds(course: CircuitCourseContent, stage: CircuitStage) {
  return getConnectionPortIds(course, stage.connectionIds);
}

export function getConnectionPortIds(course: CircuitCourseContent, connectionIds: readonly string[]) {
  const index = buildCircuitIndex(course);
  return new Set(
    connectionIds.flatMap((id) => {
      const rule = index.connections.get(id);
      return rule ? [rule.fromPortId, rule.toPortId] : [];
    })
  );
}

function invalid(
  reason: ConnectionInvalidReason,
  title: string,
  explanation: string,
  risk: string
): ConnectionAttemptResult {
  return { status: 'invalid', reason, title, explanation, risk };
}

function isGround(type: CircuitPortType) {
  return type === 'power-ground' || type === 'signal-ground';
}

function isPositive(type: CircuitPortType) {
  return type === 'vbat' || type === 'regulated-5v';
}

function typesCanPair(from: CircuitPortType, to: CircuitPortType) {
  if (from === to) return true;
  return (from === 'uart-tx' && to === 'uart-rx') || (from === 'uart-rx' && to === 'uart-tx');
}

export function validateConnectionAttempt({
  sourcePortId,
  targetPortId,
  activeStageId,
  connectedRuleIds,
  checkedChecklistIds,
  course,
}: {
  sourcePortId: string;
  targetPortId: string;
  activeStageId: string;
  connectedRuleIds: ReadonlySet<string>;
  checkedChecklistIds: ReadonlySet<string>;
  course: CircuitCourseContent;
}): ConnectionAttemptResult {
  if (!sourcePortId || !targetPortId) {
    return invalid('incomplete', '请选择两个端口', '先选择起始端口和目标端口，再执行连接。', '未完成的选择不会改变训练状态。');
  }
  if (sourcePortId === targetPortId) {
    return invalid('same-port', '不能连接同一端口', '起点和终点必须是两个不同设备上的端口。', '自连接不构成有效回路。');
  }

  const index = buildCircuitIndex(course);
  const source = index.ports.get(sourcePortId);
  const target = index.ports.get(targetPortId);
  if (!source || !target) {
    return invalid('unknown-port', '端口不存在', '课程数据中找不到所选端口，请重新加载训练内容。', '未知端口不能参与标准接线。');
  }
  if (source.component.id === target.component.id) {
    return invalid('same-component', '不能在同一设备内部连线', '请选择另一台设备上的外部接口。', '本训练不模拟设备内部电路。');
  }

  const occupiedPorts = new Set(
    Array.from(connectedRuleIds).flatMap((id) => {
      const rule = index.connections.get(id);
      return rule ? [rule.fromPortId, rule.toPortId] : [];
    })
  );
  if (occupiedPorts.has(sourcePortId) || occupiedPorts.has(targetPortId)) {
    return invalid('occupied', '端口已被占用', '先撤销占用该端口的连接，再重新布线。', '一个物理端口在本课程中只能连接一条对应线芯。');
  }

  const pair = normalizePortPair(sourcePortId, targetPortId);
  const expected = course.connections.find(
    (rule) => normalizePortPair(rule.fromPortId, rule.toPortId) === pair
  );
  if (expected && expected.stageId !== activeStageId) {
    return invalid('cross-stage', '这条线不属于当前工序', `请在“${course.stages.find(({ id }) => id === expected.stageId)?.title ?? expected.stageId}”阶段完成该连接。`, '跳过工序会削弱检查顺序并增加错接概率。');
  }

  const stage = course.stages.find(({ id }) => id === activeStageId);
  if (expected && stage && !stage.checklistIds.every((id) => checkedChecklistIds.has(id))) {
    return invalid('locked', '先完成本阶段检查', '所有安全检查确认后，动力端口才允许连接。', '未完成检查就接入动力电池可能造成短路或误启动。');
  }
  if (expected) {
    return {
      status: 'correct',
      rule: expected,
      title: '连接正确',
      explanation: expected.verification,
      risk: expected.risk,
    };
  }

  if ((isPositive(source.port.type) && isGround(target.port.type)) || (isGround(source.port.type) && isPositive(target.port.type))) {
    return invalid('polarity', '极性错误', '正电源端不能连接到地端。请重新核对 +、5V、P- 和 GND 标识。', '错误极性可能造成大电流短路并损坏设备。');
  }
  if (!typesCanPair(source.port.type, target.port.type)) {
    return invalid('incompatible-type', '接口类型不匹配', `${source.port.label} 与 ${target.port.label} 的电气功能不同，请按图例和针脚符号核对。`, '电源、地、PWM、UART 和 I2C 不可互相替代。');
  }
  return invalid('wrong-mapping', '端口映射错误', '线路类型相近，但设备、通道编号或通信方向不符合当前标准。', '错误通道可能造成电机映射、遥控输入或导航通信异常。');
}
