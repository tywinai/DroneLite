/**
 * Flight Simulation Module
 *
 * Simplified flight simulation with basic controls, telemetry display,
 * and parameter visualization for flight practice.
 */

import React, { useState } from 'react'
import { designTokens } from '../../../types/design-system'

const FlightSimulationModule: React.FC = () => {
  const [flightMode, setFlightMode] = useState<'hover' | 'forward' | 'return'>('hover')
  const [isPaused, setIsPaused] = useState(false)
  const [showConfig, setShowConfig] = useState(false)

  const flightModes = [
    { id: 'hover', name: '悬停', nameEn: 'HOVER', icon: '●' },
    { id: 'forward', name: '前飞', nameEn: 'FORWARD', icon: '▶' },
    { id: 'return', name: '返航', nameEn: 'RETURN', icon: '◀' },
  ]

  const flightData = {
    altitude: 2.5,
    speed: 0,
    battery: 75,
    voltage: 11.8,
    motors: [82, 80, 83, 81],
    gps: 8,
    mode: 'ALT_HOLD',
    pid: { p: 0.8, i: 0.05, d: 0.02 },
  }

  const environmentSettings = {
    weather: 'sunny',
    wind: 'none',
    time: 'day',
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: designTokens.colors.base[900],
      }}
    >
      {/* Module Header */}
      <div
        style={{
          height: '64px',
          borderBottom: `1px solid ${designTokens.colors.base[600]}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 24px',
        }}
      >
        <div>
          <h1
            style={{
              fontFamily: designTokens.font.display,
              fontSize: designTokens.typography.display.medium.size,
              fontWeight: 600,
              color: designTokens.colors.base[50],
              letterSpacing: '0.025em',
              margin: 0,
            }}
          >
            飞行仿真
          </h1>
          <div
            style={{
              fontFamily: designTokens.font.mono,
              fontSize: designTokens.typography.body.small.size,
              color: designTokens.colors.base[600],
              marginTop: '4px',
            }}
          >
            FLIGHT SIMULATION | ALT_HOLD模式
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={() => setIsPaused(!isPaused)}
            style={{
              fontFamily: designTokens.font.body,
              fontSize: designTokens.typography.body.small.size,
              fontWeight: 500,
              color: isPaused ? designTokens.colors.accent[500] : designTokens.colors.base[50],
              background: isPaused ? `${designTokens.colors.accent[500]}20` : 'transparent',
              border: `1px solid ${designTokens.colors.base[600]}`,
              borderRadius: designTokens.radius.sm,
              padding: '8px 16px',
              cursor: 'pointer',
            }}
          >
            {isPaused ? '⏸ 继续' : '⏸ 暂停'}
          </button>
          <button
            style={{
              fontFamily: designTokens.font.body,
              fontSize: designTokens.typography.body.small.size,
              fontWeight: 500,
              color: designTokens.colors.base[50],
              background: 'transparent',
              border: `1px solid ${designTokens.colors.base[600]}`,
              borderRadius: designTokens.radius.sm,
              padding: '8px 16px',
              cursor: 'pointer',
            }}
          >
            ↺ 复位
          </button>
          <button
            onClick={() => setShowConfig(!showConfig)}
            style={{
              fontFamily: designTokens.font.body,
              fontSize: designTokens.typography.body.small.size,
              fontWeight: 500,
              color: designTokens.colors.base[50],
              background: 'transparent',
              border: `1px solid ${designTokens.colors.base[600]}`,
              borderRadius: designTokens.radius.sm,
              padding: '8px 16px',
              cursor: 'pointer',
            }}
          >
            ⚙ 参数
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div
        style={{
          display: 'flex',
          flex: 1,
          overflow: 'hidden',
        }}
      >
        {/* Left Panel - Controls */}
        <div
          style={{
            width: '280px',
            background: designTokens.colors.base[800],
            borderRight: `1px solid ${designTokens.colors.base[600]}`,
            overflowY: 'auto',
            padding: '16px',
          }}
        >
          {/* Flight Modes */}
          <div
            style={{
              fontFamily: designTokens.font.body,
              fontSize: designTokens.typography.body.small.size,
              fontWeight: 500,
              color: designTokens.colors.base[400],
              marginBottom: '12px',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
            }}
          >
            飞行模式
          </div>

          {flightModes.map((mode) => (
            <button
              key={mode.id}
              onClick={() => setFlightMode(mode.id as any)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px',
                marginBottom: '8px',
                background: flightMode === mode.id
                  ? `${designTokens.colors.primary[600]}20`
                  : 'transparent',
                border: flightMode === mode.id
                  ? `1px solid ${designTokens.colors.primary[600]}`
                  : '1px solid transparent',
                borderRadius: designTokens.radius.sm,
                cursor: 'pointer',
              }}
            >
              <span style={{ fontSize: '18px' }}>{mode.icon}</span>
              <div>
                <div
                  style={{
                    fontFamily: designTokens.font.body,
                    fontSize: designTokens.typography.body.small.size,
                    fontWeight: 500,
                    color: flightMode === mode.id ? designTokens.colors.base[50] : designTokens.colors.base[400],
                  }}
                >
                  {mode.name}
                </div>
                <div
                  style={{
                    fontFamily: designTokens.font.mono,
                    fontSize: designTokens.typography.body.tiny.size,
                    color: designTokens.colors.base[600],
                  }}
                >
                  {mode.nameEn}
                </div>
              </div>
            </button>
          ))}

          {/* Control Panel */}
          <div
            style={{
              marginTop: '24px',
              fontFamily: designTokens.font.body,
              fontSize: designTokens.typography.body.small.size,
              fontWeight: 500,
              color: designTokens.colors.base[400],
              marginBottom: '12px',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
            }}
          >
            控制面板
          </div>

          {/* Throttle */}
          <div style={{ marginBottom: '20px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '8px',
              }}
            >
              <div
                style={{
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  color: designTokens.colors.base[50],
                }}
              >
                油门
              </div>
              <div
                style={{
                  fontFamily: designTokens.font.mono,
                  fontSize: designTokens.typography.body.small.size,
                  color: designTokens.colors.secondary[500],
                }}
              >
                50%
              </div>
            </div>
            <div
              style={{
                height: '24px',
                background: designTokens.colors.base[700],
                borderRadius: designTokens.radius.xs,
                overflow: 'hidden',
                position: 'relative',
              }}
            >
              <div
                style={{
                  width: '50%',
                  height: '100%',
                  background: designTokens.colors.primary[600],
                  borderRadius: designTokens.radius.xs,
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '0',
                  bottom: '0',
                  width: '2px',
                  background: designTokens.colors.base[50],
                  transform: 'translateX(-50%)',
                }}
              />
            </div>
          </div>

          {/* Pitch */}
          <div style={{ marginBottom: '20px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '8px',
              }}
            >
              <div
                style={{
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  color: designTokens.colors.base[50],
                }}
              >
                俯仰
              </div>
              <div
                style={{
                  fontFamily: designTokens.font.mono,
                  fontSize: designTokens.typography.body.small.size,
                  color: designTokens.colors.base[50],
                }}
              >
                -2%
              </div>
            </div>
            <div
              style={{
                height: '24px',
                background: designTokens.colors.base[700],
                borderRadius: designTokens.radius.xs,
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  width: '48%',
                  height: '100%',
                  background: designTokens.colors.accent[500],
                }}
              />
              <div
                style={{
                  flex: 1,
                  height: '2px',
                  background: designTokens.colors.base[50],
                }}
              />
            </div>
          </div>

          {/* Roll */}
          <div style={{ marginBottom: '20px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '8px',
              }}
            >
              <div
                style={{
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  color: designTokens.colors.base[50],
                }}
              >
                横滚
              </div>
              <div
                style={{
                  fontFamily: designTokens.font.mono,
                  fontSize: designTokens.typography.body.small.size,
                  color: designTokens.colors.base[50],
                }}
              >
                1%
              </div>
            </div>
            <div
              style={{
                height: '24px',
                background: designTokens.colors.base[700],
                borderRadius: designTokens.radius.xs,
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  flex: 1,
                  height: '2px',
                  background: designTokens.colors.base[50],
                }}
              />
              <div
                style={{
                  width: '2%',
                  height: '100%',
                  background: designTokens.colors.primary[500],
                }}
              />
            </div>
          </div>

          {/* Yaw */}
          <div style={{ marginBottom: '20px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '8px',
              }}
            >
              <div
                style={{
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  color: designTokens.colors.base[50],
                }}
              >
                偏航
              </div>
              <div
                style={{
                  fontFamily: designTokens.font.mono,
                  fontSize: designTokens.typography.body.small.size,
                  color: designTokens.colors.base[50],
                }}
              >
                0%
              </div>
            </div>
            <div
              style={{
                height: '24px',
                background: designTokens.colors.base[700],
                borderRadius: designTokens.radius.xs,
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  flex: 1,
                  height: '2px',
                  background: designTokens.colors.base[50],
                }}
              />
            </div>
          </div>

          {/* Switches */}
          <div
            style={{
              marginTop: '24px',
              fontFamily: designTokens.font.body,
              fontSize: designTokens.typography.body.small.size,
              fontWeight: 500,
              color: designTokens.colors.base[400],
              marginBottom: '12px',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
            }}
          >
            开关
          </div>

          {[
            { label: '定高', enabled: true },
            { label: '定点', enabled: true },
            { label: '返航', enabled: false },
          ].map((item) => (
            <div
              key={item.label}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 0',
                borderBottom: `1px solid ${designTokens.colors.base[700]}`,
              }}
            >
              <span
                style={{
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  color: designTokens.colors.base[50],
                }}
              >
                {item.label}
              </span>
              <div
                style={{
                  width: '36px',
                  height: '20px',
                  background: item.enabled ? designTokens.colors.secondary[500] : designTokens.colors.base[700],
                  borderRadius: '10px',
                  position: 'relative',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: '2px',
                    left: item.enabled ? '18px' : '2px',
                    width: '16px',
                    height: '16px',
                    background: designTokens.colors.base[50],
                    borderRadius: '50%',
                    transition: 'left 150ms ease-out',
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Center - Flight View */}
        <div
          style={{
            flex: 1,
            position: 'relative',
            background: designTokens.colors.base[800],
          }}
        >
          {/* Sky gradient */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `linear-gradient(to bottom, #87CEEB 0%, #B0E0E6 60%, #90EE90 60%, #228B22 100%)`,
              opacity: 0.3,
            }}
          />

          {/* Grid */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `
                linear-gradient(${designTokens.colors.base[700]}1px, transparent 1px),
                linear-gradient(90deg, ${designTokens.colors.base[700]}1px, transparent 1px)
              `,
              backgroundSize: '40px 40px',
              opacity: 0.2,
            }}
          />

          {/* Drone View */}
          <div
            style={{
              position: 'absolute',
              inset: '80px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg
              width="300"
              height="300"
              viewBox="0 0 300 300"
            >
              {/* Drone frame */}
              <rect
                x="60"
                y="60"
                width="180"
                height="180"
                fill="none"
                stroke={designTokens.colors.base[500]}
                strokeWidth="4"
              />

              {/* Motors with propellers */}
              <circle cx="90" cy="90" r="20" fill={designTokens.colors.secondary[500]} />
              <circle cx="210" cy="90" r="20" fill={designTokens.colors.secondary[500]} />
              <circle cx="90" cy="210" r="20" fill={designTokens.colors.secondary[500]} />
              <circle cx="210" cy="210" r="20" fill={designTokens.colors.secondary[500]} />

              {/* Propellers */}
              <g opacity="0.6">
                <rect x="75" y="80" width="30" height="5" fill={designTokens.colors.base[400]} />
                <rect x="90" y="65" width="5" height="30" fill={designTokens.colors.base[400]} />
              </g>

              {/* Flight path indicator */}
              <path
                d="M 0 250 Q 50 200, 150 200 T 300 150"
                stroke={designTokens.colors.primary[500]}
                strokeWidth="2"
                strokeDasharray="8 4"
                fill="none"
              />
            </svg>
          </div>

          {/* Camera View Options */}
          <div
            style={{
              position: 'absolute',
              bottom: '24px',
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              gap: '8px',
              padding: '8px',
              background: `${designTokens.colors.base[900]}90`,
              backdropFilter: 'blur(8px)',
              borderRadius: designTokens.radius.md,
              border: `1px solid ${designTokens.colors.base[600]}`,
            }}
          >
            {[1, 2, 3, 4].map((cam) => (
              <button
                key={cam}
                style={{
                  width: '32px',
                  height: '32px',
                  background: cam === 1 ? designTokens.colors.primary[600] : 'transparent',
                  border: cam === 1 ? 'none' : `1px solid ${designTokens.colors.base[600]}`,
                  borderRadius: designTokens.radius.sm,
                  color: designTokens.colors.base[50],
                  cursor: 'pointer',
                  fontFamily: designTokens.font.mono,
                  fontSize: designTokens.typography.body.small.size,
                }}
              >
                M{cam}
              </button>
            ))}
          </div>
        </div>

        {/* Right Panel - Telemetry */}
        <div
          style={{
            width: '300px',
            background: designTokens.colors.base[800],
            borderLeft: `1px solid ${designTokens.colors.base[600]`,
            overflowY: 'auto',
          }}
        >
          <div style={{ padding: '24px' }}>
            <div
              style={{
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.body.small.size,
                fontWeight: 500,
                color: designTokens.colors.base[400],
                marginBottom: '16px',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
              }}
            >
              飞行状态
            </div>

            {/* Status Indicators */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '8px',
                marginBottom: '24px',
              }}
            >
              {[
                { label: '模式', value: flightData.mode },
                { label: '高度', value: `${flightData.altitude}m` },
                { label: '速度', value: `${flightData.speed}m/s` },
                { label: 'GPS', value: `${flightData.gps}颗` },
              ].map((item) => (
                <div
                  key={item.label}
                  style={{
                    padding: '12px',
                    background: designTokens.colors.base[700],
                    borderRadius: designTokens.radius.sm,
                  }}
                >
                  <div
                    style={{
                      fontFamily: designTokens.font.body,
                      fontSize: designTokens.typography.body.tiny.size,
                      color: designTokens.colors.base[500],
                      marginBottom: '4px',
                    }}
                  >
                    {item.label}
                  </div>
                  <div
                    style={{
                      fontFamily: designTokens.font.mono,
                      fontSize: designTokens.typography.body.base.size,
                      fontWeight: 600,
                      color: designTokens.colors.base[50],
                    }}
                  >
                    {item.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Motor Output */}
            <div
              style={{
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.body.small.size,
                fontWeight: 500,
                color: designTokens.colors.base[400],
                marginBottom: '12px',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
              }}
            >
              电机输出
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '8px',
                marginBottom: '24px',
              }}
            >
              {[
                { label: 'M1', value: flightData.motors[0] },
                { label: 'M2', value: flightData.motors[1] },
                { label: 'M3', value: flightData.motors[2] },
                { label: 'M4', value: flightData.motors[3] },
              ].map((item) => (
                <div
                  key={item.label}
                  style={{
                    padding: '8px',
                    background: designTokens.colors.base[700],
                    borderRadius: designTokens.radius.sm,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span
                      style={{
                        fontFamily: designTokens.font.mono,
                        fontSize: designTokens.typography.body.tiny.size,
                        color: designTokens.colors.base[500],
                      }}
                    >
                      {item.label}
                    </span>
                    <span
                      style={{
                        fontFamily: designTokens.font.mono,
                        fontSize: designTokens.typography.body.small.size,
                        color: designTokens.colors.secondary[500],
                      }}
                    >
                      {item.value}%
                    </span>
                  </div>
                  <div
                    style={{
                      height: '4px',
                      background: designTokens.colors.base[600],
                      borderRadius: '2px',
                      marginTop: '6px',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${item.value}%`,
                        height: '100%',
                        background: designTokens.colors.secondary[500],
                        borderRadius: '2px',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Battery */}
            <div
              style={{
                padding: '16px',
                background: `${designTokens.colors.secondary[500]}10`,
                border: `1px solid ${designTokens.colors.secondary[500]}`,
                borderRadius: designTokens.radius.sm,
                marginBottom: '24px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '12px',
                }}
              >
                <div
                  style={{
                    fontFamily: designTokens.font.body,
                    fontSize: designTokens.typography.body.small.size,
                    fontWeight: 500,
                    color: designTokens.colors.secondary[500],
                  }}
                >
                  电池状态
                </div>
                <div
                  style={{
                    fontFamily: designTokens.font.mono,
                    fontSize: designTokens.typography.body.base.size,
                    fontWeight: 600,
                    color: designTokens.colors.secondary[500],
                  }}
                >
                  {flightData.battery}%
                </div>
              </div>

              <div
                style={{
                  height: '8px',
                  background: designTokens.colors.base[600],
                  borderRadius: '4px',
                  marginBottom: '12px',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${flightData.battery}%`,
                    height: '100%',
                    background: designTokens.colors.secondary[500],
                    borderRadius: '4px',
                  }}
                />
              </div>

              <div
                style={{
                  fontFamily: designTokens.font.mono,
                  fontSize: designTokens.typography.body.small.size,
                  color: designTokens.colors.base[400],
                }}
              >
                电压: {flightData.voltage}V
              </div>
            </div>

            {/* PID Parameters */}
            <div
              style={{
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.body.small.size,
                fontWeight: 500,
                color: designTokens.colors.base[400],
                marginBottom: '12px',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
              }}
            >
              PID参数
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '8px',
                marginBottom: '24px',
              }}
            >
              {[
                { label: 'P', value: flightData.pid.p },
                { label: 'I', value: flightData.pid.i },
                { label: 'D', value: flightData.pid.d },
              ].map((item) => (
                <div
                  key={item.label}
                  style={{
                    padding: '8px',
                    background: designTokens.colors.base[700],
                    borderRadius: designTokens.radius.sm,
                    textAlign: 'center',
                  }}
                >
                  <div
                    style={{
                      fontFamily: designTokens.font.mono,
                      fontSize: designTokens.typography.body.tiny.size,
                      color: designTokens.colors.base[500],
                    }}
                  >
                    {item.label}
                  </div>
                  <div
                    style={{
                      fontFamily: designTokens.font.mono,
                      fontSize: designTokens.typography.body.small.size,
                      color: designTokens.colors.accent[500],
                    }}
                  >
                    {item.value}
                  </div>
                </div>
              ))}
            </div>

            <button
              style={{
                width: '100%',
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.body.small.size,
                fontWeight: 500,
                color: designTokens.colors.base[50],
                background: designTokens.colors.primary[600],
                border: 'none',
                borderRadius: designTokens.radius.sm,
                padding: '12px',
                cursor: 'pointer',
              }}
            >
              调整参数
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default FlightSimulationModule
