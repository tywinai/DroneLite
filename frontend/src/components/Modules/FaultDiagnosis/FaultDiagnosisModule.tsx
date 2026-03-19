/**
 * Fault Diagnosis Module
 *
 * Interactive troubleshooting scenarios with measurement tools,
* diagnostic workflows, and performance scoring for fault detection practice.
*/

import React, { useState } from 'react'
import { designTokens } from '../../../types/design-system'
import { FaultType } from '../../../types/drone'

const FaultDiagnosisModule: React.FC = () => {
  const [diagnosisPhase, setDiagnosisPhase] = useState<'observe' | 'analyze' | 'locate' | 'fix' | 'verify'>('observe')
  const [selectedTool, setSelectedTool] = useState<string | null>(null)
  const [showMeasurements, setShowMeasurements] = useState(false)

  const diagnosticTools = [
    { id: 'multimeter', name: '万用表', icon: '📊' },
    { id: 'voltmeter', name: '电压表', icon: '⚡' },
    { id: 'speedometer', name: '测速仪', icon: '⚙' },
    { id: 'attitude', name: '姿态仪', icon: '🧭' },
  ]

  const measurementData = {
    multimeter: [
      { label: '电池电压', value: '11.8V', status: 'normal' },
      { label: '电调1电压', value: '12.0V', status: 'normal' },
      { label: '电调2电压', value: '12.0V', status: 'normal' },
      { label: '电调3电压', value: '12.0V', status: 'normal' },
      { label: '电调4电压', value: '12.0V', status: 'normal' },
    ],
    speedometer: [
      { label: 'M1转速', value: '5400 rpm', status: 'normal' },
      { label: 'M2转速', value: '5400 rpm', status: 'normal' },
      { label: 'M3转速', value: '5200 rpm', status: 'warning' },
      { label: 'M4转速', value: '5400 rpm', status: 'normal' },
    ],
    attitude: [
      { label: '横滚角', value: '未检测', status: 'normal' },
      { label: '俯仰角', value: '未检测', status: 'normal' },
      { label: '偏航角', value: '未检测', status: 'normal' },
    ],
  }

  const phases = [
    { id: 'observe', name: '观察', icon: '👁', completed: true },
    { id: 'analyze', name: '分析', icon: '🔬', completed: false },
    { id: 'locate', name: '定位', icon: '🎯', completed: false },
    { id: 'fix', name: '修复', icon: '🔧', completed: false },
    { id: 'verify', name: '验证', icon: '✓', completed: false },
  ]

  const diagnosisGuide = {
    observe: '观察故障现象并记录关键信息',
    analyze: '分析可能原因，制定诊断方案',
    locate: '定位具体故障位置',
    fix: '修复故障',
    verify: '验证修复结果',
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
            故障诊断
          </h1>
          <div
            style={{
              fontFamily: designTokens.font.mono,
              fontSize: designTokens.typography.body.small.size,
              color: designTokens.colors.base[600],
              marginTop: '4px',
            }}
          >
            FAULT DIAGNOSIS | 难度: ⭐⭐ | 预计: 15分钟
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 16px',
              background: designTokens.colors.accent[600],
              borderRadius: designTokens.radius.sm,
            }}
          >
            <span>[练习 ●]</span>
            <button
              style={{
                background: 'transparent',
                border: 'none',
                color: designTokens.colors.base[50],
                cursor: 'pointer',
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.body.small.size,
              }}
            >
              考试 ○
            </button>
          </div>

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
            提交诊断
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
        {/* Left Sidebar - Diagnosis Guide */}
        <div
          style={{
            width: '240px',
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
              marginBottom: '16px',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
            }}
          >
            诊断流程
          </div>

          {phases.map((phase, idx) => (
            <button
              key={phase.id}
              onClick={() => setDiagnosisPhase(phase.id as any)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px',
                marginBottom: '8px',
                background: diagnosisPhase === phase.id
                  ? `${designTokens.colors.primary[600]}20`
                  : 'transparent',
                border: diagnosisPhase === phase.id
                  ? `1px solid ${designTokens.colors.primary[600]}`
                  : phase.completed
                  ? `1px solid ${designTokens.colors.secondary[500]}`
                  : '1px solid transparent',
                borderRadius: designTokens.radius.sm,
                cursor: 'pointer',
              }}
            >
              <span
                style={{
                  color: phase.completed
                    ? designTokens.colors.secondary[500]
                    : diagnosisPhase === phase.id
                    ? designTokens.colors.primary[400]
                    : designTokens.colors.base[600],
                }}
              >
                {phase.icon}
              </span>
              <div>
                <div
                  style={{
                    fontFamily: designTokens.font.body,
                    fontSize: designTokens.typography.body.small.size,
                    fontWeight: 500,
                    color: diagnosisPhase === phase.id || phase.completed
                      ? designTokens.colors.base[50]
                      : designTokens.colors.base[400],
                  }}
                >
                  {idx + 1}. {phase.name}
                </div>
                <div
                  style={{
                    fontFamily: designTokens.font.mono,
                    fontSize: designTokens.typography.body.tiny.size,
                    color: designTokens.colors.base[600],
                  }}
                >
                  {diagnosisGuide[phase.id as keyof typeof diagnosisGuide]}
                </div>
              </div>
            </button>
          ))}

          <div
            style={{
              marginTop: '24px',
              padding: '16px',
              background: `${designTokens.colors.base[700]}50`,
              borderRadius: designTokens.radius.md,
              border: `1px solid ${designTokens.colors.base[600]}`,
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
              当前得分
            </div>
            <div
              style={{
                fontFamily: designTokens.font.display,
                fontSize: designTokens.typography.display.large.size,
                fontWeight: 600,
                color: designTokens.colors.secondary[500],
              }}
            >
              10/20
            </div>
            <div
              style={{
                fontFamily: designTokens.font.mono,
                fontSize: designTokens.typography.body.tiny.size,
                color: designTokens.colors.base[600],
                marginTop: '4px',
              }}
            >
              +10 (观察) + 0 (等待)
            </div>
          </div>
        </div>

        {/* Center Work Area */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            background: designTokens.colors.base[800],
          }}
        >
          {/* Fault Phenomenon Panel */}
          <div
            style={{
              padding: '20px 24px',
              borderBottom: `1px solid ${designTokens.colors.base[600]}`,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '16px',
              }}
            >
              <div
                style={{
                  fontSize: '32px',
                }}
              >
                ⚠
              </div>
              <div>
                <h2
                  style={{
                    fontFamily: designTokens.font.display,
                    fontSize: designTokens.typography.display.large.size,
                    fontWeight: 600,
                    color: designTokens.colors.base[50],
                    margin: '0 0 8px 0',
                  }}
                >
                  任务: 起飞后侧翻
                </h2>
                <p
                  style={{
                    fontFamily: designTokens.font.body,
                    fontSize: designTokens.typography.body.base.size,
                    color: designTokens.colors.base[300],
                    margin: 0,
                    lineHeight: 1.6,
                  }}
                >
                  无人机刚起飞就失去平衡并向左侧翻滚，无法正常悬停。
                  <br />
                  请按照诊断流程定位并修复故障。
                </p>
              </div>
            </div>
          </div>

          {/* View Area */}
          <div
            style={{
              flex: 1,
              position: 'relative',
              background: designTokens.colors.base[900],
            }}
          >
            {/* Video Replay Placeholder */}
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

            {/* 3D Replay View */}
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
                width="400"
                height="400"
                viewBox="0 0 400 400"
              >
                {/* Drone with tilt */}
                <g transform="rotate(-15, 200, 200)">
                  <rect
                    x="50"
                    y="50"
                    width="300"
                    height="300"
                    fill="none"
                    stroke={designTokens.colors.base[500]}
                    strokeWidth="4"
                    strokeDasharray="8 4"
                  />

                  {/* Motors with different sizes (simulating fault) */}
                  <circle cx="70" cy="70" r="20" fill={designTokens.colors.secondary[500]} />
                  <circle cx="330" cy="70" r="20" fill={designTokens.colors.secondary[500]} />
                  <circle cx="70" cy="330" r="15" fill={designTokens.colors.accent[500]} />
                  <circle cx="330" cy="330" r="20" fill={designTokens.colors.secondary[500]} />

                  {/* Tilt indicator */}
                  <path
                    d="M 200 50 L 200 350"
                    stroke={designTokens.colors.critical[500]}
                    strokeWidth="2"
                    strokeDasharray="4 2"
                  />
                  <path
                    d="M 200 200 L 200 100"
                    stroke={designTokens.colors.critical[500]}
                    strokeWidth="4"
                    markerEnd="url(#arrow)"
                  />
                </g>

                {/* Arrow marker definition */}
                <defs>
                  <marker id="arrow" markerWidth="10" markerHeight="10" refX="0" refY="3" orient="auto">
                    <path d="M0,0 L0,6 L9,3 z" fill={designTokens.colors.critical[500]} />
                  </marker>
                </defs>
              </svg>

              <div
                style={{
                  position: 'absolute',
                  bottom: '24px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  color: designTokens.colors.base[600],
                }}
              >
                回放视频 (0.5x慢放)
              </div>
            </div>

            {/* Replay Controls */}
            <div
              style={{
                position: 'absolute',
                bottom: '24px',
                left: '24px',
                display: 'flex',
                gap: '8px',
              }}
            >
              {['◀◀', '▶', '暂停', '▶▶'].map((label) => (
                <button
                  key={label}
                  style={{
                    padding: '10px 16px',
                    background: `${designTokens.colors.base[700]}90`,
                    backdropFilter: 'blur(8px)',
                    border: `1px solid ${designTokens.colors.base[600]}`,
                    borderRadius: designTokens.radius.sm,
                    color: designTokens.colors.base[50],
                    cursor: 'pointer',
                    fontFamily: designTokens.font.body,
                    fontSize: designTokens.typography.body.small.size,
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Measurement Tools */}
            <div
              style={{
                position: 'absolute',
                top: '24px',
                right: '24px',
                background: `${designTokens.colors.base[900]}90`,
                backdropFilter: 'blur(8px)',
                border: `1px solid ${designTokens.colors.base[600]`,
                borderRadius: designTokens.radius.md,
                padding: '12px',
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
                测量工具
              </div>

              {diagnosticTools.map((tool) => (
                <button
                  key={tool.id}
                  onClick={() => {
                    setSelectedTool(selectedTool === tool.id ? null : tool.id)
                    setShowMeasurements(selectedTool === tool.id ? false : true)
                  }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '10px',
                    marginBottom: '8px',
                    background: selectedTool === tool.id
                      ? `${designTokens.colors.primary[600]}20`
                      : 'transparent',
                    border: selectedTool === tool.id
                      ? `1px solid ${designTokens.colors.primary[600]}`
                      : '1px solid transparent',
                    borderRadius: designTokens.radius.sm,
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ fontSize: '18px' }}>{tool.icon}</span>
                  <span
                    style={{
                      fontFamily: designTokens.font.body,
                      fontSize: designTokens.typography.body.small.size,
                      color: designTokens.colors.base[50],
                    }}
                  >
                    {tool.name}
                  </span>
                </button>
              ))}
            </div>

            {/* Measurements Panel */}
            {showMeasurements && selectedTool && (
              <div
                style={{
                  position: 'absolute',
                  top: '150px',
                  right: '24px',
                  width: '240px',
                  background: `${designTokens.colors.base[900]}95`,
                  backdropFilter: 'blur(8px)',
                  border: `1px solid ${designTokens.colors.base[600]}`,
                  borderRadius: designTokens.radius.md,
                  padding: '16px',
                  maxHeight: '400px',
                  overflowY: 'auto',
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
                      color: designTokens.colors.base[400],
                    }}
                  >
                    {selectedTool === 'multimeter' && '电压测量'}
                    {selectedTool === 'speedometer' && '转速测量'}
                    {selectedTool === 'attitude' && '姿态数据'}
                  </div>
                  <button
                    onClick={() => {
                      setShowMeasurements(false)
                      setSelectedTool(null)
                    }}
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

                {(measurementData[selectedTool as keyof typeof measurementData] || []).map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '10px',
                      background: designTokens.colors.base[800],
                      borderRadius: designTokens.radius.sm,
                      marginBottom: '8px',
                    }}
                  >
                    <div
                      style={{
                        fontFamily: designTokens.font.body,
                        fontSize: designTokens.typography.body.small.size,
                        color: designTokens.colors.base[400],
                        marginBottom: '4px',
                      }}
                    >
                      {item.label}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div
                        style={{
                          fontFamily: designTokens.font.mono,
                          fontSize: designTokens.typography.body.base.size,
                          fontWeight: 600,
                          color: item.status === 'warning' ? designTokens.colors.accent[500] : designTokens.colors.secondary[500],
                        }}
                      >
                        {item.value}
                      </div>
                      <span
                        style={{
                          fontSize: '12px',
                        }}
                      >
                        {item.status === 'normal' ? '✓' : '⚠'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Mode Toggle */}
            <div
              style={{
                position: 'absolute',
                top: '24px',
                left: '24px',
                display: 'flex',
                gap: '8px',
              }}
            >
              {['回放视图', '电路视图', '参数视图'].map((mode) => (
                <button
                  key={mode}
                  style={{
                    padding: '8px 16px',
                    background: `${designTokens.colors.base[700]}90`,
                    backdropFilter: 'blur(8px)',
                    border: `1px solid ${designTokens.colors.base[600]}`,
                    borderRadius: designTokens.radius.sm,
                    color: designTokens.colors.base[50],
                    cursor: 'pointer',
                    fontFamily: designTokens.font.body,
                    fontSize: designTokens.typography.body.small.size,
                  }}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Bottom Action Bar */}
          <div
            style={{
              height: '64px',
              borderTop: `1px solid ${designTokens.colors.base[600]}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 24px',
              background: designTokens.colors.base[800],
            }}
          >
            <div
              style={{
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.body.small.size,
                color: designTokens.colors.base[600],
              }}
            >
              当前阶段: {phases.find(p => p.id === diagnosisPhase)?.name}
            </div>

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
                查看案例库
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
                  padding: '10px 20px',
                  cursor: 'pointer',
                }}
              >
                确认诊断
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel - Analysis & Notes */}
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
              可能原因
            </div>

            {[
              { cause: '电机参数错误', probability: '高' },
              { cause: '电调接反', probability: '高' },
              { cause: '桨叶问题', probability: '中' },
              { cause: '传感器异常', probability: '低' },
            ].map((item, idx) => (
              <div
                key={idx}
                style={{
                  padding: '12px',
                  background: designTokens.colors.base[700],
                  borderRadius: designTokens.radius.sm,
                  marginBottom: '8px',
                  cursor: 'pointer',
                  border: idx === 1 ? `1px solid ${designTokens.colors.primary[600]}` : '1px solid transparent',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '4px',
                  }}
                >
                  <div
                    style={{
                      fontFamily: designTokens.font.body,
                      fontSize: designTokens.typography.body.small.size,
                      color: designTokens.colors.base[50],
                    }}
                  >
                    {item.cause}
                  </div>
                  <span
                    style={{
                      fontFamily: designTokens.font.mono,
                      fontSize: designTokens.typography.body.tiny.size,
                      color: idx === 1 ? designTokens.colors.primary[400] : designTokens.colors.base[600],
                    }}
                  >
                    {item.probability}
                  </span>
                </div>
              </div>
            ))}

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
              诊断笔记
            </div>

            <div
              style={{
                minHeight: '120px',
                background: designTokens.colors.base[700],
                borderRadius: designTokens.radius.sm,
                padding: '12px',
                border: `1px solid ${designTokens.colors.base[600]}`,
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.body.small.size,
                color: designTokens.colors.base[300],
                lineHeight: 1.5,
                resize: 'none',
              }}
            >
              回放视频中看到右侧电机转速正常，左侧电机有异响...
            </div>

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
              快捷操作
            </div>

            {['重新测量', '导出数据', '提交报告'].map((action) => (
              <button
                key={action}
                style={{
                  width: '100%',
                  padding: '10px',
                  background: designTokens.colors.base[700],
                  border: `1px solid ${designTokens.colors.base[600]}`,
                  borderRadius: designTokens.radius.sm,
                  color: designTokens.colors.base[50],
                  cursor: 'pointer',
                  fontFamily: designTokens.font.body,
                  fontSize: designTokens.typography.body.small.size,
                  marginBottom: '8px',
                }}
              >
                {action}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default FaultDiagnosisModule
