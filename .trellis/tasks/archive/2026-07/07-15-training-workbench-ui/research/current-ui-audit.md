# Current UI Audit: DroneLite Training Workbench

## Scope and evidence

This audit covers the current routed frontend under `frontend/src`: public Home and Login, the authenticated MainLayout/Header/Sidebar, the shared Workbench primitives, and the six visible destinations (Structure, Circuit, Assembly, Fault, Flight, Learning).

The product context matters: the repository positions DroneLite as a Web virtual training platform for vocational-college UAV application students (`README.md:1-3`). The parent teaching-MVP task requires authenticated students to resume and submit persisted module attempts, see real learning summaries, and allows teachers to inspect class performance (`.trellis/tasks/07-15-real-teaching-mvp/prd.md:1-24`). The current UI instead behaves mainly as a polished component/demo gallery.

No product code was changed during this audit.

## Executive findings

1. **The information architecture is module-centric, not teaching-task-centric.** Students see six generic destinations but not course/class, assigned experiment, objective, prerequisites, due time, attempt state, score rule, autosave state, or a clear “continue current task” action.
2. **Developer and refactor commentary is exposed as learner-facing copy throughout the product.** Phrases such as “这次重构”, “不再是占位”, “后续接入 3D”, “交互基于 dnd-kit” explain implementation history rather than telling a student what to do.
3. **The same oversized marketing hero is repeated on every experiment page.** It duplicates the header title and pushes the actual workbench below the first viewport, reducing task focus and usable canvas area.
4. **Responsive behavior is not viable for tablet/mobile training.** The header does not wrap, the sidebar becomes an in-flow 280px block rather than a drawer, circuit and assembly use fixed large canvases, and drag targets/materials separate vertically when the shared grid collapses.
5. **Keyboard and assistive-technology support is incomplete.** Collapsed navigation loses meaningful names, drag-and-drop is pointer-only, React Flow wiring is effectively pointer-only, tabs/progress/feedback lack semantics, and dynamic results are not announced.
6. **Visual language is attractive but overly decorative for an operational training product.** Large radii, gradients, glass, shadows, and pill badges are applied nearly everywhere; color/tokens are hard-coded and sometimes fail against dark panels.
7. **Several module interactions are pedagogically misleading.** The structure view does not actually visualize most selected components or system layers; circuit only permits correct targets and exposes internal port IDs; fault diagnosis pre-reveals the evidence and answer logic; flight omits the required preflight stage; Learning is incorrectly treated as the sixth experiment.

## Priority issue register

