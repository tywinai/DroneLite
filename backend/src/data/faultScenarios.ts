/**
 * Fault Scenarios Knowledge Base
 *
 * Comprehensive library of fault scenarios for diagnosis training,
 * including symptoms, diagnostic procedures, and correct solutions.
 */

import { FaultType } from '../types/drone';

// ============================================================================
// FAULT SCENARIOS
// ============================================================================

export const faultScenarios = [
  {
    id: 'fault-001',
    title: '起飞后立即侧翻',
    titleEn: 'Immediate Roll After Takeoff',
    description: '无人机刚起飞就失去平衡并向左侧翻滚，无法正常悬停。',
    descriptionEn: 'Drone loses balance and rolls to the left immediately after takeoff.',
    fault_type: FaultType.MOTOR,
    severity: 'high',
    difficulty: 3,
    estimated_time: 15,
    point_value: 20,
    initial_circuit_id: 'circuit-basic-quad',
    fault_configurations: [
      {
        component_id: 'motor-3',
        fault_type: FaultType.MOTOR,
        parameters: {
          rotation_error: 'reversed', // Motor rotation direction is wrong
          kv_mismatch: 0,
          power_loss: false,
        },
      },
    ],
    symptoms: [
      {
        description: '起飞后2秒内无人机向左翻转',
        observable_in: ['flight'],
      },
      {
        description: '飞行姿态数据异常：横滚角持续增加',
        observable_in: ['flight', 'diagnostics'],
      },
      {
        description: '地面检查时电机转向错误',
        observable_in: ['ground_check'],
      },
    ],
    diagnostic_steps: [
      {
        step_number: 1,
        instruction: '观察飞行视频，记录故障现象',
        measurement_point: null,
        expected_value: null,
      },
      {
        step_number: 2,
        instruction: '检查各电机转向（后顺前逆）',
        measurement_point: 'motor_rotation',
        expected_value: '后排电机顺时针，前排电机逆时针',
      },
      {
        step_number: 3,
        instruction: '测量电机转速差异',
        measurement_point: 'motor_rpm',
        expected_value: '四电机转速相近',
      },
      {
        step_number: 4,
        instruction: '检查电调信号线连接',
        measurement_point: 'esc_connection',
        expected_value: 'M1-M4与ESC正确对应',
      },
    ],
    correct_solution: {
      fault_location: 'motor-3 (后左电机)',
      cause: '电机旋转方向错误',
      causeEn: 'Motor rotation direction is incorrect',
      fix: '翻转电机线序或对调任意两根电机线',
      fixEn: 'Reverse motor wire sequence or swap any two motor wires',
    },
    common_mistakes: [
      { mistake: '误判电调故障', consequence: '浪费时间更换正常电调' },
      { mistake: '未检查电机转向', consequence: '无法定位根本原因' },
      { mistake: '未进行地面测试', consequence: '导致更多损坏' },
    ],
    learning_points: [
      '四旋翼电机方向必须严格遵循对称原则',
      '地面检查是飞行前的必要步骤',
      '电调信号线错接会导致转向错误',
    ],
  },

  {
    id: 'fault-002',
    title: '无人机无法解锁',
    titleEn: 'Unable to Arm',
    description: '按下解锁遥控器，但无人机无反应，电机未预自检。',
    descriptionEn: 'Drone does not respond to arming command, motors do not perform pre-check.',
    fault_type: FaultType.SENSOR,
    severity: 'medium',
    difficulty: 4,
    estimated_time: 20,
    point_value: 25,
    initial_circuit_id: 'circuit-basic-quad',
    fault_configurations: [
      {
        component_id: 'fc-f4-basic',
        fault_type: FaultType.SENSOR,
        parameters: {
          sensor_type: 'imu',
          fault_mode: 'gyro_bias',
          bias_offset: 15, // 15 degree bias
        },
      },
    ],
    symptoms: [
      {
        description: '遥控器解锁信号正常，但飞控锁定',
        observable_in: ['diagnostics'],
      },
      {
        description: '飞控LED显示传感器错误指示',
        observable_in: ['ground_check'],
      },
      {
        description: '姿态数据显示异常偏差',
        observable_in: ['diagnostics'],
      },
    ],
    diagnostic_steps: [
      {
        step_number: 1,
        instruction: '检查遥控器信号强度',
        measurement_point: 'rc_signal',
        expected_value: '信号强度 > 80%',
      },
      {
        step_number: 2,
        instruction: '检查GPS锁定状态',
        measurement_point: 'gps_fix',
        expected_value: 'GPS锁定，卫星数 > 6',
      },
      {
        step_number: 3,
        instruction: '校准IMU（惯性测量单元）',
        measurement_point: 'imu_calibration',
        expected_value: '校准成功，偏差 < 0.5°',
      },
      {
        step_number: 4,
        instruction: '查看飞控错误日志',
        measurement_point: 'fc_log',
        expected_value: '记录最近的传感器错误',
      },
    ],
    correct_solution: {
      fault_location: 'fc-f4-basic IMU传感器',
      cause: 'IMU陀螺仪存在过大偏差',
      causeEn: 'IMU gyro has excessive bias',
      fix: '进行IMU校准（6点校准）',
      fixEn: 'Perform IMU calibration (6-point calibration)',
    },
    common_mistakes: [
      { mistake: '忽略IMU校准，直接重启', consequence: '问题复现' },
      { mistake: '误判接收机故障', consequence: '更换正常接收机' },
      { mistake: '未查看错误日志', consequence: '不清楚具体传感器问题' },
    ],
    learning_points: [
      'IMU陀螺仪受温度和时间影响，需要定期校准',
      '飞控安全机制：传感器异常会阻止解锁',
      '地面检查应包含传感器状态检查',
    ],
  },

  {
    id: 'fault-003',
    title: '飞行中突然掉高',
    titleEn: 'Sudden Altitude Drop',
    description: '飞行过程中无人机突然下降，虽然油门未动，高度急剧降低。',
    descriptionEn: 'Drone suddenly descends during flight, altitude drops sharply despite no throttle change.',
    fault_type: FaultType.POWER,
    severity: 'critical',
    difficulty: 4,
    estimated_time: 18,
    point_value: 30,
    initial_circuit_id: 'circuit-basic-quad',
    fault_configurations: [
      {
        component_id: 'battery-3s-2200mah-25c',
        fault_type: FaultType.POWER,
        parameters: {
          voltage_drop_mode: 'sag',
          capacity_depleted: true,
          c_rating_low: false,
        },
      },
    ],
    symptoms: [
      {
        description: '油门保持不变时高度快速下降',
        observable_in: ['flight'],
      },
      {
        description: '电池电压瞬间跌落',
        observable_in: ['flight', 'diagnostics'],
      },
      {
        description: '飞行器发出低电量报警',
        observable_in: ['flight'],
      },
    ],
    diagnostic_steps: [
      {
        step_number: 1,
        instruction: '查看飞行日志中的电压曲线',
        measurement_point: 'voltage_curve',
        expected_value: '平稳或缓慢衰减',
      },
      {
        step_number: 2,
        instruction: '检查电池健康状态',
        measurement_point: 'battery_health',
        expected_value: '电池内阻 < 20mΩ，容量保持率 > 80%',
      },
      {
        step_number: 3,
        instruction: '测量负载时电压下降',
        measurement_point: 'voltage_under_load',
        expected_value: '电压降 < 1V',
      },
      {
        step_number: 4,
        instruction: '检查电池连接牢固度',
        measurement_point: 'battery_connection',
        expected_value: '插头无火花，接触良好',
      },
    ],
    correct_solution: {
      fault_location: 'battery-3s-2200mah-25c',
      cause: '电池老化，容量衰减',
      causeEn: 'Battery aging, capacity degradation',
      fix: '更换为新电池',
      fixEn: 'Replace with new battery',
    },
    common_mistakes: [
      { mistake: '误判为PID参数问题', consequence: '调整无效果' },
      { mistake: '仅更换电调未更换电池', consequence: '问题依旧' },
      { mistake: '未检查电池循环次数', consequence: '再次遇到同样问题' },
    ],
    learning_points: [
      '电池寿命受充放电次数和存放条件影响',
      '电压下陷会影响电机输出功率',
      '应定期检查电池健康状态',
    ],
  },

  {
    id: 'fault-004',
    title: 'GPS信号丢失',
    titleEn: 'GPS Signal Lost',
    description: '飞行中GPS信号突然消失，由定高模式退化为手动模式。',
    descriptionEn: 'GPS signal suddenly lost during flight, altitude hold reverts to manual mode.',
    fault_type: FaultType.SENSOR,
    severity: 'medium',
    difficulty: 3,
    estimated_time: 12,
    point_value: 15,
    initial_circuit_id: 'circuit-basic-quad',
    fault_configurations: [
      {
        component_id: 'gps-basic',
        fault_type: FaultType.SENSOR,
        parameters: {
          connection_fault: true,
          antenna_fault: false,
          firmware_corrupt: false,
        },
      },
    ],
    symptoms: [
      {
        description: 'GPS卫星数从8颗降至0颗',
        observable_in: ['flight', 'diagnostics'],
      },
      {
        description: 'GPS锁定状态由3D变为None',
        observable_in: ['diagnostics'],
      },
      {
        description: '飞行器自动切换姿态模式',
        observable_in: ['flight'],
      },
    ],
    diagnostic_steps: [
      {
        step_number: 1,
        instruction: '检查GPS模块电源供电',
        measurement_point: 'gps_voltage',
        expected_value: '4.5V - 5.5V',
      },
      {
        step_number: 2,
        instruction: '测试GPS接口（UART线）',
        measurement_point: 'uart_connection',
        expected_value: 'TX/RX通信正常',
      },
      {
        step_number: 3,
        instruction: '检查GPS天线连接和位置',
        measurement_point: 'gps_antenna',
        expected_value: '天线完好，安装位置无遮挡',
      },
      {
        step_number: 4,
        instruction: '查看GPS模块指示灯状态',
        measurement_point: 'gps_led',
        expected_value: '常亮或闪烁（信号锁定）',
      },
    ],
    correct_solution: {
      fault_location: 'GPS模块连接线',
      cause: 'GPS信号线断路或接触不良',
      causeEn: 'GPS signal line open circuit or poor contact',
      fix: '检查并重新插拔GPS信号线（TX/RX）',
      fixEn: 'Check and re-plug GPS signal wires (TX/RX)',
    },
    common_mistakes: [
      { mistake: '误判为GPS模块损坏', consequence: '更换正常模块' },
      { mistake: '未检查信号线', consequence: '根本问题未解决' },
      { mistake: '忽视天线遮挡问题', consequence: '信号丢失持续发生' },
    ],
    learning_points: [
      'GPS模块需要稳定的电源和正确的通信',
      'GPS天线应远离大电流干扰源',
      'UART通信线必须连接正确（TX-RX交叉）',
    ],
  },

  {
    id: 'fault-005',
    title: '电机异响停转',
    titleEn: 'Motor Noise and Stalling',
    description: '某个电机发出异常噪音并最终停止转动，飞行器失控。',
    descriptionEn: 'One motor makes unusual noise and eventually stops, drone loses control.',
    fault_type: FaultType.CONNECTION,
    sever ity: 'critical',
    difficulty: 3,
    estimated_time: 15,
    point_value: 20,
    initial_circuit_id: 'circuit-basic-quad',
    fault_configurations: [
      {
        component_id: 'motor-3',
        fault_type: FaultType.CONNECTION,
        parameters: {
          connection_type: 'esc_to_motor',
          fault_mode: 'three_phase_break',
          phase_broken: 2, // Phase B broken
        },
      },
    ],
    symptoms: [
      {
        description: 'M3电机发出"滋滋"声并停转',
        observable_in: ['ground_check', 'flight'],
      },
      {
        description: '电调指示灯异常（闪烁红色）',
        observable_in: ['diagnostics'],
      },
      {
        description: '飞行器向M3方向倾斜',
        observable_in: ['flight'],
      },
    ],
    diagnostic_steps: [
      {
        step_number: 1,
        instruction: '检查电机3的三根电机线',
        measurement_point: 'motor_wires',
        expected_value: '三根线连接牢固，无烧痕',
      },
      {
        step_number: 2,
        instruction: '测量电机3的电阻',
        measurement_point: 'motor_resistance',
        expected_value: '三相电阻平衡 (约0.1-0.2Ω)',
      },
      {
        step_number: 3,
        instruction: '单独测试电机3与电调',
        measurement_point: 'motor_esc_test',
        expected_value: '电机正常转动',
      },
      {
        step_number: 4,
        instruction: '检查电机轴承状态',
        measurement_point: 'motor_bearing',
        expected_value: '轴承转动顺滑，无异响',
      },
    ],
    correct_solution: {
      fault_location: 'motor-3 to esc-3 电机线',
      cause: '电机3的B相电机线断路',
      causeEn: 'Phase B wire of motor 3 is broken',
      fix: '重新连接或更换电机线，确保三相连接正确',
      fixEn: 'Reconnect or replace motor wire, ensure 3-phase connection is correct',
    },
    common_mistakes: [
      { mistake: '更换整个电机', consequence: '浪费，实际是线的问题' },
      { mistake: '仅检查电调', consequence: '未发现电机线问题' },
      { mistake: '未测量电阻', consequence: '难以确定哪相断开' },
    ],
    learning_points: [
      '无刷电机三相平衡对扭矩输出至关重要',
      '电机线松动或折断会导致单相失效',
      '应使用压接端子而非裸线缠绕',
    ],
  },

  {
    id: 'fault-006',
    title: '偏航失控旋转',
    titleEn: 'Uncontrolled Yaw Spin',
    description: '无人机开始持续自转，即使偏航回中也无法停止。',
    descriptionEn: 'Drone starts spinning continuously, even with yaw stick centered.',
    fault_type: FaultType.MOTOR,
    severity: 'high',
    difficulty: 4,
    estimated_time: 20,
    point_value: 25,
    initial_circuit_id: 'circuit-basic-quad',
    fault_configurations: [
      {
        component_id: 'motor-4',
        fault_type: FaultType.MOTOR,
        parameters: {
          thrust_mismatch: true,
          thrust_percent: 0.7, // 70% thrust
        },
      },
    ],
    symptoms: [
      {
        description: '无人机开始缓慢或快速自转',
        observable_in: ['flight'],
      },
      {
        description: '偏航角持续增加',
        observable_in: ['flight', 'diagnostics'],
      },
      {
        description: '一侧电机输出明显偏低',
        observable_in: ['diagnostics'],
      },
    ],
    diagnostic_steps: [
      {
        step_number: 1,
        instruction: '检查四个电机转速差异',
        measurement_point: 'motor_rpm_diff',
        expected_value: '四电机转速差异 < 100rpm',
      },
      {
        step_number: 2,
        instruction: '测量M4电机推力输出',
        measurement_point: 'motor_4_thrust',
        expected_value: '与其他电机相近',
      },
      {
        step_number: 3,
        instruction: '检查M4电机与桨叶匹配',
        measurement_point: 'motor_prop_match',
        expected_value: 'KV值与桨叶尺寸匹配',
      },
      {
        step_number: 4,
        instruction: '检查电调4输出',
        measurement_point: 'esc_4_output',
        expected_value: '电调4的PWM输出正常',
      },
    ],
    correct_solution: {
      fault_location: 'motor-3 (后左电机)',
      cause: '后左电机桨叶破损或螺栓松动',
      causeEn: 'Rear-left motor prop damaged or screw loose',
      fix: '更换或紧固桨叶，确保扭矩传递',
      fixEn: 'Replace or tighten prop, ensure torque transmission',
    },
    common_mistakes: [
      { mistake: '误判陀螺仪故障', consequence: '更换正常陀螺仪' },
      { mistake: '调整偏航PID参数', consequence: '无法解决根本问题' },
      { mistake: '未检查实物桨叶', consequence: '忽视物理损坏' },
    ],
    learning_points: [
      '偏航控制基于两侧电机推力差',
      '桨叶损伤会导致单侧推力不足',
      '飞行前应检查桨叶完整性',
    ],
  },

  {
    id: 'fault-007',
    title: '无人机剧烈摇摆',
    titleEn: 'Violent Oscillation',
    description: '悬停时无人机出现剧烈左右或上下晃动，无法稳定。',
    descriptionEn: 'Drone oscillates violently during hover, cannot stabilize.',
    fault_type: FaultType.SENSOR,
    severity: 'high',
    difficulty: 5,
    estimated_time: 18,
    point_value: 30,
    initial_circuit_id: 'circuit-basic-quad',
    fault_configurations: [
      {
        component_id: 'fc-f4-basic',
        fault_type: FaultType.SENSOR,
        parameters: {
          sensor_type: 'imu',
          fault_mode: 'vibration_isolation_failed',
          vibration_level: 'high',
        },
      },
    ],
    symptoms: [
      {
        description: '悬停时无人机低频左右摆动',
        observable_in: ['flight'],
      },
      {
        description: '姿态数据波动明显',
        observable_in: ['diagnostics'],
      },
      {
        description: '高频振动传递到飞控',
        observable_in: ['flight', 'diagnostics'],
      },
    ],
    diagnostic_steps: [
      {
        step_number: 1,
        instruction: '检查飞控减震垫安装',
        measurement_point: 'fc_damper',
        expected_value: '飞控使用4个减震胶柱或减震球',
      },
      {
        step_number: 2,
        instruction: '检查电机轴承和平衡性',
        measurement_point: 'motor_balance',
        expected_value: '电机轴承顺滑，动平衡',
      },
      {
        step_number: 3,
        instruction: '查看IMU振动水平',
        measurement_point: 'imu_vibration',
        expected_value: '振动加速度 < 0.5g',
      },
      {
        step_number: 4,
        instruction: '检查桨叶平衡',
        measurement_point: 'prop_balance',
        expected_value: '桨叶两端重量平衡',
      },
    ],
    correct_solution: {
      fault_location: 'fc-f4-basic 减震系统',
      cause: '飞控减震垫失效，振动传递到飞控',
      causeEn: 'Flight controller damper failed, vibration transmitted to FC',
      fix: '更换或重新安装减震垫，确保飞控与机架隔离',
      fixEn: 'Replace or reinstall damper pads, ensure FC isolated from frame',
    },
    common_mistakes: [
      { mistake: '仅调整PID参数', consequence: '振动依旧难以消除' },
      { mistake: '未检查减震垫', consequence: '根本原因未解决' },
      { mistake: '使用硬质连接', consequence: '振动问题恶化' },
    ],
    learning_points: [
      '飞控需要良好的减震以保证IMU稳定性',
      '电机、桨叶不平衡会导致振动',
      '减震垫老化会失去弹性，需要定期更换',
    ],
  },

  {
    id: 'fault-008',
    title: '遥控信号丢失',
    titleEn: 'RC Signal Lost',
    description: '飞行中遥控器与无人机失去连接，进入失控保护状态。',
    descriptionEn: 'Remote control signal lost during flight, entering failsafe mode.',
    fault_type: FaultType.SENSOR,
    severity: 'medium',
    difficulty: 2,
    estimated_time: 10,
    point_value: 15,
    initial_circuit_id: 'circuit-basic-quad',
    fault_configurations: [
      {
        component_id: 'receiver-sbus',
        fault_type: FaultType.SENSOR,
        parameters: {
          signal_loss: true,
          antenna_fault: false,
          power_issue: false,
        },
      },
    ],
    symptoms: [
      {
        description: '遥控器信号强度降至0',
        observable_in: ['diagnostics'],
      },
      {
        description: '接收机LED熄灭',
        observable_in: ['ground_check'],
      },
      {
        description: '无人机进入失控保护（RTH）',
        observable_in: ['flight'],
      },
    ],
    diagnostic_steps: [
      {
        step_number: 1,
        instruction: '检查遥控器电池和设置',
        measurement_point: 'transmitter',
        expected_value: '遥控器正常，模式正确',
      },
      {
        step_number: 2,
        instruction: '检查接收机供电',
        measurement_point: 'receiver_voltage',
        expected_value: '4.5V - 6.0V (来自飞控或外部BEC)',
      },
      {
        step_number: 3,
        instruction: '测试接收机天线',
        measurement_point: 'receiver_antenna',
        expected_value: '天线完好，位置无遮挡',
      },
      {
        step_number: 4,
        instruction: '重新绑定遥控器与接收机',
        measurement_point: 'binding',
        expected_value: '绑定成功，信号恢复',
      },
    ],
    correct_solution: {
      fault_location: 'receiver-sbus',
      cause: '接收机与遥控器断开绑定',
      causeEn: 'Receiver unbound from transmitter',
      fix: '重新执行接收机绑定程序',
      fixEn: 'Re-perform receiver binding procedure',
    },
    common_mistakes: [
      { mistake: '误判电调故障', consequence: '更换正常电调' },
      { mistake: '未检查绑定状态', consequence: '问题快速复现' },
      { mistake: '更换频率段（不必要）', consequence: '浪费时间' },
    ],
    learning_points: [
      '遥控器与接收机需要绑定（对码）',
      '接收机需稳定供电才能正常工作',
      '失控保护模式是安全机制，需预先设置',
    ],
  },
];

