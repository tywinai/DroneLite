/**
 * Drone Component Library - Knowledge Base
 *
 * Complete catalog of drone components with technical specifications,
 * compatibility rules, and educational annotations for the teaching system.
 */

import { ComponentCategory, PortType, DroneComponent, DroneFrame } from '../types/drone';

// ============================================================================
// COMPONENT LIBRARY
// ============================================================================

/**
 * Motor Components - 动力系统：电机
 *
 * Technical Notes:
 * - KV值: RPM per volt under no load, affects speed vs torque tradeoff
 * - Higher KV = faster but less torque, suitable for smaller props
 * - Lower KV = slower but more torque, suitable for larger props
 * - 3S (11.1V) with 900-1000KV is standard for 250-450mm quadcopters
 */
export const motorComponents: DroneComponent[] = [
  {
    id: 'motor-2212-kv980',
    name: '2212 电机',
    name_en: '2212 KV980 Motor',
    category: ComponentCategory.MOTOR,
    description: '教学型通用电机，适合250-450mm轴距四旋翼。性价比高，易于调试。',
    specifications: {
      weight: 45,
      dimensions: { length: 27, width: 27, height: 20 },
      electrical: {
        voltage_min: 9,
        voltage_max: 15,
        voltage_nominal: 11.1, // 3S LiPo
        current_max: 15,
        current_nominal: 8,
      },
      mechanical: {
        kv: 980,
        max_thrust: 850, // grams at 3S with 1045 prop
        max_rpm: 10900,
        shaft_diameter: 3,
        mounting_holes: [12, 16, 19], // M2.5 or M3 screws
      },
    },
    ports: [
      {
        id: 'power',
        label: 'Power',
        type: PortType.POWER_POSITIVE,
        is_input: true,
        is_output: false,
        constraints: { voltage_range: [9, 15] },
      },
      {
        id: 'ground',
        label: 'Ground',
        type: PortType.POWER_NEGATIVE,
        is_input: true,
        is_output: false,
      },
    ],
    compatible_with: [ComponentCategory.ESC, ComponentCategory.PROPELLER],
    '3d_model': '/models/motors/2212.glb',
    icon: 'motor_2212',
    teaching_level: 'beginner',
    price: 45,
    tutorial_video: 'https://example.com/video/motor-2212',
  },

  {
    id: 'motor-2216-kv800',
    name: '2216 电机',
    name_en: '2216 KV800 Motor',
    category: ComponentCategory.MOTOR,
    description: '大扭矩电机，适合350-500mm轴距。搭配1045-1147桨叶，续航更长。',
    specifications: {
      weight: 58,
      dimensions: { length: 34, width: 34, height: 24 },
      electrical: {
        voltage_min: 9,
        voltage_max: 18,
        voltage_nominal: 14.8, // 4S LiPo
        current_max: 20,
        current_nominal: 12,
      },
      mechanical: {
        kv: 800,
        max_thrust: 1100,
        max_rpm: 11840,
        shaft_diameter: 3.17,
        mounting_holes: [16, 19, 25],
      },
    },
    ports: [
      { id: 'power', label: 'Power', type: PortType.POWER_POSITIVE, is_input: true },
      { id: 'ground', label: 'Ground', type: PortType.POWER_NEGATIVE, is_input: true },
    ],
    compatible_with: [ComponentCategory.ESC, ComponentCategory.PROPELLER],
    '3d_model': '/models/motors/2216.glb',
    icon: 'motor_2216',
    teaching_level: 'intermediate',
    price: 68,
  },

  {
    id: 'motor-4006-kv400',
    name: '4006 电机',
    name_en: '4006 KV400 Motor',
    category: ComponentCategory.MOTOR,
    description: '专业级大载重电机，适合5080mm以上轴距。最大推力可达2.8kg。',
    specifications: {
      weight: 180,
      dimensions: { length: 49, width: 49, height: 39 },
      electrical: {
        voltage_min: 14,
        voltage_max: 30,
        voltage_nominal: 22.2, // 6S LiPo
        current_max: 40,
        current_nominal: 25,
      },
      mechanical: {
        kv: 400,
        max_thrust: 2800,
        max_rpm: 8880,
        shaft_diameter: 5,
        mounting_holes: [19, 25, 30],
      },
    },
    ports: [
      { id: 'power', label: 'Power', type: PortType.POWER_POSITIVE, is_input: true },
      { id: 'ground', label: 'Ground', type: PortType.POWER_NEGATIVE, is_input: true },
    ],
    compatible_with: [ComponentCategory.ESC, ComponentCategory.PROPELLER],
    '3d_model': '/models/motors/4006.glb',
    icon: 'motor_4006',
    teaching_level: 'advanced',
    price: 180,
  },

  {
    id: 'motor-1806-kv2300',
    name: '1806 电机',
    name_en: '1806 KV2300 Motor',
    category: ComponentCategory.MOTOR,
    description: '小型竞赛电机，适合180-250mm轴距。高转速，响应快。',
    specifications: {
      weight: 25,
      dimensions: { length: 22, width: 22, height: 16 },
      electrical: {
        voltage_min: 6,
        voltage_max: 12,
        voltage_nominal: 7.4, // 2S LiPo
        current_max: 12,
        current_nominal: 6,
      },
      mechanical: {
        kv: 2300,
        max_thrust: 350,
        max_rpm: 17020,
        shaft_diameter: 3,
        mounting_holes: [12],
      },
    },
    ports: [
      { id: 'power', label: 'Power', type: PortType.POWER_POSITIVE, is_input: true },
      { id: 'ground', label: 'Ground', type: PortType.POWER_NEGATIVE, is_input: true },
    ],
    compatible_with: [ComponentCategory.ESC, ComponentCategory.PROPELLER],
    '3d_model': '/models/motors/1806.glb',
    icon: 'motor_1806',
    teaching_level: 'intermediate',
    price: 35,
  },
];