| Priority | Finding | Evidence | Learner impact | Recommended direction |
| --- | --- | --- | --- | --- |
| P0 | No attempt/task lifecycle in the UI | Home only lists modules and percentages (`HomePage.tsx:76-137`); all protected routes are bare module pages (`App.tsx:37-52`) | A student cannot tell what was assigned, what to continue, what counts as complete, or whether work was saved/submitted | Make “current assigned experiment / continue attempt” the primary entry; add attempt state, objective, progress, autosave, submit and result states to a shared experiment shell |
| P0 | API failures silently turn into demo content | Home fallback (`HomePage.tsx:70-81`), Structure (`StructurePage.tsx:194-200`), Circuit (`CircuitPage.tsx:822-845`), Assembly (`AssemblyPage.tsx:276-290`), Fault (`FaultPage.tsx:53-65`), Flight (`FlightPage.tsx:90-122`), Learning (`LearningPage.tsx:54-62`) | Backend outage can look like valid teaching data; Learning can show fabricated scores/history | Render explicit loading, error, retry and empty states; only use seeded/demo fallback behind an explicit demo-mode indicator |
| P0 | Mobile navigation/layout breaks the workbench | Header has no responsive rules (`Header.tsx:7-19`, `52-56`); body merely changes to a column (`MainLayout.tsx:12-20`); sidebar remains 280/96px (`Sidebar.tsx:6-10`) | Header actions overflow; sidebar consumes vertical space; work areas become difficult or impossible to use | Use compact top bar + breakpoint-aware drawer/sheet; default closed on small screens; preserve main work area width |
| P0 | Assembly is pointer-only and collapses into an unusable vertical workflow | only `PointerSensor` (`AssemblyPage.tsx:5-14`, `292`); 640px stage (`100-117`); shared grid stacks below 1180px (`Workbench.tsx:83-91`); materials are in the second column (`AssemblyPage.tsx:392-445`) | Keyboard users cannot perform the task; on smaller screens source items and targets are not simultaneously visible | Add KeyboardSensor and a non-drag alternative (“select part, then select target”); use responsive workstation tabs/split pane or a bottom material tray |
| P0 | Circuit wiring is pointer-heavy, fixed-height, and scroll-trapping | 860px canvas (`CircuitPage.tsx:378-390`); mouse/touch pan/zoom and `preventScrolling` (`1077-1111`); React Flow handles are 12-14px (`440-455`, `543-547`) | Difficult on touch, inaccessible by keyboard, and likely traps page scrolling | Provide staged connection tasks and a keyboard/list-based connection mode; enlarge targets; constrain canvas using viewport height and responsive controls |
| P0 | Learning Center is incorrectly modeled as an experiment | navigation calls it item 06 (`navigation.ts:45-51`); Home counts 6 experiments (`HomePage.tsx:92-108`); Learning data awards itself 100% (`LearningPage.tsx:32-39`) despite project standard saying it is a management layer (`docs/design-standards.md:139-147`) | Completion rate and progress semantics are misleading | Separate “实训模块” (5) from “学习记录”; exclude Learning from experiment completion calculations |
| P1 | Learner-facing text describes implementation/refactor history | Home (`HomePage.tsx:60-65`, `123-145`), Structure (`StructurePage.tsx:207-211`), Assembly (`AssemblyPage.tsx:359-363`), Flight (`FlightPage.tsx:169-173`, `195-196`, `262-263`), Learning (`LearningPage.tsx:68-72`) | Product feels like a prototype demonstration rather than a credible teaching tool | Rewrite around objective, context, safety, required actions and completion criteria; keep engineering notes out of runtime UI |
| P1 | Experiment title is duplicated and actual task begins below the fold | header title/subtitle (`Header.tsx:90-103`) plus every page Hero (`Workbench.tsx:10-53`) | Repeated context consumes space; students must scroll before acting | Replace module Hero with compact task header/breadcrumb; reserve a hero only for public landing/dashboard if needed |
| P1 | Dark-panel component colors are context-unsafe | generic Button gives ghost variant dark text (`Workbench.tsx:180-228`), used on dark circuit panel (`CircuitPage.tsx:1128-1133`); SoftCard has white background but inherits panel color (`Workbench.tsx:258-265`), used inside Structure dark panel (`StructurePage.tsx:273-287`) | Controls/content can become low contrast or nearly invisible | Make component variants theme/context aware; validate WCAG contrast in both light and dark surfaces |
| P1 | No role-aware navigation despite student/teacher identity | API user includes role/class (`services/api.ts:10-16`); Header only prints a name (`Header.tsx:89`, `105-120`) | Teacher and student journeys are indistinguishable; class context is invisible | Show role/class context and provide role-specific home/navigation; do not expose learner modules as the teacher’s primary IA |
| P1 | Route transitions and session initialization provide weak feedback | ProtectedRoute returns `null` while loading (`ProtectedRoute.tsx:9-15`); document title stays static (`index.html:13`) | Blank screen during initialization; screen-reader and browser context does not reflect page changes | Add app loading state/skeleton; update document title and move focus/announce route changes |

## Information architecture and real training fit

### Current structure

The current authenticated IA is a flat ordered list:

`结构认知 -> 电路连接 -> 装配实训 -> 故障诊断 -> 飞行仿真 -> 学习中心`

This order is described as a unified learning flow on Home (`HomePage.tsx:60-65`) and encoded as numbered sidebar items (`navigation.ts:9-52`). However, it does not distinguish among:

- course/class context;
- assigned work versus optional practice;
- not started / in progress / submitted / passed / needs retry;
- learning content versus assessment/reporting;
- student versus teacher destinations.

The parent MVP requires persisted attempts and teacher class performance, so the UI should be organized around **work to perform and evidence of completion**, not around a catalogue of frontend demos.

### Recommended top-level IA

Student:

