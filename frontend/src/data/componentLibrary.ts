/**
 * 无人机组件知识库
 * 包含详细的组件参数、规格和连接规则
 */

export interface ComponentPort {
  id: string;
  type: 'power' | 'signal' | 'data';
  subtype: 'positive' | 'negative' | 'pwm' | 'uart' | 'i2c' | 'spi' | 'can' | 'sbus';
  maxVoltage?: number; // 最大电压（V）
  maxCurrent?: number; // 最大电流（A）
  description: string;
}

export interface Component {
  id: string;
  name: string;
  type: 'motor' | 'propeller' | 'esc' | 'fc' | 'sensor' | 'gps' | 'battery' | 'pd' | 'receiver' | 'camera';
  category: '动力系统' | '飞控系统' | '供电系统' | '通信系统' | '载荷系统' | '结构系统';
  description: string;
  icon: string;

  // 电气参数
  electrical: {
    voltage: { min: number; max: number; nominal: number };
    current?: { min: number; max: number; nominal: number };
    power?: number; // 功率（W）
    capacity?: number; // 容量（mAh）
    dischargeRate?: number; // 放电倍率（C）
    kv?: number; // KV值（电机）
  };

  // 物理参数
  physical: {
    weight: number; // 重量（g）
    dimensions?: string; // 尺寸
    mountType?: string; // 安装方式
  };

  // 端口定义
  ports: ComponentPort[];

  // 系统约束
  constraints: {
    minBatteryCells?: number; // 最小电池节数(S)
    maxBatteryCells?: number; // 最大电池节数(S)
    compatibleMotorKv?: { min: number; max: number }; // 兼容的电机KV范围
    compatiblePropSize?: string[]; // 兼容的桨叶尺寸
  };

  // 教学说明
  educational: {
    keyPoints: string[];
    commonFaults: string[];
    safetyNotes: string[];
  };
}

/**
 * 组件库数据库
 */
