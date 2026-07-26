# 单模块教学任务

Parent: `07-26-teacher-side-planning`

Dependency: `07-26-teaching-roster-foundation` 已完成并归档（work commit `da61026`）。本任务必须复用其教师所有权、班级/学生状态、审计和高级管理 UI 基础。

## Goal

让教师能围绕一个班级创建一个只包含一个训练模块的教学任务，保存草稿、发布给当时启用的学生、严格控制开放/截止/关闭状态，并可延期、重开、同步新增学生或追加考核次数；学生能看到本人任务及权威时间状态。本任务只建立任务与收件范围，不创建训练 attempt 或伪造完成/成绩。

## Background

- 五个训练模块继续由 `backend/src/content/` 的版本化代码内容维护；数据库任务保存发布时不可变快照，但不成为课程编辑器。
- 已完成教师本人班级/学生管理、JWT 数据库状态解析、`audit_events` 和教师端 Double-Bezel/Bento primitives。
- 父任务已确认：一个任务只对应一个模块；练习不限次数，考核次数可配置；截止时间由服务端严格执行；全班和个人可延期，教师可关闭/重开；发布后课程与目标范围必须可复现。
- attempts、checkpoint、自动评分和结果由后续 `training-persistence-core` 与五模块接入任务实现。本任务 UI 必须明确“训练记录接入中”，不能把直接模块入口当作任务提交。

## Requirements

### R1 — Assignment domain and ownership

- 新增 `assignments` 与 `assignment_recipients` PostgreSQL 表、检查约束和查询索引；迁移只前向添加，不删除已有数据。
- 所有教师 API 从 JWT `userId` 推导所有权。其他教师的任务、班级、学生或收件人返回不暴露存在性的 404；学生访问教师 API 返回 403。
- 任务 `moduleKey` 只能是 `structure`、`circuit`、`assembly`、`fault`、`flight`；一个任务不能组合多个模块。
- `mode` 为 `practice` 或 `exam`；练习 `maxAttempts=null`，考核为正整数；及格线为 `0..100`。

### R2 — Draft and immutable publish snapshot

- 教师只能为本人启用班级创建草稿；草稿可修改标题、班级、模块、模式、及格线、考核次数、开放时间和截止时间。
- `dueAt` 必须晚于 `opensAt`；API 使用 ISO 时间，数据库使用 `TIMESTAMPTZ`，前端负责本地时间输入与 ISO 转换。
- 发布时从服务端课程目录加载当前模块完整内容，验证顶层 `version`，固定 `courseVersion`、预留的 `scoringVersion` 和完整 `courseSnapshot`。
- 发布后冻结标题、班级、模块、模式、及格线、次数、课程/评分版本和快照；时间变化只走延期/重开动作并写审计。

### R3 — Recipient snapshot and explicit sync

- 发布事务快照目标班级当时所有启用学生，写 `(assignmentId, studentId)` 唯一收件人和 `classIdSnapshot`。
- 学生以后移班/停用不会删除收件人和历史范围；停用学生登录仍由会话层拒绝。
- 发布后进入班级的新启用学生不会自动加入。教师必须从任务详情显式选择 eligible students 后同步，重复选择不重复写入。
- 学生列表/详情按 recipient student ID 查询，不只按当前 `class_id`，确保移班后仍能看到既有正式任务。

### R4 — State machine and derived availability

- 持久状态只允许 `draft`、`published`、`closed`；状态转换为 `draft → published ↔ closed`，其他转换拒绝。
- 发布任务按服务端当前时间派生 `scheduled`（未到开放）、`open`（已开放未截止）、`overdue`（达到/超过截止）或 `closed`；边界使用 `now >= dueAt` 即截止。
- 重复/并发发布只产生一组 recipients 和一条发布审计；已经 published 的重复请求返回同一任务，closed 任务不能再次发布。
- 关闭必须填写原因；重开必须填写原因，若原截止已过则必须同时给出新的未来截止时间。