1. **今日任务 / 当前实训** — one primary resume/start action, deadline, teacher, attempt status.
2. **实训课程** — five training modules grouped by lesson/assignment, not numbered as one forced universal sequence unless the course actually requires it.
3. **学习记录** — results, weak points, prior attempts; not counted as an experiment.
4. **帮助与安全规范** — controls, device requirements, safety/preflight guidance.

Teacher (once parent MVP supports it):

1. **班级概览** — completion, pass rate, students needing attention.
2. **学生记录** — read-only attempt drill-down.
3. **课程内容** — versioned content reference; no editing in this MVP.

### Shared experiment lifecycle

Every training page should expose the same compact lifecycle:

`任务说明 -> 操作中（自动保存） -> 检查/提交 -> 结果与纠错 -> 重试或下一任务`

The current shared Workbench only supplies visual surfaces (`Workbench.tsx:3-289`), not lifecycle primitives. A common `ExperimentFrame` should own task metadata, prerequisite/safety notice, attempt state, progress, save state, submit state, feedback summary and next action.

## Surface-by-surface audit

### Home

Evidence: `frontend/src/pages/HomePage.tsx`

- The page is primarily a product announcement. “当前版本已经收拢为一个统一的教学工作台” (`88-90`), “新版工作台” (`126`), and the entire “这次重构解决了什么” section (`141-156`) address developers/stakeholders, not students.
- Four hero stats — experiment count, “可用”, recommended entry, login identity (`92-108`) — occupy high-value space but do not answer the practical questions “what is due?”, “what was I doing?”, “what did the teacher assign?”, or “was my last work saved?”.
- The two primary actions are generic (`110-117`). An authenticated student is always sent to Structure, even if another attempt is in progress. The Learning action is shown to visitors despite being protected.
- Module cards show percentage only (`128-137`), with no status semantics, last attempt time, pass threshold, score, duration or next action.
- Learning is mixed into the experiment array and experiment count.
- Public Home has no enclosing app header and `PageShell` provides no padding/max width (`Workbench.tsx:3-8`), so layout behavior differs sharply from authenticated pages and can run edge-to-edge.

Direction: make the authenticated home a task dashboard. If a public landing remains, keep it brief and separate it from student data. Primary card: current assignment + continue/start. Secondary: five-module course progress. Tertiary: recent feedback and learning record.

### Login

Evidence: `frontend/src/pages/LoginPage.tsx`

- The left hero explains database verification and browser token storage (`113-119`), which is implementation detail rather than login guidance.
- The secondary “查看学习中心” action (`120-125`) points to a protected page and creates an unnecessary redirect loop for unauthenticated users.
- Email is prefilled with a demo address (`85`); acceptable only for an explicitly labeled local-demo mode, not a normal teaching login.
- Inputs have visible labels, but no `name`, `required`, `autoComplete="username"`, or `autoComplete="current-password"` (`133-141`).
- Error feedback is a normal `div`, not `role="alert"`/`aria-live`, and is not associated with the fields (`73-79`, `142`).
- Loading only changes button text (`143-145`); the form has no busy semantics.
- Dev credentials are correctly gated by `import.meta.env.DEV` (`148-159`), but should be visually marked “本地演示账号”, not “教学账号”, to avoid confusing seeded credentials with real school accounts.
- PageShell has no public-page padding; the 360px desktop minimum is removed only at 980px (`19-30`), so responsive spacing should be tested at 320/375px.

Direction: one focused login panel, school/product identity, role-neutral account guidance, explicit demo credentials only in local mode, robust form semantics and clear connection/authentication errors.

### MainLayout

Evidence: `frontend/src/components/Layout/MainLayout.tsx`

- Sidebar state is local and defaults open (`32-42`) although the global store already persists `sidebarCollapsed` (`store/index.ts:16-32`, `97-116`). The UI therefore ignores the persisted preference and maintains two sources of truth.
- At `<=960px`, Body changes from row to column only (`12-20`); it does not create a drawer, overlay, bottom navigation or full-width navigation row.
- Main content receives multiple nested padding layers (`Body` at `15`, `ContentCard` at `27-30`, plus page panels), reducing working area.
- No skip link exists before repeated navigation.
- There is no route-level loading/error boundary or context area for attempt save status.

