import { useState, useCallback } from 'react';
import { Component, ComponentPort } from '../data/componentLibrary';

export interface FaultScenario {
  id: string;
  name: string;
  description: string;
  symptoms: string[];
  faultType: 'electrical' | 'sensor' | 'mechanical' | 'software';
  difficulty: 'easy' | 'medium' | 'hard';
  topology: {
    components: Array<{
      component: Component;
      position: { x: number; y: number };
    }>;
    connections: Array<{
      from: string;
      to: string;
      type: 'power' | 'signal' | 'data';
      status: 'normal' | 'faulty';
      fault?: {
        type: 'short' | 'open' | 'reverse' | 'overload';
        severity: 'warning' | 'error';
      };
    }>;
  };
  diagnosisSteps: Array<{
    step: string;
    expectedObservations: string;
    hints: string[];
  }>;
  solution: {
    faultComponent: string;
    fixDescription: string;
  };
  faultIndex: number; // 故障连接的索引
}

/**
 * 故障场景数据库
 */
export const faultScenarios: FaultScenario[] = [
  {
    id: 'fault-001',
    name: '电源正负极接反',
    description: '飞控5V输出直接连接到电池正极，导致飞控损坏',
    symptoms: [
      '飞控板电源指示灯不亮',
      '系统无法启动',
      '电池发热明显',
    ],
    faultType: 'electrical',
    difficulty: 'easy',
    faultIndex: 0,
    topology: {
      components: [],
      connections: [
        {
          from: 'fc-stm32f4-5v-out',
          to: 'battery-3s-4000mah-pos',
          type: 'power',
          status: 'faulty',
          fault: {
            type: 'reverse',
            severity: 'error',
          },
        },
        // 正确连接示例
        {
          from: 'battery-3s-4000mah-pos',
          to: 'pdb-4out-pos',
          type: 'power',
          status: 'normal',
        },
        {
          from: 'pdb-4out-5v',
          to: 'fc-stm32f4-5v-in',
          type: 'power',
          status: 'normal',
        },
      ],
    },
    diagnosisSteps: [
      {
        step: '测量飞控板5V输入端电压',
        expectedObservations: '电压为0V或异常高（接近电池电压）',
        hints: ['飞控板通常需要5V供电', '电压范围应在4.5-5.5V之间'],
      },
      {
        step: '检查电池连接和电压',
        expectedObservations: '电池电压正常（约11.4V）',
        hints: ['电池无故障', '问题在飞控连接处'],
      },
      {
        step: '检查飞控板连接线',
        expectedObservations: '发现飞控5V输出错误连接至电池正极',
        hints: ['这是严重的连接错误', '会导致飞控板烧毁'],
      },
    ],
    solution: {
      faultComponent: 'fc-stm32f4',
      fixDescription: '将飞控板的5V输入连接到PDB的5V输出，而非电池正极。更换已损坏的飞控板。',
    },
  },
  {
    id: 'fault-002',
    name: '电机信号线接错',
    description: '电机1信号线连接到飞控PWM2输出端',
    symptoms: [
      '起飞时翻滚',
      '飞行不稳定',
    ],
    faultType: 'electrical',
    difficulty: 'medium',
    faultIndex: 0,
    topology: {
      components: [],
      connections: [
        {
          from: 'fc-stm32f4-pwm2',
          to: 'esc-20a-m1',
          type: 'signal',
          status: 'faulty',
          fault: {
            type: 'reverse',
            severity: 'warning',
          },
        },
        {
          from: 'fc-stm32f4-pwm1',
          to: 'esc-20a-m2',
          type: 'signal',
          status: 'faulty',
          fault: {
            type: 'reverse',
            severity: 'warning',
          },
        },
      ],
    },
    diagnosisSteps: [
      {
        step: '检查飞行现象',
        expectedObservations: '起飞时向一侧翻滚',
        hints: ['通常是因为电机控制顺序错误', '检查电机编号是否对应'],
      },
      {
        step: '检查PWM信号连线',
        expectedObservations: '发现电机1信号线接到了PWM2',
        hints: ['PWM1对应电机1', 'PWM2对应电机2', '以此类推'],
      },
    ],
    solution: {
      faultComponent: 'fc-stm32f4',
      fixDescription: '将PWM输出编号与电机编号正确对应：PWM1->M1, PWM2->M2, PWM3->M3, PWM4->M4。',
    },
  },
  {
    id: 'fault-003',
    name: '螺旋桨方向错误',
    description: '电机1安装了CCW螺旋桨而非CW螺旋桨',
    symptoms: [
      '起飞后立即侧翻',
      '无法悬停',
    ],
    faultType: 'mechanical',
    difficulty: 'medium',
    faultIndex: 0,
    topology: {
      components: [],
      connections: [],
    },
    diagnosisSteps: [
      {
        step: '观察飞行现象',
        expectedObservations: '起飞时向一侧翻滚或旋转',
        hints: ['可能是桨叶方向错误', '也可能是电机方向错误'],
      },
      {
        step: '检查螺旋桨标记',
        expectedObservations: '电机1（通常为机头左后方）安装了逆时针桨',
        hints: ['CW桨：孔中心到桨叶尖端顺时针', 'CCW桨：逆时针', 'X型布局：M1/M4用CW，M2/M3用CCW'],
      },
    ],
    solution: {
      faultComponent: 'prop-1045-ccw',
      fixDescription: '将电机1的螺旋桨更换为CW（顺时针）螺旋桨。X型四轴布局中，对角电机使用同方向桨叶。',
    },
  },
  {
    id: 'fault-004',
    name: 'IMU传感器漂移',
    description: '飞控板内置的IMU传感器数据漂移，导致姿态不稳定',
    symptoms: [
      '飞行时机身缓慢漂移',
      '需要不断修正摇杆',
      '悬停不平稳',
    ],
    faultType: 'sensor',
    difficulty: 'hard',
    faultIndex: 0,
    topology: {
      components: [],
      connections: [],
    },
    diagnosisSteps: [
      {
        step: '分析飞行数据',
        expectedObservations: '陀螺仪/加速度计读数有偏差',
        hints: ['查看传感器数值', '与其他飞控板对比'],
      },
      {
        step: '检查飞控板温度',
        expectedObservations: '飞控板温度异常',
        hints: ['过热可能导致传感器漂移', '检查散热和安装'],
      },
      {
        step: '尝试重新校准',
        expectedObservations: '校准后问题依然存在',
        hints: ['需要更换飞控板或IMU芯片', '这是硬件故障'],
      },
    ],
    solution: {
      faultComponent: 'fc-stm32f4',
      fixDescription: 'IMU硬件故障，需要更换飞控板。更换后重新进行IMU校准和加速度计校准。',
    },
  },
];