/**
 * ESC Components - 动力系统：电调
 *
 * Technical Notes:
 * - ESC (Electronic Speed Controller) controls motor speed
 * - Rating: Max continuous current (Amps)
 * - Battery: Supported cell count (2S-6S typical)
 * - Signal: PWM frequency (Standard: 1kHz, OneShot: 4-8kHz)
 * - BEC: Battery Eliminator Circuit for flight controller power
 */
export const escComponents: DroneComponent[] = [
  {
    id: 'esc-20a-3s-4s',
    name: '20A 电调',
    name_en: '20A ESC',
    category: ComponentCategory.ESC,
    description: '入门级电调，适合2212电机。支持3S-4S，PWM标准信号。',
    specifications: {
      weight: 30,
      dimensions: { length: 28, width: 28, height: 8 },
      electrical: {
        voltage_min: 7.4,
        voltage_max: 16.8,
        voltage_nominal: 14.8,
        current_max: 20,
        current_nominal: 12,
      },
    },
    ports: [
      { id: 'bat_pos', label: 'BAT+', type: PortType.POWER_POSITIVE, is_input: true },
      { id: 'bat_neg', label: 'BAT-', type: PortType.POWER_NEGATIVE, is_input: true },
      { id: 'signal', label: 'Signal', type: PortType.PWM_SIGNAL, is_input: true },
      { id: 'motor_pos', label: 'M+', type: PortType.POWER_POSITIVE, is_output: true },
      { id: 'motor_neg', label: 'M-', type: PortType.POWER_NEGATIVE, is_output: true },
    ],
    compatible_with: [ComponentCategory.MOTOR, ComponentCategory.FLIGHT_CONTROLLER],
    '3d_model': '/models/esc/20a.glb',
    icon: 'esc_20a',
    teaching_level: 'beginner',
    price: 35,
  },

  {
    id: 'esc-30a-3s-6s',
    name: '30A 电调',
    name_en: '30A ESC',
    category: ComponentCategory.ESC,
    description: '中端电调，支持2216/4006电机。支持3S-6S，带BEC输出。',
    specifications: {
      weight: 38,
      dimensions: { length: 32, width: 32, height: 10 },
      electrical: {
        voltage_min: 7.4,
        voltage_max: 25.2,
        voltage_nominal: 22.2,
        current_max: 30,
        current_nominal: 20,
      },
    },
    ports: [
      { id: 'bat_pos', label: 'BAT+', type: PortType.POWER_POSITIVE, is_input: true },
      { id: 'bat_neg', label: 'BAT-', type: PortType.POWER_NEGATIVE, is_input: true },
      { id: 'signal', label: 'Signal', type: PortType.PWM_SIGNAL, is_input: true },
      { id: 'motor_pos', label: 'M+', type: PortType.POWER_POSITIVE, is_output: true },
      { id: 'motor_neg', label: 'M-', type: PortType.POWER_NEGATIVE, is_output: true },
    ],
    compatible_with: [ComponentCategory.MOTOR, ComponentCategory.FLIGHT_CONTROLLER],
    '3d_model': '/models/esc/30a.glb',
    icon: 'esc_30a',
    teaching_level: 'intermediate',
    price: 50,
  },

  {
    id: 'esc-40a-dshot',
    name: '40A DShot电调',
    name_en: '40A DShot ESC',
    category: ComponentCategory.ESC,
    description: '竞赛级电调，支持DShot协议。快速响应，适合竞速飞行器。',
    specifications: {
      weight: 45,
      dimensions: { length: 35, width: 35, height: 11 },
      electrical: {
        voltage_min: 7.4,
        voltage_max: 25.2,
        voltage_nominal: 22.2,
        current_max: 40,
        current_nominal: 25,
      },
    },
    ports: [
      { id: 'bat_pos', label: 'BAT+', type: PortType.POWER_POSITIVE, is_input: true },
      { id: 'bat_neg', label: 'BAT-', type: PortType.POWER_NEGATIVE, is_input: true },
      { id: 'signal', label: 'Signal', type: PortType.PWM_SIGNAL, is_input: true },
      { id: 'motor_pos', label: 'M+', type: PortType.POWER_POSITIVE, is_output: true },
      { id: 'motor_neg', label: 'M-', type: PortType.POWER_NEGATIVE, is_output: true },
    ],
    compatible_with: [ComponentCategory.MOTOR, ComponentCategory.FLIGHT_CONTROLLER],
    '3d_model': '/models/esc/40a_dshot.glb',
    icon: 'esc_40a_dshot',
    teaching_level: 'advanced',
    price: 80,
  },
];

