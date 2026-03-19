/**
 * Industrial Futuristic Design System
 *
 * A distinctive design language inspired by professional flight control
 * systems, engineering CAD interfaces, and industrial control panels.
 * Refined for modern web with bold hierarchy and precise interactions.
 */

import { ReactNode } from 'react'

// ============================================================================
// TYPOGRAPHY
// ============================================================================

/**
 * Primary Display Font - Technical & Bold
 * Used for headings that need visual impact
 */
export const fontDisplay = '"Rajdhani", "Oswald", system-ui, sans-serif'

/**
 * Technical Mono Font - For measurements, codes, technical labels
 */
export const fontMono = '"JetBrains Mono", "Fira Code", monospace'

/**
 * UI Body Font - Clean and readable
 */
export const fontBody = '"Inter", -apple-system, BlinkMacSystemFont, sans-serif'

/**
 * Typography Scale
 * Uses modular scale with larger steps for display hierarchy
 */
export const typography = {
  display: {
    'giant': { size: 'clamp(48px, 8vw, 96px)', weight: 700, lineHeight: 0.9 },
    'xl': { size: 'clamp(36px, 5vw, 64px)', weight: 700, lineHeight: 1 },
    'large': { size: 'clamp(28px, 4vw, 48px)', weight: 600, lineHeight: 1 },
    'medium': { size: 'clamp(20px, 2.5vw, 32px)', weight: 600, lineHeight: 1.1 },
  },
  heading: {
    'h1': { size: 'clamp(24px, 3vw, 40px)', weight: 600, lineHeight: 1.2 },
    'h2': { size: 'clamp(20px, 2.5vw, 32px)', weight: 600, lineHeight: 1.3 },
    'h3': { size: 'clamp(18px, 2vw, 24px)', weight: 500, lineHeight: 1.4 },
    'h4': { size: 'clamp(16px, 1.75vw, 20px)', weight: 500, lineHeight: 1.4 },
  },
  body: {
    'large': { size: 'clamp(16px, 1.5vw, 18px)', weight: 400 },
    'base': { size: 'clamp(14px, 1.25vw, 15px)', weight: 400 },
    'small': { size: 'clamp(13px, 1vw, 14px)', weight: 400 },
    'tiny': { size: 'clamp(12px, 0.875vw, 13px)', weight: 400 },
  },
  mono: {
    'display': { size: 'clamp(24px, 3vw, 40px)', weight: 400 },
    'large': { size: 'clamp(18px, 2vw, 24px)', weight: 400 },
    'base': { size: 'clamp(14px, 1.25vw, 15px)', weight: 400 },
    'small': { size: 'clamp(12px, 1vw, 13px)', weight: 400, letterSpacing: '0.025em' },
  },
}

// ============================================================================
// COLOR PALETTE
// ============================================================================

/**
 * Core color palette with technical precision
 * Named after industrial control systems
 */
export const colors = {
  // Dark base - Technical Interface
  base: {
    900: '#0a0d14', // Deepest background
    800: '#111620', // Main background
    700: '#1a1f2e', // Panel background
    600: '#242a3b', // Elevated panel
    500: '#303648', // Hover state
  },

  // Primary - Control Accent
  primary: {
    50: '#f0f4ff',
    100: '#e0e9ff',
    200: '#c7d5fe',
    300: '#a4b8fc',
    400: '#7695ff',
    500: '#5c7aff', // Primary interactive
    600: '#4b63e8',
    700: '#4254c9',
    800: '#3d4aa8',
    900: '#364085',
  },

  // Secondary - System Status
  secondary: {
    50: '#e6fff0',
    100: '#b3ffe6',
    200: '#55ffcc',
    300: '#00e6b3',
    400: '#00cc9d',
    500: '#00b288', // Success/Active
    600: '#008f6e',
    700: '#006f56',
    800: '#005440',
    900: '#003a2d',
  },

  // Accent - Warning/Attention
  accent: {
    50: '#fff4e6',
    100: '#ffe0b3',
    200: '#ffcc80',
    300: '#ffb84d',
    400: '#ffa319',
    500: '#ff8f00', // Warning
    600: '#cc7300',
    700: '#995600',
    800: '#663d00',
    900: '#331f00',
  },

  // Critical - Error/Danger
  critical: {
    50: '#ffe6e6',
    100: '#ffb3b3',
    200: '#ff8080',
    300: '#ff4d4d',
    400: '#ff1919',
    500: '#cc0000', // Error
    600: '#a30000',
    700: '#7a0000',
    800: '#520000',
    900: '#290000',
  },

  // Circuit wiring colors (color-blind friendly)
  circuit: {
    positive: '#ff4444', // Red with higher saturation
    negative: '#2a2a35', // Dark not pure black, with + symbols
    signal: '#5c7aff',
    ground: '#10b981',
  },

  // Status indicators
  status: {
    online: '#00e6b3',
    offline: '#8b949e',
    warning: '#ff8f00',
    error: '#cc0000',
    unknown: '#8b949e',
  },

  // Data visualization
  data: {
    series: [
      '#5c7aff',
      '#00e6b3',
      '#ff8f00',
      '#cc0000',
      '#a855f7',
      '#ec4899',
    ],
  },
}

// ============================================================================
// SPACING SYSTEM
// ============================================================================

/**
 * Modular spacing using powers of 2
 * 1 base unit = 4px
 */
