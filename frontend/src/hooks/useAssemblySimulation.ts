import { useState, useCallback } from 'react';

interface AssemblyStep {
  id: string;
  title: string;
  description: string;
  instructions: string[];
  requiredActions: {
    component: string;
    action: string;
    position?: [number, number, number];
    rotation?: [number, number, number];
  }[];
  successCriteria: {
    type: 'component-placed' | 'all-connected' | 'completed-check';
    params?: any;
  }[];
}

export const assemblySteps: AssemblyStep[] = [
  {
    id: 'step-1',
    title: '机架选择与安装',
    description: '选择并组装机架',
    instructions: [
      '从组件库选择 450mm X型碳纤维机架',
      '将机架放置在工作区中心',
      '检查机架是否水平放置',
    ],
    requiredActions: [
      { component: 'frame', action: 'place' },
    ],
    successCriteria: [
      { type: 'component-placed', params: { component: 'frame' } },
    ],
  },
  {
    id: 'step-2',
    title: '动力系统安装',
    description: '安装电机到机臂上',
    instructions: [
      '选择4台 2212 950KV无刷电机',
      '将电机依次安装到四个机臂的电机座',
      '确保电机安装牢固，无晃动',
      '检查电机旋转方向',
    ],
    requiredActions: [
      { component: 'motor-1', action: 'place', position: [0.2, 0.04, 0.2] },
      { component: 'motor-2', action: 'place', position: [-0.2, 0.04, 0.2] },
      { component: 'motor-3', action: 'place', position: [0.2, 0.04, -0.2] },
      { component: 'motor-4', action: 'place', position: [-0.2, 0.04, -0.2] },
    ],
    successCriteria: [
      { type: 'component-placed', params: { component: 'motor' } },
    ],
  },
  {
    id: 'step-3',
    title: '螺旋桨安装',
    description: '安装螺旋桨，注意旋向',
    instructions: [
      '选择10x4.5螺旋桨',
      '电机1和3安装CW（顺时针）螺旋桨',
      '电机2和4安装CCW（逆时针）螺旋桨',
      '确保桨叶安装牢固',
    ],
    requiredActions: [
      { component: 'prop-cw-1', action: 'place', position: [0.2, 0.09, 0.2] },
      { component: 'prop-ccw-1', action: 'place', position: [-0.2, 0.09, 0.2] },
      { component: 'prop-ccw-2', action: 'place', position: [0.2, 0.09, -0.2] },
      { component: 'prop-cw-2', action: 'place', position: [-0.2, 0.09, -0.2] },
    ],
    successCriteria: [
      { type: 'component-placed', params: { component: 'propeller' } },
    ],
  },
  {
    id: 'step-4',
    title: '飞控安装',
    description: '安装飞控板及减震',
    instructions: [
      '选择STM32F4飞控板',
      '使用4个尼龙柱将飞控安装在机身中心',
      '添加减震垫圈',
      '确保飞控箭头朝向机头方向',
    ],
    requiredActions: [
      { component: 'fc', action: 'place', position: [0, 0.01, 0] },
    ],
    successCriteria: [
      { type: 'component-placed', params: { component: 'fc' } },
    ],
  },
  {
    id: 'step-5',
    title: '电池安装',
    description: '安装电池并进行供电测试',
    instructions: [
      '选择3S 4000mAh电池',
      '使用魔术贴将电池固定在机身底部',
      '连接电池到电源分配板',
      '进行通电测试',
    ],
    requiredActions: [
      { component: 'battery', action: 'place', position: [0, -0.02, 0] },
    ],
    successCriteria: [
      { type: 'component-placed', params: { component: 'battery' } },
    ],
  },
  {
    id: 'step-6',
    title: '相机安装',
    description: '安装云台相机',
    instructions: [
      '安装3轴云台',
      '连接相机到云台',
      '调整相机角度',
      '测试相机功能',
    ],
    requiredActions: [
      { component: 'camera', action: 'place', position: [0, -0.04, 0.08] },
    ],
    successCriteria: [
      { type: 'component-placed', params: { component: 'camera' } },
    ],
  },
  {
    id: 'step-7',
    title: '最终检查',
    description: '完成组装并进行全面检查',
    instructions: [
      '检查所有螺丝是否拧紧',
      '检查线缆是否整理好',
      '检查螺旋桨是否安装牢固',
      '检查重心是否在中心',
      '准备进行试飞测试',
    ],
    requiredActions: [],
    successCriteria: [
      { type: 'all-connected' },
      { type: 'completed-check' },
    ],
  },
];

export function useAssemblySimulation() {
  const [currentStep, setCurrentStep] = useState(0);
  const [assemblyState, setAssemblyState] = useState<Record<string, boolean>>({});
  const [score, setScore] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);

  const step = assemblySteps[currentStep];

  const nextStep = useCallback(() => {
    if (currentStep < assemblySteps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  }, [currentStep]);

  const prevStep = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  }, [currentStep]);

  const placeComponent = useCallback((componentId: string, position: [number, number, number]) => {
    // 验证组件是否可以在当前位置放置
    const step = assemblySteps[currentStep];
    const requiredAction = step.requiredActions.find(
      action => action.component === componentId || action.component.startsWith(componentId.split('-')[0])
    );

    if (!requiredAction) {
      setErrors(prev => [...prev, `当前步骤不需要安装此组件：${componentId}`]);
      return false;
    }

    // 验证位置是否正确
    if (requiredAction.position) {
      const tolerance = 0.02;
      const isCorrectPosition = requiredAction.position.every(
        (expected, i) => Math.abs(position[i] - expected) < tolerance
      );

      if (!isCorrectPosition) {
        setErrors(prev => [...prev, `组件${componentId}位置不正确`]);
        return false;
      }
    }

    // 更新组装状态
    setAssemblyState(prev => ({
      ...prev,
      [componentId]: true,
    }));

    // 清除错误
    setErrors(prev => prev.filter(e => !e.includes(componentId)));

    // 更新分数
    setScore(prev => prev + Math.ceil(step.maxScore / step.requiredActions.length));

    return true;
  }, [currentStep]);

  const completeStep = useCallback(() => {
    const step = assemblySteps[currentStep];

    // 验证所有必需操作是否完成
    const allCompleted = step.requiredActions.every(action => {
      if (action.component) {
        return assemblyState[action.component] ||
          Object.keys(assemblyState).some(key => key.includes(action.component.split('-')[0]));
      }
      return true;
    });

    if (allCompleted) {
      setScore(prev => prev + 10); // 步骤完成奖励
      const newErrors = errors.filter(e => !e.includes('位置不正确'));
      setErrors(newErrors);

      if (newErrors.length === 0) {
        setScore(100);
        return true;
      }
    }

    return false;
  }, [currentStep, assemblyState, errors]);

  const resetAssembly = useCallback(() => {
    setCurrentStep(0);
    setAssemblyState({});
    setScore(0);
    setErrors([]);
  }, []);

  return {
    currentStep,
    step,
    totalSteps: assemblySteps.length,
    assemblyState,
    score,
    errors,
    nextStep,
    prevStep,
    placeComponent,
    completeStep,
    resetAssembly,
    canProgress: step ? step.requiredActions.filter(action => assemblyState[action.component]).length >= step.requiredActions.length : false,
  };
}