Direction: a responsive application shell with one navigation state source, skip link, compact top bar, desktop rail, mobile drawer, and a persistent attempt/status strip when inside an experiment.

### Header

Evidence: `frontend/src/components/Layout/Header.tsx`

- The header contains four right-side items with no wrap or compact breakpoint (`52-79`, `105-121`): navigation state chip, toggle, user chip, logout/login. This will overflow on narrow screens.
- “导航已展开/收起” (`106`) duplicates the adjacent button label and wastes space.
- The toggle lacks `aria-expanded`, `aria-controls`, and an icon/accessible compact label (`107`).
- Brand button’s accessible name is only “UAS” (`98`), an unexplained acronym.
- User context omits role and class although those are available on the user payload; “当前用户 张三” is less useful than “学生 · 无人机 2401 班”.
- Header repeats page title/subtitle while every module immediately renders another H1 hero.
- Logout has no account menu and no separation from high-frequency task actions.

Direction: keep brand + breadcrumb/module name on the left; use course/class, save state, help, and avatar/menu on the right. Remove the state chip. Use a menu button on small screens.

### Sidebar

Evidence: `frontend/src/components/Layout/Sidebar.tsx`, `navigation.ts`

- The sidebar is 280px expanded and 96px collapsed (`Sidebar.tsx:6-10`), unusually wide for six items and expensive beside dense work canvases.
- It uses `aside` but not a `nav` landmark or labelled navigation group (`108-130`).
- When collapsed, labels are `display:none` (`76-78`); links are then named only “01”, “02”, etc. (`113-124`), which is meaningless to screen-reader and sighted users unfamiliar with the order.
- Active state is manually assigned from exact path equality (`105-118`) despite NavLink already supporting active state; alias `/components` can fail to mark Structure active.
- Section label is English “Simulation Modules” (`111`) while the rest of the app is Chinese.
- The footer is product-development commentary about extending scoring/backend/3D (`126-128`), not student help.
- Six items are presented as one homogeneous module list; Learning should be in a separate “学习记录” group.
- Sidebar contains no module state badges (not started, in progress, submitted/passed), undermining progress visibility.

Direction: 220-240px desktop nav or icon rail with tooltips/aria labels; separate “实训” and “学习记录”; show compact attempt status; turn footer into help/device/system status only if useful.

### Shared Workbench primitives

Evidence: `frontend/src/components/sim/Workbench.tsx`, `frontend/src/global.css`, `frontend/src/themes/theme.ts`

- `Hero`, `Panel`, `SoftCard`, `Badge`, buttons and tabs all use large radii (14-28px), gradients and shadows (`Workbench.tsx:10-22`, `93-116`, `142-172`, `180-228`, `258-265`). Applied to every region, this creates a soft showcase aesthetic rather than a precise technical workstation.
- Hero alone uses 28px padding, 28px radius and 22/48px shadow (`10-22`), repeated across all pages.
- LayoutGrid collapses at 1180px (`83-91`), so many laptop widths become long single-column pages even before mobile.
- Button/PillTab define hover but no explicit `:focus-visible`; PillTab has no tab semantics (`230-250`).
- ProgressBar/ProgressFill are `div`s with no progressbar role/value semantics (`267-289`).
- Generic dark/light composition is unsafe: SoftCard does not set foreground color (`258-265`), Badge colors do not adapt to dark surfaces (`142-172`), and ghost Button keeps dark text (`199-209`).
- Component styles hard-code colors/fonts instead of consuming the ThemeProvider tokens. Theme defines values (`themes/theme.ts:1-106`) and a dark theme (`108-124`), but the current component layer does not use them.
- Store persists light/dark theme (`store/index.ts:22`, `32`, `53`, `100`, `113-116`) but no runtime component applies it.
- A second Tailwind component system exists in `styles/index.css` but is never imported; only `global.css` is imported (`main.tsx:8`). This leaves two divergent design systems and dead utility styles.
- Animated React Flow signal paths loop continuously (`CircuitPage.tsx:425-438`) and there is no `prefers-reduced-motion` handling.

