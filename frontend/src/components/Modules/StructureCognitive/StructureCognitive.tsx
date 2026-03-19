/**
 * Structure Cognitive Module
 *
 * Interactive 3D drone structure viewer for learning drone anatomy.
 * Features component highlighting, exploded view, and system-level filtering.
 */

import React, { useState } from 'react'
import { designTokens } from '../../../types/design-system'

const StructureCognitiveModule: React.FC = () => {
  const [explodedView, setExplodedView] = useState(false)
  const [selectedSystem, setSelectedSystem] = useState<string | null>(null)
  const [selectedComponent, setSelectedComponent] = useState<string | null>(null)

  const systems = [
    { id: 'frame', name: '机身', nameEn: 'FRAME', color: designTokens.colors.base[400] },
    { id: 'power', name: '动力', nameEn: 'POWER', color: designTokens.colors.secondary[500] },
    { id: 'fc', name: '飞控', nameEn: 'FLIGHT CONTROLLER', color: designTokens.colors.primary[500] },
    { id: 'sensor', name: '传感', nameEn: 'SENSORS', color: designTokens.colors.accent[500] },
    { id: 'gps', name: 'GPS', nameEn: 'GPS', color: designTokens.colors.data.series[5] },
    { id: 'camera', name: '相机', nameEn: 'CAMERA', color: designTokens.colors.data.series[4] },
  ]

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
            结构认知
          </h1>
          <div
            style={{
              fontFamily: designTokens.font.mono,
              fontSize: designTokens.typography.body.small.size,
              color: designTokens.colors.base[600],
              marginTop: '4px',
            }}
          >
            QUADROTOR STRUCTURE RECOGNITION
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={() => setExplodedView(!explodedView)}
            style={{
              fontFamily: designTokens.font.body,
              fontSize: designTokens.typography.body.small.size,
              fontWeight: 500,
              color: explodedView
                ? designTokens.colors.secondary[500]
                : designTokens.colors.base[50],
              background: explodedView
                ? `${designTokens.colors.secondary[500]}20`
                : 'transparent',
              border: explodedView
                ? `1px solid ${designTokens.colors.secondary[500]}`
                : `1px solid ${designTokens.colors.base[600]}`,
              borderRadius: designTokens.radius.sm,
              padding: '8px 16px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span>{explodedView ? '◐' : '▢'}</span>
            爆炸视图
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
            ↺ 重置视角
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
            ⎙ 截图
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
        {/* 3D Viewport */}
        <div
          style={{
            flex: 1,
            position: 'relative',
            background: designTokens.colors.base[800],
            overflow: 'hidden',
          }}
        >
          {/* Technical grid background */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: `
                linear-gradient(${designTokens.colors.base[700]}1px, transparent 1px),
                linear-gradient(90deg, ${designTokens.colors.base[700]}1px, transparent 1px)
              `,
              backgroundSize: '40px 40px',
              opacity: 0.3,
            }}
          />

          {/* Simulated 3D Drone View */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg
              width="500"
              height="500"
              viewBox="0 0 500 500"
              style={{ transform: explodedView ? 'scale(1.2)' : 'scale(1)', transition: 'transform 500ms cubic-bezier(0.4, 0, 0.2, 1)' }}
            >
              {/* Frame */}
              <rect
                x="50"
                y="50"
                width="400"
                height="400"
                fill="none"
                stroke={systems[0].color}
                strokeWidth="4"
                opacity={selectedSystem ? (selectedSystem === 'frame' ? 1 : 0.2) : 1}
              />
              <circle
                cx="250"
                cy="250"
                r="30"
                fill={systems[2].color}
                opacity={selectedSystem ? (selectedSystem === 'fc' ? 1 : 0.2) : 1}
              />

              {/* Motors */}
              {explodedView ? (
                <>
                  <circle cx="30" cy="30" r="25" fill={systems[1].color} />
                  <circle cx="470" cy="30" r="25" fill={systems[1].color} />
                  <circle cx="30" cy="470" r="25" fill={systems[1].color} />
                  <circle cx="470" cy="470" r="25" fill={systems[1].color} />
                </>
              ) : (
                <>
                  <circle cx="50" cy="50" r="20" fill={systems[1].color} />
                  <circle cx="450" cy="50" r="20" fill={systems[1].color} />
                  <circle cx="50" cy="450" r="20" fill={systems[1].color} />
                  <circle cx="450" cy="450" r="20" fill={systems[1].color} />
                </>
              )}
            </svg>
          </div>

          {/* System Filter Bar */}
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
            {systems.map((system) => (
              <button
                key={system.id}
                onClick={() => setSelectedSystem(selectedSystem === system.id ? null : system.id)}
                style={{
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  fontWeight: 500,
                  color: selectedSystem === system.id ? system.color : designTokens.colors.base[400],
                  background: selectedSystem === system.id
                    ? `${system.color}20`
                    : 'transparent',
                  border: selectedSystem === system.id
                    ? `1px solid ${system.color}`
                    : '1px solid transparent',
                  borderRadius: designTokens.radius.sm,
                  padding: '8px 16px',
                  cursor: 'pointer',
                  transition: 'all 150ms ease-out',
                }}
              >
                {system.name}
              </button>
            ))}
          </div>

          {/* View Controls */}
          <div
            style={{
              position: 'absolute',
              top: '24px',
              right: '24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            {['◀', '▶', '▲', '▼', '⟳', '⧖', '⧕'].map((icon) => (
              <button
                key={icon}
                style={{
                  width: '32px',
                  height: '32px',
                  background: `${designTokens.colors.base[700]}90`,
                  backdropFilter: 'blur(8px)',
                  border: `1px solid ${designTokens.colors.base[600]}`,
                  borderRadius: designTokens.radius.sm,
                  color: designTokens.colors.base[50],
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: designTokens.font.display,
                  fontSize: '14px',
                }}
              >
                {icon}
              </button>
            ))}
          </div>
        </div>

        {/* Property Panel */}
        <div
          style={{
            width: '320px',
            background: designTokens.colors.base[800],
            borderLeft: `1px solid ${designTokens.colors.base[600]}`,
            overflowY: 'auto',
          }}
        >
          {selectedComponent ? (
            <div style={{ padding: '24px' }}>
              <h2
                style={{
                  fontFamily: designTokens.font.display,
                  fontSize: designTokens.typography.heading.h2.size,
                  fontWeight: 600,
                  color: designTokens.colors.base[50],
                  margin: '0 0 8px 0',
                }}
              >
                2212 电机
              </h2>
              <div
                style={{
                  fontFamily: designTokens.font.mono,
                  fontSize: designTokens.typography.body.small.size,
                  color: designTokens.colors.base[600],
                  marginBottom: '24px',
                }}
              >
                CATEGORY: MOTOR | KV980
              </div>

              <div
                style={{
                  marginBottom: '24px',
                  paddingBottom: '16px',
                  borderBottom: `1px solid ${designTokens.colors.base[600]}`,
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
                  电气参数
                </div>
                <div
                  style={{
                    fontFamily: designTokens.font.mono,
                    fontSize: designTokens.typography.body.small.size,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span style={{ color: designTokens.colors.base[500] }}>额定电压</span>
                    <span style={{ color: designTokens.colors.base[50] }}>11.1V</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span style={{ color: designTokens.colors.base[500] }}>最大电流</span>
                    <span style={{ color: designTokens.colors.base[50] }}>15A</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span style={{ color: designTokens.colors.base[500] }}>KV值</span>
                    <span style={{ color: designTokens.colors.secondary[500] }}>980</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: designTokens.colors.base[500] }}>最大推力</span>
                    <span style={{ color: designTokens.colors.base[50] }}>850g</span>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  style={{
                    flex: 1,
                    fontFamily: designTokens.font.body,
                    fontSize: designTokens.typography.body.small.size,
                    fontWeight: 500,
                    color: designTokens.colors.base[50],
                    background: designTokens.colors.primary[600],
                    border: 'none',
                    borderRadius: designTokens.radius.sm,
                    padding: '10px',
                    cursor: 'pointer',
                  }}
                >
                  查看详情
                </button>
                <button
                  style={{
                    flex: 1,
                    fontFamily: designTokens.font.body,
                    fontSize: designTokens.typography.body.small.size,
                    fontWeight: 500,
                    color: designTokens.colors.base[50],
                    background: 'transparent',
                    border: `1px solid ${designTokens.colors.base[600]}`,
                    borderRadius: designTokens.radius.sm,
                    padding: '10px',
                    cursor: 'pointer',
                  }}
                >
                  技术文档
                </button>
              </div>
            </div>
          ) : (
            <div
              style={{
                padding: '24px',
                color: designTokens.colors.base[600],
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.body.small.size,
              }}
            >
              <div style={{ marginBottom: '16px' }}>
                点击组件查看详细信息
              </div>
              <div style={{ opacity: 0.7 }}>
                • 3D场景交互：旋转、缩放、平移
                <br />
                • 点击系统高亮：聚焦特定模块
                <br />
                • 爆炸视图：查看组件分离状态
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default StructureCognitiveModule