/**
 * Propeller Components - 动力系统：桨叶
 *
 * Technical Notes:
 * - Size: Diameter x Pitch (e.g., 1045 = 10 inch diameter, 4.5 inch pitch)
 * - Material: Plastic (ABS) vs Carbon Fiber
 * - Direction: CW (Clockwise) vs CCW (Counter-Clockwise)
 * - Blade: 2-blade vs 3-blade
 * - Pitch: Distance traveled per revolution
 */
export const propellerComponents: DroneComponent[] = [
  {
    id: 'prop-1045-abs',
    name: '1045 桨叶',
    name_en: '10x4.5 Plastic Prop',
    category: ComponentCategory.PROPELLER,
    description: '热塑性塑料桨，10英寸直径，4.5英寸螺距。教学常用，韧性好。',
    specifications: {
      weight: 13,
      dimensions: { length: 254, width: 254, height: 3 },
      mechanical: {
        kv: 0, // NA for props
        max_thrust: 0,
        max_rpm: 12000,
      },
    },
    ports: [],
    compatible_with: [ComponentCategory.MOTOR],
    '3d_model': '/models/props/1045_abs.glb',
    icon: 'prop_1045',
    teaching_level: 'beginner',
    price: 8,
  },

  {
    id: 'prop-1147-nylon',
    name: '1147 桨叶',
    name_en: '11x4.7 Nylon Prop',
    category: ComponentCategory.PROPELLER,
    description: '尼龙桨，11英寸直径，4.7英寸螺距。更坚固，适合大电机。',
    specifications: {
      weight: 15,
      dimensions: { length: 279, width: 279, height: 4 },
      mechanical: {
        kv: 0,
        max_thrust: 0,
        max_rpm: 11000,
      },
    },
    ports: [],
    compatible_with: [ComponentCategory.MOTOR],
    '3d_model': '/models/props/1147_nylon.glb',
    icon: 'prop_1147',
    teaching_level: 'intermediate',
    price: 12,
  },

  {
    id: 'prop-5045-carbon',
    name: '5045 碳纤维桨',
    name_en: '5x4.5 Carbon Fiber Prop',
    category: ComponentCategory.PROPELLER,
    description: '碳纤维桨，5英寸直径，4.5英寸螺距。竞赛用，轻量化。',
    specifications: {
      weight: 6,
      dimensions: { length: 127, width: 127, height: 2 },
      mechanical: {
        kv: 0,
        max_thrust: 0,
        max_rpm: 18000,
      },
    },
    ports: [],
    compatible_with: [ComponentCategory.MOTOR],
    '3d_model': '/models/props/5045_carbon.glb',
    icon: 'prop_5045',
    teaching_level: 'advanced',
    price: 25,
  },
];

