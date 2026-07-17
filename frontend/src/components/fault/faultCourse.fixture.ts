export const faultCourseFixture = {
  "version": "2026.07.1",
  "profile": {
    "id": "generic-quad-x-fault-lab",
    "title": "通用 Quad X 故障诊断实训",
    "aircraftType": "quad-x",
    "referencePlatform": "px4",
    "estimatedMinutes": 45,
    "passScore": 80,
    "disclaimer": "本课程为教学简化故障注入与测点模型，读数用于训练证据链推理，不替代真实机型手册与安全规程。台架操作前应拆除桨叶。"
  },
  "systems": [
    {
      "id": "node.battery",
      "label": "动力电池",
      "layer": "power",
      "relatedPartIds": [
        "battery"
      ]
    },
    {
      "id": "node.pdb",
      "label": "配电板 PDB",
      "layer": "power",
      "parentId": "node.battery",
      "relatedPartIds": [
        "power-distribution"
      ]
    },
    {
      "id": "node.power-module",
      "label": "电源模块",
      "layer": "power",
      "parentId": "node.pdb",
      "relatedPartIds": [
        "power-module"
      ]
    },
    {
      "id": "node.flight-controller",
      "label": "飞行控制器",
      "layer": "signal",
      "parentId": "node.power-module",
      "relatedPartIds": [
        "flight-controller"
      ]
    },
    {
      "id": "node.esc1",
      "label": "ESC1（前右）",
      "layer": "power",
      "parentId": "node.pdb",
      "relatedPartIds": [
        "esc-group"
      ]
    },
    {
      "id": "node.esc2",
      "label": "ESC2（后左）",
      "layer": "power",
      "parentId": "node.pdb",
      "relatedPartIds": [
        "esc-group"
      ]
    },
    {
      "id": "node.esc3",
      "label": "ESC3（前左）",
      "layer": "power",
      "parentId": "node.pdb",
      "relatedPartIds": [
        "esc-group"
      ]
    },
    {
      "id": "node.esc4",
      "label": "ESC4（后右）",
      "layer": "power",
      "parentId": "node.pdb",
      "relatedPartIds": [
        "esc-group"
      ]
    },
    {
      "id": "node.motors",
      "label": "四路电机组",
      "layer": "power",
      "parentId": "node.esc1",
      "relatedPartIds": [
        "motor-group"
      ]
    },
    {
      "id": "node.gps",
      "label": "GPS / Compass",
      "layer": "sensor",
      "parentId": "node.flight-controller",
      "relatedPartIds": [
        "gps-compass"
      ]
    },
    {
      "id": "node.receiver",
      "label": "遥控接收机",
      "layer": "rf",
      "parentId": "node.flight-controller",
      "relatedPartIds": [
        "receiver"
      ]
    },
    {
      "id": "node.vtx",
      "label": "图传 VTX",
      "layer": "rf",
      "parentId": "node.pdb"
    },
    {
      "id": "node.usb",
      "label": "USB 主机接口",
      "layer": "signal",
      "parentId": "node.flight-controller"
    }
  ],
  "probes": [
    {
      "id": "probe.battery.main",
      "label": "电池输出端",
      "nodeId": "node.battery",
      "kind": "voltage-dc",
      "diagramAnchor": {
        "x": 0.08,
        "y": 0.55
      },
      "sceneAnchor": {
        "partId": "battery",
        "offset": [
          0,
          0.05,
          0.2
        ]
      },
      "compatibleInstrumentIds": [
        "dmm-vdc"
      ]
    },
    {
      "id": "probe.pdb.vbat",
      "label": "PDB 主电输出",
      "nodeId": "node.pdb",
      "kind": "voltage-dc",
      "diagramAnchor": {
        "x": 0.22,
        "y": 0.55
      },
      "sceneAnchor": {
        "partId": "power-distribution",
        "offset": [
          0,
          0.05,
          0
        ]
      },
      "compatibleInstrumentIds": [
        "dmm-vdc",
        "dmm-cont"
      ]
    },
    {
      "id": "probe.power-module.input",
      "label": "电源模块输入端",
      "nodeId": "node.power-module",
      "kind": "voltage-dc",
      "diagramAnchor": {
        "x": 0.34,
        "y": 0.42
      },
      "sceneAnchor": {
        "partId": "power-module",
        "offset": [
          -0.05,
          0.05,
          0
        ]
      },
      "compatibleInstrumentIds": [
        "dmm-vdc"
      ]
    },
    {
      "id": "probe.power-module.5v-out",
      "label": "电源模块 5V 输出端",
      "nodeId": "node.power-module",
      "kind": "voltage-dc",
      "diagramAnchor": {
        "x": 0.42,
        "y": 0.32
      },
      "sceneAnchor": {
        "partId": "power-module",
        "offset": [
          0.05,
          0.05,
          0
        ]
      },
      "compatibleInstrumentIds": [
        "dmm-vdc"
      ]
    },
    {
      "id": "probe.fc.5v-in",
      "label": "飞控 5V 供电端",
      "nodeId": "node.flight-controller",
      "kind": "voltage-dc",
      "diagramAnchor": {
        "x": 0.55,
        "y": 0.32
      },
      "sceneAnchor": {
        "partId": "flight-controller",
        "offset": [
          -0.05,
          0.05,
          0
        ]
      },
      "compatibleInstrumentIds": [
        "dmm-vdc"
      ]
    },
    {
      "id": "probe.fc.usb",
      "label": "USB 替代供电",
      "nodeId": "node.usb",
      "kind": "usb-enum",
      "diagramAnchor": {
        "x": 0.62,
        "y": 0.2
      },
      "sceneAnchor": {
        "partId": "flight-controller",
        "offset": [
          0.08,
          0.02,
          0.05
        ]
      },
      "compatibleInstrumentIds": [
        "usb-host"
      ]
    },
    {
      "id": "probe.fc.prearm",
      "label": "预飞/解锁状态",
      "nodeId": "node.flight-controller",
      "kind": "prearm-flag",
      "diagramAnchor": {
        "x": 0.58,
        "y": 0.45
      },
      "sceneAnchor": {
        "partId": "flight-controller",
        "offset": [
          0,
          0.08,
          0
        ]
      },
      "compatibleInstrumentIds": [
        "prearm-view"
      ]
    },
    {
      "id": "probe.esc1.vbat",
      "label": "电调供电端",
      "nodeId": "node.esc1",
      "kind": "voltage-dc",
      "diagramAnchor": {
        "x": 0.34,
        "y": 0.72
      },
      "sceneAnchor": {
        "partId": "esc-group",
        "offset": [
          0.25,
          0,
          0.2
        ]
      },
      "compatibleInstrumentIds": [
        "dmm-vdc",
        "dmm-cont"
      ]
    },
    {
      "id": "probe.esc1.signal",
      "label": "ESC1 信号输入",
      "nodeId": "node.esc1",
      "kind": "continuity",
      "diagramAnchor": {
        "x": 0.48,
        "y": 0.72
      },
      "compatibleInstrumentIds": [
        "dmm-cont"
      ]
    },
    {
      "id": "probe.motor1.spin",
      "label": "前右电机转向/转动",
      "nodeId": "node.motors",
      "kind": "motor-spin",
      "diagramAnchor": {
        "x": 0.72,
        "y": 0.78
      },
      "sceneAnchor": {
        "partId": "motor-group",
        "offset": [
          0.4,
          0.1,
          0.4
        ]
      },
      "compatibleInstrumentIds": [
        "prearm-view"
      ]
    },
    {
      "id": "probe.gps.compass",
      "label": "罗盘健康状态",
      "nodeId": "node.gps",
      "kind": "sensor-status",
      "diagramAnchor": {
        "x": 0.7,
        "y": 0.18
      },
      "sceneAnchor": {
        "partId": "gps-compass",
        "offset": [
          0,
          0.1,
          0
        ]
      },
      "compatibleInstrumentIds": [
        "prearm-view"
      ]
    },
    {
      "id": "probe.gps.fix",
      "label": "GPS 定位状态",
      "nodeId": "node.gps",
      "kind": "sensor-status",
      "diagramAnchor": {
        "x": 0.78,
        "y": 0.18
      },
      "sceneAnchor": {
        "partId": "gps-compass",
        "offset": [
          0.05,
          0.1,
          0
        ]
      },
      "compatibleInstrumentIds": [
        "prearm-view"
      ]
    },
    {
      "id": "probe.imu.status",
      "label": "IMU 校准/健康",
      "nodeId": "node.flight-controller",
      "kind": "sensor-status",
      "diagramAnchor": {
        "x": 0.55,
        "y": 0.5
      },
      "sceneAnchor": {
        "partId": "flight-controller",
        "offset": [
          0,
          0.05,
          0
        ]
      },
      "compatibleInstrumentIds": [
        "prearm-view"
      ]
    },
    {
      "id": "probe.receiver.sbus",
      "label": "接收机 SBUS 链路",
      "nodeId": "node.receiver",
      "kind": "rf-link",
      "diagramAnchor": {
        "x": 0.72,
        "y": 0.42
      },
      "sceneAnchor": {
        "partId": "receiver",
        "offset": [
          0.05,
          0.05,
          0
        ]
      },
      "compatibleInstrumentIds": [
        "prearm-view",
        "dmm-cont"
      ]
    },
    {
      "id": "probe.receiver.5v",
      "label": "接收机 5V 供电",
      "nodeId": "node.receiver",
      "kind": "voltage-dc",
      "diagramAnchor": {
        "x": 0.68,
        "y": 0.5
      },
      "compatibleInstrumentIds": [
        "dmm-vdc"
      ]
    },
    {
      "id": "probe.vtx.vbat",
      "label": "图传供电端",
      "nodeId": "node.vtx",
      "kind": "voltage-dc",
      "diagramAnchor": {
        "x": 0.28,
        "y": 0.28
      },
      "compatibleInstrumentIds": [
        "dmm-vdc"
      ]
    },
    {
      "id": "probe.vtx.rf",
      "label": "图传射频输出",
      "nodeId": "node.vtx",
      "kind": "rf-link",
      "diagramAnchor": {
        "x": 0.28,
        "y": 0.18
      },
      "compatibleInstrumentIds": [
        "prearm-view"
      ]
    },
    {
      "id": "probe.fc.orientation",
      "label": "飞控安装朝向",
      "nodeId": "node.flight-controller",
      "kind": "sensor-status",
      "diagramAnchor": {
        "x": 0.5,
        "y": 0.55
      },
      "sceneAnchor": {
        "partId": "flight-controller",
        "offset": [
          0,
          0.12,
          0
        ]
      },
      "compatibleInstrumentIds": [
        "prearm-view"
      ]
    }
  ],
  "instruments": [
    {
      "id": "dmm-vdc",
      "label": "万用表 · 直流电压",
      "kind": "multimeter",
      "modes": [
        "vdc"
      ]
    },
    {
      "id": "dmm-cont",
      "label": "万用表 · 通断",
      "kind": "multimeter",
      "modes": [
        "continuity"
      ]
    },
    {
      "id": "usb-host",
      "label": "USB 主机识别",
      "kind": "usb-host",
      "modes": [
        "enum"
      ]
    },
    {
      "id": "prearm-view",
      "label": "地面站 / 预飞状态",
      "kind": "prearm-view",
      "modes": [
        "flags",
        "sensors",
        "link"
      ]
    }
  ],
  "remedies": [
    {
      "id": "replace-power-module",
      "label": "更换电源模块",
      "description": "更换稳压失效的电源模块，恢复 5V 输出。",
      "targetNodeIds": [
        "node.power-module"
      ]
    },
    {
      "id": "reseat-battery",
      "label": "重新插接电池主电",
      "description": "清理并重新插紧电池 XT60/主电接口，排除虚接。",
      "targetNodeIds": [
        "node.battery"
      ]
    },
    {
      "id": "clear-5v-short",
      "label": "清除 5V 总线短路",
      "description": "断开短路外设并修复 5V 总线绝缘，恢复稳压轨。",
      "targetNodeIds": [
        "node.receiver",
        "node.flight-controller"
      ]
    },
    {
      "id": "repair-esc1-power",
      "label": "修复 ESC1 主电通路",
      "description": "重焊/更换 ESC1 主电正极线，恢复该路动力供电。",
      "targetNodeIds": [
        "node.esc1"
      ]
    },
    {
      "id": "swap-motor-phases",
      "label": "对调电机相线",
      "description": "对调任意两根电机相线，纠正转向/相序错误。",
      "targetNodeIds": [
        "node.motors"
      ]
    },
    {
      "id": "relocate-gps-mast",
      "label": "抬高并远离动力线重装 GPS",
      "description": "将 GPS/Compass 抬高安装并远离大电流线束。",
      "targetNodeIds": [
        "node.gps"
      ]
    },
    {
      "id": "calibrate-imu",
      "label": "执行 IMU 校准",
      "description": "按地面站流程完成加速度计/陀螺校准。",
      "targetNodeIds": [
        "node.flight-controller"
      ]
    },
    {
      "id": "rebind-receiver",
      "label": "重新绑定接收机",
      "description": "检查 SBUS 极性与接线后重新对频绑定。",
      "targetNodeIds": [
        "node.receiver"
      ]
    },
    {
      "id": "repair-vtx-video",
      "label": "修复图传视频链路",
      "description": "检查摄像头信号线/天线并修复图传视频通路。",
      "targetNodeIds": [
        "node.vtx"
      ]
    },
    {
      "id": "reorient-flight-controller",
      "label": "按箭头朝前重装飞控",
      "description": "将飞控箭头朝机头重新安装并核对软件方向。",
      "targetNodeIds": [
        "node.flight-controller"
      ]
    }
  ],
  "scenarios": [
    {
      "id": "power-module-5v-loss",
      "domain": "power",
      "difficulty": "basic",
      "title": "电源模块 5V 稳压失效",
      "summary": "主电与动力正常，飞控因 5V 稳压丢失无法上电。",
      "symptoms": [
        "无人机接入主电源后，飞控指示灯不亮。",
        "系统无法完成解锁，遥控器没有明显响应。",
        "电调可以听到上电提示音，但飞控没有启动迹象。"
      ],
      "injectedFaults": [
        {
          "id": "fault.pm-5v-open",
          "type": "open",
          "targetNodeId": "node.power-module",
          "params": {
            "rail": "5v",
            "stage": "regulator"
          }
        }
      ],
      "visibleProbeIds": [
        "probe.battery.main",
        "probe.power-module.input",
        "probe.power-module.5v-out",
        "probe.esc1.vbat",
        "probe.fc.usb"
      ],
      "hypothesisOptions": [
        {
          "id": "hyp-battery",
          "label": "电池或主电入口异常"
        },
        {
          "id": "hyp-power-module",
          "label": "电源模块稳压级失效"
        },
        {
          "id": "hyp-fc-dead",
          "label": "飞控核心板损坏"
        },
        {
          "id": "hyp-bus-short",
          "label": "5V 总线被外设短路"
        }
      ],
      "causeOptions": [
        {
          "id": "battery-pack",
          "label": "电池损坏或压降严重"
        },
        {
          "id": "power-module",
          "label": "电源模块稳压级失效"
        },
        {
          "id": "controller",
          "label": "飞控板本体损坏"
        },
        {
          "id": "receiver",
          "label": "接收机短路拖垮 5V 总线"
        }
      ],
      "correctCauseIds": [
        "power-module"
      ],
      "requiredProbeIds": [
        "probe.battery.main",
        "probe.power-module.input",
        "probe.power-module.5v-out",
        "probe.fc.usb"
      ],
      "allowedRemedyIds": [
        "replace-power-module",
        "reseat-battery",
        "clear-5v-short"
      ],
      "correctRemedyIds": [
        "replace-power-module"
      ],
      "verification": {
        "requiredProbeIds": [
          "probe.power-module.5v-out",
          "probe.fc.prearm"
        ],
        "expectHealthy": true,
        "clearedSymptomIds": [
          "fc-dark",
          "no-arm"
        ]
      },
      "hintLadder": [
        "先从电源入口开始，沿供电链路由上游向下游测量。",
        "记录当前读数，并比较相邻测点是否出现明显变化。",
        "若 USB 可识别而主供电不工作，优先怀疑电源模块或供电链路。",
        "证据齐全后，选择能同时解释全部测点结果的根因。"
      ],
      "exam": {
        "minRequiredProbes": 4,
        "hintsEnabled": false
      },
      "referenceMeasurements": {
        "probe.battery.main": "11.4 V，电池端正常。",
        "probe.power-module.input": "主电输入 11.3 V，进入电源模块前正常。",
        "probe.power-module.5v-out": "稳压输出 0.0 V，控制链路未得到 5V。",
        "probe.esc1.vbat": "ESC 供电存在，但飞控无 5V 输出。",
        "probe.fc.usb": "USB 接入后飞控可枚举，说明核心板不一定损坏。"
      }
    },
    {
      "id": "battery-intermittent-drop",
      "domain": "power",
      "difficulty": "basic",
      "title": "电池虚接/压降导致反复重启",
      "summary": "主电接口虚接造成电压跌落，系统间歇重启。",
      "symptoms": [
        "上电后飞控偶发重启，指示灯闪烁后熄灭。",
        "油门中位时系统不稳定，轻触电池线可复现。",
        "地面站偶发掉线，随后又重新连接。"
      ],
      "injectedFaults": [
        {
          "id": "fault.battery-high-r",
          "type": "high-resistance",
          "targetNodeId": "node.battery",
          "params": {
            "joint": "xt60"
          }
        }
      ],
      "visibleProbeIds": [
        "probe.battery.main",
        "probe.pdb.vbat",
        "probe.power-module.input",
        "probe.power-module.5v-out",
        "probe.fc.prearm"
      ],
      "hypothesisOptions": [
        {
          "id": "hyp-battery-joint",
          "label": "电池主电虚接"
        },
        {
          "id": "hyp-pm",
          "label": "电源模块间歇失效"
        },
        {
          "id": "hyp-fc",
          "label": "飞控固件崩溃"
        }
      ],
      "causeOptions": [
        {
          "id": "battery-joint",
          "label": "电池主电接口虚接/压降"
        },
        {
          "id": "power-module",
          "label": "电源模块稳压级失效"
        },
        {
          "id": "pdb-solder",
          "label": "PDB 焊点开路"
        },
        {
          "id": "firmware",
          "label": "飞控固件异常重启"
        }
      ],
      "correctCauseIds": [
        "battery-joint"
      ],
      "requiredProbeIds": [
        "probe.battery.main",
        "probe.pdb.vbat",
        "probe.power-module.input"
      ],
      "allowedRemedyIds": [
        "reseat-battery",
        "replace-power-module"
      ],
      "correctRemedyIds": [
        "reseat-battery"
      ],
      "verification": {
        "requiredProbeIds": [
          "probe.battery.main",
          "probe.power-module.5v-out"
        ],
        "expectHealthy": true
      },
      "hintLadder": [
        "先确认电池端电压是否稳定。",
        "比较电池输出与 PDB 输入是否同步跌落。",
        "虚接通常在轻微晃动线束时复现。"
      ],
      "exam": {
        "minRequiredProbes": 3,
        "hintsEnabled": false
      }
    },
    {
      "id": "five-volt-bus-short",
      "domain": "power",
      "difficulty": "intermediate",
      "title": "5V 总线外设短路拖垮",
      "summary": "外设短路拉低 5V 轨，飞控与外设同时失电。",
      "symptoms": [
        "接入主电后 5V 外设均无响应。",
        "电源模块发热明显，5V 指示异常。",
        "断开某一外设后系统偶发恢复。"
      ],
      "injectedFaults": [
        {
          "id": "fault.5v-short",
          "type": "short",
          "targetNodeId": "node.receiver",
          "params": {
            "rail": "5v"
          }
        }
      ],
      "visibleProbeIds": [
        "probe.power-module.input",
        "probe.power-module.5v-out",
        "probe.receiver.5v",
        "probe.fc.5v-in",
        "probe.fc.usb"
      ],
      "hypothesisOptions": [
        {
          "id": "hyp-short",
          "label": "5V 总线短路"
        },
        {
          "id": "hyp-pm-fail",
          "label": "电源模块本身失效"
        },
        {
          "id": "hyp-battery",
          "label": "电池电压不足"
        }
      ],
      "causeOptions": [
        {
          "id": "receiver-short",
          "label": "接收机 5V 端短路"
        },
        {
          "id": "power-module",
          "label": "电源模块稳压级失效"
        },
        {
          "id": "battery-pack",
          "label": "电池损坏"
        },
        {
          "id": "fc-internal",
          "label": "飞控内部 5V 短路"
        }
      ],
      "correctCauseIds": [
        "receiver-short"
      ],
      "requiredProbeIds": [
        "probe.power-module.input",
        "probe.power-module.5v-out",
        "probe.receiver.5v"
      ],
      "allowedRemedyIds": [
        "clear-5v-short",
        "replace-power-module"
      ],
      "correctRemedyIds": [
        "clear-5v-short"
      ],
      "verification": {
        "requiredProbeIds": [
          "probe.power-module.5v-out",
          "probe.receiver.5v"
        ],
        "expectHealthy": true
      },
      "hintLadder": [
        "先确认主电输入是否正常。",
        "若 5V 轨整体被拉低，逐个断开外设定位短路源。",
        "区分“稳压器坏了”和“被负载拖垮”。"
      ]
    },
    {
      "id": "esc1-no-main-power",
      "domain": "propulsion",
      "difficulty": "basic",
      "title": "单路 ESC 无动力电",
      "summary": "ESC1 主电开路导致前右电机无动力。",
      "symptoms": [
        "解锁后前右电机不转，其余三轴正常。",
        "ESC1 无上电提示音。",
        "机体在地面测试时明显侧偏。"
      ],
      "injectedFaults": [
        {
          "id": "fault.esc1-open",
          "type": "open",
          "targetNodeId": "node.esc1",
          "params": {
            "rail": "vbat"
          }
        }
      ],
      "visibleProbeIds": [
        "probe.pdb.vbat",
        "probe.esc1.vbat",
        "probe.esc1.signal",
        "probe.motor1.spin",
        "probe.fc.prearm"
      ],
      "hypothesisOptions": [
        {
          "id": "hyp-esc-power",
          "label": "ESC1 主电未接通"
        },
        {
          "id": "hyp-signal",
          "label": "ESC1 信号线断开"
        },
        {
          "id": "hyp-motor",
          "label": "电机本体损坏"
        }
      ],
      "causeOptions": [
        {
          "id": "esc1-power-open",
          "label": "ESC1 主电正极开路"
        },
        {
          "id": "esc1-signal-open",
          "label": "ESC1 信号线断开"
        },
        {
          "id": "motor1-dead",
          "label": "前右电机绕组开路"
        },
        {
          "id": "mixer",
          "label": "混控映射错误"
        }
      ],
      "correctCauseIds": [
        "esc1-power-open"
      ],
      "requiredProbeIds": [
        "probe.pdb.vbat",
        "probe.esc1.vbat",
        "probe.esc1.signal"
      ],
      "allowedRemedyIds": [
        "repair-esc1-power",
        "swap-motor-phases"
      ],
      "correctRemedyIds": [
        "repair-esc1-power"
      ],
      "verification": {
        "requiredProbeIds": [
          "probe.esc1.vbat",
          "probe.motor1.spin"
        ],
        "expectHealthy": true
      },
      "hintLadder": [
        "先比较 PDB 输出与故障 ESC 供电端。",
        "有主电无信号与有信号无主电是两类问题。",
        "单路动力丢失优先查该路供电。"
      ]
    },
    {
      "id": "motor-phase-reversed",
      "domain": "propulsion",
      "difficulty": "intermediate",
      "title": "电机转向/相序错误",
      "summary": "电机相序错误导致推力方向或反扭矩关系错误。",
      "symptoms": [
        "解锁后电机转动但机体无法稳定离地。",
        "某轴响应与遥控器输入方向相反。",
        "地面站电机测试显示转向与 Quad X 映射不符。"
      ],
      "injectedFaults": [
        {
          "id": "fault.motor-phase",
          "type": "miswired",
          "targetNodeId": "node.motors",
          "params": {
            "channel": "m1",
            "issue": "phase-swap"
          }
        }
      ],
      "visibleProbeIds": [
        "probe.esc1.vbat",
        "probe.esc1.signal",
        "probe.motor1.spin",
        "probe.fc.prearm",
        "probe.fc.orientation"
      ],
      "hypothesisOptions": [
        {
          "id": "hyp-phase",
          "label": "电机相序/转向错误"
        },
        {
          "id": "hyp-prop",
          "label": "正反桨装反"
        },
        {
          "id": "hyp-fc-yaw",
          "label": "飞控朝向错误"
        }
      ],
      "causeOptions": [
        {
          "id": "phase-reversed",
          "label": "电机三相相序接反"
        },
        {
          "id": "prop-reversed",
          "label": "正反桨装反"
        },
        {
          "id": "fc-orientation",
          "label": "飞控朝向装反"
        },
        {
          "id": "esc-dead",
          "label": "ESC 输出损坏"
        }
      ],
      "correctCauseIds": [
        "phase-reversed"
      ],
      "requiredProbeIds": [
        "probe.motor1.spin",
        "probe.esc1.vbat",
        "probe.esc1.signal"
      ],
      "allowedRemedyIds": [
        "swap-motor-phases",
        "reorient-flight-controller"
      ],
      "correctRemedyIds": [
        "swap-motor-phases"
      ],
      "verification": {
        "requiredProbeIds": [
          "probe.motor1.spin"
        ],
        "expectHealthy": true
      },
      "hintLadder": [
        "先确认该路有主电和信号。",
        "转向错误常见于任意两根相线对调即可纠正。",
        "区分桨叶装反与电机相序错误。"
      ]
    },
    {
      "id": "compass-magnetic-interference",
      "domain": "sensor",
      "difficulty": "intermediate",
      "title": "罗盘受磁干扰（GPS 靠近动力线）",
      "summary": "GPS/Compass 安装过近动力线，磁干扰导致航向异常。",
      "symptoms": [
        "位置模式或航向相关预飞检查失败。",
        "机体静止时航向估计缓慢漂移。",
        "靠近大电流线束时罗盘健康值明显变差。"
      ],
      "injectedFaults": [
        {
          "id": "fault.compass-bias",
          "type": "sensor-bias",
          "targetNodeId": "node.gps",
          "params": {
            "sensor": "mag",
            "cause": "power-cable-proximity"
          }
        }
      ],
      "visibleProbeIds": [
        "probe.gps.compass",
        "probe.gps.fix",
        "probe.fc.prearm",
        "probe.pdb.vbat",
        "probe.imu.status"
      ],
      "hypothesisOptions": [
        {
          "id": "hyp-mag",
          "label": "罗盘磁干扰"
        },
        {
          "id": "hyp-gps-antenna",
          "label": "GPS 天线故障"
        },
        {
          "id": "hyp-imu",
          "label": "IMU 未校准"
        }
      ],
      "causeOptions": [
        {
          "id": "mag-interference",
          "label": "GPS/罗盘靠近动力线导致磁干扰"
        },
        {
          "id": "gps-antenna",
          "label": "GPS 天线损坏"
        },
        {
          "id": "imu-uncalibrated",
          "label": "IMU 未校准"
        },
        {
          "id": "fc-orientation",
          "label": "飞控朝向装反"
        }
      ],
      "correctCauseIds": [
        "mag-interference"
      ],
      "requiredProbeIds": [
        "probe.gps.compass",
        "probe.fc.prearm",
        "probe.imu.status"
      ],
      "allowedRemedyIds": [
        "relocate-gps-mast",
        "calibrate-imu"
      ],
      "correctRemedyIds": [
        "relocate-gps-mast"
      ],
      "verification": {
        "requiredProbeIds": [
          "probe.gps.compass",
          "probe.fc.prearm"
        ],
        "expectHealthy": true
      },
      "hintLadder": [
        "先看罗盘健康与预飞失败项，而不是先换飞控。",
        "磁干扰常与安装位置和大电流路径有关。",
        "抬高并远离 ESC/主电是常见修复。"
      ]
    },
    {
      "id": "imu-uncalibrated",
      "domain": "sensor",
      "difficulty": "basic",
      "title": "IMU 未校准/异常无法解锁",
      "summary": "加速度计未校准导致预飞失败，无法解锁。",
      "symptoms": [
        "地面站提示 IMU / 水平校准相关预飞失败。",
        "机体水平放置时姿态估计仍有明显倾角。",
        "供电与遥控链路均正常。"
      ],
      "injectedFaults": [
        {
          "id": "fault.imu-missing-cal",
          "type": "sensor-missing",
          "targetNodeId": "node.flight-controller",
          "params": {
            "sensor": "accel",
            "issue": "uncalibrated"
          }
        }
      ],
      "visibleProbeIds": [
        "probe.imu.status",
        "probe.fc.prearm",
        "probe.power-module.5v-out",
        "probe.receiver.sbus",
        "probe.fc.orientation"
      ],
      "hypothesisOptions": [
        {
          "id": "hyp-imu",
          "label": "IMU 未校准"
        },
        {
          "id": "hyp-power",
          "label": "飞控供电异常"
        },
        {
          "id": "hyp-rc",
          "label": "遥控链路丢失"
        }
      ],
      "causeOptions": [
        {
          "id": "imu-uncalibrated",
          "label": "IMU/加速度计未校准"
        },
        {
          "id": "power-module",
          "label": "电源模块 5V 异常"
        },
        {
          "id": "receiver-loss",
          "label": "接收机无信号"
        },
        {
          "id": "mag-interference",
          "label": "罗盘磁干扰"
        }
      ],
      "correctCauseIds": [
        "imu-uncalibrated"
      ],
      "requiredProbeIds": [
        "probe.imu.status",
        "probe.fc.prearm",
        "probe.power-module.5v-out"
      ],
      "allowedRemedyIds": [
        "calibrate-imu",
        "replace-power-module"
      ],
      "correctRemedyIds": [
        "calibrate-imu"
      ],
      "verification": {
        "requiredProbeIds": [
          "probe.imu.status",
          "probe.fc.prearm"
        ],
        "expectHealthy": true
      },
      "hintLadder": [
        "供电正常时优先查看传感器与预飞标志。",
        "姿态倾角异常且提示校准失败，优先做 IMU 校准。",
        "不要在未取证前直接更换飞控。"
      ]
    },
    {
      "id": "receiver-sbus-loss",
      "domain": "comms",
      "difficulty": "intermediate",
      "title": "接收机无 SBUS/绑定失败",
      "summary": "SBUS 链路丢失或绑定失败导致无法解锁。",
      "symptoms": [
        "遥控器无通道响应。",
        "地面站显示 RC 丢失或未绑定。",
        "飞控供电正常，电机测试无法由遥控触发。"
      ],
      "injectedFaults": [
        {
          "id": "fault.sbus-loss",
          "type": "signal-loss",
          "targetNodeId": "node.receiver",
          "params": {
            "link": "sbus"
          }
        }
      ],
      "visibleProbeIds": [
        "probe.receiver.5v",
        "probe.receiver.sbus",
        "probe.fc.prearm",
        "probe.power-module.5v-out",
        "probe.fc.usb"
      ],
      "hypothesisOptions": [
        {
          "id": "hyp-bind",
          "label": "接收机未绑定/SBUS 丢失"
        },
        {
          "id": "hyp-5v",
          "label": "接收机供电异常"
        },
        {
          "id": "hyp-fc",
          "label": "飞控 RC 口损坏"
        }
      ],
      "causeOptions": [
        {
          "id": "sbus-loss",
          "label": "接收机 SBUS 无信号或绑定失败"
        },
        {
          "id": "receiver-5v",
          "label": "接收机 5V 供电丢失"
        },
        {
          "id": "fc-rc-port",
          "label": "飞控 RC 输入口损坏"
        },
        {
          "id": "power-module",
          "label": "电源模块失效"
        }
      ],
      "correctCauseIds": [
        "sbus-loss"
      ],
      "requiredProbeIds": [
        "probe.receiver.5v",
        "probe.receiver.sbus",
        "probe.fc.prearm"
      ],
      "allowedRemedyIds": [
        "rebind-receiver",
        "clear-5v-short"
      ],
      "correctRemedyIds": [
        "rebind-receiver"
      ],
      "verification": {
        "requiredProbeIds": [
          "probe.receiver.sbus",
          "probe.fc.prearm"
        ],
        "expectHealthy": true
      },
      "hintLadder": [
        "先确认接收机是否有 5V。",
        "有电无 SBUS 时检查协议、极性和绑定状态。",
        "预飞 RC 丢失项是关键证据。"
      ]
    },
    {
      "id": "vtx-powered-no-video",
      "domain": "comms",
      "difficulty": "intermediate",
      "title": "图传有电无信号",
      "summary": "图传供电正常但视频/射频链路中断。",
      "symptoms": [
        "图传模块指示灯亮，但地面端无图像。",
        "飞控与遥控链路正常。",
        "更换频道后仍无有效视频。"
      ],
      "injectedFaults": [
        {
          "id": "fault.vtx-rf",
          "type": "signal-loss",
          "targetNodeId": "node.vtx",
          "params": {
            "link": "video"
          }
        }
      ],
      "visibleProbeIds": [
        "probe.vtx.vbat",
        "probe.vtx.rf",
        "probe.pdb.vbat",
        "probe.receiver.sbus",
        "probe.fc.prearm"
      ],
      "hypothesisOptions": [
        {
          "id": "hyp-video",
          "label": "视频信号链路故障"
        },
        {
          "id": "hyp-vtx-power",
          "label": "图传供电异常"
        },
        {
          "id": "hyp-goggles",
          "label": "仅地面端故障"
        }
      ],
      "causeOptions": [
        {
          "id": "vtx-video-loss",
          "label": "图传视频/射频链路中断"
        },
        {
          "id": "vtx-no-power",
          "label": "图传主电丢失"
        },
        {
          "id": "camera-dead",
          "label": "摄像头本体损坏"
        },
        {
          "id": "receiver-loss",
          "label": "遥控链路故障"
        }
      ],
      "correctCauseIds": [
        "vtx-video-loss"
      ],
      "requiredProbeIds": [
        "probe.vtx.vbat",
        "probe.vtx.rf",
        "probe.pdb.vbat"
      ],
      "allowedRemedyIds": [
        "repair-vtx-video",
        "reseat-battery"
      ],
      "correctRemedyIds": [
        "repair-vtx-video"
      ],
      "verification": {
        "requiredProbeIds": [
          "probe.vtx.rf"
        ],
        "expectHealthy": true
      },
      "hintLadder": [
        "先区分“没电”和“有电无图”。",
        "有供电无射频输出时检查天线、摄像头线与图传设置。",
        "遥控正常说明问题更可能在视频链路。"
      ]
    },
    {
      "id": "fc-orientation-reversed",
      "domain": "assembly",
      "difficulty": "advanced",
      "title": "飞控朝向装反导致姿态异常",
      "summary": "飞控物理朝向与软件默认方向不一致，姿态响应错乱。",
      "symptoms": [
        "解锁后姿态响应与遥控器方向明显不符。",
        "轻微俯仰输入引发错误轴运动。",
        "供电、遥控和电机映射检查均看似“有信号”。"
      ],
      "injectedFaults": [
        {
          "id": "fault.fc-orientation",
          "type": "wrong-orientation",
          "targetNodeId": "node.flight-controller",
          "params": {
            "yawOffsetDeg": 180
          }
        }
      ],
      "visibleProbeIds": [
        "probe.fc.orientation",
        "probe.imu.status",
        "probe.motor1.spin",
        "probe.fc.prearm",
        "probe.receiver.sbus"
      ],
      "hypothesisOptions": [
        {
          "id": "hyp-orientation",
          "label": "飞控安装朝向错误"
        },
        {
          "id": "hyp-phase",
          "label": "电机相序错误"
        },
        {
          "id": "hyp-mixer",
          "label": "混控模型选错"
        }
      ],
      "causeOptions": [
        {
          "id": "fc-orientation",
          "label": "飞控朝向装反且未做软件补偿"
        },
        {
          "id": "phase-reversed",
          "label": "电机相序接反"
        },
        {
          "id": "prop-reversed",
          "label": "正反桨装反"
        },
        {
          "id": "imu-uncalibrated",
          "label": "IMU 未校准"
        }
      ],
      "correctCauseIds": [
        "fc-orientation"
      ],
      "requiredProbeIds": [
        "probe.fc.orientation",
        "probe.imu.status",
        "probe.motor1.spin"
      ],
      "allowedRemedyIds": [
        "reorient-flight-controller",
        "swap-motor-phases",
        "calibrate-imu"
      ],
      "correctRemedyIds": [
        "reorient-flight-controller"
      ],
      "verification": {
        "requiredProbeIds": [
          "probe.fc.orientation",
          "probe.fc.prearm"
        ],
        "expectHealthy": true
      },
      "hintLadder": [
        "装配遗留问题要对照机头箭头与软件方向。",
        "先排除供电和遥控，再验证姿态轴对应关系。",
        "朝向错误常被误判为混控或相序问题。"
      ],
      "exam": {
        "minRequiredProbes": 3,
        "hintsEnabled": false
      }
    }
  ]
} as const;
