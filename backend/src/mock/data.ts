export interface MockUser {
  id: string;
  name: string;
  email: string;
  password: string;
  role: 'student' | 'teacher' | 'admin';
}

export interface ModuleSnapshot {
  key: string;
  title: string;
  summary: string;
  status: string;
  metrics: Array<{ label: string; value: string | number }>;
  content: Record<string, unknown>;
}

export const users: MockUser[] = [
  {
    id: 'user-student',
    name: '张三',
    email: 'student@example.com',
    password: 'password',
    role: 'student',
  },
  {
    id: 'user-teacher',
    name: '李老师',
    email: 'teacher@example.com',
    password: 'password',
    role: 'teacher',
  },
  {
    id: 'user-admin',
    name: '管理员',
    email: 'admin@example.com',
    password: 'password',
    role: 'admin',
  },
];

export const dashboard = {
  modules: [
    { key: 'structure', title: '结构认知', description: '部件拆解与系统理解', progress: 100 },
    { key: 'circuit', title: '电路连接', description: '供电链路与信号路径', progress: 82 },
    { key: 'assembly', title: '装配实训', description: '标准流程与工艺检查', progress: 76 },
    { key: 'fault', title: '故障诊断', description: '症状分析与排故验证', progress: 90 },
    { key: 'flight', title: '飞行仿真', description: '姿态、动力与任务控制', progress: 48 },
    { key: 'learning', title: '学习中心', description: '进度总览与复盘建议', progress: 100 },
  ],
};

