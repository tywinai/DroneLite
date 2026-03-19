/**
 * 无人机组件数据模型
 */

export interface ComponentPort {
  id: string;
  type: 'power' | 'signal' | 'data';
  subtype: 'positive' | 'negative' | 'pwm' | 'uart' | 'i2c' | 'spi' | 'can' | 'sbus';
  maxVoltage?: number;
  maxCurrent?: number;
  description: string;
}

export interface Component {
  id: string;
  name: string;
  type: 'motor' | 'propeller' | 'esc' | 'fc' | 'sensor' | 'gps' | 'battery' | 'pd' | 'receiver' | 'camera';
  category: string;
  description: string;
  icon: string;

  electrical: {
    voltage: { min: number; max: number; nominal: number };
    current?: { min: number; max: number; nominal: number };
    power?: number;
    capacity?: number;
    dischargeRate?: number;
    kv?: number;
  };

  physical: {
    weight: number;
    dimensions?: string;
    mountType?: string;
  };

  ports: ComponentPort[];

  constraints: {
    minBatteryCells?: number;
    maxBatteryCells?: number;
    compatibleMotorKv?: { min: number; max: number };
    compatiblePropSize?: string[];
  };

  educational: {
    keyPoints: string[];
    commonFaults: string[];
    safetyNotes: string[];
  };
}

export interface CircuitConnection {
  id: string;
  fromComponentId: string;
  fromPortId: string;
  toComponentId: string;
  toPortId: string;
  valid: boolean;
  validationError?: string;
}

export interface CircuitTopology {
  id: string;
  name: string;
  components: { componentId: string; position: { x: number; y: number } }[];
  connections: CircuitConnection[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ValidationResult {
  valid: boolean;
  errors: Array<{
    severity: 'error' | 'warning' | 'info';
    message: string;
    component?: string;
    connection?: string;
  }>;
  score: number;
}
