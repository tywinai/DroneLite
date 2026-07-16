import { circuitCourse } from './circuitCourse.js';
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
        {
          id: 'motor-set',
          title: '安装电机',
          instruction: '四个电机按方向分配到机臂端点。',
          slot: '动力',
        },
        {
          id: 'esc-set',
          title: '布置电调',
          instruction: '电调贴近机臂布置并预留散热空间。',
          slot: '动力',
        },
        { id: 'controller', title: '安装飞控', instruction: '飞控居中，箭头朝前。', slot: '核心' },
        {
          id: 'power',
          title: '连接电源模块',
          instruction: '主供电和稳压输出分别接入。',
          slot: '电源',
        },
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