/**
 * Battery Components - 供电系统：电池
 *
 * Technical Notes:
 * - S-number: Series cell count (3S = 3 cells in series)
 * - Voltage: 3.7V nominal per cell, 4.2V max when fully charged
 * - Capacity: mAh (milliampere-hours), larger = longer flight
 * - C-Rate: Discharge rate multiplier (e.g., 25C = 25x capacity)
 * - Max Current = Capacity(mAh) * C-Rate / 1000
 */
export const batteryComponents: DroneComponent[] = [
  {
    id: 'battery-3s-2200mah-25c',
    name: '3S 2200mAh 电池',
    name_en: '3S 2200mAh 25C LiPo',
    category: ComponentCategory.BATTERY,
    description: '教学用标准电池，约10-12分钟飞行时间。安全等级高。',
    specifications: {
      weight: 180,
      dimensions: { length: 105, width: 34, height: 25 },
      electrical: {
        voltage_min: 9,
        voltage_max: 12.6,
        voltage_nominal: 11.1, // 3S
        current_max: 55, // 2200 * 25 / 1000
        current_nominal: 44,
        capacity: 2200,
        discharge_rate: 25,
      },
    },
    ports: [
      { id: 'pos', label: '+', type: PortType.POWER_POSITIVE, is_output: true },
      { id: 'neg', label: '-', type: PortType.POWER_NEGATIVE, is_output: true },
    ],
    compatible_with: [ComponentCategory.ESC, ComponentCategory.POWER_DISTRIBUTION],
    '3d_model': '/models/battery/3s_2200.glb',
    icon: 'battery_3s_2200',
    teaching_level: 'beginner',
    price: 85,
  },

  {
    id: 'battery-4s-5000mah-30c',
    name: '4S 5000mAh 电池',
    name_en: '4S 5000mAh 30C LiPo',
    category: ComponentCategory.BATTERY,
    description: '大容量电池，约20-25分钟飞行时间。适合长航时任务。',
    specifications: {
      weight: 420,
      dimensions: { length: 138, width: 42, height: 35 },
      electrical: {
        voltage_min: 12,
        voltage_max: 16.8,
        voltage_nominal: 14.8, // 4S
        current_max: 150, // 5000 * 30 / 1000
        current_nominal: 100,
        capacity: 5000,
        discharge_rate: 30,
      },
    },
    ports: [
      { id: 'pos', label: '+', type: PortType.POWER_POSITIVE, is_output: true },
      { id: 'neg', label: '-', type: PortType.POWER_NEGATIVE, is_output: true },
    ],
    compatible_with: [ComponentCategory.ESC, ComponentCategory.POWER_DISTRIBUTION],
    '3d_model': '/models/battery/4s_5000.glb',
    icon: 'battery_4s_5000',
    teaching_level: 'intermediate',
    price: 180,
  },

  {
    id: 'battery-6s-6500mah-35c',
    name: '6S 6500mAh 电池',
    name_en: '6S 6500mAh 35C LiPo',
    category: ComponentCategory.BATTERY,
    description: '高能量密度电池，专业级。需专业充电器管理。',
    specifications: {
      weight: 750,
      dimensions: { length: 148, width: 50, height: 44 },
      electrical: {
        voltage_min: 18,
        voltage_max: 25.2,
        voltage_nominal: 22.2, // 6S
        current_max: 227, // 6500 * 35 / 1000
        current_nominal: 160,
        capacity: 6500,
        discharge_rate: 35,
      },
    },
    ports: [
      { id: 'pos', label: '+', type: PortType.POWER_POSITIVE, is_output: true },
      { id: 'neg', label: '-', type: PortType.POWER_NEGATIVE, is_output: true },
    ],
    compatible_with: [ComponentCategory.ESC, ComponentCategory.POWER_DISTRIBUTION],
    '3d_model': '/models/battery/6s_6500.glb',
    icon: 'battery_6s_6500',
    teaching_level: 'advanced',
    price: 350,
  },
];

/**
 * Flight Controller Components - 飞控系统：飞控
 *
 * Technical Notes:
 * - MCU: Microcontroller (STM32F1, F4, F7, H7 series common)
 * - IMU: Inertial Measurement Unit (accelerometer + gyro)
 * - Barometer: Pressure sensor for altitude
 * - Compass: Magnetometer for heading
 * - Ports: PWM out, UART, I2C, CAN, SBUS
 */
