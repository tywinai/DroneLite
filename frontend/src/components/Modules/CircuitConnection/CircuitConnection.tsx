/**
 * Circuit Connection Module
 *
 * Interactive circuit diagram editor with real-time validation,
 * compatibility checking, and multi-layer views for power, signal, and sensor connections.
 */

import React, { useState } from 'react'
import { designTokens } from '../../../types/design-system'
import { PortType, ConnectionState } from '../../../types/drone'

const CircuitConnectionModule: React.FC = () => {
  const [viewLayer, setViewLayer] = useState<'power' | 'signal' | 'all'>('all')
  const [zoom, setZoom] = useState(100)

  const viewLayers = [
    { id: 'power', name: '电源层', nameEn: 'POWER' },
    { id: 'signal', name: '信号层', nameEn: 'SIGNAL' },
    { id: 'all', name: '全览', nameEn: 'ALL' },
  ]

  const circuitComponents = [
    {
      id: 'battery',
      name: '电池',
      nameEn: 'BATTERY',
      x: 100,
      y: 150,
      ports: [
        { id: 'pos', type: PortType.POWER_POSITIVE, isInput: false },
        { id: 'neg', type: PortType.POWER_NEGATIVE, isInput: false },
      ],
    },
    {
      id: 'pdb',
      name: 'PDB',
      nameEn: 'PDB',
      x: 250,
      y: 150,
      ports: [
        { id: 'in_pos', type: PortType.POWER_POSITIVE, isInput: true },
        { id: 'in_neg', type: PortType.POWER_NEGATIVE, isInput: true },
        { id: 'out1_pos', type: PortType.POWER_POSITIVE, isInput: false },
        { id: 'out1_neg', type: PortType.POWER_NEGATIVE, isInput: false },
      ],
    },
    {
      id: 'fc',
      name: '飞控',
      nameEn: 'FLIGHT CONTROLLER',
      x: 400,
      y: 150,
      ports: [
        { id: 'bat_pos', type: PortType.POWER_POSITIVE, isInput: true },
        { id: 'bat_neg', type: PortType.POWER_NEGATIVE, isInput: true },
        { id: 'm1', type: PortType.PWM_SIGNAL, isInput: false },
        { id: 'm2', type: PortType.PWM_SIGNAL, isInput: false },
        { id: 'm3', type: PortType.PWM_SIGNAL, isInput: false },
        { id: 'm4', type: PortType.PWM_SIGNAL, isInput: false },
        { id: 'uart1', type: PortType.UART, isInput: false },
      ],
    },
    {
      id: 'esc1',
      name: '电调1',
      nameEn: 'ESC 1',
      x: 250,
      y: 280,
      ports: [
        { id: 'in_pos', type: PortType.POWER_POSITIVE, isInput: true },
        { id: 'in_neg', type: PortType.POWER_NEGATIVE, isInput: true },
        { id: 'signal', type: PortType.PWM_SIGNAL, isInput: true },
      ],
    },
    {
      id: 'gps',
      name: 'GPS',
      nameEn: 'GPS',
      x: 550,
      y: 200,
      ports: [
        { id: 'tx', type: PortType.UART, isInput: false },
        { id: 'rx', type: PortType.UART, isInput: true },
        { id: 'power', type: PortType.POWER_POSITIVE, isInput: true },
      ],
    },
  ]

  const connections = [
    {
      id: 'conn1',
      source: 'battery',
      sourcePort: 'pos',
      target: 'pdb',
      targetPort: 'in_pos',
      state: ConnectionState.VALID,
    },
    {
      id: 'conn2',
      source: 'battery',
      sourcePort: 'neg',
      target: 'pdb',
      targetPort: 'in_neg',
      state: ConnectionState.VALID,
    },
    {
      id: 'conn3',
      source: 'fc',
      sourcePort: 'm1',
      target: 'esc1',
      targetPort: 'signal',
      state: ConnectionState.VALID,
    },
    {
      id: 'conn4',
      source: 'gps',
      sourcePort: 'tx',
      target: 'fc',
      targetPort: 'uart1',
      state: ConnectionState.WARNING,
    },
  ]

  const getPortColor = (type: PortType) => {
    switch (type) {
      case PortType.POWER_POSITIVE:
        return designTokens.colors.circuit.positive
      case PortType.POWER_NEGATIVE:
        return designTokens.colors.circuit.negative
      case PortType.GROUND:
        return designTokens.colors.circuit.ground
      default:
        return designTokens.colors.circuit.signal
    }
  }

  const getConnectionColor = (state: ConnectionState) => {
    switch (state) {
      case ConnectionState.VALID:
        return designTokens.colors.secondary[500]
      case ConnectionState.WARNING:
        return designTokens.colors.accent[500]
      case ConnectionState.INVALID:
        return designTokens.colors.critical[500]
      default:
        return designTokens.colors.base[600]
    }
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
            电路连接
          </h1>
          <div
            style={{
              fontFamily: designTokens.font.mono,
              fontSize: designTokens.typography.body.small.size,
              color: designTokens.colors.base[600],
              marginTop: '4px',
            }}
          >
            CIRCUIT DIAGRAM EDITOR | 4/12 连接
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            style={{
              fontFamily: designTokens.font.body,
              fontSize: designTokens.typography.body.small.size,
              fontWeight: 500,
              color: designTokens.colors.secondary[500],
              background: `${designTokens.colors.secondary[500]}20`,
              border: `1px solid ${designTokens.colors.secondary[500]}`,
              borderRadius: designTokens.radius.sm,
              padding: '8px 16px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span>✓</span>
            检查连线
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
            ↺ 重置
          </button>
          <button
            style={{
              fontFamily: designTokens.font.body,
              fontSize: designTokens.typography.body.small.size,
              fontWeight: 500,
              color: designTokens.colors.base[50],
              background: designTokens.colors.primary[600],
              border: 'none',
              borderRadius: designTokens.radius.sm,
              padding: '8px 16px',
              cursor: 'pointer',
            }}
          >
            💾 保存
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
        {/* Component Toolbar */}
        <div
          style={{
            width: '200px',
            background: designTokens.colors.base[800],
            borderRight: `1px solid ${designTokens.colors.base[600]}`,
            overflowY: 'auto',
            padding: '16px',
          }}
        >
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
            组件库
          </div>

          {['电机', '电调', '飞控', '电池', 'GPS', '接收机'].map((item) => (
            <div
              key={item}
              style={{
                padding: '12px',
                background: designTokens.colors.base[700],
                border: `1px solid ${designTokens.colors.base[600]}`,
                borderRadius: designTokens.radius.sm,
                marginBottom: '8px',
                cursor: 'grab',
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.body.small.size,
                color: designTokens.colors.base[50],
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <span style={{ opacity: 0.7 }}>▢</span>
              {item}
            </div>
          ))}
        </div>

        {/* Circuit Canvas */}
        <div
          style={{
            flex: 1,
            position: 'relative',
            background: designTokens.colors.base[800],
            overflow: 'hidden',
          }}
        >
          {/* Technical Grid */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: `
                linear-gradient(${designTokens.colors.base[700]}1px, transparent 1px),
                linear-gradient(90deg, ${designTokens.colors.base[700]}1px, transparent 1px)
              `,
              backgroundSize: '20px 20px',
              opacity: 0.3,
            }}
          />

          {/* View Layer Controls */}
          <div
            style={{
              position: 'absolute',
              top: '24px',
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              gap: '8px',
              padding: '8px',
              background: `${designTokens.colors.base[900]}90`,
              backdropFilter: 'blur(8px)',
              borderRadius: designTokens.radius.md,
              border: `1px solid ${designTokens.colors.base[600]}`,
              zIndex: 10,
            }}
          >
            {viewLayers.map((layer) => (
              <button
                key={layer.id}
                onClick={() => setViewLayer(layer.id as any)}
                style={{
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  fontWeight: 500,
                  color: viewLayer === layer.id ? designTokens.colors.primary[400] : designTokens.colors.base[400],
                  background: viewLayer === layer.id
                    ? `${designTokens.colors.primary[600]}20`
                    : 'transparent',
                  border: viewLayer === layer.id
                    ? `1px solid ${designTokens.colors.primary[600]}`
                    : '1px solid transparent',
                  borderRadius: designTokens.radius.sm,
                  padding: '8px 16px',
                  cursor: 'pointer',
                  transition: 'all 150ms ease-out',
                }}
              >
                {layer.name}
              </button>
            ))}
          </div>

          {/* Zoom Controls */}
          <div
            style={{
              position: 'absolute',
              bottom: '24px',
              right: '24px',
              display: 'flex',
              gap: '8px',
              zIndex: 10,
            }}
          >
            <button
              onClick={() => setZoom(Math.max(50, zoom - 25))}
              style={{
                width: '36px',
                height: '36px',
                background: `${designTokens.colors.base[700]}90`,
                backdropFilter: 'blur(8px)',
                border: `1px solid ${designTokens.colors.base[600]}`,
                borderRadius: designTokens.radius.sm,
                color: designTokens.colors.base[50],
                cursor: 'pointer',
                fontSize: '18px',
                fontFamily: designTokens.font.display,
              }}
            >
              −
            </button>
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                fontFamily: designTokens.font.mono,
                fontSize: designTokens.typography.body.small.size,
                color: designTokens.colors.base[50],
                background: `${designTokens.colors.base[700]}90`,
                backdropFilter: 'blur(8px)',
                border: `1px solid ${designTokens.colors.base[600]}`,
                borderRadius: designTokens.radius.sm,
                padding: '0 12px',
              }}
            >
              {zoom}%
            </span>
            <button
              onClick={() => setZoom(Math.min(200, zoom + 25))}
              style={{
                width: '36px',
                height: '36px',
                background: `${designTokens.colors.base[700]}90`,
                backdropFilter: 'blur(8px)',
                border: `1px solid ${designTokens.colors.base[600]}`,
                borderRadius: designTokens.radius.sm,
                color: designTokens.colors.base[50],
                cursor: 'pointer',
                fontSize: '18px',
                fontFamily: designTokens.font.display,
              }}
            >
              +
            </button>
          </div>

          {/* Circuit Diagram */}
          <svg
            width="100%"
            height="100%"
            viewBox="0 0 700 400"
            style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'center', transition: 'transform 300ms cubic-bezier(0.4, 0, 0.2, 1)' }}
          >
            {/* Connections */}
            {connections.map((conn) => {
              const sourceComp = circuitComponents.find(c => c.id === conn.source)
              const targetComp = circuitComponents.find(c => c.id === conn.target)

              if (!sourceComp || !targetComp) return null

              return (
                <g key={conn.id}>
                  <path
                    d={`M${sourceComp.x + 60} ${sourceComp.y + 40} Q${(sourceComp.x + targetComp.x) / 2} ${sourceComp.y + 40} ${targetComp.x - 30} ${targetComp.y + 40}`}
                    stroke={getConnectionColor(conn.state)}
                    strokeWidth="3"
                    fill="none"
                    strokeDasharray={conn.state === ConnectionState.WARNING ? "8 4" : "none"}
                  />
                  {/* Connection indicator */}
                  <circle
                    cx={(sourceComp.x + targetComp.x) / 2}
                    cy={sourceComp.y + 40}
                    r="4"
                    fill={getConnectionColor(conn.state)}
                  />
                </g>
              )
            })}

            {/* Components */}
            {circuitComponents.map((comp) => (
              <g key={comp.id} transform={`translate(${comp.x}, ${comp.y})`}>
                {/* Component body */}
                <rect
                  x="0"
                  y="0"
                  width="120"
                  height="70"
                  fill={designTokens.colors.base[700]}
                  stroke={designTokens.colors.base[500]}
                  strokeWidth="2"
                  rx="4"
                />
                {/* Component icon */}
                <circle
                  cx="20"
                  cy="20"
                  r="6"
                  fill={designTokens.colors.primary[500]}
                  opacity={0.5}
                />
                {/* Component name */}
                <text
                  x="35"
                  y="28"
                  fill={designTokens.colors.base[50]}
                  fontFamily={designTokens.font.body}
                  fontSize="12"
                  fontWeight="500"
                >
                  {comp.name}
                </text>
                <text
                  x="35"
                  y="44"
                  fill={designTokens.colors.base[600]}
                  fontFamily={designTokens.font.mono}
                  fontSize="10"
                >
                  {comp.nameEn}
                </text>

                {/* Input ports (left) */}
                {comp.ports.filter(p => p.isInput).map((port, idx) => (
                  <rect
                    key={port.id}
                    x="-8"
                    y={20 + idx * 25}
                    width="8"
                    height="8"
                    fill={getPortColor(port.type)}
                    stroke={designTokens.colors.base[600]}
                  />
                ))}

                {/* Output ports (right) */}
                {comp.ports.filter(p => !p.isInput).map((port, idx) => (
                  <rect
                    key={port.id}
                    x={120}
                    y={20 + idx * 25}
                    width="8"
                    height="8"
                    fill={getPortColor(port.type)}
                    stroke={designTokens.colors.base[600]}
                  />
                ))}
              </g>
            ))}
          </svg>
        </div>

        {/* Property Panel */}
        <div
          style={{
            width: '280px',
            background: designTokens.colors.base[800],
            borderLeft: `1px solid ${designTokens.colors.base[600]}`,
            overflowY: 'auto',
          }}
        >
          {/* Connection Status */}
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
              连接状态
            </div>

            <div
              style={{
                display: 'grid',
                gap: '8px',
                marginBottom: '24px',
              }}
            >
              {[
                { status: 'valid', label: '有效连接', color: designTokens.colors.secondary[500], count: 3 },
                { status: 'warning', label: '警告', color: designTokens.colors.accent[500], count: 1 },
                { status: 'invalid', label: '错误', color: designTokens.colors.critical[500], count: 0 },
                { status: 'pending', label: '未连接', color: designTokens.colors.base[600], count: 8 },
              ].map((item) => (
                <div
                  key={item.status}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px',
                    background: designTokens.colors.base[700],
                    borderRadius: designTokens.radius.sm,
                  }}
                >
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontFamily: designTokens.font.body,
                      fontSize: designTokens.typography.body.small.size,
                      color: designTokens.colors.base[50],
                    }}
                  >
                    <span
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        background: item.color,
                      }}
                    />
                    {item.label}
                  </span>
                  <span
                    style={{
                      fontFamily: designTokens.font.mono,
                      fontSize: designTokens.typography.body.small.size,
                      color: designTokens.colors.base[50],
                    }}
                  >
                    {item.count}
                  </span>
                </div>
              ))}
            </div>

            {/* Legend */}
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
              连线图例
            </div>

            <div
              style={{
                display: 'grid',
                gap: '8px',
              }}
            >
              {[
                { type: 'positive', label: '正极 | Positive', color: designTokens.colors.circuit.positive },
                { type: 'negative', label: '负极 | Negative', color: designTokens.colors.circuit.negative },
                { type: 'signal', label: '信号 | Signal', color: designTokens.colors.circuit.signal },
                { type: 'ground', label: '地线 | Ground', color: designTokens.colors.circuit.ground },
              ].map((item) => (
                <div
                  key={item.type}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                  }}
                >
                  <div
                    style={{
                      width: '24px',
                      height: '8px',
                      background: item.color,
                      borderRadius: '2px',
                    }}
                  />
                  <span
                    style={{
                      fontFamily: designTokens.font.mono,
                      fontSize: designTokens.typography.body.tiny.size,
                      color: designTokens.colors.base[400],
                    }}
                  >
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            {/* Quick Actions */}
            <div
              style={{
                marginTop: '24px',
                paddingTop: '16px',
                borderTop: `1px solid ${designTokens.colors.base[600]}`,
              }}
            >
              <button
                style={{
                  width: '100%',
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  fontWeight: 500,
                  color: designTokens.colors.base[50],
                  background: designTokens.colors.accent[600],
                  border: 'none',
                  borderRadius: designTokens.radius.sm,
                  padding: '12px',
                  cursor: 'pointer',
                  marginBottom: '8px',
                }}
              >
                自动布线
              </button>
              <button
                style={{
                  width: '100%',
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  fontWeight: 500,
                  color: designTokens.colors.base[50],
                  background: 'transparent',
                  border: `1px solid ${designTokens.colors.base[600]}`,
                  borderRadius: designTokens.radius.sm,
                  padding: '12px',
                  cursor: 'pointer',
                }}
              >
                导出拓扑图
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default CircuitConnectionModule
