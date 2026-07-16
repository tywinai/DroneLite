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

const port = (
  id: string,
  label: string,
  type: CircuitPortType,
  side: CircuitPort['side'],
  pin: string
): CircuitPort => ({ id, label, type, side, pin });

const esc = (motor: number, position: string, side: CircuitPort['side']): CircuitComponent => ({
  id: `esc${motor}`,
  name: `ESC${motor} ${position}`,
  role: `驱动 M${motor} 电机，动力输入与控制信号使用独立线束`,
  location: `${position}机臂，靠近电机并保留散热空间`,
  ports: [
    port(`esc${motor}-vbat`, 'VBAT+', 'vbat', side, '+'),
    port(`esc${motor}-power-gnd`, 'POWER GND', 'power-ground', side, '-'),
    port(`esc${motor}-pwm`, 'PWM', 'pwm', side, 'S'),
    port(`esc${motor}-signal-gnd`, 'SIGNAL GND', 'signal-ground', side, '-'),
  ],
});

const connection = (
  id: string,
  stageId: string,
  fromPortId: string,
  toPortId: string,
  wireType: CircuitPortType,
  instruction: string,
  verification: string,
  risk: string
): CircuitConnectionRule => ({
  id,
  stageId,
  fromPortId,
  toPortId,
  wireType,
  instruction,
  verification,
  risk,
});

const components: CircuitComponent[] = [
  {
    id: 'battery',
    name: '动力电池（断开）',
    role: '在全部检查完成后，为主电总线提供动力电源',
    location: '机体中轴附近，连接前保持物理断开',
    ports: [
      port('battery-vbat', 'XT60 +', 'vbat', 'right', '+'),
      port('battery-gnd', 'XT60 -', 'power-ground', 'right', '-'),
    ],
  },
  {
    id: 'pdb',
    name: 'PDB 配电板',
    role: '汇集电池输入并向电源模块和四路 ESC 分配主电',
    location: '机架下层中心，主电线尽量短且固定可靠',
    ports: [
      port('pdb-vbat-in', 'BAT IN +', 'vbat', 'left', '+'),
      port('pdb-gnd-in', 'BAT IN -', 'power-ground', 'left', '-'),
      port('pdb-power-vbat', 'PWR OUT +', 'vbat', 'right', '+'),
      port('pdb-power-gnd', 'PWR OUT -', 'power-ground', 'right', '-'),
      ...[1, 2, 3, 4].flatMap((motor) => [
        port(`pdb-esc${motor}-vbat`, `ESC${motor} +`, 'vbat', 'right', '+'),
        port(`pdb-esc${motor}-gnd`, `ESC${motor} -`, 'power-ground', 'right', '-'),
      ]),
    ],
  },
  {
    id: 'power-module',
    name: '电源模块',
    role: '采集主电参数并向飞控输出稳压 5V',
    location: 'PDB 与飞控之间，主电侧和低压侧不可混接',
    ports: [
      port('power-vin', 'VBAT IN', 'vbat', 'left', '+'),
      port('power-gnd-in', 'POWER GND', 'power-ground', 'left', '-'),
      port('power-5v', '5V OUT', 'regulated-5v', 'right', '+'),
      port('power-gnd-out', '5V GND', 'signal-ground', 'right', '-'),
    ],
  },
  esc(1, '前右', 'left'),
  esc(2, '后左', 'right'),
  esc(3, '前左', 'right'),
  esc(4, '后右', 'left'),
  {
    id: 'controller',
    name: 'Pixhawk 飞控',
    role: '接收传感器与遥控输入，并按 PX4 Quad X 映射输出电机控制信号',
    location: '机体中心，箭头朝前并可靠减震',
    ports: [
      port('controller-power1-5v', 'POWER1 5V', 'regulated-5v', 'left', '+'),
      port('controller-power1-gnd', 'POWER1 GND', 'signal-ground', 'left', '-'),
      ...[1, 2, 3, 4].flatMap((motor) => [
        port(`controller-main${motor}`, `MAIN${motor}`, 'pwm', motor <= 2 ? 'left' : 'right', 'S'),
        port(`controller-main${motor}-gnd`, `MAIN${motor} GND`, 'signal-ground', motor <= 2 ? 'left' : 'right', '-'),
      ]),
      port('controller-rc-5v', 'RC IN 5V', 'regulated-5v', 'right', '+'),
      port('controller-rc-sig', 'RC IN S.BUS', 'pwm', 'right', 'S'),
      port('controller-rc-gnd', 'RC IN GND', 'signal-ground', 'right', '-'),
      port('controller-gps-5v', 'GPS1 5V', 'regulated-5v', 'right', '+'),
      port('controller-gps-gnd', 'GPS1 GND', 'signal-ground', 'right', '-'),
      port('controller-gps-tx', 'GPS1 TX', 'uart-tx', 'right', 'TX'),
      port('controller-gps-rx', 'GPS1 RX', 'uart-rx', 'right', 'RX'),
      port('controller-gps-sda', 'GPS1 SDA', 'i2c-sda', 'right', 'SDA'),
      port('controller-gps-scl', 'GPS1 SCL', 'i2c-scl', 'right', 'SCL'),
    ],
  },
  {
    id: 'receiver',
    name: 'S.BUS 接收机',
    role: '向飞控提供串行遥控通道',
    location: '远离主电线与碳纤维遮挡，天线按说明布置',
    ports: [
      port('receiver-5v', '5V', 'regulated-5v', 'left', '+'),
      port('receiver-sbus', 'S.BUS', 'pwm', 'left', 'S'),
      port('receiver-gnd', 'GND', 'signal-ground', 'left', '-'),
    ],
  },
  {
    id: 'gps',
    name: 'GPS / Compass',
    role: '通过 UART 提供定位数据，通过 I2C 提供罗盘数据',
    location: '机体上方，远离电机、ESC 与主电线的磁干扰',
    ports: [
      port('gps-5v', '5V', 'regulated-5v', 'left', '+'),
      port('gps-gnd', 'GND', 'signal-ground', 'left', '-'),
      port('gps-tx', 'TX', 'uart-tx', 'left', 'TX'),
      port('gps-rx', 'RX', 'uart-rx', 'left', 'RX'),
      port('gps-sda', 'SDA', 'i2c-sda', 'left', 'SDA'),
      port('gps-scl', 'SCL', 'i2c-scl', 'left', 'SCL'),
    ],
  },
];