### R5 — Extension and recipient override

- 全班延期只能把 `dueAt` 调晚，不能借“延期”缩短时间，并记录原因和前后时间。
- 单个收件人可设置/清除 `dueAtOverride`；其有效截止时间为 override 或任务截止时间。
- 考核任务可给单个收件人累计追加正整数次数；练习任务拒绝追加次数。
- 个人覆盖、追加次数和全班延期均在事务中验证 assignment/recipient 所有权并追加 allowlisted audit，不记录课程快照或任意请求体。

### R6 — Teacher API and premium UI

- 提供教师任务列表、详情、草稿创建/编辑、发布、关闭、重开、延期、同步学生和个人 override API。
- 新增 `/teacher/tasks`、`/teacher/tasks/:id` 与教师导航“任务管理”；复用 `TeacherShell`、Bento、Double-Bezel、FormDialog、DataRow 和主题 token。
- 页面必须有 loading/error/empty/success、状态筛选、发布确认、危险操作原因、键盘可达对话框和明确 mutation 错误。
- 桌面保持高信息密度且非模板式三列后台；390px 移动端单列、操作换行、无页面横向溢出、触控目标至少 44px、reduced motion 生效。

### R7 — Student projection without fake training data

- 提供本人任务列表与详情 API，仅返回可见字段、派生时间状态和本人 override/追加次数；不得返回内部 `courseSnapshot`、答案或其他收件人。
- 学生实训中心登录态显示真实任务区，任务详情使用 `/assignments/:assignmentId`。
- 本任务不创建 attempts。任务详情明确显示后续训练记录接入状态，不提供会伪装正式开始/保存/提交的按钮；现有五个直接模块入口继续作为自主练习旧路径。
- 访客实训中心仍保持唯一一个页面级登录动作，不能因为任务区增加重复登录按钮。

## Acceptance Criteria

- [ ] AC1（R1）：迁移能在包含 001–003 的升级库执行并重复运行；约束拒绝非法模块、非法模式、练习次数、考核非正次数和无效时间区间。
- [ ] AC2（R1）：教师 A 访问教师 B 任务/收件人返回 404，学生访问教师任务 API 返回 403，身份不从请求中的 teacherId 推导。
- [ ] AC3（R2–R3）：发布事务固定课程/评分版本与快照，并只创建当时启用学生收件人；归档班级不能创建/发布任务。
- [ ] AC4（R3）：并发/重复发布不重复 recipients/audit；新学生仅在教师显式选择同步后加入，重复同步幂等。
- [ ] AC5（R4）：draft/published/closed 非法转换被拒绝；scheduled/open/overdue 在开放与截止边界按服务端时间正确派生。
- [ ] AC6（R5）：全班延期只能延后；个人截止覆盖只影响本人；练习不能追加次数，考核追加次数累计且审计可追踪。
- [ ] AC7（R6）：教师可完成创建草稿、编辑、发布、筛选、查看收件人、关闭、重开、延期、同步和个人 override；所有失败来自真实 API，不回退静态数据。
- [ ] AC8（R7）：只有收件学生能看任务详情；学生响应不含 snapshot/答案/他人信息，页面不声称任务训练已保存或已评分。
- [ ] AC9：教师任务页在 1440×1000 与 390×844 无横向溢出，键盘可完成表单/确认/关闭，移动抽屉和 reduced-motion 正常，控制台无错误。
- [ ] AC10：前后端 lint、type-check、build、完整 Vitest 通过，公共首页、五学生模块、班级/学生基础不回归。

## Out of Scope

- 创建/恢复/提交训练 attempts、checkpoint、事件、成绩和教师评价。
- 在数据库编辑课程内容、组合多模块任务、任务模板、题库或评分权重编辑器。
- 任务结果统计、完成率、通知、XLSX/PDF、外部教务同步。
- 自动把班级新增学生静默加入已发布任务。