export const componentLibrary: Component[] = [
  // ========== 动力系统 ==========
  {
    id: 'motor-2212-950kv',
    name: '无刷电机 2212 950KV',
    type: 'motor',
    category: '动力系统',
    description: '2208规格无刷电机，适合3S-4S电池，配9-10英寸螺旋桨',
    icon: '🔄',
    electrical: {
      voltage: { min: 11.1, max: 16.8, nominal: 14.8 },
      current: { min: 0.5, max: 25, nominal: 15 },
      power: 280,
      kv: 950,
    },
    physical: {
      weight: 52,
      dimensions: 'Φ22×12mm',
      mountType: 'M3螺丝',
    },
    ports: [
      {
        id: 'power-in',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 16.8,
        maxCurrent: 25,
        description: '电源正极，接电调输出',
      },
      {
        id: 'power-out',
        type: 'power',
        subtype: 'negative',
        maxVoltage: 16.8,
        maxCurrent: 25,
        description: '电源负极',
      },
    ],
    constraints: {
      minBatteryCells: 3,
      maxBatteryCells: 4,
    },
    educational: {
      keyPoints: [
        'KV值表示每伏电压每分钟转速',
        '低KV适合大桨，高KV适合小桨',
        '电机需要平衡才能平稳运行',
      ],
      commonFaults: [
        '电机过热 - 桨叶过大或电压过高',
        '电机异响 - 轴承损坏或磁铁脱落',
        '电机不转 - 绕组开路',
      ],
      safetyNotes: [
        '禁止用手接触旋转的桨叶',
        '电机固定必须牢固，避免松动脱落',
        '注意电机旋转方向，需与桨叶匹配',
      ],
    },
  },
  {
    id: 'motor-2312-1500kv',
    name: '无刷电机 2312 1500KV',
    type: 'motor',
    category: '动力系统',
    description: '2308规格高转速电机，适合3S电池，配7-9英寸螺旋桨',
    icon: '🔄',
    electrical: {
      voltage: { min: 11.1, max: 12.6, nominal: 11.1 },
      current: { min: 0.5, max: 30, nominal: 18 },
      power: 350,
      kv: 1500,
    },
    physical: {
      weight: 68,
      dimensions: 'Φ23×12mm',
      mountType: 'M3螺丝',
    },
    ports: [
      {
        id: 'power-in',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 12.6,
        maxCurrent: 30,
        description: '电源正极，接电调输出',
      },
      {
        id: 'power-out',
        type: 'power',
        subtype: 'negative',
        maxVoltage: 12.6,
        maxCurrent: 30,
        description: '电源负极',
      },
    ],
    constraints: {
      minBatteryCells: 3,
      maxBatteryCells: 3,
    },
    educational: {
      keyPoints: [
        '高KV电机转速快，扭矩相对较小',
        '需要注意散热，避免长时间大功率运行',
        '电机效率对飞行时间影响很大',
      ],
      commonFaults: [
        '电机抖动 - 需要校准或更换',
        '电机电流过大 - 可能是轴承卡滞',
      ],
      safetyNotes: [
        '高KV电机功率密度大，更需要散热',
        '使用前检查电机转轴是否有晃动',
      ],
    },
  },

  // ========== 螺旋桨 ==========
  {
    id: 'prop-1045-cw',
    name: '螺旋桨 1045 CW',
    type: 'propeller',
    category: '动力系统',
    description: '10×4.5英寸顺时针旋转螺旋桨，二叶设计',
    icon: '✈️',
    electrical: {
      kv: 950,
    },
    physical: {
      weight: 12,
      dimensions: '10"×4.5"',
      mountType: 'M5中心螺纹',
    },
    ports: [
      {
        id: 'mount',
        type: 'power',
        subtype: 'positive',
        description: '电机轴安装孔',
      },
    ],
    constraints: {
      compatibleMotorKv: { min: 800, max: 1200 },
      compatiblePropSize: ['10×4.5'],
    },
    educational: {
      keyPoints: [
        '桨叶尺寸格式：直径×螺距（英寸）',
        'CW顺时针，CCW逆时针，需要成对配置',
        '大螺距提供更大推力但消耗更多功率',
      ],
      commonFaults: [
        '裂纹或缺口 - 飞行中有炸裂风险',
        '桨叶变形 - 推力不平衡导致震动',
      ],
      safetyNotes: [
        '桨叶在高速旋转下非常危险！',
        '起飞前检查所有桨叶是否完好',
        '桨叶有破损必须立即更换',
      ],
    },
  },
  {
    id: 'prop-1045-ccw',
    name: '螺旋桨 1045 CCW',
    type: 'propeller',
    category: '动力系统',
    description: '10×4.5英寸逆时针旋转螺旋桨，二叶设计',
    icon: '✈️',
    electrical: {
      kv: 950,
    },
    physical: {
      weight: 12,
      dimensions: '10"×4.5"',
      mountType: 'M5中心螺纹',
    },
    ports: [
      {
        id: 'mount',
        type: 'power',
        subtype: 'positive',
        description: '电机轴安装孔',
      },
    ],
    constraints: {
      compatibleMotorKv: { min: 800, max: 1200 },
      compatiblePropSize: ['10×4.5'],
    },
    educational: {
      keyPoints: [
        '逆时针旋转，与CW桨配套使用',
        '四轴无人机的X型布局中通常使用混合配置',
      ],
      commonFaults: [],
      safetyNotes: [
        'CW/CCW桨叶安装错误会导致飞行不稳或翻车',
      ],
    },
  },

  // ========== 电调（ESC）==========
  {
    id: 'esc-20a-oneshot',
    name: '电调 20A OneShot',
    type: 'esc',
    category: '动力系统',
    description: '20A无刷电调，支持OneShot信号，适合中小型四轴',
    icon: '🔌',
    electrical: {
      voltage: { min: 11.1, max: 16.8, nominal: 14.8 },
      current: { min: 0, max: 20, nominal: 15 },
      power: 300,
    },
    physical: {
      weight: 18,
      dimensions: '35×35×10mm',
      mountType: '热缩套管固定',
    },
    ports: [
      {
        id: 'battery-in-pos',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 16.8,
        maxCurrent: 20,
        description: '输入正极，接电池或PDB',
      },
      {
        id: 'battery-in-neg',
        type: 'power',
        subtype: 'negative',
        maxVoltage: 16.8,
        maxCurrent: 20,
        description: '输入负极',
      },
      {
        id: 'motor-out-pos',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 16.8,
        maxCurrent: 20,
        description: '电机输出正极（3线中的黄色）',
      },
      {
        id: 'motor-out-neg',
        type: 'power',
        subtype: 'negative',
        maxVoltage: 16.8,
        maxCurrent: 20,
        description: '电机输出负极（3线中的蓝色）',
      },
      {
        id: 'motor-out-throttle',
        type: 'signal',
        subtype: 'pwm',
        maxVoltage: 5,
        description: '信号输入，接飞控PWM输出',
      },
      {
        id: 'bec-5v',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 5,
        maxCurrent: 1,
        description: 'BEC 5V输出（可选使用）',
      },
    ],
    constraints: {
      minBatteryCells: 3,
      maxBatteryCells: 4,
    },
    educational: {
      keyPoints: [
        '电调负责控制电机转速',
        'OneShot125/42信号比传统PWM响应更快',
        'BEC提供5V供电，可给接收机或飞控供电',
      ],
      commonFaults: [
        '电调烧毁 - 电流过大或散热不良',
        '电调失去响应 - 信号线破损或短路',
      ],
      safetyNotes: [
        '电调工作时会发热，注意散热',
        '3根电机线任意两根交换可改变电机转向',
      ],
    },
  },

  // ========== 飞控系统 ==========
  {
    id: 'fc-stm32f4',
    name: '飞控板 STM32F4',
    type: 'fc',
    category: '飞控系统',
    description: '基于STM32F407的专业飞控板，集成IMU和气压计',
    icon: '💻',
    electrical: {
      voltage: { min: 4.5, max: 5.5, nominal: 5 },
      current: { min: 0.05, max: 0.15, nominal: 0.1 },
      power: 0.5,
    },
    physical: {
      weight: 45,
      dimensions: '36×36mm',
      mountType: '尼龙柱+减震垫',
    },
    ports: [
      {
        id: 'power-in-5v',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 5.5,
        maxCurrent: 0.15,
        description: '5V电源输入',
      },
      {
        id: 'power-in-gnd',
        type: 'power',
        subtype: 'negative',
        maxVoltage: 5.5,
        description: '电源地',
      },
      {
        id: 'pwm-m1',
        type: 'signal',
        subtype: 'pwm',
        maxVoltage: 3.3,
        description: '电机1输出（通常为M1）',
      },
      {
        id: 'pwm-m2',
        type: 'signal',
        subtype: 'pwm',
        maxVoltage: 3.3,
        description: '电机2输出',
      },
      {
        id: 'pwm-m3',
        type: 'signal',
        subtype: 'pwm',
        maxVoltage: 3.3,
        description: '电机3输出',
      },
      {
        id: 'pwm-m4',
        type: 'signal',
        subtype: 'pwm',
        maxVoltage: 3.3,
        description: '电机4输出',
      },
      {
        id: 'uart1-tx',
        type: 'data',
        subtype: 'uart',
        maxVoltage: 3.3,
        description: 'UART1发送',
      },
      {
        id: 'uart1-rx',
        type: 'data',
        subtype: 'uart',
        maxVoltage: 3.3,
        description: 'UART1接收',
      },
      {
        id: 'i2c-sda',
        type: 'data',
        subtype: 'i2c',
        maxVoltage: 3.3,
        description: 'I2C数据线（接GPS/磁罗盘）',
      },
      {
        id: 'i2c-scl',
        type: 'data',
        subtype: 'i2c',
        maxVoltage: 3.3,
        description: 'I2C时钟线',
      },
      {
        id: 'sbus',
        type: 'signal',
        subtype: 'sbus',
        maxVoltage: 3.3,
        description: 'SBUS遥控输入',
      },
    ],
    constraints: {},
    educational: {
      keyPoints: [
        '飞控是无人机的大脑，负责姿态计算和控制',
        '内置IMU测量角速度和加速度',
        'PID算法控制电机输出，保持稳定飞行',
      ],
      commonFaults: [
        '飞控不启动 - 电源问题或短路',
        '传感器漂移 - 需要重新校准',
      ],
      safetyNotes: [
        '飞控安装必须牢固，避免松动',
        '注意安装方向（箭头指向机头）',
        '使用减震垫减少震动干扰',
      ],
    },
  },

  // ========== 传感器 ==========
  {
    id: 'sensor-gps-m8n',
    name: 'GPS模块 M8N',
    type: 'gps',
    category: '飞控系统',
    description: 'u-blox M8N GPS+罗盘模块，支持北斗+GPS双星',
    icon: '📡',
    electrical: {
      voltage: { min: 3.2, max: 5.5, nominal: 5 },
      current: { min: 0.03, max: 0.08, nominal: 0.05 },
    },
    physical: {
      weight: 15,
      dimensions: '25×25mm',
      mountType: '双面胶或支架',
    },
    ports: [
      {
        id: 'power-5v',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 5.5,
        maxCurrent: 0.08,
        description: '5V电源输入',
      },
      {
        id: 'power-gnd',
        type: 'power',
        subtype: 'negative',
        description: '电源地',
      },
      {
        id: 'uart-tx',
        type: 'data',
        subtype: 'uart',
        maxVoltage: 3.3,
        description: 'GPS输出（接飞控UART接收）',
      },
      {
        id: 'uart-rx',
        type: 'data',
        subtype: 'uart',
        maxVoltage: 3.3,
        description: 'GPS输入（通常不接）',
      },
    ],
    constraints: {},
    educational: {
      keyPoints: [
        'GPS提供位置和速度信息',
        '双星定位精度更高、捕获更快',
        'GPS天线应朝上，避免遮挡',
      ],
      commonFaults: [
        '无信号 - 天线被遮挡或环境干扰',
        '定位漂移 - 多径效应或卫星数少',
      ],
      safetyNotes: [
        'GPS天线应远离高电流线路',
        '罗盘应远离磁场干扰源',
      ],
    },
  },

  // ========== 电池系统 ==========
  {
    id: 'battery-3s-4000mah',
    name: '电池 3S 4000mAh 25C',
    type: 'battery',
    category: '供电系统',
    description: '3S锂聚合物电池，容量4000mAh，持续放电25C',
    icon: '🔋',
    electrical: {
      voltage: { min: 10.5, max: 12.6, nominal: 11.1 },
      current: { min: 0, max: 100, nominal: 20 },
      capacity: 4000,
      dischargeRate: 25,
      power: 555,
    },
    physical: {
      weight: 320,
      dimensions: '135×42×25mm',
      mountType: '魔术贴固定',
    },
    ports: [
      {
        id: 'xt60-pos',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 12.6,
        maxCurrent: 100,
        description: 'XT60正极',
      },
      {
        id: 'xt60-neg',
        type: 'power',
        subtype: 'negative',
        maxVoltage: 12.6,
        maxCurrent: 100,
        description: 'XT60负极',
      },
      {
        id: 'balancer',
        type: 'data',
        subtype: 'data',
        description: '平衡充电头',
      },
    ],
    constraints: {},
    educational: {
      keyPoints: [
        '3S表示3节电池，标称11.1V',
        'mAh是容量，越大飞行时间越长',
        'C数是放电倍率，C×mAh=最大电流',
        '电压不得低于3.0V/节（安全下限）',
      ],
      commonFaults: [
        '电池鼓包 - 过充或高温导致，有危险！',
        '飞行时间骤降 - 电池老化或内部损坏',
        '电压下降快 - 放电倍率不足',
      ],
      safetyNotes: [
        'LiPo电池起火极危险！必须注意安全',
        '充电时必须有人看管',
        '避免过充过放，使用平衡充电',
        '电池鼓包立即停用',
      ],
    },
  },
  {
    id: 'battery-4s-5000mah',
    name: '电池 4S 5000mAh 30C',
    type: 'battery',
    category: '供电系统',
    description: '4S锂聚合物电池，容量5000mAh，持续放电30C',
    icon: '🔋',
    electrical: {
      voltage: { min: 14.0, max: 16.8, nominal: 14.8 },
      current: { min: 0, max: 150, nominal: 25 },
      capacity: 5000,
      dischargeRate: 30,
      power: 740,
    },
    physical: {
      weight: 480,
      dimensions: '155×50×30mm',
      mountType: '魔术贴固定',
    },
    ports: [
      {
        id: 'xt60-pos',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 16.8,
        maxCurrent: 150,
        description: 'XT60正极',
      },
      {
        id: 'xt60-neg',
        type: 'power',
        subtype: 'negative',
        maxVoltage: 16.8,
        maxCurrent: 150,
        description: 'XT60负极',
      },
      {
        id: 'balancer',
        type: 'data',
        subtype: 'data',
        description: '平衡充电头',
      },
    ],
    constraints: {},
    educational: {
      keyPoints: [
        '4S电池提供更高电压，推力更大',
        '电压高需要配套高KV电机或小桨',
        '注意电压范围：16.8V满电，14.8V标称，12.0V告急',
      ],
      commonFaults: [],
      safetyNotes: [
        '4S电压较高，操作时注意安全',
        '电压不得低于3.0V/节',
      ],
    },
  },

  // ========== 电源分配板 ==========
  {
    id: 'pdb-4out',
    name: '电源分配板 4输出',
    type: 'pd',
    category: '供电系统',
    description: '4路输出PDB，带LED指示灯',
    icon: '🔋',
    electrical: {
      voltage: { min: 11.1, max: 22.2, nominal: 14.8 },
      current: { min: 0, max: 60, nominal: 30 },
      power: 800,
    },
    physical: {
      weight: 20,
      dimensions: '50×50×2mm',
      mountType: '螺丝固定',
    },
    ports: [
      {
        id: 'input-pos',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 22.2,
        maxCurrent: 60,
        description: '输入正极（XT60）',
      },
      {
        id: 'input-neg',
        type: 'power',
        subtype: 'negative',
        maxVoltage: 22.2,
        maxCurrent: 60,
        description: '输入负极',
      },
      {
        id: 'out1-pos',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 22.2,
        maxCurrent: 15,
        description: '输出1正极（接电调1）',
      },
      {
        id: 'out2-pos',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 22.2,
        maxCurrent: 15,
        description: '输出2正极（接电调2）',
      },
      {
        id: 'out3-pos',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 22.2,
        maxCurrent: 15,
        description: '输出3正极（接电调3）',
      },
      {
        id: 'out4-pos',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 22.2,
        maxCurrent: 15,
        description: '输出4正极（接电调4）',
      },
      {
        id: '5v-out',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 5.2,
        maxCurrent: 3,
        description: '5V输出（给飞控供电）',
      },
    ],
    constraints: {},
    educational: {
      keyPoints: [
        'PDB将电池电源分配给各个电调',
        '可以简化布线，减少电源线数量',
        '有些PDB集成BEC提供5V输出',
      ],
      commonFaults: [
        '过热 - 电流超出额定值',
        '焊接点脱落 - 震动导致',
      ],
     安全Notes: [
        'PBD工作电流大，确保良好散热',
        '安装时注意散热良好',
      ],
    },
  },

  // ========== 接收机 ==========
  {
    id: 'receiver-sbus',
    name: '遥控接收机 SBUS',
    type: 'receiver',
    category: '通信系统',
    description: '2.4GHz接收机，支持SBUS协议输出',
    icon: '📶',
    electrical: {
      voltage: { min: 4.5, max: 5.5, nominal: 5 },
      current: { min: 0.02, max: 0.05, nominal: 0.03 },
    },
    physical: {
      weight: 8,
      dimensions: '25×20×6mm',
      mountType: '双面胶',
    },
    ports: [
      {
        id: 'power-5v',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 5.5,
        maxCurrent: 0.05,
        description: '5V电源',
      },
      {
        id: 'power-gnd',
        type: 'power',
        subtype: 'negative',
        description: '电源地',
      },
      {
        id: 'sbus-out',
        type: 'signal',
        subtype: 'sbus',
        maxVoltage: 3.3,
        description: 'SBUS信号输出',
      },
    ],
    constraints: {},
    educational: {
      keyPoints: [
        'SBUS是数字信号协议，可传输多通道',
        'SBUS只需要一根信号线',
        '2.4GHz频段，需要注意抗干扰',
      ],
      commonFaults: [
        '信号断续 - 电压不稳或干扰',
        '无法对频 - 发射机问题',
      ],
      safetyNotes: [
        '接收机天线应朝上且无遮挡',
        '避免与高电流线路靠得太近',
      ],
    },
  },

  // ========== 相机 ==========
  {
    id: 'camera-1080p-gimbal',
    name: '云台相机 1080P',
    type: 'camera',
    category: '载荷系统',
    description: '3轴增稳云台相机，1080P录制',
    icon: '📷',
    electrical: {
      voltage: { min: 11.1, max: 16.8, nominal: 14.8 },
      current: { min: 0.2, max: 1.2, nominal: 0.8 },
      power: 12,
    },
    physical: {
      weight: 180,
      dimensions: '120×80×80mm',
      mountType: '快拆支架',
    },
    ports: [
      {
        id: 'power-pos',
        type: 'power',
        subtype: 'positive',
        maxVoltage: 16.8,
        maxCurrent: 1.2,
        description: '电源输入',
      },
      {
        id: 'power-gnd',
        type: 'power',
        subtype: 'negative',
        description: '电源地',
      },
      {
        id: 'video-out',
        type: 'signal',
        subtype: 'data',
        description: '模拟视频输出（图传）',
      },
      {
        id: 'uart-tx',
        type: 'data',
        subtype: 'uart',
        maxVoltage: 3.3,
        description: '控制接口',
      },
    ],
    constraints: {},
    educational: {
      keyPoints: [
        '云台可以稳定相机，减少抖动',
        '3轴增稳覆盖俯仰、横滚、偏航',
        '云台需要与飞控同步启动',
      ],
      commonFaults: [
        '云台不启动 - 供电不足',
        '画面抖动 - 云台参数需调校',
      ],
      safetyNotes: [
        '云台较重，影响重心和配重',
        '飞行时避免云台撞击物体',
      ],
    },
  },
];