const mainPowerConnections: CircuitConnectionRule[] = [
  connection('pdb-power-positive', 'wiring', 'pdb-power-vbat', 'power-vin', 'vbat', 'PDB 主电正极接入电源模块 VBAT IN', '确认正极线径、焊点和绝缘满足主电要求。', '极性接反会损坏电源模块。'),
  connection('pdb-power-ground', 'wiring', 'pdb-power-gnd', 'power-gnd-in', 'power-ground', 'PDB 主电负极接入电源模块 POWER GND', '确认主电回路成对布置，避免大环路。', '缺少主电回路会导致模块不工作或产生异常回流。'),
  ...[1, 2, 3, 4].flatMap((motor) => [
    connection(`pdb-esc${motor}-positive`, 'wiring', `pdb-esc${motor}-vbat`, `esc${motor}-vbat`, 'vbat', `PDB ESC${motor} 正极接入 ESC${motor} VBAT+`, `核对 ESC${motor} 对应电机位置与正极绝缘。`, '主电极性或电机位置错误会损坏设备并造成控制映射错误。'),
    connection(`pdb-esc${motor}-ground`, 'wiring', `pdb-esc${motor}-gnd`, `esc${motor}-power-gnd`, 'power-ground', `PDB ESC${motor} 负极接入 ESC${motor} POWER GND`, `确认这是粗线动力地，不是细线信号地。`, '把信号地当作动力回路可能烧毁线束或接口。'),
  ]),
];

const actuatorConnections = [
  { motor: 1, position: '前右' },
  { motor: 2, position: '后左' },
  { motor: 3, position: '前左' },
  { motor: 4, position: '后右' },
].flatMap(({ motor, position }) => [
  connection(`main${motor}-signal`, 'wiring', `controller-main${motor}`, `esc${motor}-pwm`, 'pwm', `PX4 Quad X：MAIN${motor} 接 ESC${motor} ${position} PWM`, `按机头方向核对 M${motor} 的物理位置。`, '输出编号错误会导致姿态控制方向错误。'),
  connection(`main${motor}-ground`, 'wiring', `controller-main${motor}-gnd`, `esc${motor}-signal-gnd`, 'signal-ground', `MAIN${motor} GND 接 ESC${motor} SIGNAL GND`, '细线信号地与动力地电位相同，但必须使用独立物理端子。', '缺少信号参考地可能造成 PWM 抖动或失控。'),
]);

