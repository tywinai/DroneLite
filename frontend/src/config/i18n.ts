import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// 翻译资源
const resources = {
  zh: {
    translation: {
      // 公共
      common: {
        appName: 'DroneLite',
        welcome: '欢迎',
        login: '登录',
        logout: '退出',
        logoutConfirm: '确定要退出登录吗？',
        confirm: '确认',
        cancel: '取消',
        save: '保存',
        delete: '删除',
        edit: '编辑',
        submit: '提交',
        close: '关闭',
        loading: '加载中...',
        error: '出错了',
      },

      // 导航
      nav: {
        home: '首页',
        structure: '结构认知',
        circuit: '电路连接',
        assembly: '无人机组装',
        diagnostics: '故障诊断',
        flight: '飞行仿真',
        learning: '学习中心',
        grades: '成绩管理',
        settings: '设置',
      },

      // 结构认知模块
      structure: {
        title: '无人机结构认知',
        description: '学习无人机的基本结构和各部件功能',
        explosionView: '爆炸视图',
        resetView: '重置视图',
        componentInfo: '部件信息',
        parameters: '参数',
      },

      // 电路连接模块
      circuit: {
        title: '电路连接',
        description: '学习无人机电路连接原理和方法',
        components: '组件库',
        canvas: '画布',
        checkConnections: '检查连线',
        showErrors: '显示错误',
        connect: '连接',
        disconnect: '断开',
      },

      // 组装模块
      assembly: {
        title: '无人机组装',
        description: '按步骤完成无人机的组装',
        steps: '步骤',
        currentStep: '当前步骤',
        nextStep: '下一步',
        prevStep: '上一步',
        score: '得分',
        completed: '已完成',
        instructions: '操作说明',
      },

      // 故障诊断模块
      diagnostics: {
        title: '故障诊断',
        description: '学习无人机故障诊断与排除',
        selectScenario: '选择故障场景',
        phenomenon: '故障现象',
        diagnosis: '诊断结果',
        solution: '解决方案',
        submitDiagnosis: '提交诊断',
        measure: '测量',
      },

      // 飞行仿真模块
      flight: {
        title: '飞行仿真',
        description: '体验无人机的飞行控制',
        arm: '解锁',
        disarm: '锁定',
        takeoff: '起飞',
        land: '降落',
        height: '高度',
        throttle: '油门',
        yaw: '偏航',
        pitch: '俯仰',
        roll: '滚转',
        speed: '速度',
        battery: '电池',
      },

      // 学习模块
      learning: {
        title: '学习中心',
        description: '查看学习进度和历史记录',
        progress: '学习进度',
        completed: '已完成',
        inProgress: '进行中',
        notStarted: '未开始',
        history: '学习历史',
        score: '成绩',
        time: '用时',
      },
    },
  },
  en: {
    translation: {
      common: {
        appName: 'DroneLite',
        welcome: 'Welcome',
        login: 'Login',
        logout: 'Logout',
        logoutConfirm: 'Are you sure to logout?',
        confirm: 'Confirm',
        cancel: 'Cancel',
        save: 'Save',
        delete: 'Delete',
        edit: 'Edit',
        submit: 'Submit',
        close: 'Close',
        loading: 'Loading...',
        error: 'Error occurred',
      },
      nav: {
        home: 'Home',
        structure: 'Structure',
        circuit: 'Circuit',
        assembly: 'Assembly',
        diagnostics: 'Diagnostics',
        flight: 'Flight',
        learning: 'Learning',
        grades: 'Grades',
        settings: 'Settings',
      },
      structure: {
        title: 'Drone Structure',
        description: 'Learn drone basic structure and component functions',
        explosionView: 'Explosion View',
        resetView: 'Reset View',
        componentInfo: 'Component Info',
        parameters: 'Parameters',
      },
      circuit: {
        title: 'Circuit Connection',
        description: 'Learn drone circuit connection principles and methods',
        components: 'Components',
        canvas: 'Canvas',
        checkConnections: 'Check Connections',
        showErrors: 'Show Errors',
        connect: 'Connect',
        disconnect: 'Disconnect',
      },
      assembly: {
        title: 'Drone Assembly',
        description: 'Complete drone assembly step by step',
        steps: 'Steps',
        currentStep: 'Current Step',
        nextStep: 'Next',
        prevStep: 'Previous',
        score: 'Score',
        completed: 'Completed',
        instructions: 'Instructions',
      },
      diagnostics: {
        title: 'Fault Diagnostics',
        description: 'Learn drone fault diagnosis and troubleshooting',
        selectScenario: 'Select Fault Scenario',
        phenomenon: 'Phenomenon',
        diagnosis: 'Diagnosis',
        solution: 'Solution',
        submitDiagnosis: 'Submit Diagnosis',
        measure: 'Measure',
      },
      flight: {
        title: 'Flight Simulation',
        description: 'Experience drone flight control',
        arm: 'Arm',
        disarm: 'Disarm',
        takeoff: 'Takeoff',
        land: 'Land',
        height: 'Height',
        throttle: 'Throttle',
        yaw: 'Yaw',
        pitch: 'Pitch',
        roll: 'Roll',
        speed: 'Speed',
        battery: 'Battery',
      },
      learning: {
        title: 'Learning Center',
        description: 'View learning progress and history',
        progress: 'Progress',
        completed: 'Completed',
        inProgress: 'In Progress',
        notStarted: 'Not Started',
        history: 'History',
        score: 'Score',
        time: 'Time Spent',
      },
    },
  },
};

// 初始化 i18next
i18n.use(initReactI18next).init({
  resources,
  lng: 'zh', // 默认语言
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