// ============================================================================
// FAULT DIAGNOSIS HELPERS
// ============================================================================

/**
 * Get fault scenario by ID
 */
export function getFaultScenario(id: string) {
  return faultScenarios.find((s) => s.id === id);
}

/**
 * Get fault scenarios by type
 */
export function getFaultScenariosByType(type: FaultType) {
  return faultScenarios.filter((s) => s.fault_type === type);
}

/**
 * Get fault scenarios by difficulty
 */
export function getFaultScenariosByDifficulty(difficulty: number) {
  return faultScenarios.filter((s) => s.difficulty === difficulty);
}

/**
 * Evaluate student diagnosis
 */
export interface DiagnosisEvaluation {
  scenarioId: string;
  studentDiagnosis: {
    suspectedLocation: string;
    faultType: FaultType;
    reasoning: string;
  };
  proposedFix: string;
}

export function evaluateDiagnosis(evaluation: DiagnosisEvaluation) {
  const scenario = getFaultScenario(evaluation.scenarioId);
  if (!scenario) {
    return {
      score: 0,
      feedback: '故障场景未找到',
    };
  }

  const correctLocations = [
    scenario.correct_solution.fault_location,
  ];

  let locationScore = 0;
  let typeScore = 0;
  let fixScore = 0;

  // 评分：定位 (50%)
  if (correctLocations.includes(evaluation.studentDiagnosis.suspectedLocation)) {
    locationScore = scenario.point_value * 0.5;
  }

  // 评分：故障类型 (20%)
  if (evaluation.studentDiagnosis.faultType === scenario.fault_type) {
    typeScore = scenario.point_value * 0.2;
  }

  // 评分：维修方案 (30%)
  if (evaluation.proposedFix.includes('校准') && scenario.correct_solution.fix.includes('校准')) {
    fixScore = scenario.point_value * 0.3;
  } else if (evaluation.proposedFix.includes('更换') && scenario.correct_solution.fix.includes('更换')) {
    fixScore = scenario.point_value * 0.3;
  } else if (evaluation.proposedFix.includes('连接') && scenario.correct_solution.fix.includes('连接')) {
    fixScore = scenario.point_value * 0.3;
  }

  const totalScore = Math.round(locationScore + typeScore + fixScore);
  const maxScore = scenario.point_value;

  // 生成反馈
  let feedback = '';
  if (totalScore === maxScore) {
    feedback = '完美！完全正确。';
  } else if (totalScore >= maxScore * 0.8) {
    feedback = '很好！诊断思路清晰，有小的遗漏。';
  } else if (totalScore >= maxScore * 0.6) {
    feedback = '基本正确，但推理过程可以更详细。';
  } else if (totalScore >= maxScore * 0.4) {
    feedback = '部分正确，建议加强理论学习和实践。';
  } else {
    feedback = '诊断不正确，建议复习相关知识。';
  }

  if (locationScore === 0) {
    feedback += ' 故障位置不准确。';
  }
  if (typeScore === 0) {
    feedback += ' 故障类型判断有误。';
  }
  if (fixScore === 0) {
    feedback += ' 维修方案不正确。';
  }

  // 学习点提示
  feedback += '\n\n学习要点：\n' + scenario.learning_points.join('\n');

  return {
    score: totalScore,
    maxScore,
    feedback,
    correctSolution: scenario.correct_solution,
    commonMistakes: scenario.common_mistakes,
  };
}

// ============================================================================
// EXPORTS
// ============================================================================

export default faultScenarios;
