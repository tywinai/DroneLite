# Circuit 数字孪生视觉参考

## PX4 / Holybro Pixhawk 6C Wiring Quick Start

- URL: https://docs.px4.io/main/en/assembly/quick_start_pixhawk6c
- 观察：教学对象由真实飞控、GPS、电源模块、接收机、插头和成束线缆组成；部件轮廓、端口位置与线束类型本身就是教学信息。
- 应用：仿真视图保留真实连接器位置感和设备差异，不把所有部件统一成业务卡片。

## Wokwi

- URL: https://wokwi.com/
- 观察：使用可识别的板卡外观、短距离实体导线、运行按钮和设备显示状态建立“系统正在运行”的感受。
- 应用：数字孪生节点需要物理板卡语言；课程完成后提供 LED/线束运行反馈，但不伪造电气数值。

## Proteus VSM

- URL: https://www.labcenter.com/simulation/
- 观察：仿真价值来自设计、测试、调试、虚拟仪器和运行状态，而不只是元件图标。
- 应用：本任务先建立工位状态和结果反馈，真实仪表与 SPICE 计算留作后续独立范围。

## PX4 Gazebo

- URL: https://docs.px4.io/main/en/sim_gazebo_gz/
- 观察：空间模型、环境和持续状态反馈共同构成仿真感。
- 应用：机架背景必须跟随 React Flow viewport，避免固定装饰背景与设备平移脱节。

## 结论

本任务采用 2.5D 数字孪生而不是全 3D。优先实现真实空间、设备差异、连接器和运行状态，同时继续复用现有 React Flow 的连接交互和课程验证。