Direction: consolidate one token-driven system; reduce radii/shadows; establish compact density; add semantic, accessible primitives for page/task header, status, progress, feedback, empty/error/loading states, split panes and responsive drawers.

### Structure Cognition

Evidence: `frontend/src/pages/StructurePage.tsx`

- Hero copy says the page is no longer a “3D placeholder” (`207-211`), exposing implementation history.
- This is exploration, not a completable training task: no objective/questions, required observations, check/submit, score or completion state.
- “系统分层” mostly changes overall body/arm size (`Body`/`Arm`, `75-91`) and does not actually isolate structural, power, control and payload layers.
- Selecting most components changes only text. The blueprint conditionally highlights only motors (`258-268`); frame, controller, battery and payload have no mapped visual highlight/location.
- Motor numbering conflicts with Assembly. Structure displays top-left M1, top-right M2, bottom-left M4, bottom-right M3 (`258-268`), while Assembly defines front-left M3, front-right M1, rear-left M2, rear-right M4 (`AssemblyPage.tsx:198-205`). Assuming the shared top/front convention, students receive contradictory Quad X mapping.
- “部件装配/维护敏感度 8/20” (`280-286`) is unexplained and has no source or action threshold.
- Statuses such as “完好/额定/在线/满电/待装” are static content (`127-183`), which can be misread as live equipment state.
- Light SoftCards are nested in a dark Panel without an explicit foreground (`273-287`), likely producing weak contrast.
- View buttons visually act as tabs but expose no tablist/tab/selected semantics (`238-248`).

Direction: use an accurate annotated diagram/model with consistent front orientation and component mapping. Add small observation tasks (identify component, choose layer, verify installation rule), clear completion criteria and sourced safety/installation notes. Remove arbitrary risk scoring unless formally defined.

### Circuit Connection

Evidence: `frontend/src/pages/CircuitPage.tsx`

- The page presents the entire standard model at once: roughly 30 required rules (`fallbackRules`, `262-294`) and all ports. This is cognitive overload for an introductory task and makes the 860px canvas (`378-390`) necessary.
- Hero and panel copy explains implementation behavior (“这一版已经按图编辑器方式处理”, auto-avoidance, attraction) (`1031-1065`) rather than a specific wiring assignment and safety context.
- Only legal target ports highlight and connect (`894-918`, `943-960`). The learner cannot make and diagnose a wrong connection; the exercise becomes guided matching rather than authentic fault-aware wiring assessment.
- Rules expose internal IDs such as `battery-vbat -> pdb-vbat-in` (`1178-1183`) instead of the visible device/terminal names a student uses.
- No “check wiring”, submit, score, attempt save or completion result exists; percentage updates immediately from correct edges (`934-937`, `1118-1125`).
- Color is a major protocol cue (`80-103`, `353-360`, `1142-1155`); labels help, but target highlighting and wires still need non-color patterns/markers.
- Scroll/pan behavior is risky: fixed 860px canvas, pan/zoom gestures and `preventScrolling` (`1077-1111`) can trap touch/trackpad users.
- Port handles are 12-14px (`440-455`, `543-547`), below comfortable touch target size.
- The right column uses three internally scrolling 240px panels (`526-541`, `1138-1207`), creating nested scrolling and separating rules from the relevant canvas ports.
- “恢复标准布局” uses ghost Button inside a dark panel (`1128-1133`), but ghost Button has dark foreground (`Workbench.tsx:199-209`).
- Continuously animated dashed wires have no reduced-motion fallback (`425-438`).

Direction: break wiring into staged assignments (power, ESC outputs, receiver, GPS), keep a full-system advanced mode, support deliberate mistakes with safe feedback, use human terminal labels, and add a submit/check phase. Provide a list/keyboard connection alternative and touch-sized handles.

### Assembly Training

Evidence: `frontend/src/pages/AssemblyPage.tsx`

