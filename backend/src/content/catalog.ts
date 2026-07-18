import { circuitCourse } from './circuitCourse.js';
import { faultCourse } from './faultCourse.js';
import { structureCourse } from './structureCourse.js';

export interface ModuleSnapshot {
  key: string;
  title: string;
  summary: string;
  status: string;
  metrics: Array<{ label: string; value: string | number }>;
  content: Record<string, unknown>;
}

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
      { label: '课程阶段', value: 6 },
      { label: '关键部件', value: 14 },
      { label: '目标时长', value: '25 min' },
    ],
    content: structureCourse,
  },
  circuit: {
    key: 'circuit',
    title: '电路连接',
    summary: '按安全工序完成主电、飞控、执行器与航电链路。',
    status: 'ready',
    metrics: [
      { label: '安全门禁', value: 2 },
      { label: '关键连接', value: 31 },
      { label: '布线系统', value: 4 },
    ],
    content: circuitCourse,
  },
  assembly: {
    key: 'assembly',
    title: '装配实训',
    summary: '按标准工艺完成多旋翼无人机装配流程。',
    status: 'ready',
    metrics: [
      { label: '标准工序', value: 8 },
      { label: '动力目标', value: 'M1-M4 逐件安装' },
      { label: '建议时长', value: '8-12 分钟' },
    ],
    content: {
      version: '2026.07.2',
      parts: [
        {
          id: 'frame-kit',
          name: '机架套件',
          icon: 'A1',
          spec: '450 级 X 架',
          note: '锁紧上下板、四个机臂和起落架，确认对角尺寸一致。',
        },
        {
          id: 'pdb-board',
          name: '配电板 / 线束',
          icon: 'A2',
          spec: 'XT60 + PDB',
          note: '主电先进入配电板，再分发到电源模块和 ESC。',
        },
        {
          id: 'motor-set',
          name: '电机组',
          icon: 'B1',
          spec: '2212 x4',
          note: '按 Quad X 编号逐个安装，注意 CW/CCW 位置。',
        },
        {
          id: 'esc-set',
          name: '电调组',
          icon: 'B2',
          spec: '30A x4',
          note: '逐臂布置并固定，预留散热与走线空间。',
        },
        {
          id: 'controller',
          name: '飞控 / 减震座',
          icon: 'C1',
          spec: 'Pixhawk',
          note: '安装在重心附近，箭头朝前，并使用减震安装座。',
        },
        {
          id: 'power-module',
          name: '电源模块',
          icon: 'C2',
          spec: 'POWER1',
          note: '主电输入来自 PDB，5V 输出接入飞控 POWER1。',
        },
        {
          id: 'receiver',
          name: '接收机',
          icon: 'D1',
          spec: 'S.BUS',
          note: '布置在飞控侧面，天线远离碳板和高电流线束。',
        },
        {
          id: 'gps-mast',
          name: 'GPS / 指南针',
          icon: 'D2',
          spec: 'GPS1',
          note: '安装在机体上方桅杆，远离电调与主电线。',
        },
      ],
      steps: [
        {
          id: 'frame',
          title: '固定机架',
          slot: '机架中心',
          partId: 'frame-kit',
          instruction: '完成上下板、四个机臂和起落架固定，校正 Quad X 对称。',
          inspection: '四臂夹角、对角尺寸和紧固状态符合要求。',
        },
        {
          id: 'pdb',
          title: '安装配电板',
          slot: '下层电源位',
          partId: 'pdb-board',
          instruction: '将 PDB 安装在机架下层，作为电池到 ESC 和电源模块的分配中枢。',
          inspection: 'XT60 方向、正负极和绝缘垫片正确。',
        },
        {
          id: 'motors',
          title: '安装电机组',
          slot: '四个机臂端点',
          partId: 'motor-set',
          instruction: '按 Quad X 标准依次把 M1-M4 安装到对应机臂端点。',
          inspection: 'M1/M2 为 CCW，M3/M4 为 CW，孔距和螺丝长度正确。',
        },
        {
          id: 'esc',
          title: '布置电调组',
          slot: '四个机臂电调位',
          partId: 'esc-set',
          instruction: '每个 ESC 对应一个电机，逐臂固定并保持信号线朝向飞控。',
          inspection: '四路 ESC 朝向一致，主电线回到 PDB，信号线朝向飞控。',
        },
        {
          id: 'controller',
          title: '安装飞控',
          slot: '飞控中心位',
          partId: 'controller',
          instruction: '先固定减震座，再将飞控居中安装并保持箭头朝前。',
          inspection: '安装方向、重心位置和减震隔离符合要求。',
        },
        {
          id: 'power',
          title: '接入电源模块',
          slot: '电源模块位',
          partId: 'power-module',
          instruction: '电源模块主电输入接 PDB，5V 输出接飞控 POWER1。',
          inspection: '主电与稳压 5V 回路分离，未与 ESC 主电串错。',
        },
        {
          id: 'receiver',
          title: '安装接收机',
          slot: 'RC 侧挂位',
          partId: 'receiver',
          instruction: '接收机布置在飞控侧面，便于接入 DSM/SBUS 口。',
          inspection: '天线避开碳板、电调和主电线束。',
        },
        {
          id: 'gps',
          title: '安装 GPS / 指南针',
          slot: '上层桅杆位',
          partId: 'gps-mast',
          instruction: 'GPS 抬高安装在机体上方，保持前向一致。',
          inspection: '安装位远离高电流回路和磁干扰源。',
        },
      ],
    },
  },
  fault: {
    key: 'fault',
    title: '故障诊断',
    summary: '覆盖供电、动力、传感、通信与装配遗留的版本化排故案例库。',
    status: 'ready',
    metrics: [
      { label: '案例数量', value: faultCourse.scenarios.length },
      { label: '故障域', value: 5 },
      { label: '目标时长', value: `${faultCourse.profile.estimatedMinutes} min` },
    ],
    content: faultCourse,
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
      version: '2026.07.1',
      profile: {
        id: 'basic-quad-x-hover',
        title: 'Quad X 基础悬停训练',
        estimatedMinutes: 12,
        recommendedMode: 'altitude-hold',
      },
      initialState: {
        battery: 92,
        position: [0, 0, 0],
        yawDegrees: 0,
      },
      physics: {
        gravity: 9.81,
        hoverThrottle: 0.5,
        maxVerticalAcceleration: 7.5,
        maxHorizontalAcceleration: 5.2,
        linearDrag: 0.72,
        maxTiltDegrees: 28,
        maxYawRateDegrees: 100,
      },
      training: {
        targetAltitude: 2,
        altitudeTolerance: 0.3,
        hoverDurationSeconds: 8,
        hoverRadius: 1.2,
        targetYawDegrees: 90,
        landingRadius: 0.75,
        maxLandingSpeed: 1.2,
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