export interface MeasurementPoint {
  id: string;
  name: string;
  position: { x: number; y: number };
  type: 'voltage' | 'current' | 'signal';
  normalRange: [number, number];
  faultValue?: number;
}

/**
 * 使用故障模拟系统
 */
export function useFaultDiagnosis() {
  const [currentScenario, setCurrentScenario] = useState<FaultScenario | null>(null);
  const [measurements, setMeasurements] = useState<Record<string, number>>({});
  const [diagnosisSteps, setDiagnosisSteps] = useState<string[]>([]);
  const [selectedFaultCause, setSelectedFaultCause] = useState<string>('');
  const [score, setScore] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);

  const loadScenario = useCallback((scenarioId: string) => {
    const scenario = faultScenarios.find(s => s.id === scenarioId);
    if (scenario) {
      setCurrentScenario(scenario);
      setMeasurements({});
      setDiagnosisSteps([]);
      setSelectedFaultCause('');
      setScore(0);
      setErrors([]);
    }
  }, []);

  const measurePoint = useCallback((pointId: string) => {
    if (!currentScenario) return null;

    const scenario = currentScenario;
    const measurement = measureFault(scenario, pointId);

    setMeasurements(prev => ({
      ...prev,
      [pointId]: measurement.value,
    }));

    return measurement;
  }, [currentScenario]);

  const addDiagnosisStep = useCallback((step: string) => {
    setDiagnosisSteps(prev => [...prev, step]);

    // 验证诊断步骤是否正确
    if (currentScenario) {
      const expectedSteps = currentScenario.diagnosisSteps.map(ds => ds.step);
      if (expectedSteps.includes(step)) {
        const currentIndex = expectedSteps.indexOf(step);
        if (currentIndex === diagnosisSteps.length) {
          setScore(prev => prev + 15);
        }
      }
    }
  }, [currentScenario, diagnosisSteps]);

  const submitDiagnosis = useCallback((): { correct: boolean; score: number; message: string } => {
    if (!currentScenario) {
      return { correct: false, score: 0, message: '未选择故障场景' };
    }

    const isCorrect = selectedFaultCause === currentScenario.solution.faultComponent;
    const stepScore = Math.round(score * 0.6) + (isCorrect ? 40 : 0);

    let message = '';
    if (isCorrect) {
      message = `诊断正确！故障原因是：${currentScenario.solution.fixDescription}`;
    } else {
      message = `诊断不完全正确。正确故障组件为：${currentScenario.solution.faultComponent}。${currentScenario.solution.fixDescription}`;
    }

    return {
      correct: isCorrect,
      score: stepScore,
      message,
    };
  }, [currentScenario, selectedFaultCause]);

  const resetDiagnosis = useCallback(() => {
    setCurrentScenario(null);
    setMeasurements({});
    setDiagnosisSteps([]);
    setSelectedFaultCause('');
    setScore(0);
    setErrors([]);
  }, []);

  return {
    currentScenario,
    scenarios: faultScenarios,
    measurements,
    diagnosisSteps,
    selectedFaultCause,
    score,
    errors,
    loadScenario,
    measurePoint,
    addDiagnosisStep,
    submitDiagnosis,
    resetDiagnosis,
    setSelectedFaultCause,
  };
}

/**
 * 测量故障场景中的测量点
 */
function measureFault(scenario: FaultScenario, pointId: string) {
  const { type, position } = parsePointId(pointId);

  // 根据故障场景返回测量值
  switch (scenario.id) {
    case 'fault-001': // 电源接反
      if (pointId.includes('fc-stm32f4-5v-in')) {
        return { value: 11.4, normal: false, message: '电压异常（约等于电池电压）' };
      }
      if (pointId.includes('battery-pos')) {
        return { value: 11.4, normal: true, message: '电池电压正常' };
      }
      break;

    case 'fault-002': // 信号线接错
      if (pointId.includes('pwm')) {
        return { value: 0, normal: false, message: 'PWM信号异常' };
      }
      break;

    case 'fault-003': // 桨叶方向错误
      if (pointId.includes('prop-cw-1')) {
        return { value: 1, normal: false, message: '桨叶方向错误' };
      }
      break;

    case 'fault-004': // IMU漂移
      if (pointId.includes('imu-gyro')) {
        return { value: 0.05, normal: false, message: '陀螺仪零漂异常' };
      }
      if (pointId.includes('imu-accel')) {
        return { value: 0.02, normal: false, message: '加速度计偏置异常' };
      }
      break;
  }

  return { value: 0, normal: true, message: '测量正常' };
}

/**
 * 解析测量点ID
 */
function parsePointId(pointId: string) {
  const parts = pointId.split('-');
  return {
    component: parts[0],
    type: parts[1] || undefined,
    position: parts[2] || undefined,
  };
}