- Hero explicitly names `dnd-kit` and contrasts against the prior button implementation (`356-364`), which is not learner copy.
- Interaction is only configured with PointerSensor (`292`); the imported DnD setup has no KeyboardSensor. Draggables are styled `div`s (`71-82`, `219-243`).
- On screens where LayoutGrid collapses, the 640px work stage appears above the separate material panel (`392-445`). Dragging between out-of-view source and target becomes impractical.
- Blueprint uses fixed 280px arms and absolute 110-160px slots (`100-159`), making overlap likely on narrow containers.
- A single “电机组” drag fills all four motor slots, and one “电调组” fills all four ESC slots (`169-188`, `208-216`). This teaches sequence/category placement, not actual per-motor orientation, fastening, wiring or inspection.
- All step instructions and quality answers are visible before action (`453-479`), reducing assessment value.
- Incorrect actions only prepend text to a separate log (`320-346`, `482-498`); there is no inline target feedback or live announcement, and the log may be off-screen.
- Reset immediately destroys progress without confirmation (`348-351`, `446-450`).
- There is no save/submit/result state despite the parent MVP requiring persisted attempts.

Direction: preserve drag as one option but add “select part -> choose station” keyboard/touch flow. Use a responsive material tray. Split grouped parts into meaningful substeps where orientation matters. Show current instruction, defer answer-level inspection detail until check/feedback, and persist the attempt.

### Fault Diagnosis

Evidence: `frontend/src/pages/FaultPage.tsx`

- The top symptom card pre-discloses the key measurements (“电池正常”, “5V 不存在”, “USB 可识别”) before the student performs measurement actions (`116-134`).
- The always-visible reasoning panel essentially gives the root cause (`214-230`). Combined with submit after only 2 of 5 points (`192-198`), the learner can pass without following a diagnostic chain.
- Measurement labels expose English object keys — `battery`, `input`, `regulator`, `esc`, `usb` (`145-155`) — instead of “电池输出端”, “电源模块输入端”, etc.
- Measuring is a one-click reveal; there is no instrument/range selection, expected value, safety step or measurement sequence.
- Submission result is not focused or announced (`200-211`); dynamic measurement and result feedback lack live regions.
- There is only one fixed case and no reset/retry/next-case action.
- Hero copy again discusses how the page is no longer static (`92-98`).

Direction: start with observable symptoms only; let students choose measurement points/tools, record values and formulate a cause. Gate hints progressively, require the relevant evidence set, announce feedback accessibly, and provide retry/next-case actions.

### Flight Simulation

Evidence: `frontend/src/pages/FlightPage.tsx`

- Project standard requires preflight checks before unlock (`docs/design-standards.md:112-129`), but the state machine begins at idle and allows immediate arm (`137-145`, `209-221`).
- There is no checklist for battery, prop area, mode, GPS/sensors, throttle position or arming safety.
- Yaw/pitch/roll sliders update numbers only (`267-282`); the rendered drone visual responds only to altitude and armed opacity (`39-47`, `202-207`). This is not a meaningful attitude-feedback loop.
- The “drone” draws only two rotor circles (`203-206`) and a pill body, not a clear Quad X orientation, weakening spatial training.
- Sliders can be changed in any state and lack displayed min/max/neutral cues or step descriptions.
- Battery can reach 0 while the flight timer and armed/flying state continue (`124-135`); no low-battery warning or forced landing behavior exists.
- “垂直速度” is directly derived from throttle even on the ground/idle (`243-255`), presenting physically misleading telemetry.
- Hero/panel copy repeatedly explains that this is a simplified placeholder for later 3D (`169-173`, `195-196`, `262-263`, `289-290`).
- Dynamic telemetry/log changes are not announced, and ranges have no explicit accessible value text beyond distant cards.

Direction: compact preflight checklist -> arm -> takeoff -> hover objective -> land. Couple control input to visible attitude and task scoring; make state/safety rules credible; label neutral/range values; keep logs secondary to immediate flight cues.

### Learning Center

Evidence: `frontend/src/pages/LearningPage.tsx`

- Learning is included in its own module list with 100% (`32-39`), inflating completion and contradicting the design standard that Learning is a management layer.
- The default summary, scores, 14.5 hours, dated records and suggestions are static demo data (`25-52`). Because query failures silently use these values (`54-62`), fabricated performance can be presented as real.
- Hero text explicitly states that real student records will be connected later (`68-73`), breaking trust in the current numbers.
- “成熟度” wording (`95-97`) is vague; students need status, attempt score, pass threshold and last activity.
- Cards have no direct “continue/retry this module” action even when advice identifies a weak module.
- Average score lacks a visible unit (`79-85`); completion shows percentage but not “4/5 experiments” in the hero.
- Recent records are cards rather than a scannable semantic list/table, and there are no empty/loading/error states.
- No teacher/class view exists even though role data is already available and the parent MVP calls for a read-only class overview.