export const spacing = {
  0: '0',
  1: '0.25rem', // 4px
  2: '0.5rem', // 8px
  3: '0.75rem', // 12px
  4: '1rem', // 16px
  5: '1.25rem', // 20px
  6: '1.5rem', // 24px
  8: '2rem', // 32px
  10: '2.5rem', // 40px
  12: '3rem', // 48px
  16: '4rem', // 64px
  20: '5rem', // 80px
  24: '6rem', // 96px
  32: '8rem', // 128px
  40: '10rem', // 160px
  48: '12rem', // 192px
  64: '16rem', // 256px
}

// ============================================================================
// BORDER RADIUS
// ============================================================================

/**
 * Minimalist radius - sharp but not harsh
 * Industrial precision
 */
export const radius = {
  none: '0',
  'xs': '0.125rem', // 2px - Small elements
  'sm': '0.25rem', // 4px - Buttons, inputs
  'md': '0.5rem', // 8px - Cards, panels
  'lg': '0.75rem', // 12px - Modals, larger cards
  'xl': '1rem', // 16px - Special containers
}

// ============================================================================
// SHADOWS
// ============================================================================

/**
 * Multi-layered shadows for depth
 * Uses both color shadow and ambient light
 */
export const shadow = {
  // Subtle shadow for elevated elements
  'sm': '0 1px 2px rgba(0, 0, 0, 0.05), 0 0 1px rgba(0, 0, 0, 0.03)',

  // Standard shadow
  'base': '0 1px 3px rgba(0, 0, 0, 0.08), 0 2px 8px rgba(0, 0, 0, 0.04)',

  // Raised element
  'md': '0 4px 12px rgba(0, 0, 0, 0.12), 0 2px 4px rgba(0, 0, 0, 0.06)',

  // Floating element
  'lg': '0 12px 24px rgba(0, 0, 0, 0.15), 0 4px 8px rgba(0, 0, 0, 0.08)',

  // Modal/overlay
  'xl': '0 24px 48px rgba(0, 0, 0, 0.2), 0 8px 16px rgba(0, 0, 0, 0.1)',

  // Glow effect for active elements
  'glow': '0 0 20px rgba(92, 122, 255, 0.3), 0 0 40px rgba(92, 122, 255, 0.1)',

  // Inner shadow for inset elements
  'inset': 'inset 0 1px 2px rgba(0, 0, 0, 0.08), inset 0 0 4px rgba(0, 0, 0, 0.04)',

  // Neon glow for critical elements
  'glow-accent': '0 0 24px rgba(255, 143, 0, 0.4)',
  'glow-critical': '0 0 24px rgba(204, 0, 0, 0.4)',
}

// ============================================================================
// ANIMATIONS
// ============================================================================

/**
 * Easing functions for natural motion
 */
export const easing = {
  // Smooth and predictable
  'ease-out': 'cubic-bezier(0.215, 0.61, 0.355, 1)',
  // Quick entry, slow exit
  'ease-in': 'cubic-bezier(0.55, 0.055, 0.675, 0.19)',
  // Both ends slow
  'ease-in-out': 'cubic-bezier(0.645, 0.045, 0.355, 1)',
  // Bouncy and playful
  'bounce': 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
  // Sharp and snappy
  'snap': 'cubic-bezier(0.07, 0.95, 0.6, 1)',
  // Linear
  'linear': 'linear',
}

/**
 * Animation durations
 */
export const duration = {
  'fast': '150ms',
  'base': '300ms',
  'slow': '500ms',
  'slower': '700ms',
}

// ============================================================================
// Z-INDEX LAYERS
// ============================================================================

/**
 * Explicit z-index scale for predictability
 */
export const zIndex = {
  dropdown: 10,
  tooltip: 20,
  modal: 30,
  popover: 25,
  notification: 40,
  'notification-stack': 41,
  'fullscreen': 50,
  'toast-stack': 60,
}

// ============================================================================
// BREAKPOINTS
// ============================================================================

export const breakpoints = {
  'sm': '640px',
  'md': '768px',
  'lg': '1024px',
  'xl': '1280px',
  '2xl': '1536px',
}

// ============================================================================
// LAYOUT
// ============================================================================

/**
 * Container widths
 */
export const container = {
  'sm': '640px',
  'md': '768px',
  'lg': '1024px',
  'xl': '1280px',
  'full': '100%',
}

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

/**
 * Button variants
 */
export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl'

/**
 * Status types
 */
export type Status = 'online' | 'offline' | 'warning' | 'error'

/**
 * Card elevation
 */
export type CardElevation = 'none' | 'sm' | 'md' | 'lg'

/**
 * Animation trigger types
 */
export type AnimationTrigger = 'hover' | 'focus' | 'active' | 'mounted'

// ============================================================================
// UTILITIES
// ============================================================================

/**
 * Get status color
 */
export const getStatusColor = (status: Status): string => {
  return colors.status[status]
}

/**
 * Get circuit color by type
 */
export const getCircuitColor = (type: 'positive' | 'negative' | 'signal' | 'ground'): string => {
  return colors.circuit[type]
}

/**
 * Get elevation shadow
 */
export const getElevation = (elevation: CardElevation): string => {
  switch (elevation) {
    case 'none':
      return 'none'
    case 'sm':
      return shadow.sm
    case 'md':
      return shadow.md
    case 'lg':
      return shadow.lg
  }
}

// ============================================================================
// DESIGN TOKENS EXPORT
// ============================================================================

/**
 * Complete design system tokens
 */
export const designTokens = {
  font: {
    display: fontDisplay,
    mono: fontMono,
    body: fontBody,
  },
  typography,
  colors,
  spacing,
  radius,
  shadow,
  easing,
  duration,
  zIndex,
  breakpoints,
  container,
}

export default designTokens