const connections: CircuitConnectionRule[] = [
  ...mainPowerConnections,
  connection('power1-positive', 'wiring', 'power-5v', 'controller-power1-5v', 'regulated-5v', '电源模块 5V OUT 接飞控 POWER1 5V', '确认进入飞控的是稳压 5V，而不是 VBAT 主电。', '将主电接入 POWER1 会立即损坏飞控。'),
  connection('power1-ground', 'wiring', 'power-gnd-out', 'controller-power1-gnd', 'signal-ground', '电源模块 5V GND 接飞控 POWER1 GND', '5V 输出与飞控建立低压参考地。', '缺少参考地会造成供电和测量异常。'),
  ...actuatorConnections,
  connection('receiver-positive', 'wiring', 'controller-rc-5v', 'receiver-5v', 'regulated-5v', '飞控 RC IN 5V 为接收机供电', '先核对接收机允许电压，再确认 + / S / - 针序。', '针序或电压错误会损坏接收机。'),
  connection('receiver-signal', 'wiring', 'controller-rc-sig', 'receiver-sbus', 'pwm', '飞控 RC IN S.BUS 接收接收机 S.BUS 信号', '信号线接 S 针，不得接入电源针。', '信号与电源针混接会造成接收失败或硬件损坏。'),
  connection('receiver-ground', 'wiring', 'controller-rc-gnd', 'receiver-gnd', 'signal-ground', '飞控 RC IN GND 接接收机 GND', '确认接收机与飞控共地。', '无共同参考地时串行信号可能不稳定。'),
  connection('gps-positive', 'wiring', 'controller-gps-5v', 'gps-5v', 'regulated-5v', '飞控 GPS1 5V 为 GPS/Compass 供电', '核对 GPS1 插头方向和防呆结构。', '插头反接可能损坏导航模块。'),
  connection('gps-ground', 'wiring', 'controller-gps-gnd', 'gps-gnd', 'signal-ground', '飞控 GPS1 GND 接 GPS/Compass GND', '导航模块与飞控保持共同参考地。', '无参考地会导致通信异常。'),
  connection('gps-uart-tx', 'wiring', 'controller-gps-tx', 'gps-rx', 'uart-tx', '飞控 GPS1 TX 交叉连接 GPS RX', 'UART 必须 TX 对 RX。', 'TX 对 TX 无法建立串行通信。'),
  connection('gps-uart-rx', 'wiring', 'controller-gps-rx', 'gps-tx', 'uart-rx', '飞控 GPS1 RX 交叉连接 GPS TX', 'UART 必须 RX 对 TX。', 'RX 对 RX 无法接收定位数据。'),
  connection('gps-i2c-sda', 'wiring', 'controller-gps-sda', 'gps-sda', 'i2c-sda', '飞控 GPS1 SDA 接罗盘 SDA', 'I2C 数据线同名直连。', 'SDA/SCL 对调会导致罗盘不可用。'),
  connection('gps-i2c-scl', 'wiring', 'controller-gps-scl', 'gps-scl', 'i2c-scl', '飞控 GPS1 SCL 接罗盘 SCL', 'I2C 时钟线同名直连。', 'SDA/SCL 对调会导致罗盘不可用。'),
  connection('battery-positive', 'final-inspection', 'battery-vbat', 'pdb-vbat-in', 'vbat', '检查完成后，将动力电池 XT60 正极接入 PDB BAT IN +', '最后一次核对红线到正极，并准备随时断电。', '极性反接会造成大电流短路和设备损坏。'),
  connection('battery-ground', 'final-inspection', 'battery-gnd', 'pdb-gnd-in', 'power-ground', '检查完成后，将动力电池 XT60 负极接入 PDB BAT IN -', '确认接插件完全到位且没有裸露导体。', '接触不良会发热，裸露导体可能短路。'),
];

const checklists: CircuitChecklistItem[] = [
  { id: 'battery-isolated', stageId: 'safety', label: '动力电池保持断开', detail: '布线、改线和通断检查期间不接入动力电池。', risk: '带电操作可能造成短路、电弧和设备损坏。' },
  { id: 'propellers-removed', stageId: 'safety', label: '四副螺旋桨已拆除', detail: '首次上电和电机方向检查必须在无桨状态进行。', risk: '误启动的螺旋桨会造成严重人身伤害。' },
  { id: 'workspace-safe', stageId: 'safety', label: '工位干燥且无松散金属物', detail: '移除螺钉、焊锡和导电工具，准备合适的断电手段。', risk: '异物可能跨接主电焊盘形成短路。' },
  { id: 'polarity-checked', stageId: 'final-inspection', label: '极性与电压等级已逐点核对', detail: '确认 VBAT、5V、正极、地线及插头方向无误。', risk: '反极性或把 VBAT 接入 5V 端会直接损坏设备。' },
  { id: 'continuity-checked', stageId: 'final-inspection', label: '主电正负极无短路', detail: '实际操作中应在断电状态使用万用表检查通断与阻值。', risk: '未排除短路就接电池可能产生大电流和电弧。' },
  { id: 'mapping-checked', stageId: 'final-inspection', label: 'M1-M4 与机头方向一致', detail: '核对前右 M1、后左 M2、前左 M3、后右 M4。', risk: '映射错误会在解锁后造成姿态控制方向异常。' },
  { id: 'harness-secured', stageId: 'final-inspection', label: '焊点绝缘且线束已固定', detail: '检查热缩、应力释放、螺旋桨间隙和碳板磨线风险。', risk: '振动磨损或松脱会造成间歇断电与飞行事故。' },
];