Direction: show real five-module completion, best/latest score, attempt count, weak criteria and actionable retry links. Separate student record and teacher class overview by role. Never fall back to plausible fake results on error.

## Responsive audit

### Breakpoint behavior

- `MainLayout` switches to column at 960px without changing the sidebar model (`MainLayout.tsx:12-20`).
- Workbench’s main two-column grid switches at 1180px (`Workbench.tsx:83-91`), so common 1024/1100px classroom laptops/tablets receive long stacked pages.
- Header and action row have no media rules (`Header.tsx:7-19`, `52-56`).
- Hero, Panel and PageShell have no small-screen padding/density rules (`Workbench.tsx:3-22`, `93-116`).
- Circuit canvas is always 860px tall (`CircuitPage.tsx:378-390`).
- Assembly stage is always at least 640px, with absolute targets (`AssemblyPage.tsx:100-159`).
- Flight viewport is at least 430px (`FlightPage.tsx:28-37`).
- The only global responsive helpers live in unused `styles/index.css:308-328`; that file is not imported by `main.tsx`.

### Required viewport validation

Implementation should explicitly verify at least 320x568, 375x812, 768x1024, 1024x768, 1366x768 and 1440x900. Critical acceptance should include:

- no header overflow;
- nav opens/closes without moving the task below it;
- primary action and current task visible without excessive scroll;
- circuit/assembly provide a usable touch and non-drag mode;
- no nested-scroll trap;
- touch targets are at least 44x44 CSS pixels where practical;
- important side feedback remains visible or is surfaced inline.

## Keyboard and accessibility audit

### Navigation and structure

- Add a skip link to the main content.
- Wrap Sidebar links in labelled `nav`; maintain meaningful link names in collapsed mode.
- Add `aria-expanded`/`aria-controls` to the sidebar toggle.
- Give brand a descriptive accessible name.
- Update `document.title` and focus the page/task heading after route changes.
- Replace ProtectedRoute’s blank initialization with an announced loading state.

### Controls

- Add consistent `:focus-visible` styles to Button, PillTab, module cards, component buttons, measurement buttons and header controls.
- Give tab groups `role="tablist"`, tabs `aria-selected`, and controlled panels appropriate relationships, or use ordinary pressed buttons if tab semantics are unnecessary.
- Render progress using `<progress>` or `role="progressbar"` with min/max/current values and a text equivalent.
- Make module cards links when they navigate; this preserves open-in-new-tab and expected keyboard behavior.
- Provide keyboard/non-drag alternatives for Assembly and Circuit.
- Add accessible slider names, current value outputs and state-dependent disabled rules.

### Feedback and forms

- Login error/result messages should use `role="alert"` or polite/assertive live regions as appropriate.
- Measurement, wiring, assembly and flight logs should not be the only feedback channel; announce concise status near the active control.
- Move focus to submission results or provide a live-region summary.
- Add form `name`, `required`, autocomplete and `aria-describedby` attributes.

### Visual/motion accessibility

- Do not rely on badge/wire color alone; pair it with icon, label or line pattern.
- Validate small 10-13px text and translucent foregrounds on both light/dark surfaces.
- Add `prefers-reduced-motion` handling for transitions and animated signal paths.
- Avoid removing/obscuring browser scrolling through a large interactive canvas without an explicit focus/exit strategy.

## Visual consistency findings

The current palette (navy, blue, amber, warm off-white) is suitable for an aviation/technical product, but application is too ornamental:

- 18-28px radii on nearly every container blur hierarchy.
- Multiple gradients and large shadows make all panels look equally important.
- Pill badges are used for section labels, status, metrics and decorative tags, reducing semantic clarity.
- English eyebrows and section labels are inconsistent with the Chinese learner UI.
- Hard-coded values across pages prevent reliable dark/light composition.
- Public and authenticated pages have different outer spacing because the shell owns padding and PageShell does not.
- Inline style repetition makes typography/spacing drift likely (numerous flex rows, grid gaps, small metadata text and card body styles across all pages).

