/**
 * Drone Simulation System - Type Definitions
 *
 * Complete type system for the drone simulation educational platform.
 */

// ============================================================================
// CORE DATA MODELS
// ============================================================================

/**
 * Drone component types
 */
export enum ComponentCategory {
  MOTOR = 'motor',
  ESC = 'esc', // Electronic Speed Controller
  PROPELLER = 'propeller',
  BATTERY = 'battery',
  FLIGHT_CONTROLLER = 'flight_controller',
  IMU = 'imu', // Inertial Measurement Unit
  GPS = 'gps',
  COMPASS = 'compass',
  RECEIVER = 'receiver',
  CAMERA = 'camera',
  GIMBAL = 'gimbal',
  FRAME = 'frame',
  POWER_DISTRIBUTION = 'power_distribution',
  SENSOR = 'sensor',
}

/**
 * Drone frame configurations
 */
export enum FrameType {
  QUAD = 'quad', // 4 rotors, standard
  HEXA = 'hexa', // 6 rotors
  OCTA = 'octa', // 8 rotors
  FIXED_WING = 'fixed_wing',
}

/**
 * Drone layout patterns
 */
export enum QuadLayout {
  X = 'x', // Traditional X configuration
  PLUS = 'plus', // Plus configuration
  Y4 = 'y4', // 4 motors in Y shape
}

/**
 * Motor rotation direction
 */
export enum MotorDirection {
  CW = 'cw', // Clockwise
  CCW = 'ccw', // Counter-clockwise
}

/**
 * Port/connection types
 */
export enum PortType {
  POWER_POSITIVE = 'power_positive',
  POWER_NEGATIVE = 'power_negative',
  PWM_SIGNAL = 'pwm_signal',
  UART = 'uart',
  I2C = 'i2c',
  CAN = 'can',
  SBUS = 'sbus',
  PPM = 'ppm',
  GPS = 'gps',
  SPI = 'spi',
  ANALOG = 'analog',
  GROUND = 'ground',
}

/**
 * Circuit connection state
 */
export enum ConnectionState {
  VALID = 'valid',
  INVALID = 'invalid',
  WARNING = 'warning',
  DISCONNECTED = 'disconnected',
}

/**
 * Fault types for diagnosis
 */
export enum FaultType {
  POWER = 'power', // Power supply issues
  CONNECTION = 'connection', // Wiring problems
  SENSOR = 'sensor', // Sensor failures
  MOTOR = 'motor', // Motor issues
  ESC = 'esc', // ESC problems
  FIRMWARE = 'firmware', // Firmware bugs
  MECHANICAL = 'mechanical', // Physical damage
  UNKNOWN = 'unknown',
}

/**
 * Experiment modes
 */
export enum ExperimentMode {
  LEARNING = 'learning', // Tutorial mode with hints
  PRACTICE = 'practice', // Free practice
  EXAM = 'exam', // Graded assessment
}

/**
 * Flying modes
 */
export enum FlightMode {
  STABILIZE = 'stabilize', // Manual control with stabilization
  ALT_HOLD = 'altitude_hold', // Maintain altitude
  LOITER = 'loiter', // Hold position
  AUTO = 'auto', // Autonomous
}

// ============================================================================
// DATA STRUCTURES
// ============================================================================

/**
 * Drone component specification
 */
export interface DroneComponent {
  id: string
  name: string
  name_en: string // English name for bilingual
  category: ComponentCategory
  description: string
  specifications: {
    weight: number // grams
    dimensions?: {
      length: number // mm
      width: number // mm
      height: number // mm
    }
    electrical?: {
      voltage_min?: number // volts
      voltage_max?: number // volts
      voltage_nominal: number // volts
      current_max?: number // amps
      current_nominal?: number // amps
      capacity?: number // mAh for batteries
      discharge_rate?: number // C-rate
    }
    mechanical?: {
      kv?: number // RPM per volt (for motors)
      max_thrust?: number // grams
      max_rpm?: number
      shaft_diameter?: number // mm
      mounting_hole?: number[] // mm spacing
    }
  }
  ports: ComponentPort[]
  compatible_with: ComponentCategory[]
  model3d?: string // Model path
  icon: string // Icon identifier
  teaching_level: 'beginner' | 'intermediate' | 'advanced'
  price?: number // CNY for teaching
  tutorial_video?: string // Video URL
}