export const flightControllerComponents: DroneComponent[] = [
  {
    id: 'fc-f4-basic',
    name: 'F4 基础飞控',
    name_en: 'F4 Basic Flight Controller',
    category: ComponentCategory.FLIGHT_CONTROLLER,
    description: 'STM32F4飞控板，内置IMU和气压计。适合教学入门。',
    specifications: {
      weight: 25,
      dimensions: { length: 36, width: 36, height: 8 },
      electrical: {
        voltage_min: 4.5,
        voltage_max: 6.0,
        voltage_nominal: 5.0,
        current_max: 2,
        current_nominal: 1,
      },
    },
    ports: [
      { id: 'bat_pos', label: 'BAT+', type: PortType.POWER_POSITIVE, is_input: true },
      { id: 'bat_neg', label: 'BAT-', type: PortType.POWER_NEGATIVE, is_input: true },
      { id: 'm1', label: 'M1', type: PortType.PWM_SIGNAL, is_output: true },
      { id: 'm2', label: 'M2', type: PortType.PWM_SIGNAL, is_output: true },
      { id: 'm3', label: 'M3', type: PortType.PWM_SIGNAL, is_output: true },
      { id: 'm4', label: 'M4', type: PortType.PWM_SIGNAL, is_output: true },
      { id: 'uart1', label: 'UART1', type: PortType.UART, is_output: true },
      { id: 'i2c', label: 'I2C', type: PortType.I2C, is_output: true },
      { id: 'sbus', label: 'SBUS', type: PortType.SBUS, is_input: true },
    ],
    compatible_with: [ComponentCategory.BATTERY, ComponentCategory.ESC, ComponentCategory.GPS],
    '3d_model': '/models/fc/f4_basic.glb',
    icon: 'fc_f4_basic',
    teaching_level: 'beginner',
    price: 180,
  },

  {
    id: 'fc-h7-pro',
    name: 'H7 专业飞控',
    name_en: 'H7 Pro Flight Controller',
    category: ComponentCategory.FLIGHT_CONTROLLER,
    description: 'STM32H7高性能飞控，双IMU冗余，带OSD。',
    specifications: {
      weight: 35,
      dimensions: { length: 45, width: 45, height: 10 },
      electrical: {
        voltage_min: 4.5,
        voltage_max: 6.0,
        voltage_nominal: 5.0,
        current_max: 3,
        current_nominal: 1.5,
      },
    },
    ports: [
      { id: 'bat_pos', label: 'BAT+', type: PortType.POWER_POSITIVE, is_input: true },
      { id: 'bat_neg', label: 'BAT-', type: PortType.POWER_NEGATIVE, is_input: true },
      { id: 'm1', label: 'M1', type: PortType.PWM_SIGNAL, is_output: true },
      { id: 'm2', label: 'M2', type: PortType.PWM_SIGNAL, is_output: true },
      { id: 'm3', label: 'M3', type: PortType.PWM_SIGNAL, is_output: true },
      { id: 'm4', label: 'M4', type: PortType.PWM_SIGNAL, is_output: true },
      { id: 'm5', label: 'M5', type: PortType.PWM_SIGNAL, is_output: true },
      { id: 'm6', label: 'M6', type: PortType.PWM_SIGNAL, is_output: true },
      { id: 'uart1', label: 'UART1', type: PortType.UART, is_output: true },
      { id: 'uart2', label: 'UART2', type: PortType.UART, is_output: true },
      { id: 'i2c', label: 'I2C', type: PortType.I2C, is_output: true },
      { id: 'sbus', label: 'SBUS', type: PortType.SBUS, is_input: true },
    ],
    compatible_with: [ComponentCategory.BATTERY, ComponentCategory.ESC, ComponentCategory.GPS],
    '3d_model': '/models/fc/h7_pro.glb',
    icon: 'fc_h7_pro',
    teaching_level: 'advanced',
    price: 350,
  },
];

/**
 * Sensor Components - 传感系统：传感器
 *
 * Technical Notes:
 * - GPS: Global Positioning System receiver
 * - Compass: Magnetometer, affected by magnetic interference
 * - Barometer: Pressure sensor, affected by airflow
 * - Optical Flow: Camera-based velocity sensing (for indoor)
 */
