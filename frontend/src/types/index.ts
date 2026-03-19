// ============================================
// 联合类型
// ============================================

export type UserRole = 'student' | 'teacher' | 'admin';
export type ModuleType = 'structure' | 'circuit' | 'assembly' | 'diagnostics' | 'flight';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type ExperimentStatus = 'not-started' | 'in-progress' | 'completed' | 'failed';

// ============================================
// 用户相关
// ============================================

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  classId?: string;
  studentNumber?: string;
  avatar?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Class {
  id: string;
  name: string;
  teacherId: string;
  department?: string;
  students: User[];
  createdAt: string;
}

// ============================================
// 组件相关
// ============================================

export type ComponentCategory =
  | 'power'
  | 'motor'
  | 'flight-controller'
  | 'sensor'
  | 'communication'
  | 'payload'
  | 'frame'
  | 'propeller';

export type PortType =
  | 'power-in'
  | 'power-out'
  | 'signal-in'
  | 'signal-out'
  | 'i2c'
  | 'uart'
  | 'can'
  | 'spi'
  | 'pwm';

export interface Port {
  id: string;
  type: PortType;
  label: string;
  pinNumber?: string;
  description?: string;
}

export interface ComponentItem {
  id: string;
  type: string;
  name: string;
  category: ComponentCategory;
  description: string;
  properties: Record<string, any>;
  ports: Port[];
  modelPath?: string;
  iconPath?: string;
  images?: string[];
  specifications?: Record<string, string>;
  isActive: boolean;
  createdAt: string;
}

// ============================================
// 电路相关
// ============================================

export interface CircuitComponent {
  id: string;
  componentId: string;
  position: { x: number; y: number };
  rotation: number;
  properties: Record<string, any>;
  state?: 'normal' | 'faulty' | 'disconnected';
}

export interface Connection {
  id: string;
  sourceComponentId: string;
  sourcePortId: string;
  targetComponentId: string;
  targetPortId: string;
  type: 'power' | 'signal';
  state?: 'normal' | 'faulty' | 'open';
}

export interface CircuitValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  score: number;
  maxScore: number;
}

// ============================================
// 组装相关
// ============================================

export interface AssemblyStep {
  id: string;
  order: number;
  title: string;
  description: string;
  image?: string;
  components: string[];
  hints?: string[];
  requiredTools?: string[];
  score: number;
}

export interface AssemblySession {
  id: string;
  experimentId: string;
  userId: string;
  currentStep: number;
  completedSteps: number[];
  score: number;
  errors: AssemblyError[];
  startTime: string;
  endTime?: string;
  status: ExperimentStatus;
}

export interface AssemblyError {
  stepId: string;
  type: 'wrong-component' | 'wrong-position' | 'wrong-orientation' | 'missing-component';
  message: string;
  timestamp: string;
}

// ============================================
// 故障诊断相关
// ============================================

export type FaultType =
  | 'power-failure'
  | 'short-circuit'
  | 'wrong-connection'
  | 'sensor-failure'
  | 'motor-failure'
  | 'flight-controller-failure'
  | 'communication-loss'
  | 'propeller-damage';

export interface FaultScenario {
  id: string;
  moduleType: ModuleType;
  title: string;
  description: string;
  faultType: FaultType;
  systemState: Record<string, any>;
  expectedPhenomena: string[];
  diagnosisSteps: DiagnosisStep[];
  solution: Solution;
  difficulty: Difficulty;
  timeLimit?: number; // seconds
  maxScore: number;
  isActive: boolean;
  createdAt: string;
}

export interface DiagnosisStep {
  id: string;
  order: number;
  description: string;
  action: string;
  expectedObservation?: string;
  score: number;
}

export interface Solution {
  description: string;
  steps: string[];
  preventiveMeasures: string[];
}

export interface DiagnosisSession {
  id: string;
  scenarioId: string;
  userId: string;
  startTime: string;
  endTime?: string;
  measurements: Measurement[];
  diagnosis: Diagnosis | null;
  score: number;
  maxScore: number;
  status: ExperimentStatus;
}