/**
 * Component input/output port
 */
export interface ComponentPort {
  id: string
  label: string
  type: PortType
  is_input: boolean
  is_output: boolean
  compatible_with?: PortType[] // Can connect to these types
  constraints?: {
    voltage_range?: [number, number] // min, max
  }
}

/**
 * Physical drone frame
 */
export interface DroneFrame {
  id: string
  name: string
  type: FrameType
  layout?: QuadLayout
  base_specifications: {
    frame_size: number // mm, wheelbase
    max_takeoff_weight: number // grams
    max_payload: number // grams
    material: string // carbon fiber, aluminum, etc.
  }
  motor_positions: {
    id: string // M1, M2, M3, M4...
    position: [number, number, number] // x, y, z coordinates
    direction: MotorDirection
  }[]
  model3d: string
  icon: string
}

/**
 * Circuit connection
 */
export interface CircuitConnection {
  id: string
  source_component_id: string
  source_port_id: string
  target_component_id: string
  target_port_id: string
  state: ConnectionState
  validation_result?: {
    is_valid: boolean
    warnings: string[]
    errors: string[]
  }
}

/**
 * Circuit topology
 */
export interface CircuitTopology {
  id: string
  frame_id: string
  connections: CircuitConnection[]
  power_source_id: string
  created_at: Date
  updated_at: Date
}

/**
 * Assembly step
 */
export interface AssemblyStep {
  id: string
  sequence_number: number
  title: string
  description: string
  component_ids: string[] // Required components
  tools_required?: string[]
  instructions: {
    step_number: number
    instruction: string
    image?: string
  }[]
  common_mistakes: {
    mistake: string
    consequence: string
  }[]
  validation_criteria: {
    check_type: 'visual' | 'electrical' | 'mechanical'
    expected_result: string
  }[]
  max_time_seconds: number
  point_value: number
}

/**
 * Fault scenario for diagnosis
 */
export interface FaultScenario {
  id: string
  title: string
  description: string
  fault_type: FaultType
  severity: 'low' | 'medium' | 'high' | 'critical'
  initial_circuit_id: string
  fault_configurations: {
    component_id: string
    fault_type: FaultType
    parameters: Record<string, unknown>
  }[]
  symptoms: {
    description: string
    observable_in: ['flight' | 'ground_check' | 'diagnostics']
  }[]
  diagnostic_steps: {
    step_number: number
    instruction: string
    measurement_point?: string
    expected_value?: string
  }[]
  correct_solution: {
    fault_location: string
    cause: string
    fix: string
  }
  difficulty: number // 1-10
  estimated_time: number // minutes
  point_value: number
}

/**
 * Student diagnosis attempt
 */
export interface DiagnosisAttempt {
  id: string
  scenario_id: string
  student_id: string
  started_at: Date
  completed_at?: Date
  time_elapsed: number // seconds
  diagnosis_actions: {
    timestamp: Date
    action_type: 'measurement' | 'inspection' | 'theory'
    details: Record<string, unknown>
  }[]
  final_diagnosis?: {
    component_id: string
    fault_type: FaultType
    reasoning: string
  }
  fix_attempt?: {
    component_id: string
    action: string
  }
  verification?: {
    success: boolean
    notes: string
  }
  score?: number
  feedback?: string
}

/**
 * Experiment configuration
 */
export interface Experiment {
  id: string
  name: string
  course_id: string
  type: 'assembly' | 'circuit' | 'fault_diagnosis' | 'flight'
  description: string
  modules: {
    assembly?: {
      steps: string[]
    }
    circuit?: {
      required_connections: string[]
    }
    fault_diagnosis?: {
      scenario_ids: string[]
    }
    flight?: {
      tasks: FlightTask[]
    }
  }
  time_limit: number // seconds
  total_points: number
  point_distribution: {
    assembly?: number
    circuit?: number
    fault_diagnosis?: number
    flight?: number
  }
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  mode: ExperimentMode
  available_from: Date
  available_until: Date
  created_by: string // teacher id
}

/**
 * Flight trajectory/task
 */
export interface FlightTask {
  id: string
  name: string
  type: 'takeoff' | 'hover' | 'waypoint' | 'landing' | 'pattern'
  description: string
  parameters: {
    altitude?: number // meters
    duration?: number // seconds
    waypoint?: [number, number] // x, y coordinates
    pattern_type?: 'circle' | 'figure_eight' | 'square'
    pattern_radius?: number // meters
  }
  success_criteria: {
    max_altitude_error?: number // meters
    max_position_error?: number // meters
    duration_tolerance?: number // seconds
  }
  point_value: number
}

