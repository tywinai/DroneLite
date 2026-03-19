/**
 * Teaching Management Module
 *
 * Teacher dashboard for managing experiments, viewing student progress,
 * configuring grading, and analyzing performance data.
 */

import React, { useState } from 'react'
import { designTokens } from '../../../types/design-system'

const TeachingManagementModule: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'experiments' | 'students' | 'analytics'>('experiments')
  const [showNewExperiment, setShowNewExperiment] = useState(false)

  const tabs = [
    { id: 'experiments', name: '实验项目', icon: '📋' },
    { id: 'students', name: '学生管理', icon: '👥' },
    { id: 'analytics', name: '数据分析', icon: '📊' },
  ]

  const experiments = [
    {
      id: 'exp-001',
      name: '四旋翼组装与调试',
      class: '无人机2301、2302',
      progress: 45,
      total: 57,
      avgScore: 82.3,
      maxScore: 98,
      minScore: 65,
      status: 'active',
      dueDate: '2024-03-20',
    },
    {
      id: 'exp-002',
      name: '故障诊断实训',
      class: '无人机2201',
      progress: 38,
      total: 42,
      avgScore: 76.8,
      maxScore: 95,
      minScore: 58,
      status: 'active',
      dueDate: '2024-03-18',
    },
    {
      id: 'exp-003',
      name: '电路连接基础',
      class: '无人机2301',
      progress: 57,
      total: 57,
      avgScore: 88.5,
      maxScore: 100,
      minScore: 72,
      status: 'completed',
      dueDate: '2024-03-15',
    },
  ]

  const gradesDistribution = [
    { range: '90-100', count: 12, color: designTokens.colors.secondary[500] },
    { range: '80-89', count: 18, color: designTokens.colors.primary[500] },
    { range: '70-79', count: 15, color: designTokens.colors.accent[500] },
    { range: '60-69', count: 8, color: designTokens.colors.base[500] },
    { range: '<60', count: 4, color: designTokens.colors.critical[500] },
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
            教学管理
          </h1>
          <div
            style={{
              fontFamily: designTokens.font.mono,
              fontSize: designTokens.typography.body.small.size,
              color: designTokens.colors.base[600],
              marginTop: '4px',
            }}
          >
            TEACHING MANAGEMENT | 当前学期: 2024春
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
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
            + 新建实验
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
            批量导入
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
            导出报表
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div
        style={{
          display: 'flex',
          borderBottom: `1px solid ${designTokens.colors.base[600]`,
        }}
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            style={{
              flex: 1,
              padding: '16px 24px',
              background: 'transparent',
              border: 'none',
              borderBottom: activeTab === tab.id
                ? `2px solid ${designTokens.colors.primary[500]}`
                : 'none',
              color: activeTab === tab.id
                ? designTokens.colors.primary[400]
                : designTokens.colors.base[500],
              cursor: 'pointer',
              fontFamily: designTokens.font.body,
              fontSize: designTokens.typography.body.base.size,
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              justifyContent: 'center',
            }}
          >
            <span>{tab.icon}</span>
            {tab.name}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div
        style={{
          flex: 1,
          overflow: 'hidden',
        }}
      >
        {/* Experiments Tab */}
        {activeTab === 'experiments' && (
          <div
            style={{
              display: 'flex',
              height: '100%',
            }}
          >
            {/* Experiments List */}
            <div
              style={{
                flex: 1,
                padding: '24px',
                overflowY: 'auto',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  gap: '12px',
                  marginBottom: '24px',
                }}
              >
                {['全部', '进行中', '已完成', '已过期'].map((filter) => (
                  <button
                    key={filter}
                    style={{
                      padding: '8px 16px',
                      background: filter === '全部' ? designTokens.colors.primary[600] : designTokens.colors.base[800],
                      border: filter === '全部' ? 'none' : `1px solid ${designTokens.colors.base[600]}`,
                      borderRadius: designTokens.radius.sm,
                      color: designTokens.colors.base[50],
                      cursor: 'pointer',
                      fontFamily: designTokens.font.body,
                      fontSize: designTokens.typography.body.small.size,
                    }}
                  >
                    {filter}
                  </button>
                ))}
              </div>

              {experiments.map((exp) => (
                <div
                  key={exp.id}
                  style={{
                    background: designTokens.colors.base[800],
                    border: `1px solid ${designTokens.colors.base[600]}`,
                    borderRadius: designTokens.radius.md,
                    padding: '20px',
                    marginBottom: '16px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      marginBottom: '16px',
                    }}
                  >
                    <div>
                      <h3
                        style={{
                          fontFamily: designTokens.font.display,
                          fontSize: designTokens.typography.heading.h3.size,
                          fontWeight: 600,
                          color: designTokens.colors.base[50],
                          margin: 0,
                          marginBottom: '4px',
                        }}
                      >
                        {exp.name}
                      </h3>
                      <div
                        style={{
                          fontFamily: designTokens.font.mono,
                          fontSize: designTokens.typography.body.tiny.size,
                          color: designTokens.colors.base[600],
                        }}
                      >
                        班级: {exp.class} | 截止: {exp.dueDate}
                      </div>
                    </div>

                    <span
                      style={{
                        padding: '4px 12px',
                        borderRadius: designTokens.radius.xs,
                        fontFamily: designTokens.font.body,
                        fontSize: designTokens.typography.body.tiny.size,
                        fontWeight: 500,
                        background: exp.status === 'active'
                          ? designTokens.colors.secondary[500]
                          : designTokens.colors.base[600],
                        color: designTokens.colors.base[50],
                      }}
                    >
                      {exp.status === 'active' ? '进行中' : '已完成'}
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(4, 1fr)',
                      gap: '16px',
                      marginBottom: '16px',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontFamily: designTokens.font.body,
                          fontSize: designTokens.typography.body.tiny.size,
                          color: designTokens.colors.base[500],
                          marginBottom: '4px',
                        }}
                      >
                        进度
                      </div>
                      <div
                        style={{
                          fontFamily: designTokens.font.mono,
                          fontSize: designTokens.typography.body.base.size,
                          color: designTokens.colors.base[50],
                        }}
                      >
                        {exp.progress}/{exp.total}
                      </div>
                      <div
                        style={{
                          width: '100%',
                          height: '4px',
                          background: designTokens.colors.base[700],
                          borderRadius: '2px',
                          marginTop: '4px',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${(exp.progress / exp.total) * 100}%`,
                            height: '100%',
                            background: designTokens.colors.primary[500],
                            borderRadius: '2px',
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <div
                        style={{
                          fontFamily: designTokens.font.body,
                          fontSize: designTokens.typography.body.tiny.size,
                          color: designTokens.colors.base[500],
                          marginBottom: '4px',
                        }}
                      >
                        平均分
                      </div>
                      <div
                        style={{
                          fontFamily: designTokens.font.mono,
                          fontSize: designTokens.typography.body.base.size,
                          color: designTokens.colors.secondary[500],
                        }}
                      >
                        {exp.avgScore}
                      </div>
                    </div>

                    <div>
                      <div
                        style={{
                          fontFamily: designTokens.font.body,
                          fontSize: designTokens.typography.body.tiny.size,
                          color: designTokens.colors.base[500],
                          marginBottom: '4px',
                        }}
                      >
                        最高/最低
                      </div>
                      <div
                        style={{
                          fontFamily: designTokens.font.mono,
                          fontSize: designTokens.typography.body.small.size,
                          color: designTokens.colors.base[50],
                        }}
                      >
                        {exp.maxScore} / {exp.minScore}
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        gap: '8px',
                        alignItems: 'center',
                      }}
                    >
                      <button
                        style={{
                          flex: 1,
                          padding: '8px 12px',
                          background: designTokens.colors.primary[600],
                          border: 'none',
                          borderRadius: designTokens.radius.sm,
                          color: designTokens.colors.base[50],
                          cursor: 'pointer',
                          fontFamily: designTokens.font.body,
                          fontSize: designTokens.typography.body.tiny.size,
                        }}
                      >
                        详情
                      </button>
                      <button
                        style={{
                          flex: 1,
                          padding: '8px 12px',
                          background: 'transparent',
                          border: `1px solid ${designTokens.colors.base[600]}`,
                          borderRadius: designTokens.radius.sm,
                          color: designTokens.colors.base[50],
                          cursor: 'pointer',
                          fontFamily: designTokens.font.body,
                          fontSize: designTokens.typography.body.tiny.size,
                        }}
                      >
                        编辑
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Quick Stats */}
            <div
              style={{
                width: '320px',
                background: designTokens.colors.base[800],
                borderLeft: `1px solid ${designTokens.colors.base[600]}`,
                padding: '24px',
                overflowY: 'auto',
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
                快捷统计
              </div>

              {[
                { label: '总实验数', value: '8', icon: '📋' },
                { label: '进行中', value: '3', icon: '⏳' },
                { label: '学生总数', value: '234', icon: '👥' },
                { label: '班级数量', value: '4', icon: '🏫' },
              ].map((item) => (
                <div
                  key={item.label}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '12px',
                    background: designTokens.colors.base[700],
                    borderRadius: designTokens.radius.sm,
                    marginBottom: '8px',
                  }}
                >
                  <span style={{ fontSize: '20px' }}>{item.icon}</span>
                  <div
                    style={{
                      fontFamily: designTokens.font.display,
                      fontSize: designTokens.typography.display.large.size,
                      fontWeight: 600,
                      color: designTokens.colors.base[50],
                    }}
                  >
                    {item.value}
                  </div>
                  <div
                    style={{
                      fontFamily: designTokens.font.body,
                      fontSize: designTokens.typography.body.small.size,
                      color: designTokens.colors.base[400],
                    }}
                  >
                    {item.label}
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
                等级分布
              </div>

              {gradesDistribution.map((item) => (
                <div
                  key={item.range}
                  style={{
                    marginBottom: '12px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginBottom: '4px',
                    }}
                  >
                    <span
                      style={{
                        fontFamily: designTokens.font.mono,
                        fontSize: designTokens.typography.body.tiny.size,
                        color: designTokens.colors.base[400],
                      }}
                    >
                      {item.range}
                    </span>
                    <span
                      style={{
                        fontFamily: designTokens.font.mono,
                        fontSize: designTokens.typography.body.tiny.size,
                        color: designTokens.colors.base[50],
                      }}
                    >
                      {item.count}人
                    </span>
                  </div>
                  <div
                    style={{
                      height: '8px',
                      background: designTokens.colors.base[700],
                      borderRadius: '4px',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${(item.count / 57) * 100}%`,
                        height: '100%',
                        background: item.color,
                        borderRadius: '4px',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Students Tab */}
        {activeTab === 'students' && (
          <div style={{ padding: '24px' }}>
            <div
              style={{
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.display.large.size,
                color: designTokens.colors.base[50],
                marginBottom: '24px',
              }}
            >
              学生管理
            </div>
            <div
              style={{
                background: designTokens.colors.base[800],
                borderRadius: designTokens.radius.md,
                padding: '48px',
                textAlign: 'center',
                color: designTokens.colors.base[600],
              }}
            >
              学生管理功能开发中...
            </div>
          </div>
        )}

        {/* Analytics Tab */}
        {activeTab === 'analytics' && (
          <div style={{ padding: '24px' }}>
            <div
              style={{
                fontFamily: designTokens.font.body,
                fontSize: designTokens.typography.display.large.size,
                color: designTokens.colors.base[50],
                marginBottom: '24px',
              }}
            >
              数据分析
            </div>
            <div
              style={{
                background: designTokens.colors.base[800],
                borderRadius: designTokens.radius.md,
                padding: '48px',
                textAlign: 'center',
                color: designTokens.colors.base[600],
              }}
            >
              数据分析功能开发中...
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default TeachingManagementModule