const groups: CircuitConnectionGroup[] = [
  {
    id: 'power-distribution',
    title: '主电分配',
    shortTitle: '主电',
    objective: '由 PDB 向电源模块和四路 ESC 分配成对主电。',
    componentIds: ['pdb', 'power-module', 'esc1', 'esc2', 'esc3', 'esc4'],
    connectionIds: mainPowerConnections.map(({ id }) => id),
  },
  {
    id: 'controller-power',
    title: '飞控供电',
    shortTitle: '飞控',
    objective: '只把稳压 5V 和低压参考地接入 POWER1。',
    componentIds: ['power-module', 'controller'],
    connectionIds: ['power1-positive', 'power1-ground'],
  },
  {
    id: 'actuator-signals',
    title: '执行器信号',
    shortTitle: '电机',
    objective: '按 PX4 Quad X 映射连接四路 PWM 与独立信号地。',
    componentIds: ['controller', 'esc1', 'esc2', 'esc3', 'esc4'],
    connectionIds: actuatorConnections.map(({ id }) => id),
  },
  {
    id: 'avionics',
    title: '接收机与导航',
    shortTitle: '航电',
    objective: '完成 RC、GPS UART 与罗盘 I2C 低压链路。',
    componentIds: ['controller', 'receiver', 'gps'],
    connectionIds: ['receiver-positive', 'receiver-signal', 'receiver-ground', 'gps-positive', 'gps-ground', 'gps-uart-tx', 'gps-uart-rx', 'gps-i2c-sda', 'gps-i2c-scl'],
  },
];

const stages: CircuitStage[] = [
  { id: 'safety', title: '安全隔离', shortTitle: '安全', objective: '建立无桨、断电、整洁的接线工位。', instruction: '逐项确认后再开始任何布线操作。', componentIds: [], connectionIds: [], checklistIds: ['battery-isolated', 'propellers-removed', 'workspace-safe'] },
  { id: 'wiring', title: '自由布线工作台', shortTitle: '布线', objective: '在断电状态下完成全部主电、飞控、执行器和航电连接。', instruction: '四个系统可按实际装配需要自由切换，没有强制先后顺序。', componentIds: components.filter(({ id }) => id !== 'battery').map(({ id }) => id), connectionIds: connections.filter(({ stageId }) => stageId === 'wiring').map(({ id }) => id), checklistIds: [] },
  { id: 'final-inspection', title: '上电前检查', shortTitle: '检查', objective: '完成极性、短路、映射和线束检查后，最后接入动力电池。', instruction: '任何检查未通过都应保持电池断开；首次上电仍须保持无桨。', componentIds: ['battery', 'pdb'], connectionIds: ['battery-positive', 'battery-ground'], checklistIds: ['polarity-checked', 'continuity-checked', 'mapping-checked', 'harness-secured'] },
];

export const circuitCourse = {
  version: '2026.07.1',
  profile: {
    id: 'generic-quad-x-px4-wiring',
    title: 'Quad X 标准电路连接训练',
    aircraftType: 'quad-x',
    referencePlatform: 'px4',
    estimatedMinutes: 25,
    disclaimer: '本课程使用通用 Pixhawk/PX4 教学映射。实际装机前必须核对具体飞控、ESC、接收机和导航模块的厂商针脚手册。',
  },
  stages,
  groups,
  components,
  connections,
  checklists,
  legend: [
    { type: 'vbat', label: 'VBAT 主电正极', symbol: '+' },
    { type: 'regulated-5v', label: '稳压 5V', symbol: '5V' },
    { type: 'power-ground', label: '动力地 / 主电负极', symbol: 'P-' },
    { type: 'signal-ground', label: '信号 / 低压参考地', symbol: 'GND' },
    { type: 'pwm', label: 'PWM / S.BUS 信号', symbol: 'S' },
    { type: 'uart-tx', label: 'UART 发送', symbol: 'TX' },
    { type: 'uart-rx', label: 'UART 接收', symbol: 'RX' },
    { type: 'i2c-sda', label: 'I2C 数据', symbol: 'SDA' },
    { type: 'i2c-scl', label: 'I2C 时钟', symbol: 'SCL' },
  ],
  standards: [
    { id: 'px4-quad-x', label: 'PX4 Generic Quadrotor X', scope: 'M1-M4 电机输出位置映射' },
    { id: 'pixhawk-connectors', label: 'Pixhawk Connector Standard', scope: 'POWER1、MAIN、RC IN 与 GPS1 接口语义' },
    { id: 'manufacturer-manual', label: '具体硬件厂商手册', scope: '最终针脚、电压、接插件方向和允许负载的唯一装机依据' },
  ],
} satisfies CircuitCourseContent;
