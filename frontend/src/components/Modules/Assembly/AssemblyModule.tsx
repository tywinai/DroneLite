/**
 * Assembly Simulation Module
 *
 * Step-by-step drone assembly training with scoring, validation,
 * and instructional feedback. Simulates real-world assembly process.
 */

import React, { useState } from 'react'
import { designTokens } from '../../../types/design-system'

const AssemblyModule: React.FC = () => {
  const [currentStep, setCurrentStep] = useState(3)
  const [showSteps, setShowSteps] = useState(false)
  const [hintLevel, setHintLevel] = useState<'minimal' | 'standard' | 'detailed'>('standard')

  const assemblySteps = [
    {
      id: 1,
      name: '机架安装',
      nameEn: 'FRAME INSTALLATION',
      status: 'completed',
      score: 10,
      maxScore: 10,
    },
    {
      id: 2,
      name: '电调固定',
      nameEn: 'ESC MOUNTING',
      status: 'warning',
      score: 8,
      maxScore: 10,
    },
    {
      id: 3,
      name: '电机安装',
      nameEn: 'MOTOR INSTALLATION',
      status: 'in_progress',
      score: 0,
      maxScore: 15,
    },
    {
      id: 4,
      name: '桨叶安装',
      nameEn: 'PROPELLER INSTALLATION',
      status: 'pending',
      score: 0,
      maxScore: 15,
    },
    {
      id: 5,
      name: '飞控安装',
      nameEn: 'FC INSTALLATION',
      status: 'pending',
      score: 0,
      maxScore: 20,
    },
    {
      id: 6,
      name: '传感布线',
      nameEn: 'SENSOR WIRING',
      status: 'pending',
      score: 0,
      maxScore: 15,
    },
    {
      id: 7,
      name: '供电连接',
      nameEn: 'POWER CONNECTION',
      status: 'pending',
      score: 0,
      maxScore: 15,
    },
    {
      id: 8,
      name: '整线检查',
      nameEn: 'WIRE INSPECTION',
      status: 'pending',
      score: 0,
      maxScore: 10,
    },
  ]

  const currentStepData = assemblySteps.find(s => s.id === currentStep)!
  const totalScore = assemblySteps.reduce((sum, s) => sum + s.score, 0)
  const maxTotalScore = assemblySteps.reduce((sum, s) => sum + s.maxScore, 0)

  const completedSteps = assemblySteps.filter(s => s.status === 'completed').length
  const warningSteps = assemblySteps.filter(s => s.status === 'warning').length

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
            组装实训
          </h1>
          <div
            style={{
              fontFamily: designTokens.font.mono,
              fontSize: designTokens.typography.body.small.size,
              color: designTokens.colors.base[600],
              marginTop: '4px',
            }}
          >
            ASSEMBLY TRAINING | 步骤 {currentStep}/{assemblySteps.length}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {/* Progress */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '8px 16px',
              background: designTokens.colors.base[800],
              borderRadius: designTokens.radius.sm,
              border: `1px solid ${designTokens.colors.base[600]}`,
            }}
          >
            <div
              style={{
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.body.small.size,
                color: designTokens.colors.base[400],
              }}
            >
              进度
            </div>
            <div
              style={{
                width: '120px',
                height: '6px',
                background: designTokens.colors.base[700],
                borderRadius: '3px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${(completedSteps / assemblySteps.length) * 100}%`,
                  height: '100%',
                  background: designTokens.colors.primary[600],
                  borderRadius: '3px',
                  transition: 'width 300ms ease-out',
                }}
              />
            </div>
            <div
              style={{
                fontFamily: designTokens.font.mono,
                fontSize: designTokens.typography.body.small.size,
                color: designTokens.colors.base[50],
              }}
            >
              {completedSteps}/{assemblySteps.length}
            </div>
          </div>

          {/* Score */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 16px',
              background: designTokens.colors.base[800],
              borderRadius: designTokens.radius.sm,
              border: `1px solid ${designTokens.colors.base[600]}`,
            }}
          >
            <span>★</span>
            <div
              style={{
                fontFamily: designTokens.font.mono,
                fontSize: designTokens.typography.body.base.size,
                fontWeight: 600,
                color: designTokens.colors.secondary[500],
              }}
            >
              {totalScore}/{maxTotalScore}
            </div>
          </div>

          <button
            onClick={() => setShowSteps(!showSteps)}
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
            {showSteps ? '隐藏' : '步骤列表'}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div
        style={{
          display: 'flex',
          flex: 1,
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {/* Step Navigator (collapsible) */}
        {showSteps && (
          <div
            style={{
              width: '280px',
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
              组装步骤 ({assemblySteps.length}步)
            </div>

            {assemblySteps.map((step) => {
              const statusIcon = step.status === 'completed' ? '✓' :
                               step.status === 'warning' ? '⚠' :
                               step.status === 'in_progress' ? '●' : '○'

              const statusColor = step.status === 'completed' ? designTokens.colors.secondary[500] :
                                  step.status === 'warning' ? designTokens.colors.accent[500] :
                                  step.status === 'in_progress' ? designTokens.colors.primary[500] :
                                  designTokens.colors.base[600]

              return (
                <button
                  key={step.id}
                  onClick={() => setCurrentStep(step.id)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px',
                    marginBottom: '8px',
                    background: step.id === currentStep
                      ? `${designTokens.colors.primary[600]}20`
                      : 'transparent',
                    border: step.id === currentStep
                      ? `1px solid ${designTokens.colors.primary[600]}`
                      : step.status === 'completed'
                      ? `1px solid ${designTokens.colors.secondary[500]}`
                      : '1px solid transparent',
                    borderRadius: designTokens.radius.sm,
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ color: statusColor }}>{statusIcon}</span>
                    <div>
                      <div
                        style={{
                          fontFamily: designTokens.font.body,
                          fontSize: designTokens.typography.body.small.size,
                          fontWeight: 500,
                          color: step.id === currentStep || step.status === 'completed'
                            ? designTokens.colors.base[50]
                            : designTokens.colors.base[400],
                        }}
                      >
                        {step.name}
                      </div>
                      <div
                        style={{
                          fontFamily: designTokens.font.mono,
                          fontSize: designTokens.typography.body.tiny.size,
                          color: designTokens.colors.base[600],
                        }}
                      >
                        {step.nameEn}
                      </div>
                    </div>
                  </div>
                  <div
                    style={{
                      fontFamily: designTokens.font.mono,
                      fontSize: designTokens.typography.body.small.size,
                      color: step.score === step.maxScore
                        ? designTokens.colors.secondary[500]
                        : step.score > 0
                        ? designTokens.colors.accent[500]
                        : designTokens.colors.base[600],
                    }}
                  >
                    {step.score}/{step.maxScore}
                  </div>
                </button>
              )
            })}

            <div
              style={{
                marginTop: '16px',
                paddingTop: '16px',
                borderTop: `1px solid ${designTokens.colors.base[600]`,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  color: designTokens.colors.base[400],
                  marginBottom: '8px',
                }}
              >
                <span>得分统计</span>
              </div>
              <div
                style={{
                  fontFamily: designTokens.font.mono,
                  fontSize: designTokens.typography.body.small.size,
                  color: designTokens.colors.base[50],
                }}
              >
                <div>已得分: {totalScore} / {maxTotalScore}</div>
                <div>错误次数: {warningSteps}</div>
                <div>预计分数: 95</div>
              </div>
            </div>
          </div>
        )}

        {/* Assembly Work Area */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            background: designTokens.colors.base[800],
          }}
        >
          {/* Current Step Instructions */}
          <div
            style={{
              padding: '24px',
              borderBottom: `1px solid ${designTokens.colors.base[600]`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ maxWidth: '60%' }}>
                <h2
                  style={{
                    fontFamily: designTokens.font.display,
                    fontSize: designTokens.typography.display.large.size,
                    fontWeight: 600,
                    color: designTokens.colors.base[50],
                    margin: '0 0 16px 0',
                  }}
                >
                  步骤{currentStep}: {currentStepData.name}
                </h2>
                <div
                  style={{
                    fontFamily: designTokens.font.mono,
                    fontSize: designTokens.typography.body.small.size,
                    color: designTokens.colors.base[600],
                    marginBottom: '12px',
                  }}
                >
                  {currentStepData.nameEn}
                </div>
                <p
                  style={{
                    fontFamily: designTokens.font.body,
                    fontSize: designTokens.typography.body.base.size,
                    color: designTokens.colors.base[300],
                    lineHeight: 1.6,
                    margin: 0,
                  }}
                >
                  将2212电机安装到四个机臂上，注意方向。四旋翼电机旋转方向为"后顺前逆"：
                  后排电机顺时针旋转，前排电机逆时针旋转。
                </p>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '16px',
                }}
              >
                <div
                  style={{
                    textAlign: 'right',
                  }}
                >
                  <div
                    style={{
                      fontFamily: designTokens.font.body,
                      fontSize: designTokens.typography.body.small.size,
                      color: designTokens.colors.base[400],
                    }}
                  >
                    步骤得分
                  </div>
                  <div
                    style={{
                      fontFamily: designTokens.font.display,
                      fontSize: designTokens.typography.display.xl.size,
                      fontWeight: 600,
                      color: designTokens.colors.secondary[500],
                    }}
                  >
                    {currentStepData.score}
                    <span style={{ fontSize: designTokens.typography.body.base.size, color: designTokens.colors.base[600] }}>
                  /{currentStepData.maxScore}
                </span>
                  </div>
                </div>

                {/* Hint Level Selector */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  {(['minimal', 'standard', 'detailed'] as const).map((level) => (
                    <button
                      key={level}
                      onClick={() => setHintLevel(level)}
                      style={{
                        fontFamily: designTokens.font.mono,
                        fontSize: designTokens.typography.body.tiny.size,
                        color: hintLevel === level ? designTokens.colors.primary[400] : designTokens.colors.base[500],
                        background: hintLevel === level
                          ? `${designTokens.colors.primary[600]}20`
                          : 'transparent',
                        border: `1px solid ${hintLevel === level ? designTokens.colors.primary[600] : designTokens.colors.base[600]}`,
                        borderRadius: '2px',
                        padding: '2px 8px',
                        cursor: 'pointer',
                        textAlign: 'right',
                      }}
                    >
                      {level === 'minimal' && '提示: 最小'}
                      {level === 'standard' && '提示: 标准'}
                      {level === 'detailed' && '提示: 详细'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Operation Hints */}
            <div
              style={{
                marginTop: '16px',
                padding: '12px',
                background: `${designTokens.colors.accent[500]}10`,
                borderLeft: `3px solid ${designTokens.colors.accent[500]}`,
                borderRadius: `0 ${designTokens.radius.sm} ${designTokens.radius.sm} 0`,
              }}
            >
              <div
                style={{
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  fontWeight: 500,
                  color: designTokens.colors.accent[500],
                  marginBottom: '8px',
                }}
              >
                操作提示{hintLevel === 'minimal' ? '' : ' (' + (hintLevel === 'standard' ? '标准' : '详细') + ')'}
              </div>
              <ol
                style={{
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  color: designTokens.colors.base[400],
                  margin: 0,
                  paddingLeft: '20px',
                  lineHeight: 1.8,
                }}
              >
                <li>从仓库拖拽电机到机臂安装位</li>
                <li>添加螺丝和垫片（注意M2规格）</li>
                {hintLevel !== 'minimal' && (
                  <>
                    <li>检查电机旋转方向（后排：顺时针）</li>
                    {hintLevel === 'detailed' && (
                      <>
                        <li>使用螺丝刀紧固，扭矩1.5N·m</li>
                        <li>安装后手动转动，确认无卡顿</li>
                      </>
                    )}
                  </>
                )}
              </ol>
            </div>
          </div>

          {/* 3D Assembly Area */}
          <div
            style={{
              flex: 1,
              position: 'relative',
              background: designTokens.colors.base[900],
            }}
          >
            {/* Technical Grid */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: `
                  radial-gradient(circle at center, ${designTokens.colors.base[800]} 0%, transparent 70%),
                  linear-gradient(${designTokens.colors.base[700]}1px, transparent 1px),
                  linear-gradient(90deg, ${designTokens.colors.base[700]}1px, transparent 1px)
                `,
                backgroundSize: '100% 100%, 40px 40px, 40px 40px',
                opacity: 1,
              }}
            />

            {/* 3D Scene Placeholder */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'column',
              }}
            >
              <svg
                width="400"
                height="400"
                viewBox="0 0 400 400"
              >
                {/* Frame */}
                <rect
                  x="50"
                  y="50"
                  width="300"
                  height="300"
                  fill="none"
                  stroke={designTokens.colors.base[500]}
                  strokeWidth="4"
                />

                {/* Motor positions */}
                <circle cx="70" cy="70" r="20" fill={designTokens.colors.secondary[500]} opacity="0.8" />
                <circle cx="330" cy="70" r="20" fill={designTokens.colors.secondary[500]} opacity="0.8" />
                <circle cx="70" cy="330" r="20" fill={designTokens.colors.secondary[500]} opacity="0.8" />
                <circle cx="330" cy="330" r="20" fill={designTokens.colors.secondary[500]} opacity="0.8" />

                {/* Installed motors (green checkmark) */}
                <text x="70" y="75" textAnchor="middle" fill={designTokens.colors.base[900]} fontWeight="bold" fontSize="14">✓</text>
                <text x="330" y="75" textAnchor="middle" fill={designTokens.colors.base[900]} fontWeight="bold" fontSize="14">✓</text>
                <text x="70" y="335" textAnchor="middle" fill={designTokens.colors.base[900]} fontWeight="bold" fontSize="14">●</text>
                <text x="330" y="335" textAnchor="middle" fill={designTokens.colors.base[900]} fontWeight="bold" fontSize="14">○</text>

                {/* Rotation direction labels */}
                <text x="70" y="45" textAnchor="middle" fill={designTokens.colors.base[600]} fontSize="12">CW</text>
                <text x="330" y="45" textAnchor="middle" fill={designTokens.colors.base[600]} fontSize="12">CCW</text>
                <text x="70" y="375" textAnchor="middle" fill={designTokens.colors.base[600]} fontSize="12">CCW</text>
                <text x="330" y="375" textAnchor="middle" fill={designTokens.colors.base[600]} fontSize="12">CW</text>

                {/* Current motor being installed */}
                <circle cx="200" cy="200" r="30" fill={designTokens.colors.primary[500]} opacity="0.3" />
                <circle cx="200" cy="200" r="20" fill={designTokens.colors.primary[500]} />
                <text x="200" y="205" textAnchor="middle" fill={designTokens.colors.base[900]} fontWeight="bold" fontSize="14">M3</text>
              </svg>

              <div
                style={{
                  marginTop: '24px',
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  color: designTokens.colors.base[600],
                }}
              >
                → 提示：后顺前逆
              </div>
            </div>

            {/* Component Inventory */}
            <div
              style={{
                position: 'absolute',
                bottom: '24px',
                left: '24px',
                width: '240px',
                background: `${designTokens.colors.base[800]}90`,
                backdropFilter: 'blur(8px)',
                border: `1px solid ${designTokens.colors.base[600]}`,
                borderRadius: designTokens.radius.md,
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
                组件仓库
              </div>

              {[
                { name: '2212电机', count: 4, icon: '⚡' },
                { name: 'M2螺丝', count: 8, icon: '➤' },
                { name: '垫片', count: 8, icon: '○' },
              ].map((item) => (
                <div
                  key={item.name}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px',
                    background: designTokens.colors.base[700],
                    borderRadius: designTokens.radius.sm,
                    marginBottom: '8px',
                    cursor: 'grab',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>{item.icon}</span>
                    <span style={{ fontFamily: designTokens.font.body, fontSize: designTokens.typography.body.small.size, color: designTokens.colors.base[50] }}>
                      {item.name}
                    </span>
                  </span>
                  <span style={{ fontFamily: designTokens.font.mono, fontSize: designTokens.typography.body.small.size, color: designTokens.colors.base[400] }}>
                    ×{item.count}
                  </span>
                </div>
              ))}

              <div
                style={{
                  marginTop: '12px',
                  paddingTop: '12px',
                  borderTop: `1px solid ${designTokens.colors.base[600]`,
                }}
              >
                <div
                  style={{
                    fontFamily: designTokens.font.body,
                    fontSize: designTokens.typography.body.small.size,
                    fontWeight: 500,
                    color: designTokens.colors.base[400],
                    marginBottom: '8px',
                  }}
                >
                  已安装组件
                </div>

                {[
                  { name: '电机1', status: '✓' },
                  { name: '电机2', status: '✓' },
                  { name: '电机3', status: '●' },
                  { name: '电机4', status: '○' },
                ].map((item) => (
                  <div
                    key={item.name}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '6px 0',
                      fontFamily: designTokens.font.body,
                      fontSize: designTokens.typography.body.small.size,
                      color: designTokens.colors.base[300],
                    }}
                  >
                    <span>{item.name} (后左)</span>
                    <span>{item.status}</span>
                  </div>
                ))}
              </div>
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
              {['◀', '▶', '▲', '▼', '⟳'].map((icon) => (
                <button
                  key={icon}
                  style={{
                    width: '36px',
                    height: '36px',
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

          {/* Bottom Action Bar */}
          <div
            style={{
              height: '80px',
              borderTop: `1px solid ${designTokens.colors.base[600]`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 24px',
              background: designTokens.colors.base[800],
            }}
          >
            <button
              onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
              disabled={currentStep === 1}
              style={{
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.body.small.size,
                fontWeight: 500,
                color: currentStep === 1 ? designTokens.colors.base[600] : designTokens.colors.base[50],
                background: 'transparent',
                border: currentStep === 1 ? 'none' : `1px solid ${designTokens.colors.base[600]}`,
                borderRadius: designTokens.radius.sm,
                padding: '10px 20px',
                cursor: currentStep === 1 ? 'not-allowed' : 'pointer',
              }}
            >
              ← 上一步
            </button>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                style={{
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  fontWeight: 500,
                  color: designTokens.colors.base[50],
                  background: 'transparent',
                  border: `1px solid ${designTokens.colors.base[600]}`,
                  borderRadius: designTokens.radius.sm,
                  padding: '10px 20px',
                  cursor: 'pointer',
                }}
              >
                检查当前步骤
              </button>
              <button
                onClick={() => setCurrentStep(Math.min(assemblySteps.length, currentStep + 1))}
                style={{
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  fontWeight: 500,
                  color: designTokens.colors.base[50],
                  background: designTokens.colors.primary[600],
                  border: 'none',
                  borderRadius: designTokens.radius.sm,
                  padding: '10px 24px',
                  cursor: 'pointer',
                }}
              >
                下一步 →
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel - Component Details */}
        <div
          style={{
            width: '280px',
            background: designTokens.colors.base[800],
            borderLeft: `1px solid ${designTokens.colors.base[600]}`,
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
              当前组件
            </div>

            <div
              style={{
                background: designTokens.colors.base[700],
                borderRadius: designTokens.radius.md,
                padding: '16px',
                marginBottom: '24px',
              }}
            >
              <div
                style={{
                  fontFamily: designTokens.font.display,
                  fontSize: designTokens.typography.heading.h3.size,
                  fontWeight: 600,
                  color: designTokens.colors.base[50],
                  marginBottom: '4px',
                }}
              >
                2212 电机
              </div>
              <div
                style={{
                  fontFamily: designTokens.font.mono,
                  fontSize: designTokens.typography.body.tiny.size,
                  color: designTokens.colors.base[600],
                  marginBottom: '12px',
                }}
              >
                2212 KV980 MOTOR
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '8px',
                  marginBottom: '12px',
                }}
              >
                <div>
                  <div style={{ fontFamily: designTokens.font.body, fontSize: designTokens.typography.body.tiny.size, color: designTokens.colors.base[500] }}>
                    KV值
                  </div>
                  <div style={{ fontFamily: designTokens.font.mono, fontSize: designTokens.typography.body.small.size, color: designTokens.colors.base[50] }}>
                    980
                  </div>
                </div>
                <div>
                  <div style={{ fontFamily: designTokens.font.body, fontSize: designTokens.typography.body.tiny.size, color: designTokens.colors.base[500] }}>
                    当前
                  </div>
                  <div style={{ fontFamily: designTokens.font.mono, fontSize: designTokens.typography.body.small.size, color: designTokens.colors.secondary[500] }}>
                    15A
                  </div>
                </div>
              </div>
            </div>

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
              常见错误
            </div>

            {[
              { error: '电机方向装反', consequence: '起飞后翻滚' },
              { error: '螺丝未拧紧', consequence: '飞行中松动脱落' },
              { error: '忘装垫片', consequence: '机架磨损' },
            ].map((item, idx) => (
              <div
                key={idx}
                style={{
                  padding: '12px',
                  background: `${designTokens.colors.critical[500]}10`,
                  border: `1px solid ${designTokens.colors.critical[500]}`,
                  borderRadius: designTokens.radius.sm,
                  marginBottom: '8px',
                }}
              >
                <div
                  style={{
                    fontFamily: designTokens.font.body,
                    fontSize: designTokens.typography.body.small.size,
                    fontWeight: 500,
                    color: designTokens.colors.critical[500],
                    marginBottom: '4px',
                  }}
                >
                  ✗ {item.error}
                </div>
                <div
                  style={{
                    fontFamily: designTokens.font.body,
                    fontSize: designTokens.typography.body.tiny.size,
                    color: designTokens.colors.base[400],
                  }}
                >
                  后果: {item.consequence}
                </div>
              </div>
            ))}

            <button
              style={{
                width: '100%',
                marginTop: '16px',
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
              查看安装教程视频
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AssemblyModule