export const sensorComponents: DroneComponent[] = [
  {
    id: 'gps-basic',
    name: 'GPS模块',
    name_en: 'GPS Module',
    category: ComponentCategory.GPS,
    description: '入门级GPS模块，支持UBLOX芯片。定位精度2-3米。',
    specifications: {
      weight: 15,
      dimensions: { length: 40, width: 40, height: 10 },
      electrical: {
        voltage_min: 3.2,
        voltage_max: 5.5,
        voltage_nominal: 5.0,
        current_max: 0.1,
        current_nominal: 0.05,
      },
    },
    ports: [
      { id: 'tx', label: 'TX', type: PortType.UART, is_output: true },
      { id: 'rx', label: 'RX', type: PortType.UART, is_input: true },
      { id: 'power', label: 'VCC', type: PortType.POWER_POSITIVE, is_input: true },
      { id: 'gnd', label: 'GND', type: PortType.GROUND, is_input: true },
    ],
    compatible_with: [ComponentCategory.FLIGHT_CONTROLLER],
    '3d_model': '/models/sensors/gps_basic.glb',
    icon: 'gps_basic',
    teaching_level: 'beginner',
    price: 60,
  },

  {
    id: 'compass-external',
    name: '外置罗盘',
    name_en: 'External Compass',
    category: ComponentCategory.COMPASS,
    description: '外置磁罗盘，避免电机干扰。建议安装在机臂末端。',
    specifications: {
      weight: 5,
      dimensions: { length: 20, width: 20, height: 2 },
      electrical: {
        voltage_min: 3.2,
        voltage_max: 5.5,
        voltage_nominal: 5.0,
        current_max: 0.02,
        current_nominal: 0.01,
      },
    },
    ports: [
      { id: 'sda', label: 'SDA', type: PortType.I2C, is_input: true },
      { id: 'scl', label: 'SCL', type: PortType.I2C, is_input: true },
      { id: 'power', label: 'VCC', type: PortType.POWER_POSITIVE, is_input: true },
      { id: 'ground', label: 'GND', type: PortType.GROUND, is_input: true },
    ],
    compatible_with: [ComponentCategory.FLIGHT_CONTROLLER],
    '3d_model': '/models/sensors/compass_external.glb',
    icon: 'compass_external',
    teaching_level: 'intermediate',
    price: 25,
  },

  {
    id: 'barometer-ms5611',
    name: '气压计MS5611',
    name_en: 'Barometer MS5611',
    category: ComponentCategory.SENSOR,
    description: '高精度气压传感器，用于定高飞行。内置温度补偿。',
    specifications: {
      weight: 2,
      dimensions: { length: 8, width: 8, height: 2 },
      electrical: {
        voltage_min: 1.8,
        voltage_max: 3.6,
        voltage_nominal: 3.3,
        current_max: 0.001,
        current_nominal: 0.0005,
      },
    },
    ports: [
      { id: 'sda', label: 'SDA', type: PortType.I2C, is_input: true },
      { id: 'scl', label: 'SCL', type: PortType.I2C, is_input: true },
      { id: 'vcc', label: 'VCC', type: PortType.POWER_POSITIVE, is_input: true },
      { id: 'gnd', label: 'GND', type: PortType.GROUND, is_input: true },
    ],
    compatible_with: [ComponentCategory.FLIGHT_CONTROLLER],
    '3d_model': '/models/sensors/barometer_ms5611.glb',
    icon: 'barometer_ms5611',
    teaching_level: 'intermediate',
    price: 15,
  },
];

/**
 * Receiver Components - 通信系统：接收机
 *
 * Technical Notes:
 * - SBUS: Digital protocol for multi-channel control
 * - PWM: Standard protocol (1 channel per wire)
 * - PPM: Pulse Position Modulation (all channels in 1 wire)
 * - Range: Line of sight typical 1-3km, obstacles reduce range
 */