Recommended visual character: **professional lab console**, not consumer SaaS landing page — flatter surfaces, 8-12px radii, restrained shadow, compact 44-56px top bar, clear 1px separators, semantic blue/green/amber/red, and larger uninterrupted canvas/work area.

## Reuse opportunities

### Application-level components

- `AppShell`: responsive header, desktop navigation, mobile drawer, skip link.
- `RoleAwareNavigation`: student/teacher sections and class context.
- `RouteStatusBoundary`: loading, error, retry, empty and unauthorized states.
- `PublicShell`: consistent max-width and responsive padding for Home/Login.

### Training components

- `ExperimentFrame`: assignment metadata, objective, prerequisites, attempt state, autosave, progress, submit/result/footer actions.
- `TaskHeader`: compact breadcrumb + title + difficulty/duration/status, replacing repeated Hero blocks.
- `InstructionPanel`: current step only, optional progressive hint, safety warning.
- `AttemptToolbar`: reset with confirmation, save indicator, check/submit, exit.
- `FeedbackBanner`/`FeedbackLog`: semantic severity and live announcement.
- `Metric` and semantic `Progress`: consistent units and accessible values.
- `SplitWorkbench`: responsive canvas + tool/material pane with desktop split and mobile tray/tabs.

### Design-system consolidation

- Feed Emotion components from `theme` tokens rather than hard-coded colors.
- Choose Emotion or imported Tailwind utilities as the source of truth; remove the unused parallel system.
- Replace repeated inline styles with `Stack`, `Inline`, `Metadata`, `CardHeader`, `ScrollableRegion`, and `TelemetryValue` primitives.
- Define surface-aware Button/Badge/Card variants and test contrast.

### Content/data modeling

- Keep one module metadata source for label/path/icon/status and explicitly exclude Learning from training-module counts.
- Use human-facing terminal/measurement names separately from internal IDs.
- Add a shared attempt model: `not_started | in_progress | submitted | passed | needs_retry` plus saved timestamp and score.
- Never infer “real progress” from static catalog content; distinguish course content from learner attempt data.

## Suggested implementation order

1. **Correct IA and copy:** separate five experiments from Learning; remove all developer/refactor copy; define student task dashboard and shared experiment lifecycle.
2. **Rebuild shell responsively:** compact header, role/class context, desktop rail + mobile drawer, one sidebar state source, public-shell spacing.
3. **Consolidate primitives:** compact task header, semantic progress/status, loading/error/empty states, surface-aware colors and focus styles.
4. **Apply shared ExperimentFrame to all five training pages:** objective, current step, attempt/save/submit/result.
5. **Fix interaction accessibility:** Assembly KeyboardSensor/non-drag mode; Circuit list/keyboard mode and staged tasks; live feedback; route focus/title.
6. **Correct domain inconsistencies:** motor numbering/orientation, Structure visual mapping, Fault hint gating, Flight preflight/safety and telemetry behavior.
7. **Build role-aware Learning/teacher views on real persisted data:** remove plausible fallback scores and provide actionable retry links.
8. **Validate:** desktop/tablet/mobile viewports, keyboard-only journey, screen-reader smoke test, reduced motion and contrast.

## Acceptance implications for the UI task

The UI optimization should not be accepted solely because colors, cards or layout look cleaner. Minimum meaningful acceptance should include:

- student can identify and continue the current assigned/in-progress task from Home;
- only five training modules count toward completion, with Learning separated;
- no runtime copy mentions refactoring, placeholders, libraries, mock/backend future work or “this version”;
- authenticated shell is usable at desktop, tablet and mobile widths without overflow or an in-flow sidebar block;
- every module has explicit loading/error states and does not present fake learner results after a request failure;
- experiment pages expose objective, attempt state, progress, save/submit/result and next action consistently;
- core navigation and experiment actions are keyboard reachable with visible focus;
- Assembly and Circuit have a non-pointer completion path;
- motor mapping and other domain labels are consistent across modules;
- Flight includes preflight before arming, and Learning reflects persisted attempts rather than static demo records.