/**
 * 连接规则数据库
 */
export interface ConnectionRule {
  from: {
    type: string;
    portType: ComponentPort['type'];
    portSubtype: ComponentPort['subtype'];
  };
  to: {
    type: string;
    portType: ComponentPort['type'];
    portSubtype: ComponentPort['subtype'];
  };
  valid: boolean;
  reason?: string;
}

export const connectionRules: ConnectionRule[] = [
  // 电池到PDB
  {
    from: { type: 'battery', portType: 'power', portSubtype: 'positive' },
    to: { type: 'pd', portType: 'power', portSubtype: 'positive' },
    valid: true,
  },
  {
    from: { type: 'battery', portType: 'power', portSubtype: 'negative' },
    to: { type: 'pd', portType: 'power', portSubtype: 'negative' },
    valid: true,
  },
  // PDB到电调
  {
    from: { type: 'pd', portType: 'power', portSubtype: 'positive' },
    to: { type: 'esc', portType: 'power', portSubtype: 'positive' },
    valid: true,
  },
  {
    from: { type: 'pd', portType: 'power', portSubtype: 'negative' },
    to: { type: 'esc', portType: 'power', portSubtype: 'negative' },
    valid: true,
  },
  // 电感到电机
  {
    from: { type: 'esc', portType: 'power', portSubtype: 'positive' },
    to: { type: 'motor', portType: 'power', portSubtype: 'positive' },
    valid: true,
  },
  {
    from: { type: 'esc', portType: 'power', portSubtype: 'negative' },
    to: { type: 'motor', portType: 'power', portSubtype: 'negative' },
    valid: true,
  },
  // 飞控PWM到电调
  {
    from: { type: 'fc', portType: 'signal', portSubtype: 'pwm' },
    to: { type: 'esc', portType: 'signal', portSubtype: 'pwm' },
    valid: true,
  },
  // 飞控到GPS
  {
    from: { type: 'fc', portType: 'data', portSubtype: 'uart' },
    to: { type: 'gps', portType: 'data', portSubtype: 'uart' },
    valid: true,
  },
  {
    from: { type: 'fc', portType: 'power', portSubtype: 'positive' },
    to: { type: 'gps', portType: 'power', portSubtype: 'positive' },
    valid: true,
  },
  // 飞控到接收机
  {
    from: { type: 'fc', portType: 'signal', portSubtype: 'sbus' },
    to: { type: 'receiver', portType: 'signal', portSubtype: 'sbus' },
    valid: true,
  },
  // 飞控电源
  {
    from: { type: 'pd', portType: 'power', portSubtype: 'positive' },
    to: { type: 'fc', portType: 'power', portSubtype: 'positive' },
    valid: true,
  },
  {
    from: { type: 'pd', portType: 'power', portSubtype: 'negative' },
    to: { type: 'fc', portType: 'power', portSubtype: 'negative' },
    valid: true,
  },
  // 禁止的连接
  {
    from: { type: 'fc', portType: 'power', portSubtype: 'positive' },
    to: { type: 'battery', portType: 'power', portSubtype: 'positive' },
    valid: false,
    reason: '飞控5V不能直接接电池（会损坏）',
  },
  {
    from: { type: 'motor', portType: 'power', portSubtype: 'positive' },
    to: { type: 'fc', portType: 'power', portSubtype: 'positive' },
    valid: false,
    reason: '电机输出（高电压）不能接飞控',
  },
];