/**
 * Student experiment session
 */
export interface ExperimentSession {
  id: string
  experiment_id: string
  student_id: string
  started_at: Date
  completed_at?: Date
  time_elapsed: number // seconds
  progress: {
    assembly?: {
      completed_steps: number
      total_steps: number
      points: number
    }
    circuit?: {
      connections_valid: number
      connections_total: number
      points: number
    }
    fault_diagnosis?: {
      scenarios_completed: number
      scenarios_total: number
      points: number
    }
    flight?: {
      tasks_completed: number
      tasks_total: number
      points: number
    }
  }
  total_points: number
  status: 'in_progress' | 'completed' | 'abandoned' | 'timed_out'
  mistakes: {
    timestamp: Date
    module: string
    mistake: string
    point_deduction: number
  }[]
  final_score?: number
}

/**
 * Student profile
 */
export interface Student {
  id: string
  name: string
  student_id: string
  email: string
  class_id: string
  enrollment_date: Date
  total_points: number
  completed_experiments: string[] // experiment IDs
  current_session?: string // active session ID
  preferences: {
    language: 'zh-CN' | 'en'
    theme: 'dark' | 'light'
    audio_enabled: boolean
  }
}

/**
 * Teacher profile
 */
export interface Teacher {
  id: string
  name: string
  email: string
  department: string
  classes: string[] // class IDs
  created_experiments: string[] // experiment IDs
  permissions: string[]
}

/**
 * Class (student cohort)
 */
export interface Class {
  id: string
  name: string
  course: string
  semester: string
  academic_year: string
  student_ids: string[]
  teacher_id: string
}

/**
 * Flight telemetry data
 */
export interface FlightTelemetry {
  timestamp: Date
  attitude: {
    roll: number // degrees
    pitch: number // degrees
    yaw: number // degrees
  }
  position: {
    x: number // meters
    y: number // meters
    z: number // meters
  }
  velocity: {
    x: number // m/s
    y: number // m/s
    z: number // m/s
  }
  motors: {
    output: number[] // 0-100% for each motor
  }
  battery: {
    voltage: number // volts
    current: number // amps
    remaining: number // percentage
  }
  gps?: {
    satellites: number // count
    fix_type: 'none' | '2d' | '3d'
    hdop: number // horizontal dilution of precision
  }
}

/**
 * 3D Camera state
 */
export interface CameraState {
  position: [number, number, number]
  target: [number, number, number]
  up: [number, number, number]
  zoom: number
  is_orbiting: boolean
}

/**
 * UI Event types
 */
export enum UIEventType {
  COMPONENT_SELECT = 'component_select',
  COMPONENT_ADD = 'component_add',
  COMPONENT_REMOVE = 'component_remove',
  CONNECTION_START = 'connection_start',
  CONNECTION_COMPLETE = 'connection_complete',
  CONNECTION_BREAK = 'connection_break',
  ASSEMBLY_STEP_COMPLETE = 'assembly_step_complete',
  ASSEMBLY_STEP_UNDO = 'assembly_step_undo',
  DIAGNOSIS_MEASURE = 'diagnosis_measure',
  DIAGNOSIS_SUBMIT = 'diagnosis_submit',
  FLIGHT_START = 'flight_start',
  FLIGHT_PAUSE = 'flight_pause',
  FLIGHT_RESET = 'flight_reset',
  CAMERA_RESET = 'camera_reset',
  HELP_OPEN = 'help_open',
}

/**
 * UI Event payload base
 */
export interface UIEvent {
  type: UIEventType
  timestamp: Date
  payload: Record<string, unknown>
}

// ============================================================================
// EXPORT DEFAULT TYPE GROUPINGS
// ============================================================================

export type {
  DroneComponent,
  ComponentPort,
  DroneFrame,
  CircuitConnection,
  CircuitTopology,
  AssemblyStep,
  FaultScenario,
  DiagnosisAttempt,
  Experiment,
  FlightTask,
  ExperimentSession,
  Student,
  Teacher,
  Class,
  FlightTelemetry,
  CameraState,
  UIEvent,
}