export const receiverComponents: DroneComponent[] = [
  {
    id: 'receiver-sbus',
    name: 'SBUS接收机',
    name_en: 'SBUS Receiver',
    category: ComponentCategory.RECEIVER,
    description: '数字接收机，单线连接多通道。绑定快速，响应精确。',
    specifications: {
      weight: 10,
      dimensions: { length: 30, width: 20, height: 8 },
      electrical: {
        voltage_min: 3.5,
        voltage_max: 6.0,
        voltage_nominal: 5.0,
        current_max: 0.1,
        current_nominal: 0.05,
      },
    },
    ports: [
      { id: 'sbus', label: 'SBUS', type: PortType.SBUS, is_output: true },
      { id: 'power', label: 'VCC', type: PortType.POWER_POSITIVE, is_input: true },
      { id: 'ground', label: 'GND', type: PortType.GROUND, is_input: true },
    ],
    compatible_with: [ComponentCategory.FLIGHT_CONTROLLER],
    '3d_model': '/models/receiver/sbus.glb',
    icon: 'receiver_sbus',
    teaching_level: 'beginner',
    price: 65,
  },

  {
    id: 'receiver-ppm',
    name: 'PPM接收机',
    name_en: 'PPM Receiver',
    category: ComponentCategory.RECEIVER,
    description: 'PPM接收机，适合老式飞控。使用一根信号线。',
    specifications: {
      weight: 12,
      dimensions: { length: 35, width: 22, height: 10 },
      electrical: {
        voltage_min: 3.5,
        voltage_max: 6.0,
        voltage_nominal: 5.0,
        current_max: 0.12,
        current_nominal: 0.06,
      },
    },
    ports: [
      { id: 'ppm', label: 'PPM', type: PortType.PPM, is_output: true },
      { id: 'power', label: 'VCC', type: PortType.POWER_POSITIVE, is_input: true },
      { id: 'ground', label: 'GND', type: PortType.GROUND, is_input: true },
    ],
    compatible_with: [ComponentCategory.FLIGHT_CONTROLLER],
    '3d_model': '/models/receiver/ppm.glb',
    icon: 'receiver_ppm',
    teaching_level: 'intermediate',
    price: 75,
  },
];

// ============================================================================
// COMPATIBILITY RULES
// ============================================================================

/**
 * Compatibility validation rules
 * These rules are used to check if components can be connected together
 */
export interface CompatibilityRule {
  sourceCategory: ComponentCategory;
  targetCategory: ComponentCategory;
  check: (source: any, target: any) => {
    compatible: boolean;
    warnings: string[];
    errors: string[];
  };
}

export const compatibilityRules: CompatibilityRule[] = [
  {
    sourceCategory: ComponentCategory.MOTOR,
    targetCategory: ComponentCategory.ESC,
    check: (motor, esc) => {
      const warnings: string[] = [];
      const errors: string[] = [];

      // Check voltage range
      if (motor.specifications.electrical.voltage_nominal > esc.specifications.electrical.voltage_max) {
        errors.push(`Motor requires ${motor.specifications.electrical.voltage_nominal}V, ESC supports up to ${esc.specifications.electrical.voltage_max}V`);
      }

      if (motor.specifications.electrical.voltage_nominal < esc.specifications.electrical.voltage_min) {
        warnings.push(`Motor requires ${motor.specifications.electrical.voltage_nominal}V, ESC minimum is ${esc.specifications.electrical.voltage_min}V`);
      }

      // Check current rating
      if (motor.specifications.electrical.current_max > esc.specifications.electrical.current_max * 1.5) {
        warnings.push(`Motor may draw more current than ESC rating. Consider higher-rated ESC.`);
      }

      return {
        compatible: errors.length === 0,
        warnings,
        errors,
      };
    },
  },

  {
    sourceCategory: ComponentCategory.BATTERY,
    targetCategory: ComponentCategory.ESC,
    check: (battery, esc) => {
      const warnings: string[] = [];
      const errors: string[] = [];

      // Check voltage
      if (battery.specifications.electrical.voltage_nominal > esc.specifications.electrical.voltage_max) {
        errors.push(`Battery ${battery.specifications.electrical.voltage_nominal}V exceeds ESC max ${esc.specifications.electrical.voltage_max}V`);
      }

      // Check current
      if (battery.specifications.electrical.current_max < esc.specifications.electrical.current_max) {
        warnings.push(`Battery max current may be insufficient for ESC rated current.`);
      }

      return {
        compatible: errors.length === 0,
        warnings,
        errors,
      };
    },
  },

  // Add more rules as needed
];

/**
 * Validate compatibility between two components
 */
export function validateCompatibility(sourceComponent: DroneComponent, targetComponent: DroneComponent) {
  const rule = compatibilityRules.find(
    (r) =>
      r.sourceCategory === sourceComponent.category && r.targetCategory === targetComponent.category
  );

  if (!rule) {
    return {
      compatible: true,
      warnings: [],
      errors: ['No compatibility rule defined for this combination'],
    };
  }

  return rule.check(sourceComponent, targetComponent);
}

// ============================================================================
// RECOMMENDED CONFIGURATIONS
// ============================================================================

