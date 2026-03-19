# 无人机仿真模块设计标准

本文档用于约束当前项目各实验模块的设计标准、交互逻辑和数据口径。

说明：
- 以四轴多旋翼 `Quad X` 教学场景为基准。
- 优先采用 `PX4`、`ArduPilot`、`dnd-kit`、`React Flow` 等当前项目场景中更常见的官方或主流方案。
- 某些“教学界面映射”不是官方逐字规定，而是基于官方装配/接线/预飞流程做的工程化归纳。此类内容会明确标注为“工程化归纳”。

## 1. 结构认知

### 标准
- 机架采用 `Quad X` 四轴布局。
- 飞控安装在机体重心附近，安装方向箭头朝前。
- `GPS / Compass` 抬高安装，并远离大电流线束、电调和电机等磁干扰源。
- 飞控需要减震隔离，避免振动传递到 IMU。

### 页面设计要求
- 必须能区分结构层、动力层、控制层、电源层。
- 必须能体现飞控、GPS、电池、动力组件在整机上的相对位置。
- 必须支持教学视图切换，如拆解、整机、系统分层。

### 来源
- PX4 GPS / Compass 安装建议  
  https://docs.px4.io/main/en/assembly/mount_gps_compass
- ArduPilot 多旋翼硬件要求与减震/罗盘建议  
  https://ardupilot.org/copter/docs/what-you-need.html

## 2. 电路连接

### 标准
- 主电不能由电池单个端口直接“一口多路”硬分发。
- 应通过 `PDB / 配电板` 或等效分配线束，把主电与地线分配到 `ESC` 与电源模块。
- 飞控主供电走 `POWER1`。
- 电机输出按 `PX4 Quad X` 映射关系处理。
- `GPS` 走 `GPS1` 接口。
- 接收机按 `DSM / SBUS` 接入 RC 输入。

### 页面设计要求
- 端口级交互必须可视化，不能只做组件级抽象连线。
- 不同接口类型必须有稳定颜色区分。
- 连线规则必须校验接口关系，而不是只看“颜色相同”。
- 画布交互应接近专业图编辑器：
  滚轮缩放、指针平移、端口吸附、合法目标高亮。
- 图编辑引擎优先采用 `React Flow`。

### 来源
- PX4 PWM / ESC / Servo 输出  
  https://docs.px4.io/main/en/peripherals/pwm_escs_and_servo.html
- PX4 GPS / Compass  
  https://docs.px4.io/main/en/gps_compass/
- ArduPilot RC 系统与接收机  
  https://ardupilot.org/copter/docs/common-rc-systems.html
- React Flow 官方文档  
  https://reactflow.dev/

### 工程化归纳
- 颜色图例属于教学辅助，不是 PX4/ArduPilot 官方定义的全行业唯一颜色标准。
- 当前颜色方案用于帮助学生区分 `power / ground / pwm / uart / i2c`。

## 3. 装配实训

### 标准
- 装配顺序遵循四轴常见工艺：
  `机架 -> 配电板/主电分配 -> 电机 -> 电调 -> 飞控 -> 电源模块 -> 接收机 -> GPS`
- 先结构与供电，再控制与导航，避免后续反复拆装或重新走线。
- 飞控需居中、朝前、减震。
- GPS 需抬高并远离磁干扰源。
- 接收机需避开强电线束，便于接入飞控 RC 口。

### 页面设计要求
- 不能只做“点下一步”。
- 必须包含物料区、工位区、步骤区、质检反馈。
- 必须校验两类错误：
  工序错误
  工位错误
- 拖拽交互优先采用 `dnd-kit`。

### 来源
- PX4 X500 机架装配参考  
  https://docs.px4.io/v1.13/zh/frames_multicopter/holybro_x500_pixhawk4
- PX4 GPS / Compass 安装建议  
  https://docs.px4.io/main/en/assembly/mount_gps_compass
- dnd-kit 官方文档  
  https://docs.dndkit.com/api-documentation/context-provider
- DragOverlay 官方文档  
  https://docs.dndkit.com/api-documentation/draggable/drag-overlay

### 工程化归纳
- 当前工位名称和质检点为基于四轴装机流程的教学化归纳，不对应单一官方页面逐字描述。

## 4. 故障诊断

### 标准
- 优先按“电源 -> 信号 -> 传感器/校准”顺序排故。
- 先确认电池、电源模块输入、5V 稳压输出、飞控上电状态。
- 若 USB 可识别而主供电不工作，应优先怀疑电源模块或供电链路。
- 排故结论必须基于测点数据，而不是直接猜故障件。

### 页面设计要求
- 必须有测点采集。
- 必须有候选根因选择。
- 必须有提交与反馈。
- 推理提示必须服务于“如何排故”，不能直接给答案。

### 来源
- ArduPilot Pre-Arm 安全检查与常见问题  
  https://ardupilot.org/copter/docs/common-prearm-safety-checks.html
- PX4 预飞检查  
  https://docs.px4.io/main/en/flying/pre_flight_checks.html

## 5. 飞行仿真

### 标准
- 训练流程应覆盖：
  预飞检查
  解锁
  起飞
  悬停
  姿态控制
  降落
- 初期训练以稳定悬停和基础姿态控制为主。
- 电量、模式、姿态与高度应形成最基本的遥测闭环。

### 页面设计要求
- 不应只显示静态数值。
- 必须有基本飞行状态机，如 `idle / armed / flying`。
- 必须有控制输入与遥测变化联动。
- 后续若上三维视图，应保证状态机和遥测模型不变。

### 来源
- PX4 预飞检查  
  https://docs.px4.io/main/en/flying/pre_flight_checks.html
- PX4 多旋翼飞行模式  
  https://docs.px4.io/main/en/flight_modes_mc/
- ArduPilot 飞行模式  
  https://ardupilot.org/copter/docs/flight-modes.html

## 6. 学习中心

### 标准
- 学习中心不是无人机硬件模块，而是教学管理层。
- 所有指标必须来自前述模块的工艺步骤、接线规则、排故过程和飞行训练结果。

### 页面设计要求
- 必须呈现完成度、得分或达标状态、关键薄弱项、下一步建议。
- 建议必须和具体模块标准关联，而不是泛泛而谈。

### 来源
- 本模块为对前述官方流程的教学化整理，不对应单一硬件规范页。

## 7. Web 技术选型

### 当前约束
- 电路连接交互采用 `React Flow`
- 装配拖拽交互采用 `dnd-kit`
- 数据请求与缓存采用 `@tanstack/react-query`

### 选型理由
- `React Flow` 适合处理端口、边、吸附、缩放和平移等图编辑需求。
- `dnd-kit` 适合处理工位式拖放、拖拽覆盖层和传感器控制。
- `react-query` 适合当前前端对 mock API / 后端接口的模块级数据请求。

### 来源
- React Flow 官方文档  
  https://reactflow.dev/
- dnd-kit 官方文档  
  https://docs.dndkit.com/
- TanStack Query 官方文档  
  https://tanstack.com/query/latest

## 8. 后续改造优先级

1. 故障诊断模块按“测点链路 + 推理链路”继续重构。
2. 飞行仿真模块按“预飞检查 -> 解锁 -> 起飞 -> 悬停 -> 降落”重建训练闭环。
3. 结构认知模块补齐更清晰的层级与标准安装关系。
4. 后端 mock 数据统一升级到与前端当前标准模型一致，去掉前端兜底分支。
