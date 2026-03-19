/**
 * Drone Component and Simulation Types - Backend
 */

// ============================================================================
// ENUMS
// ============================================================================

export enum ComponentCategory {
  FRAME = 'frame',
  MOTOR = 'motor',
  ESC = 'esc',
  PROPELLER = 'propeller',
  FLIGHT_CONTROLLER = 'flight_controller',
  SENSOR = 'sensor',
  GPS = 'gps',
  BATTERY = 'battery',
  RECEIVER = 'receiver',
  PAYLOAD = 'payload',
}

export enum PortType {
  POWER = 'power',
  SIGNAL = 'signal',
  DATA = 'data',
}

// ============================================================================
// INTERFACES
// ============================================================================

export interface ComponentPort {
  id: string;
  name: string;
  type: PortType;
  voltage_range?: [number, number];
  polarity?: 'positive' | 'negative';
  description: string;
  max_current?: number; // Amps
}

export interface DroneComponent {
  id: string;
  name: string;
  name_en: string;
  category: ComponentCategory;
  type?: string;
  icon: string;
  description: string;
  description_en: string;
  ports: ComponentPort[];
  compatible_with: ComponentCategory[];
  specifications: {
    [key: string]: number | string | boolean | number[];
  };
  teaching_level: 'beginner' | 'intermediate' | 'advanced';
  price?: number;
  tutorial_video?: string;
}

export interface DroneFrame {
  id: string;
  name: string;
  name_en: string;
  category: ComponentCategory.FRAME;
  icon: string;
  description: string;
  description_en: string;
  specifications: {
    wheelbase: number; // mm
    material: string;
    max_takeoff_weight: number; // grams
    max_payload: number; // grams
  };
  ports: ComponentPort[];
  compatible_with: ComponentCategory[];
  model3d: string;
}

// ============================================================================
// EXPORTED FUNCTIONS
// ============================================================================

export function getAllComponents(): (DroneComponent | DroneFrame)[] {
  return [];
}

export function searchComponents(query: string): (DroneComponent | DroneFrame)[] {
  return [];
}