/**
 * Pre-configured drone setups for different use cases
 */
export const recommendedConfigurations = [
  {
    id: 'config-starter',
    name: '入门教学套件',
    nameEn: 'Starter Learning Kit',
    description: '适合初学者的完整配置，安全且易于调试。',
    components: [
      'frame-quad-450',
      'motor-2212-kv980',
      'motor-2212-kv980',
      'motor-2212-kv980',
      'motor-2212-kv980',
      'esc-20a-3s-4s',
      'esc-20a-3s-4s',
      'esc-20a-3s-4s',
      'esc-20a-3s-4s',
      'prop-1045-abs',
      'prop-1045-abs',
      'prop-1045-abs',
      'prop-1045-abs',
      'fc-f4-basic',
      'battery-3s-2200mah-25c',
      'gps-basic',
      'receiver-sbus',
    ],
    estimatedPrice: 650,
    flyingTime: 12,
    payloadCapacity: 500,
  },

  {
    id: 'config-advanced',
    name: '进阶配置套件',
    nameEn: 'Advanced Configuration',
    description: '高性能配置，适合竞赛和长航时任务。',
    components: [
      'frame-quad-500',
      'motor-2216-kv800',
      'motor-2216-kv800',
      'motor-2216-kv800',
      'motor-2216-kv800',
      'esc-30a-3s-6s',
      'esc-30a-3s-6s',
      'esc-30a-3s-6s',
      'esc-30a-3s-6s',
      'prop-1147-nylon',
      'prop-1147-nylon',
      'prop-1147-nylon',
      'prop-1147-nylon',
      'fc-h7-pro',
      'battery-4s-5000mah-30c',
      'gps-basic',
      'compass-external',
      'receiver-ppm',
    ],
    estimatedPrice: 1500,
    flyingTime: 25,
    payloadCapacity: 1200,
  },

  {
    id: 'config-racing',
    name: '竞赛配置套件',
    nameEn: 'Racing Configuration',
    description: '超轻量高速配置，用于FPV竞速。',
    components: [
      'frame-quad-250',
      'motor-1806-kv2300',
      'motor-1806-kv2300',
      'motor-1806-kv2300',
      'motor-1806-kv2300',
      'esc-40a-dshot',
      'esc-40a-dshot',
      'esc-40a-dshot',
      'esc-40a-dshot',
      'prop-5045-carbon',
      'prop-5045-carbon',
      'prop-5045-carbon',
      'prop-5045-carbon',
      'fc-h7-pro',
      'battery-4s-1300mah-60c',
      'none', // No GPS for racing
      'receiver-sbus',
    ],
    estimatedPrice: 2000,
    flyingTime: 5,
    payloadCapacity: 200,
  },
];

// ============================================================================
// EXPORTS
// ============================================================================

/**
 * Get all components by category
 */
export function getComponentsByCategory(category: ComponentCategory): DroneComponent[] {
  switch (category) {
    case ComponentCategory.MOTOR:
      return motorComponents;
    case ComponentCategory.ESC:
      return escComponents;
    case ComponentCategory.PROPELLER:
      return propellerComponents;
    case ComponentCategory.BATTERY:
      return batteryComponents;
    case ComponentCategory.FLIGHT_CONTROLLER:
      return flightControllerComponents;
    case ComponentCategory.GPS:
    case ComponentCategory.COMPASS:
    case ComponentCategory.SENSOR:
      return sensorComponents;
    case ComponentCategory.RECEIVER:
      return receiverComponents;
    default:
      return [];
  }
}

/**
 * Get all components (flat list)
 */
export function getAllComponents(): DroneComponent[] {
  return [
    ...motorComponents,
    ...escComponents,
    ...propellerComponents,
    ...batteryComponents,
    ...flightControllerComponents,
    ...sensorComponents,
    ...receiverComponents,
  ];
}

/**
 * Get component by ID
 */
export function getComponentById(id: string): DroneComponent | undefined {
  return getAllComponents().find((c) => c.id === id);
}

/**
 * Search components
 */
export function searchComponents(query: string): DroneComponent[] {
  const lowercaseQuery = query.toLowerCase();
  return getAllComponents().filter((component) =>
    component.name.toLowerCase().includes(lowercaseQuery) ||
    component.name_en.toLowerCase().includes(lowercaseQuery) ||
    component.category.toLowerCase().includes(lowercaseQuery)
  );
}