export const moduleSnapshots: Record<string, ModuleSnapshot> = {
  structure: {
    key: 'structure',
    title: '结构认知',
    summary: '观察多旋翼无人机的结构层、动力层、控制层和供电层。',
    status: 'ready',
    metrics: [
      { label: '部件数量', value: 5 },
      { label: '推荐视图', value: '拆解视图' },
      { label: '当前重点', value: '机架与飞控布局' },
    ],
    content: {
      components: [
        {
          id: 'frame',
          name: '机架',
          type: '结构主体',
          status: '完好',
          weight: '280 g',
          role: '承载动力、控制与载荷部件，决定整机重心。',
          notes: ['X 型碳纤机架', '450 mm 轴距', '预留飞控与 PDB 孔位'],
          layer: '结构层',
          risk: 8,
        },
        {
          id: 'motor',
          name: '电机组',
          type: '动力输出',
          status: '额定',
          weight: '120 g x4',
          role: '将电能转为推力。',
          notes: ['2212 无刷电机', '双顺双逆布局', '对应四个机臂端点'],
          layer: '动力层',
          risk: 15,
        },
        {
          id: 'controller',
          name: '飞控',
          type: '控制核心',
          status: '在线',
          weight: '45 g',
          role: '汇总传感器与遥控输入，计算混控输出。',
          notes: ['STM32F4', '中层减震安装', '支持 GPS/IMU'],
          layer: '控制层',
          risk: 12,
        },
        {
          id: 'battery',
          name: '电池',
          type: '供电子系统',
          status: '满电',
          weight: '320 g',
          role: '提供主供电并通过电源模块稳压。',
          notes: ['3S 4000mAh', 'XT60 接口', '建议贴近中轴'],
          layer: '电源层',
          risk: 18,
        },
        {
          id: 'payload',
          name: '相机云台',
          type: '任务载荷',
          status: '待装',
          weight: '180 g',
          role: '负责图像采集，对重心和续航影响明显。',
          notes: ['三轴云台', '减震挂载', '需要平衡机体'],
          layer: '载荷层',
          risk: 9,
        },
      ],
    },
  },
  circuit: {
    key: 'circuit',
    title: '电路连接',
    summary: '完成供电与信号链路的关键连接验证。',
    status: 'ready',
    metrics: [
      { label: '关键连接', value: 5 },
      { label: '当前模式', value: '全链路' },
      { label: '重点', value: '电源模块到飞控' },
    ],
    content: {
      components: [
        {
          id: 'battery',
          name: '电池',
          top: '74%',
          left: '16%',
          ports: [
            { id: 'battery-vbat', label: 'VBAT+', type: 'power', side: 'right' },
            { id: 'battery-gnd', label: 'GND', type: 'ground', side: 'right' },
          ],
        },
        {
          id: 'power',
          name: 'POWER1',
          top: '60%',
          left: '37%',
          ports: [
            { id: 'power-vin', label: 'VBAT IN', type: 'power', side: 'left' },
            { id: 'power-gnd-in', label: 'GND IN', type: 'ground', side: 'left' },
            { id: 'power-5v', label: '5V REG', type: 'power', side: 'right' },
            { id: 'power-gnd-out', label: 'GND OUT', type: 'ground', side: 'right' },
          ],
        },
        {
          id: 'esc1',
          name: 'ESC1 前右',
          top: '22%',
          left: '75%',
          ports: [
            { id: 'esc1-vbat', label: 'VBAT+', type: 'power', side: 'left' },
            { id: 'esc1-gnd', label: 'GND', type: 'ground', side: 'left' },
            { id: 'esc1-pwm', label: 'PWM', type: 'pwm', side: 'left' },
          ],
        },
        {
          id: 'esc2',
          name: 'ESC2 后左',
          top: '68%',
          left: '26%',
          ports: [
            { id: 'esc2-vbat', label: 'VBAT+', type: 'power', side: 'right' },
            { id: 'esc2-gnd', label: 'GND', type: 'ground', side: 'right' },
            { id: 'esc2-pwm', label: 'PWM', type: 'pwm', side: 'right' },
          ],
        },
        {
          id: 'esc3',
          name: 'ESC3 前左',
          top: '22%',
          left: '26%',
          ports: [
            { id: 'esc3-vbat', label: 'VBAT+', type: 'power', side: 'right' },
            { id: 'esc3-gnd', label: 'GND', type: 'ground', side: 'right' },
            { id: 'esc3-pwm', label: 'PWM', type: 'pwm', side: 'right' },
          ],
        },
        {
          id: 'esc4',
          name: 'ESC4 后右',
          top: '68%',
          left: '75%',
          ports: [
            { id: 'esc4-vbat', label: 'VBAT+', type: 'power', side: 'left' },
            { id: 'esc4-gnd', label: 'GND', type: 'ground', side: 'left' },
            { id: 'esc4-pwm', label: 'PWM', type: 'pwm', side: 'left' },
          ],
        },
        {
          id: 'controller',
          name: 'Pixhawk FC',
          top: '42%',
          left: '58%',
          ports: [
            { id: 'controller-power1-5v', label: 'POWER1 5V', type: 'power', side: 'left' },
            { id: 'controller-power1-gnd', label: 'POWER1 GND', type: 'ground', side: 'left' },
            { id: 'controller-main1', label: 'MAIN1', type: 'pwm', side: 'left' },
            { id: 'controller-main1-gnd', label: 'MAIN1 GND', type: 'ground', side: 'left' },
            { id: 'controller-main2', label: 'MAIN2', type: 'pwm', side: 'left' },
            { id: 'controller-main2-gnd', label: 'MAIN2 GND', type: 'ground', side: 'left' },
            { id: 'controller-main3', label: 'MAIN3', type: 'pwm', side: 'right' },
            { id: 'controller-main3-gnd', label: 'MAIN3 GND', type: 'ground', side: 'right' },
            { id: 'controller-main4', label: 'MAIN4', type: 'pwm', side: 'right' },
            { id: 'controller-main4-gnd', label: 'MAIN4 GND', type: 'ground', side: 'right' },
            { id: 'controller-gps-rx', label: 'GPS1 RX', type: 'uart_rx', side: 'right' },
            { id: 'controller-gps-tx', label: 'GPS1 TX', type: 'uart_tx', side: 'right' },
            { id: 'controller-gps-scl', label: 'GPS1 SCL', type: 'i2c_scl', side: 'right' },
            { id: 'controller-gps-sda', label: 'GPS1 SDA', type: 'i2c_sda', side: 'right' },
            { id: 'controller-rc-5v', label: 'DSM/SBUS 5V', type: 'power', side: 'right' },
            { id: 'controller-rc-sig', label: 'DSM/SBUS SIG', type: 'pwm', side: 'right' },
            { id: 'controller-rc-gnd', label: 'DSM/SBUS GND', type: 'ground', side: 'right' },
          ],
        },
        {
          id: 'receiver',
          name: 'S.BUS 接收机',
          top: '46%',
          left: '88%',
          ports: [
            { id: 'receiver-5v', label: '5V', type: 'power', side: 'left' },
            { id: 'receiver-gnd', label: 'GND', type: 'ground', side: 'left' },
            { id: 'receiver-sbus', label: 'S.BUS', type: 'pwm', side: 'left' },
          ],
        },
        {
          id: 'gps',
          name: 'GPS/Compass',
          top: '8%',
          left: '50%',
          ports: [
            { id: 'gps-5v', label: '5V', type: 'power', side: 'left' },
            { id: 'gps-gnd', label: 'GND', type: 'ground', side: 'left' },
            { id: 'gps-tx', label: 'TX', type: 'uart_tx', side: 'left' },
            { id: 'gps-rx', label: 'RX', type: 'uart_rx', side: 'left' },
            { id: 'gps-sda', label: 'SDA', type: 'i2c_sda', side: 'left' },
            { id: 'gps-scl', label: 'SCL', type: 'i2c_scl', side: 'left' },
          ],
        },
      ],
      legend: [
        { type: 'power', label: '5V / VBAT 电源' },
        { type: 'ground', label: '地线 GND' },
        { type: 'pwm', label: 'PWM / S.BUS 信号' },
        { type: 'uart_tx', label: 'UART TX' },
        { type: 'uart_rx', label: 'UART RX' },
        { type: 'i2c_sda', label: 'I2C SDA' },
        { type: 'i2c_scl', label: 'I2C SCL' },
      ],
      requiredConnections: [
        ['battery-vbat', 'power-vin', '主电正极接入电源模块 VBAT IN'],
        ['battery-gnd', 'power-gnd-in', '主电地线与电源模块输入共地'],
        ['power-5v', 'controller-power1-5v', 'Pixhawk 通过 POWER1 接收稳压 5V'],
        ['power-gnd-out', 'controller-power1-gnd', 'Pixhawk POWER1 必须与电源模块共地'],
        ['controller-rc-5v', 'receiver-5v', 'DSM/SBUS RC 口自带接收机供电'],
        ['controller-rc-gnd', 'receiver-gnd', '接收机必须与飞控 RC 口共地'],
        ['controller-rc-sig', 'receiver-sbus', 'S.BUS 接收机应接入 DSM/SBUS RC 信号口'],
        ['power-5v', 'gps-5v', 'GPS 需要稳压供电'],
        ['controller-power1-gnd', 'gps-gnd', 'GPS 模块必须与飞控地线参考一致'],
        ['controller-gps-tx', 'gps-rx', 'Pixhawk GPS1 TX 对接 GPS RX'],
        ['controller-gps-rx', 'gps-tx', 'Pixhawk GPS1 RX 对接 GPS TX'],
        ['controller-gps-sda', 'gps-sda', 'Pixhawk GPS1 SDA 接罗盘 SDA'],
        ['controller-gps-scl', 'gps-scl', 'Pixhawk GPS1 SCL 接罗盘 SCL'],
        ['battery-vbat', 'esc1-vbat', 'Quad X: 主电为 ESC1 前右供电'],
        ['battery-gnd', 'esc1-gnd', 'ESC1 与电池共地'],
        ['battery-vbat', 'esc2-vbat', 'Quad X: 主电为 ESC2 后左供电'],
        ['battery-gnd', 'esc2-gnd', 'ESC2 与电池共地'],
        ['battery-vbat', 'esc3-vbat', 'Quad X: 主电为 ESC3 前左供电'],
        ['battery-gnd', 'esc3-gnd', 'ESC3 与电池共地'],
        ['battery-vbat', 'esc4-vbat', 'Quad X: 主电为 ESC4 后右供电'],
        ['battery-gnd', 'esc4-gnd', 'ESC4 与电池共地'],
        ['controller-main1', 'esc1-pwm', 'PX4 Quad X: MAIN1 -> Motor1 前右'],
        ['controller-main1-gnd', 'esc1-gnd', 'MAIN1 信号与 ESC1 共享地参考'],
        ['controller-main2', 'esc2-pwm', 'PX4 Quad X: MAIN2 -> Motor2 后左'],
        ['controller-main2-gnd', 'esc2-gnd', 'MAIN2 信号与 ESC2 共享地参考'],
        ['controller-main3', 'esc3-pwm', 'PX4 Quad X: MAIN3 -> Motor3 前左'],
        ['controller-main3-gnd', 'esc3-gnd', 'MAIN3 信号与 ESC3 共享地参考'],
        ['controller-main4', 'esc4-pwm', 'PX4 Quad X: MAIN4 -> Motor4 后右'],
        ['controller-main4-gnd', 'esc4-gnd', 'MAIN4 信号与 ESC4 共享地参考'],
      ],
    },
  },
  assembly: {
    key: 'assembly',
    title: '装配实训',
    summary: '按标准工艺完成多旋翼无人机装配流程。',
    status: 'ready',
    metrics: [
      { label: '标准工序', value: 6 },
      { label: '当前目标', value: '按顺序安装' },
      { label: '建议时长', value: '3-5 分钟' },
    ],
    content: {
      parts: [
        { id: 'frame', name: '机架套件', icon: 'A1' },
        { id: 'motor-set', name: '电机组', icon: 'B2' },
        { id: 'esc-set', name: '电调组', icon: 'B3' },
        { id: 'controller', name: '飞控板', icon: 'C1' },
        { id: 'power', name: '电源模块', icon: 'C2' },
        { id: 'gps', name: 'GPS/罗盘', icon: 'D1' },
      ],
      steps: [
        { id: 'frame', title: '固定机架', instruction: '完成上下板和机臂锁固。', slot: '机架' },
        { id: 'motor-set', title: '安装电机', instruction: '四个电机按方向分配到机臂端点。', slot: '动力' },
        { id: 'esc-set', title: '布置电调', instruction: '电调贴近机臂布置并预留散热空间。', slot: '动力' },
        { id: 'controller', title: '安装飞控', instruction: '飞控居中，箭头朝前。', slot: '核心' },
        { id: 'power', title: '连接电源模块', instruction: '主供电和稳压输出分别接入。', slot: '电源' },
        { id: 'gps', title: '安装 GPS', instruction: 'GPS 抬高并远离干扰源。', slot: '导航' },
      ],
    },
  },
  fault: {
    key: 'fault',
    title: '故障诊断',
    summary: '飞控不上电案例的测点采集和根因定位。',
    status: 'ready',
    metrics: [
      { label: '案例难度', value: '中级' },
      { label: '故障类型', value: '供电异常' },
      { label: '重点线索', value: '5V 稳压丢失' },
    ],
    content: {
      findings: {
        battery: '11.4 V，电池端正常。',
        input: '主电输入 11.3 V，进入电源模块前正常。',
        regulator: '稳压输出 0.0 V，控制链路未得到 5V。',
        esc: 'ESC 供电存在，但飞控无 5V 输出。',
        usb: 'USB 接入后飞控可枚举，说明核心板不一定损坏。',
      },
      causes: [
        { id: 'battery-pack', label: '电池损坏或压降严重' },
        { id: 'power-module', label: '电源模块稳压级失效' },
        { id: 'controller', label: '飞控板本体损坏' },
        { id: 'receiver', label: '接收机短路拖垮 5V 总线' },
      ],
      correctCause: 'power-module',
    },
  },
  flight: {
    key: 'flight',
    title: '飞行仿真',
    summary: '基础解锁、起飞、悬停和姿态训练。',
    status: 'ready',
    metrics: [
      { label: '训练科目', value: 4 },
      { label: '默认场景', value: '草地悬停' },
      { label: '建议顺序', value: '解锁-起飞-悬停-降落' },
    ],
    content: {
      telemetry: {
        battery: 92,
        altitude: 0,
        throttle: 36,
        yaw: 0,
        pitch: 0,
        roll: 0,
      },
    },
  },
  learning: {
    key: 'learning',
    title: '学习中心',
    summary: '汇总实验进度、得分和下一步建议。',
    status: 'ready',
    metrics: [
      { label: '完成模块', value: '4/6' },
      { label: '平均分', value: 86 },
      { label: '总时长', value: '14.5 h' },
    ],
    content: {
      summary: {
        completed: 4,
        total: 6,
        average: 86,
        duration: 14.5,
      },
      modules: [
        ['结构认知', 100, '已掌握基础部件层级'],
        ['电路连接', 82, '还需补强供电与信号链差异'],
        ['装配实训', 76, '工艺顺序基本完成，但稳定性还不够'],
        ['故障诊断', 90, '能够利用测点做出正确推理'],
        ['飞行仿真', 48, '刚开始，建议先练油门和悬停'],
        ['学习中心', 100, '已具备复盘基础数据'],
      ],
      records: [
        ['2026-03-17', '结构认知', '95 分', '视图切换与部件理解完整'],
        ['2026-03-17', '电路连接', '84 分', '少接了一条 GPS 到飞控链路'],
        ['2026-03-16', '装配实训', '78 分', '电调与飞控安装顺序出错一次'],
        ['2026-03-16', '故障诊断', '90 分', '定位到稳压级问题，推理完整'],
      ],
      suggestions: [
        '优先重复飞行仿真中的悬停训练，把油门控制稳定在 55% 左右。',
        '电路连接模块可以再做一轮，只看供电链路，强化主电与 5V 稳压的区别。',
        '装配模块建议在 3 分钟内完成全流程，减少顺序性错误。',
      ],
    },
  },
};

export const experimentCatalog = [
  {
    id: 'exp-structure',
    type: 'structure',
    title: '结构认知',
    difficulty: 'easy',
    estimatedTime: 30,
    description: '拆解无人机结构层和核心部件。',
  },
  {
    id: 'exp-circuit',
    type: 'circuit',
    title: '电路连接',
    difficulty: 'medium',
    estimatedTime: 45,
    description: '完成供电、动力和信号链路。',
  },
  {
    id: 'exp-assembly',
    type: 'assembly',
    title: '装配实训',
    difficulty: 'medium',
    estimatedTime: 60,
    description: '按工艺顺序完成装配与质检。',
  },
  {
    id: 'exp-fault',
    type: 'fault',
    title: '故障诊断',
    difficulty: 'hard',
    estimatedTime: 40,
    description: '定位供电链路异常根因。',
  },
  {
    id: 'exp-flight',
    type: 'flight',
    title: '飞行仿真',
    difficulty: 'medium',
    estimatedTime: 30,
    description: '进行基础飞行与姿态训练。',
  },
];