export interface Measurement {
  id: string;
  nodeId: string;
  type: 'voltage' | 'current' | 'signal' | 'resistance';
  value: number;
  unit: string;
  timestamp: string;
}

export interface Diagnosis {
  faultComponentId?: string;
  faultConnectionId?: string;
  faultType: FaultType;
  reasoning: string;
  isCorrect: boolean;
}

// ============================================
// 飞行仿真相关
// ============================================

export type FlightMode = 'hover' | 'auto-land' | 'manual' | 'mission';

export interface FlightState {
  position: { x: number; y: number; z: number };
  velocity: { x: number; y: number; z: number };
  orientation: { roll: number; pitch: number; yaw: number };
  angularVelocity: { x: number; y: number; z: number };
  motors: number[]; // 4个电机的转速
  battery: number; // 电池百分比
  status: 'disarmed' | 'armed' | 'flying';
}

export interface FlightControlInput {
  throttle: number; // 0-1
  yaw: number; // -1 to 1
  pitch: number; // -1 to 1
  roll: number; // -1 to 1
}

export interface FlightSession {
  id: string;
  experimentId: string;
  userId: string;
  startTime: string;
  endTime?: string;
  initialState: FlightState;
  finalState?: FlightState;
  controlInputs: FlightControlInput[];
  maxHeight: number;
  flightTime: number;
  score: number;
  maxScore: number;
  status: ExperimentStatus;
}

// ============================================
// 实验相关
// ============================================

export interface Experiment {
  id: string;
  classId: string;
  title: string;
  description: string;
  moduleType: ModuleType;
  difficulty: Difficulty;
  allowedAttempts: number;
  timeLimit?: number; // minutes
  scoringRules: ScoringRule[];
  initialState: Record<string, any>;
  createdBy: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ScoringRule {
  id: string;
  type: 'completion' | 'accuracy' | 'time-bonus' | 'correctness';
  description: string;
  points: number;
  condition: Record<string, any>;
}

export interface ExperimentSession {
  id: string;
  experimentId: string;
  userId: string;
  attemptNumber: number;
  startTime: string;
  endTime?: string;
  status: ExperimentStatus;
  score: number;
  maxScore: number;
  timeSpent: number; // seconds
  stateSnapshot?: Record<string, any>;
  result?: Record<string, any>;
  errors?: string[];
}

// ============================================
// 成绩相关
// ============================================

export interface Score {
  id: string;
  userId: string;
  experimentId: string;
  score: number;
  maxScore: number;
  percentage: number;
  completedAt: string;
  timeSpent: number;
  attemptNumber: number;
}

export interface LeaderboardEntry {
  rank: number;
  user: {
    id: string;
    name: string;
    class?: string;
  };
  score: number;
  maxScore: number;
  completedAt: string;
  timeSpent: number;
}

// ============================================
// 学习相关
// ============================================

export interface Lesson {
  id: string;
  moduleType: ModuleType;
  title: string;
  description: string;
  content: LessonContent[];
  exercises: Exercise[];
  estimatedTime: number; // minutes
  prerequisites?: string[];
  tags?: string[];
  order: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LessonContent {
  id: string;
  type: 'text' | 'image' | 'video' | 'diagram' | 'quiz';
  title: string;
  content: string;
  mediaUrl?: string;
  order: number;
}

export interface Exercise {
  id: string;
  type: 'multiple-choice' | 'fill-blank' | 'practical' | 'diagnosis';
  question: string;
  options?: string[];
  correctAnswer: string | string[];
  hints?: string[];
  points: number;
  order: number;
}

export interface Progress {
  userId: string;
  moduleType: ModuleType;
  completedLessons: string[];
  currentLesson?: string;
  totalLessons: number;
  completedExercises: string[];
  totalExercises: number;
  averageScore: number;
  totalTimeSpent: number; // minutes
  lastAccessedAt: string;
}

// ============================================
// API响应
// ============================================

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: ApiError;
  meta?: ApiResponseMeta;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, any>;
}

export interface ApiResponseMeta {
  timestamp: string;
  version: string;
  requestId?: string;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: PaginationMeta;
}
