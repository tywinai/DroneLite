/**
 * Main Application Layout
 *
 * Complete layout system with sidebar navigation, main content area,
 * and property panel. Implements the industrial futuristic design system.
 */

import React from 'react'
import { designTokens } from '../../types/design-system'
import Header from './Header'

interface LayoutProps {
  children: React.ReactNode
  activeModule: string
  onModuleChange: (module: string) => void
}

const Layout: React.FC<LayoutProps> = ({ children, activeModule, onModuleChange }) => {
  const navigationItems = [
    { id: 'structure', icon: '◈', label: '结构认知', labelEn: 'Structure' },
    { id: 'components', icon: '▣', label: '组件库', labelEn: 'Components' },
    { id: 'circuit', icon: '⌬', label: '电路连接', labelEn: 'Circuit' },
    { id: 'assembly', icon: '⚙', label: '组装仿真', labelEn: 'Assembly' },
    { id: 'fault', icon: '⚠', label: '故障诊断', labelEn: 'Diagnostics' },
    { id: 'flight', icon: '✈', label: '飞行仿真', labelEn: 'Flight' },
    { id: 'teaching', icon: '📊', label: '教学管理', labelEn: 'Teaching' },
    { id: 'help', icon: '?', label: '帮助', labelEn: 'Help' },
  ]

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        background: designTokens.colors.base[900],
        fontFamily: designTokens.font.body,
        overflow: 'hidden',
      }}
    >
      <Header />

      <div
        style={{
          display: 'flex',
          flex: 1,
          overflow: 'hidden',
        }}
      >
        {/* Sidebar Navigation */}
        <nav
          style={{
            width: '240px',
            background: designTokens.colors.base[800],
            borderRight: `1px solid ${designTokens.colors.base[600]}`,
            display: 'flex',
            flexDirection: 'column',
            overflowY: 'auto',
          }}
        >
          {/* Navigation Items */}
          <div>
            {navigationItems.map((item) => (
              <button
                key={item.id}
                onClick={() => onModuleChange(item.id)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px 24px',
                  background: activeModule === item.id
                    ? `linear-gradient(90deg, ${designTokens.colors.primary[600]}20 0%, transparent 100%)`
                    : 'transparent',
                  border: activeModule === item.id
                    ? `1px solid ${designTokens.colors.primary[600]}`
                    : 'none',
                  borderLeft: activeModule === item.id
                    ? `3px solid ${designTokens.colors.primary[500]}`
                    : '3px solid transparent',
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.base.size,
                  color: activeModule === item.id
                    ? designTokens.colors.primary[400]
                    : designTokens.colors.base[400],
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 150ms ease-out',
                }}
                onMouseEnter={(e) => {
                  if (activeModule !== item.id) {
                    e.currentTarget.style.background = designTokens.colors.base[700]
                  }
                }}
                onMouseLeave={(e) => {
                  if (activeModule !== item.id) {
                    e.currentTarget.style.background = 'transparent'
                  }
                }}
              >
                <span
                  style={{
                    fontSize: designTokens.typography.display.large.size,
                    lineHeight: 1,
                  }}
                >
                  {item.icon}
                </span>
                <div>
                  <div
                    style={{
                      fontWeight: 500,
                      letterSpacing: '0.025em',
                    }}
                  >
                    {item.label}
                  </div>
                  <div
                    style={{
                      fontFamily: designTokens.font.mono,
                      fontSize: designTokens.typography.body.tiny.size,
                      textTransform: 'uppercase',
                      letterSpacing: '0.1em',
                      opacity: 0.7,
                    }}
                  >
                    {item.labelEn}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Footer Info */}
          <div
            style={{
              marginTop: 'auto',
              padding: '24px',
              borderTop: `1px solid ${designTokens.colors.base[600]`,
            }}
          >
            <div
              style={{
                fontFamily: designTokens.font.mono,
                fontSize: designTokens.typography.body.tiny.size,
                color: designTokens.colors.base[600],
                marginBottom: '8px',
              }}
            >
              <div>SYSTEM STATUS: ONLINE</div>
              <div>VERSION: v1.0.0</div>
            </div>
            <div
              style={{
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.body.tiny.size,
                color: designTokens.colors.base[500],
                lineHeight: 1.5,
              }}
            >
              © 2024 DroneSim Educational Platform
            </div>
          </div>
        </nav>

        {/* Main Content Area */}
        <main
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {children}
        </main>
      </div>
    </div>
  )
}

export default Layout
