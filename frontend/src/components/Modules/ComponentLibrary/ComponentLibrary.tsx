/**
 * Component Library Module
 *
 * Browseable catalog of drone components with technical specifications,
 * compatibility checking, and parameter validation.
 */

import React, { useState } from 'react'
import { designTokens } from '../../../types/design-system'
import { ComponentCategory } from '../../../types/drone'

const ComponentLibraryModule: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<ComponentCategory>(ComponentCategory.MOTOR)
  const [selectedComponent, setSelectedComponent] = useState<any>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedComponents, setSelectedComponents] = useState<any[]>([])

  const categories = [
    { id: ComponentCategory.MOTOR, name: '电机', icon: '⚡', count: 12 },
    { id: ComponentCategory.ESC, name: '电调', icon: '◈', count: 8 },
    { id: ComponentCategory.PROPELLER, name: '桨叶', icon: '✳', count: 15 },
    { id: ComponentCategory.BATTERY, name: '电池', icon: '🔋', count: 10 },
    { id: ComponentCategory.FLIGHT_CONTROLLER, name: '飞控', icon: '◉', count: 6 },
    { id: ComponentCategory.SENSOR, name: '传感器', icon: '⌬', count: 20 },
    { id: ComponentCategory.GPS, name: 'GPS', icon: '🌍', count: 5 },
    { id: ComponentCategory.RECEIVER, name: '接收机', icon: '📡', count: 4 },
  ]

  const motorComponents = [
    {
      id: 'motor-2212',
      name: '2212 KV980',
      nameEn: '2212 980KV',
      kv: 980,
      current: 15,
      voltage: '11.1V',
      thrust: 850,
      price: 45,
      level: 'beginner',
    },
    {
      id: 'motor-2216',
      name: '2216 KV800',
      nameEn: '2216 800KV',
      kv: 800,
      current: 20,
      voltage: '11.1V',
      thrust: 1100,
      price: 68,
      level: 'intermediate',
    },
    {
      id: 'motor-2208',
      name: '2208 KV1200',
      nameEn: '2208 1200KV',
      kv: 1200,
      current: 12,
      voltage: '7.4V',
      thrust: 600,
      price: 38,
      level: 'beginner',
    },
    {
      id: 'motor-4006',
      name: '4006 KV400',
      nameEn: '4006 400KV',
      kv: 400,
      current: 25,
      voltage: '22.2V',
      thrust: 2800,
      price: 180,
      level: 'advanced',
    },
    {
      id: 'motor-3515',
      name: '3515 KV600',
      nameEn: '3515 600KV',
      kv: 600,
      current: 30,
      voltage: '14.8V',
      thrust: 2200,
      price: 150,
      level: 'advanced',
    },
    {
      id: 'motor-1806',
      name: '1806 KV2300',
      nameEn: '1806 2300KV',
      kv: 2300,
      current: 8,
      voltage: '7.4V',
      thrust: 350,
      price: 28,
      level: 'beginner',
    },
  ]

  const getCurrentComponents = () => {
    switch (selectedCategory) {
      case ComponentCategory.MOTOR:
        return motorComponents
      default:
        return []
    }
  }

  const levelLabels = {
    beginner: { text: '入门', color: designTokens.colors.secondary[500] },
    intermediate: { text: '进阶', color: designTokens.colors.accent[500] },
    advanced: { text: '高级', color: designTokens.colors.primary[500] },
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
            组件库
          </h1>
          <div
            style={{
              fontFamily: designTokens.font.mono,
              fontSize: designTokens.typography.body.small.size,
              color: designTokens.colors.base[600],
              marginTop: '4px',
            }}
          >
            DRONE COMPONENT CATALOG
          </div>
        </div>

        <div
          style={{
            position: 'relative',
          }}
        >
          <input
            type="text"
            placeholder="搜索组件..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '300px',
              padding: '10px 40px 10px 16px',
              fontFamily: designTokens.font.body,
              fontSize: designTokens.typography.body.small.size,
              color: designTokens.colors.base[50],
              background: designTokens.colors.base[800],
              border: `1px solid ${designTokens.colors.base[600]}`,
              borderRadius: designTokens.radius.sm,
            }}
          />
          <span
            style={{
              position: 'absolute',
              right: '16px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: designTokens.colors.base[600],
            }}
          >
            🔍
          </span>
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
        {/* Left Sidebar - Categories */}
        <div
          style={{
            width: '240px',
            background: designTokens.colors.base[800],
            borderRight: `1px solid ${designTokens.colors.base[600]}`,
            overflowY: 'auto',
          }}
        >
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 24px',
                background: selectedCategory === cat.id
                  ? `linear-gradient(90deg, ${designTokens.colors.primary[600]}20 0%, transparent 100%)`
                  : 'transparent',
                border: selectedCategory === cat.id
                  ? `1px solid ${designTokens.colors.primary[600]}`
                  : 'none',
                borderLeft: selectedCategory === cat.id
                  ? `3px solid ${designTokens.colors.primary[500]}`
                  : '3px solid transparent',
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.body.base.size,
                color: selectedCategory === cat.id
                  ? designTokens.colors.primary[400]
                  : designTokens.colors.base[400],
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'all 150ms ease-out',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span>{cat.icon}</span>
                {cat.name}
              </span>
              <span
                style={{
                  fontFamily: designTokens.font.mono,
                  fontSize: designTokens.typography.body.tiny.size,
                  color: designTokens.colors.base[600],
                  background: designTokens.colors.base[700],
                  borderRadius: designTokens.radius.xs,
                  padding: '2px 8px',
                }}
              >
                {cat.count}
              </span>
            </button>
          ))}

          {/* Quick Packages */}
          <div
            style={{
              padding: '16px',
              borderTop: `1px solid ${designTokens.colors.base[600]`,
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
              推荐组合
            </div>
            <button
              style={{
                width: '100%',
                display: 'block',
                padding: '12px',
                background: designTokens.colors.base[700],
                border: `1px solid ${designTokens.colors.base[600]}`,
                borderRadius: designTokens.radius.sm,
                color: designTokens.colors.base[50],
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.body.small.size,
                cursor: 'pointer',
                marginBottom: '8px',
                transition: 'all 150ms ease-out',
              }}
            >
              📦 教学入门套件
              <div
                style={{
                  fontFamily: designTokens.font.mono,
                  fontSize: designTokens.typography.body.tiny.size,
                  color: designTokens.colors.base[600],
                  marginTop: '4px',
                }}
              >
                4电机 + 4电调 + 飞控
              </div>
            </button>
            <button
              style={{
                width: '100%',
                display: 'block',
                padding: '12px',
                background: designTokens.colors.base[700],
                border: `1px solid ${designTokens.colors.base[600]}`,
                borderRadius: designTokens.radius.sm,
                color: designTokens.colors.base[50],
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.body.small.size,
                cursor: 'pointer',
                transition: 'all 150ms ease-out',
              }}
            >
              ⚡ 进阶配置套件
              <div
                style={{
                  fontFamily: designTokens.font.mono,
                  fontSize: designTokens.typography.body.tiny.size,
                  color: designTokens.colors.base[600],
                  marginTop: '4px',
                }}
              >
                大功率 + GPS + 云台
              </div>
            </button>
          </div>
        </div>

        {/* Component Grid */}
        <div
          style={{
            flex: 1,
            padding: '24px',
            overflowY: 'auto',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: '16px',
            }}
          >
            {getCurrentComponents().map((component) => (
              <div
                key={component.id}
                onClick={() => setSelectedComponent(component)}
                style={{
                  background: designTokens.colors.base[800],
                  border: `1px solid ${designTokens.colors.base[600]}`,
                  borderRadius: designTokens.radius.md,
                  padding: '16px',
                  cursor: 'pointer',
                  transition: 'all 150ms ease-out',
                  position: 'relative',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = designTokens.colors.primary[600]
                  e.currentTarget.style.transform = 'translateY(-2px)'
                  e.currentTarget.style.boxShadow = designTokens.shadow.md
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = designTokens.colors.base[600]
                  e.currentTarget.style.transform = 'translateY(0)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    marginBottom: '12px',
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontFamily: designTokens.font.body,
                        fontSize: designTokens.typography.heading.h3.size,
                        fontWeight: 500,
                        color: designTokens.colors.base[50],
                        marginBottom: '4px',
                      }}
                    >
                      {component.name}
                    </div>
                    <div
                      style={{
                        fontFamily: designTokens.font.mono,
                        fontSize: designTokens.typography.body.tiny.size,
                        color: designTokens.colors.base[600],
                      }}
                    >
                      {component.nameEn}
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: '20px',
                      opacity: 0.7,
                    }}
                  >
                    ✳
                  </span>
                </div>

                <div
                  style={{
                    fontFamily: designTokens.font.mono,
                    fontSize: designTokens.typography.body.small.size,
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '8px',
                    marginBottom: '12px',
                  }}
                >
                  <div>
                    <span style={{ color: designTokens.colors.base[600] }}>KV</span>
                    <span style={{ color: designTokens.colors.base[50], float: 'right' }}>
                      {component.kv}
                    </span>
                  </div>
                  <div>
                    <span style={{ color: designTokens.colors.base[600] }}>电流</span>
                    <span style={{ color: designTokens.colors.base[50], float: 'right' }}>
                      {component.current}A
                    </span>
                  </div>
                  <div>
                    <span style={{ color: designTokens.colors.base[600] }}>电压</span>
                    <span style={{ color: designTokens.colors.base[50], float: 'right' }}>
                      {component.voltage}
                    </span>
                  </div>
                  <div>
                    <span style={{ color: designTokens.colors.base[600] }}>推力</span>
                    <span style={{ color: designTokens.colors.secondary[500], float: 'right' }}>
                      {component.thrust}g
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: '12px',
                    borderTop: `1px solid ${designTokens.colors.base[600]`,
                  }}
                >
                  <span
                    style={{
                      fontFamily: designTokens.font.body,
                      fontSize: designTokens.typography.body.small.size,
                      color: levelLabels[component.level as keyof typeof levelLabels].color,
                      background: `${levelLabels[component.level as keyof typeof levelLabels].color}20`,
                      padding: '4px 8px',
                      borderRadius: designTokens.radius.xs,
                    }}
                  >
                    {levelLabels[component.level as keyof typeof levelLabels].text}
                  </span>
                  <span
                    style={{
                      fontFamily: designTokens.font.display,
                      fontSize: designTokens.typography.body.base.size,
                      fontWeight: 600,
                      color: designTokens.colors.base[50],
                    }}
                  >
                    ¥{component.price}
                  </span>
                </div>
              </div>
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
              {/* Header */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  marginBottom: '16px',
                }}
              >
                <div>
                  <h2
                    style={{
                      fontFamily: designTokens.font.display,
                      fontSize: designTokens.typography.heading.h2.size,
                      fontWeight: 600,
                      color: designTokens.colors.base[50],
                      margin: 0,
                    }}
                  >
                    {selectedComponent.name}
                  </h2>
                  <div
                    style={{
                      fontFamily: designTokens.font.mono,
                      fontSize: designTokens.typography.body.small.size,
                      color: designTokens.colors.base[600],
                      marginTop: '4px',
                    }}
                  >
                    {selectedComponent.nameEn}
                  </div>
                </div>
                <button
                  onClick={() => setSelectedComponent(null)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: designTokens.colors.base[600],
                    cursor: 'pointer',
                    fontSize: '18px',
                  }}
                >
                  ✕
                </button>
              </div>

              {/* Parameters */}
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
                    <span style={{ color: designTokens.colors.base[500] }}>KV值</span>
                    <span style={{ color: designTokens.colors.secondary[500] }}>{selectedComponent.kv}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span style={{ color: designTokens.colors.base[500] }}>最大电流</span>
                    <span style={{ color: designTokens.colors.base[50] }}>{selectedComponent.current}A</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span style={{ color: designTokens.colors.base[500] }}>工作电压</span>
                    <span style={{ color: designTokens.colors.base[50] }}>{selectedComponent.voltage}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: designTokens.colors.base[500] }}>最大推力</span>
                    <span style={{ color: designTokens.colors.base[50] }}>{selectedComponent.thrust}g</span>
                  </div>
                </div>
              </div>

              {/* Compatibility Warning */}
              <div
                style={{
                  background: `${designTokens.colors.accent[500]}10`,
                  border: `1px solid ${designTokens.colors.accent[500]}`,
                  borderRadius: designTokens.radius.sm,
                  padding: '12px',
                  marginBottom: '24px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontFamily: designTokens.font.body,
                    fontSize: designTokens.typography.body.small.size,
                    fontWeight: 500,
                    color: designTokens.colors.accent[500],
                    marginBottom: '8px',
                  }}
                >
                  ⚠ 兼容性提示
                </div>
                <div
                  style={{
                    fontFamily: designTokens.font.body,
                    fontSize: designTokens.typography.body.small.size,
                    color: designTokens.colors.base[400],
                    lineHeight: 1.5,
                  }}
                >
                  使用3S电池时，建议搭配1045桨叶以获得最佳续航
                </div>
              </div>

              {/* Actions */}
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
                    padding: '12px',
                    cursor: 'pointer',
                  }}
                >
                  加入配置
                </button>
                <button
                  style={{
                    width: '40px',
                    fontFamily: designTokens.font.display,
                    fontSize: designTokens.typography.body.base.size,
                    color: designTokens.colors.base[50],
                    background: designTokens.colors.base[700],
                    border: `1px solid ${designTokens.colors.base[600]}`,
                    borderRadius: designTokens.radius.sm,
                    padding: '12px',
                    cursor: 'pointer',
                  }}
                >
                  ↗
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
                选择组件查看详细信息
              </div>
              <div style={{ opacity: 0.7 }}>
                点击卡片查看参数
                <br />
                • 电气参数
                <br />
                • 机械参数
                <br />
                • 兼容性提示
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default ComponentLibraryModule
