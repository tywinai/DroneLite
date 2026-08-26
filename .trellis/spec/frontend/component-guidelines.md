# Component Guidelines

> How components are built in this project.

---

## Overview

<!--
Document your project's component conventions here.

Questions to answer:
- What component patterns do you use?
- How are props defined?
- How do you handle composition?
- What accessibility standards apply?
-->

The routed frontend uses React, TypeScript, Emotion, React Router, React Query,
and Zustand. Build page UI from semantic primitives in `components/ui` and
training-layout components in `components/workbench` before adding page-local
variants.

---

## Component Structure

<!-- Standard structure of a component file -->

- Page components own query and interaction state.
- Use `PageHeader` for the page title, task description, state, and primary
  actions. Avoid repeated marketing-style hero blocks inside the workbench.
- Use `WorkspaceLayout` for main-work-area plus tools/details layouts and
  `WorkPanel` for task surfaces.
- Loading, error, and empty branches must be explicit and mutually exclusive.

---

## Props Conventions

<!-- How props should be defined and typed -->

Define props with TypeScript interfaces or inline object types. Use transient
Emotion props (`$compact`) or `shouldForwardProp` when a styling-only value
would otherwise reach the DOM.

---

## Styling Patterns

<!-- How styles are applied (CSS modules, styled-components, Tailwind, etc.) -->

Use the typed semantic tokens from `themes/theme.ts`; do not introduce page
hex colors for ordinary surfaces, text, borders, or status states. Page-local
colors are acceptable for technical diagrams when they encode domain meaning.

Desktop sidebar preference may be persisted, but mobile drawer state remains
local to the layout. The mobile drawer always shows labels regardless of the
desktop collapsed preference; the tablet rail is always compact.

---

## Accessibility

<!-- A11y requirements and patterns -->

- Provide visible `focus-visible` treatment and a skip link in the app shell.
- Mobile drawers must remove closed content from keyboard access, move focus
  inside on open, trap Tab navigation, close on Escape, and restore a useful
  focus target.
- Drag, canvas, or pointer-first training interactions require a keyboard and
  touch-friendly non-drag path using the same validation logic.
- Icon-only controls require an accessible name. Status must not rely on color
  alone.

---

## Common Mistakes

<!-- Component-related mistakes your team has made -->

- Do not expose implementation wording such as library names, placeholders,
  planned integrations, or UI-refactor notes to students.
- Do not let a persisted desktop collapsed state hide labels in a mobile
  drawer.
- Do not use a `className` callback on an Emotion-styled `NavLink`; style the
  generated `aria-current="page"` state instead.

## React Flow measured-node routing contract

Obstacle-aware edges must react to measured node geometry, not only to the
`nodeInternals` Map reference. React Flow mutates that Map in place while its
`ResizeObserver` fills `positionAbsolute`, `width`, and `height`; selecting the
Map alone can leave an edge with the empty first-frame obstacle list.

Subscribe to a primitive geometry signature and use it to invalidate the route:

```tsx
const nodeInternals = useStore((state) => state.nodeInternals);
const geometrySignature = useStore((state) =>
  Array.from(state.nodeInternals.values())
    .map((node) => {
      const position = node.positionAbsolute ?? node.position;
      return `${node.id}:${position.x}:${position.y}:${node.width ?? 0}:${node.height ?? 0}`;
    })
    .join('|')
);

const obstacles = useMemo(() => {
  void geometrySignature;
  return buildObstacles(nodeInternals);
}, [geometrySignature, nodeInternals]);
```

For dense connector banks, a legal endpoint stub may sit inside another
node's expanded clearance envelope while remaining outside its physical
rectangle. Locally carve that one envelope side so the endpoint can escape;
never remove the physical obstacle. If preferred routing still fails, choose a
verified clear outer detour. A straight or midpoint fallback that crosses a
node is forbidden.

Source and target cards remain in the obstacle set. Excluding them allows a
route to leave a right-side port and immediately reverse through its own card.
Place the React Flow Handle center on the card's outer boundary; when a visual
port row is inset, bridge that inset with a CSS/PCB trace instead of placing the
SVG endpoint inside the card.

```tsx
const obstacles = Array.from(nodeInternals.values())
  .filter((node) => node.type !== 'background' && node.width && node.height)
  .map(toMeasuredRectangle); // includes source and target

<Handle
  position={Position.Left}
  style={{ left: -(handleRadius + portGridInset) }}
/>
```

Route scoring starts with clear paths and actual length, then permits only a
small local-corridor preference before bend count. Do not apply a large global
corridor discount (for example `distance * 0.55`), because a decorative bus can
then beat a visibly shorter safe route. Number bus lanes within each device
pair and use a modest nested endpoint envelope; number arm lanes within M1–M4.
Never number all bus wires globally, which pushes late GPS/I2C lanes off-canvas.

Required routing tests assert:

- identical inputs produce identical paths and separate parallel lanes;
- every segment avoids physical rectangles for all nodes, including the source
  and target after their outward endpoint stubs;
- tightly adjacent, high-lane stubs escape without crossing the neighboring
  node;
- a distant preferred corridor cannot beat a shorter obstacle-free route;
- browser sampling from just after the source to just before the target reports
  zero intersections with every measured card.

Good: all measured cards participate, Handles sit on outer card bounds, and
browser sampling reports zero intersections. Base: a conservative shortest
orthogonal detour. Bad: caching by Map identity, excluding endpoint cards,
embedding the SVG endpoint inside an opaque card, or letting a corridor cost
discount override actual length.

## Integrated staged-circuit view contract

Safety stages may restrict which connections can be attempted, but must not
replace the full workbench with an isolated component subset. Build one display
view from the union of wiring and final-inspection components/connections, and
keep a separate interaction view for validation and target selection.

```tsx
const displayView = unionViews(wiringStage, inspectionStage);
const interactionView = mode === 'inspection' ? inspectionStage : wiringStage;

const nodes = buildStageNodes(course, displayView);
const validTargets = buildTargets(course, interactionView);
```

Tests must assert that the battery and all earlier devices remain mounted in
topology, digital-twin, and 3D modes after entering final inspection, while the
battery connections remain unavailable before checklist completion.

Compact canvas mode/system controls use semantic `role="tablist"` / `role="tab"`
with icon-only resting content. Every icon tab requires `aria-label`, `title`,
`aria-selected`, and a hover/focus tooltip; never rely on the icon shape alone.
Technical legends are generated from course legend data and displayed in full,
not maintained as a shorter hand-written color list.

## Training Workbench Chrome

All five routed training modules use `TrainingHeader`; `PageHeader` remains for
ordinary pages such as the training center, login, and learning records. Inside
`MainLayout`, `TrainingHeader` portals into the application header slot so the
route title and course title never form two stacked identity blocks. Without a
portal provider it renders in place, which keeps isolated page tests and reuse
safe. Course identity, mode switching, status, progress, and stage navigation
are controls around the workspace, not the primary content.

## Training Center and Guest Actions

The public `/` route is the `实训中心`: it owns the recommended next training
and the complete five-module launcher. Do not add a separate `任务总览` identity
unless the product gains real assigned-task fields such as an assignee, due
date, priority, and completion state. The sidebar module links remain shortcuts
into the same five modules; `学习中心` remains a record/review destination.

On the guest training-center page, render one contextual login action in the
page header. Informational recommendation and learning-record panels may
explain what login unlocks, but must not repeat login buttons or protected
actions that immediately redirect to login. The shared account control in the
application header remains available as the global account entry.

```tsx
<PageHeader actions={<Button onClick={() => navigate('/login')}>登录并开始</Button>} />
<EmptyState title="登录后查看训练进度" description="登录后获得个性化推荐。" />
{isAuthenticated ? <Button onClick={() => navigate('/learning')}>查看学习记录</Button> : null}
```

Tests must assert that the guest page content contains exactly one
`登录并开始` button and does not expose duplicate `登录账号` or
`查看学习记录` actions.

```tsx
<TrainingHeader
  eyebrow="实训模块 / 电路连接"
  title="四轴无人机电气装配工作台"
  meta="断电无桨 · 四系统自由布线 · 最终上电检查"
  status={<StatusBadge>PX4 Quad X 参考</StatusBadge>}
  progress={{
    ariaLabel: '电路训练进度',
    label: '当前：主电',
    value: 8,
    detail: '0/29 条连接 · 总进度 8%',
  }}
/>
<CourseStageNav aria-label="课程阶段" />
<Workspace />
```

- `TrainingHeader` receives display-ready React nodes and numbers; it never
  reads course data or owns training state. Progress requires a stable
  `ariaLabel` independent from the changing visible stage label.
- Desktop training routes use the `72px` merged shell row: identity, progress,
  compact actions, and account controls share one line. Header action buttons
  may use `36px` height there; mobile restores the standard `44px` touch target
  and allows content to wrap below the navigation/account row.
- Inside the desktop identity column, render the course title at `18px` on the
  first line and concise metadata at `12px` on the second line. Keep both lines
  ellipsis-safe so long module names do not push progress or account controls.
- At `1440x1000`, the merged header plus any stage rail should stay near or
  below `150px` so the workspace begins in the first viewport.
- Training-route shell row height and desktop sidebar sticky offset must read
  the same `theme.sizes.trainingTopbar` token. Mobile uses an auto-height,
  non-sticky header and the drawer remains fixed to the full viewport.
- Remove duplicate summaries after migration: assembly metrics belong in the
  header progress, flight/fault do not need a second top-level progress bar,
  and circuit uses one compact task context row above the canvas.
- Stage buttons expose short title plus a textual `当前`, `完成`, or `锁定`
  state. Use `aria-current="step"` for the active stage and `disabled` for
  locked stages; status must not depend on color.
- On narrow screens, only the stage rail uses horizontal overflow. The page
  body must remain viewport-width, while mode controls wrap or share the row.
- Tests assert progress values, `aria-pressed` mode state, stage lock/current/
  completion transitions, and a `390x844` browser view without page overflow.

Good: one merged `72px` desktop toolbar plus an optional stage rail. Base: an
auto-height mobile summary with a horizontally scrolling rail. Bad: separate
application and course identity blocks, a second progress section, or a
permanent stage sidebar that narrows the model.

### Structure model geometry and responsive camera contract

The Structure and Assembly pages share the same `PartRenderer` geometry. Use
programmatic hard-edged geometry for load paths (chamfered plates, truss rails,
mounting ears, fasteners) and reserve curved geometry for functional transitions
(motor bells, propeller blades, GPS discs, vibration balls, and landing-leg
bends). Repeated truss members must be generated from station coordinates rather
than four hand-written arm trees.

Selection feedback for a compound structural part must not outline every small
member. Pass `selectionOutline={false}` to repeated beams and show the selected
state through material emphasis and the part label; keep a restrained outline on
the center plates and major housings. Components dimmed as `context` or `system`
must suppress their edge overlays entirely; transparent edge fragments read as
floating noise rather than useful structure.

```tsx
<EngineeringBox
  size={[length, height, thickness]}
  selectionOutline={false}
  selected={selected}
  dimmed={dimmed}
/>
```

When the real Canvas is narrower than the desktop workbench, move the camera
farther away and widen the OrbitControls distance range instead of scaling down
or removing model details. The complete rotor span must remain inside the
390px viewport in both assembled and exploded modes; validate the actual WebGL
Canvas because the fallback does not expose camera clipping errors.

When a structural change increases the lowest or highest model extent (for
example, longer landing legs), update the scene ground-plane constant in the
same change and verify a cold-loaded Canvas. Hot-reloaded `OrbitControls` may
retain a prior camera pose, so using only its reset state can hide default-frame
clipping or ground penetration.

Good: one shared curved landing-leg shell with an inset reinforcement groove.
Base: short flat segments joined with a small fillet where a curved profile is
not needed. Bad: a cylindrical/sliding skid that hides the payload clearance,
or a selected frame whose every truss edge becomes a bright outline.

### Assembly render policy and responsive camera contract

Assembly reuses `PartRenderer`, but it must opt into `cleanRender` for both
installed parts and placement targets. This preserves the structure lesson's
selection edge overlays while suppressing decorative `Edges` in an assembly
workbench, where per-submesh outlines look like detached fragments rather than
physical construction detail. Ghost targets use transparent PBR materials with
`wireframe={false}`; active-state recognition comes from the single target
label and restrained emissive color, never from a wireframe duplicate.

The assembly camera must react to the actual Canvas width. At `<= 560px`, move
the perspective camera farther away and widen its FOV before reducing model
detail. Verify the default frame at `390x844` contains every arm and landing
leg with no page-level horizontal overflow, then reset the viewport before
finishing browser validation.

```tsx
<PartRenderer primitive={scene.primitive} cleanRender ghost="inactive" {...partProps} />
```

Good: one controlled active target label and material-defined silhouettes.
Bad: a line-frame on every inactive target, or a mobile camera that crops the
outer arm/landing-leg span.

## Data-driven 3D Training Pages

Interactive 3D scenes are progressively enhanced, not the only learning path.
Lazy-load heavy React Three Fiber modules, keep a keyboard/touch-friendly
structured list or fallback view mounted, and make page tests wait for either
the canvas or the accessible fallback before asserting scene content.

```tsx
<Suspense fallback={<LoadingState label="正在加载三维教学模型" />}>
  <StructureScene3D {...props} />
</Suspense>
```

The fallback and the scene must call the same selection and validation
handlers so students can complete the task without WebGL.

Programmatic teaching models use the same geometry, component inventory,
wiring, materials, and labels on desktop and mobile. Mobile optimization may
reduce DPR or shadow-map resolution, but must not remove screws, connectors,
wires, or other teaching details. Keep `frameloop="demand"`, reuse geometry and
materials, and preserve the scene as an independently lazy-loaded chunk.

Selection feedback should retain spatial context: highlight the selected part,
keep related parts readable, lightly dim unrelated parts, and reserve stronger
dimming for explicit system-isolation mode.

Assembly training reuses the structure scene part library
(`components/structure/scene/PartRenderer`) rather than inventing a second
geometry set. Keep assembly-specific mapping under
`components/assembly/model.ts` (step → primitive/position/scale/explodedOffset),
render installed parts as solid geometry and pending targets as holographic
ghosts, and route ghost clicks through the same `attemptInstallation` /
slot-validation path as the page controls. WebGL-less environments must still
complete “select part → install current slot” via `AssemblySceneFallback`.

Responsive R3F work panels inside CSS Grid must use a zero-minimum track and
zero-minimum grid items: `grid-template-columns: minmax(0, 1fr)` plus
`min-width: 0` on the work panel and scene shell. A Canvas measured at desktop
width can otherwise become the grid's min-content width and create mobile
horizontal overflow even though the WebGL fallback looks correct. Browser
checks must inspect the real Canvas box at 390px, not only a fallback screenshot.

When the 3D model is the primary training workspace, size the page from the
remaining viewport and let the workbench, scene stage, WebGL shell, and fallback
all inherit `height: 100%` with `min-height: 0`. Put compact model identity and
view controls in a positioned HUD over the scene instead of subtracting a fixed
header plus a `vh`-capped Canvas. Validate the fallback at the same dimensions,
then inspect a real Canvas because headless browsers may intentionally choose
the non-WebGL path.

```tsx
const Page = styled.div`
  height: calc(
    100dvh - ${({ theme }) => theme.sizes.trainingTopbar} - ${({ theme }) => theme.spacing[5]} -
      ${({ theme }) => theme.spacing[5]}
  );
`;
const Stage = styled.section`
  height: 100%;
  min-width: 0;
  min-height: 0;
`;
```

## Fixed-step Flight Training Pages

Flight training scenes follow a stricter separation than ordinary animated
3D pages:

- Keep dynamics and training transitions in pure TypeScript functions with no
  DOM, React, or Three.js dependency.
- Run physics with an accumulator and fixed step; throttle React telemetry and
  trail snapshots separately.
- Normalize touch, keyboard, and Gamepad input into one control shape before it
  reaches the simulation.
- The R3F scene reads state refs/snapshots and may change camera presentation,
  but it must never own arming, scoring, stage progression, or dynamics.
- Mock the lazy 3D module in page tests and test the pure core independently.
- A WebGL failure must preserve controls, task feedback, telemetry, and scoring
  through an accessible fallback driven by the same state.

### Game-style Flight Workbench

The routed Flight page treats the 3D/fallback scene as the persistent primary
workspace. Controls and high-frequency state overlay the scene; they must not
create a permanent sidebar or document-flow panels that reduce the scene.

- Size the workbench from the remaining training viewport and let both
  `FlightScene3D` and `FlightSceneFallback` fill the same parent box with
  `width: 100%`, `height: 100%`, and `min-width: 0`.
- Render one translucent top monitor for current stage, short task context,
  ground/flight state, height, vertical speed, horizontal speed, heading, and
  battery. Do not stack separate mission and telemetry cards. Keep hover or
  overall progress as the monitor's thin bottom line.
- Present pilot-facing values as compact instruments rather than plain report
  cards: altitude may show target-relative scale, vertical speed shows
  climb/descent direction, heading includes a cardinal cue, and battery uses a
  remaining-capacity bar with warning color. Desktop may also show pitch/roll
  through a compact artificial horizon; mobile keeps numeric attitude in the
  data drawer when the top monitor has insufficient width. Motor output,
  training metrics, and logs remain diagnostic drawer content.
- On mobile, keep the same monitor and telemetry DOM contract, hide the long
  task sentence/status badge, and use explicit short stage labels such as
  `检查`, `解锁`, and `降落` instead of allowing the stage name to become an
  ambiguous ellipsis.
- Keep camera and tool actions in compact icon docks with accessible names.
  The mission segment owns a translucent dropdown for task stages and flight
  data/records. The upper-right dock therefore contains only three camera
  modes plus a separately grouped reset action. Desktop places this horizontal
  dock in the bottom command safe area, balancing the centered Space/assist/
  landing controls; mobile keeps the dock at the upper right and may collapse
  it into two vertical groups so it does not compete with the stick deck.
- Stage actions inside the desktop monitor use compact icon-plus-short-label
  controls (`检查`, `解锁`, `起飞`, `结果`) around `30px` high. Preserve the full
  operation name through `aria-label` and `title`; mobile may retain the fuller
  text action above the sticks.
  Keep the current safety/flight action as text: desktop composes it into the
  mission segment of the top monitor, while mobile keeps it above the sticks.
- Keep both Mode 2 sticks mounted at all times. Desktop places them in the
  lower corners; mobile uses a two-stick bottom deck. Disabled sticks remain
  visible with reduced emphasis so their location does not move after arming.
- Keep the Space attitude-center command in the bottom center. Flight assist
  mode changes the dynamics contract but is not a frequent safety action, so
  place its select inside the mission/data dropdown instead of permanently
  occupying the bottom command row.
- Once motors are armed, desktop keeps a visible landing request in that
  central control row; it must not require opening the mission/data menu or a
  drawer. Mobile keeps the stage action immediately above the stick deck, and
  open drawers retain a second landing path.
- Put preflight checks and results in dialogs. Put stages in the mission drawer;
  combine non-duplicated attitude/motor diagnostics, metrics, and logs in one
  data drawer. Do not repeat the monitor's height, speed, heading, or battery
  values inside that drawer. Opening an overlay must not resize/remount the
  scene or remove the armed landing path.

Required page tests assert the single monitor contains both mission and key
telemetry content, controls remain mounted before arming, overlay focus is
restored, and the safety landing action remains available inside tool drawers.
Browser checks at `1440x1000` and `390x844` must verify the workbench fills the
available area, the monitor remains compact, and `body` does not exceed the
viewport width.

Good: one approximately `48px` monitor plus scene-edge controls and overlay
tools. Base: shortened mobile stage text with all key readings still present.
Bad: separate stacked mission/telemetry HUD cards, a permanent `380px` sidebar,
or moving the sticks into a drawer.

## Fault Diagnostic Console

The fault route treats the diagram/3D/list viewport as the primary workbench
canvas. Diagnosis, measurement, and evidence are contextual tools, so they
must not occupy a permanent grid column or stack below the canvas.

- Keep the console closed when a scenario starts. A compact dock exposes
  `推理`, `万用表`, and `记录`; each opens a bounded right-side overlay drawer.
- Selecting a probe opens the measurement drawer automatically while
  preserving the selected probe when the drawer is switched or closed.
- Drawer content owns its scrolling and remains dismissible. On mobile it is
  inset inside the canvas and ends above the console dock so controls do not
  cover tool content.
- Mode/view switching may preserve an already-open drawer, but it must not
  force a closed drawer open. Closing tools restores the unobstructed full
  canvas without changing evidence, diagnosis choices, or simulation state.
- Page tests cover the default closed state, explicit open/close behavior,
  probe-to-measurement transition, and the existing measure/evidence/diagnose
  closed loop.

## Circuit Wiring Workbench

The circuit route treats the React Flow surface as the persistent primary
workbench. Task lists, keyboard/touch port selection, legends, and hardware
disclaimers are contextual tools and must not occupy a permanent grid column
or add document-flow sections below the canvas.

- Size the workbench from the remaining training viewport: subtract the shared
  `theme.sizes.trainingTopbar` and the main-content vertical padding. Do not
  cap the desktop canvas with a fixed `700px`-style maximum.
- Keep the complete wiring-stage graph visible behind the initial safety gate,
  but keep validation and `nodesConnectable` driven by the active safety stage.
  Presentation state must never bypass the electrical safety gate.
- Safety and pre-power inspection use modal dialogs. Safety is blocking until
  every required check is complete; inspection may close and reopen while the
  final battery-connection graph remains the active canvas.
- Use one mutually exclusive drawer state for `tasks`, `connector`, and
  `reference`. Desktop drawers overlay from the right; mobile drawers overlay
  from the bottom. Opening a drawer must not resize or remount React Flow.
- Keep immediate connection feedback in a compact `aria-live` overlay because
  polarity and voltage errors belong to the current action. Keep the structured
  select-based connector path available for keyboard and touch users.
- Generic canvas actions use compact icon buttons with `aria-label` and
  `title`; stage transitions and subsystem names retain text.
- Alternate circuit presentations such as topology and digital-twin modes are
  views over the same connection state. They may change node types, physical
  positions, background, and status rendering, but they must reuse the same
  port ids, Handle ids, validation path, connected-rule set, stage, feedback,
  and progress derivation.
- A digital-twin full-system view is an equipment overview, not a second
  topology report. Keep real connector labels and Handle targets, but use
  compact physical connector banks, one-line auxiliary copy, and device-
  specific hardware details. Do not let dense controllers become long stacks
  of large port cards; preserve the frame bounds and turn the released area
  into maintenance clearance between devices. Full placement guidance may
  remain in `title`, the task drawer, or the connector drawer.
- When a presentation or stage change remounts React Flow to obtain a fresh
  `fitView`, pass the new mode's node collection on that first render. React
  Flow measures and fits during mount; rendering the previous mode's nodes and
  replacing them in an effect can leave larger physical nodes clipped even
  though the data is correct.
- Modal/drawer focus follows the shared overlay contract: focus the first
  enabled control, trap Tab, close dismissible overlays on Escape, restore the
  trigger, and lock body scrolling. A blocking safety dialog has no close path.

```tsx
type DrawerView = 'tasks' | 'connector' | 'reference';

const activeView = mode === 'safety' ? wiringStage : activeStage;
const layoutKey = `${activeView.id}-${presentationMode}`;
const visibleNodes = layoutState.key === layoutKey ? layoutState.nodes : baseNodes;

<ReactFlow
  key={layoutKey}
  nodes={visibleNodes}
  fitView
  nodesConnectable={checklistReady && mode !== 'safety'}
/>

<IconButton
  aria-label="端口选择接线"
  aria-controls="circuit-workbench-overlay"
  aria-expanded={drawerView === 'connector'}
/>
```

Required page assertions cover the non-dismissible initial safety dialog, the
full wiring canvas remaining mounted behind it, drawer open/close plus focus
restoration, the select-based connection path, inspection entry after wiring,
presentation switching without state loss, and a `390x844` browser view without
horizontal page overflow. Browser checks for a physical mode must switch into
that mode at the target viewport and confirm all device bounds are visible;
resizing a previously fitted desktop canvas alone does not test first-mount
framing.

Good: full canvas plus overlay drawers and stage-gate dialogs. Base: a compact
text stage action with icon-only generic tools. Bad: a permanent `320px` task
sidebar, a second course progress section, or hiding the non-pointer connector.

## Assembly Workbench and Equipment Rail

The assembly route treats the 3D/fallback scene as the primary workbench. The
current step remains in a compact scene HUD, while materials stay in a
persistent game-style equipment rail at the bottom of the scene. Steps and
operation logs are lower-frequency tools and open in overlay drawers; they must
not resize or remount the scene.

- Render the material rail inside the workbench with a zero-minimum horizontal
  track, fixed-width slots, `overflow-x: auto`, and scroll snapping. The page
  itself must not become horizontally scrollable.
- Expose textual `recommended`, `selected`, partial target progress, and
  `installed` states. Color may reinforce these states but cannot be the only
  signal.
- Keep the current required material visible when the step advances by
  scrolling the recommended slot with `block: 'nearest'` and
  `inline: 'nearest'`. Do not move the page viewport.
- Reserve a shared bottom safe area above the rail for transient feedback,
  WebGL scene controls, and fallback notices. A new bottom overlay must update
  every scene variant, not only the Canvas path.
- Generic scene actions such as camera reset and assembled/exploded view use
  icon buttons with `aria-label` and `title`. Material names, targets, and the
  install action retain text.
- Route equipment-slot selection, the HUD install action, 3D ghost clicks, and
  fallback target clicks through the same `attemptInstallation` validation
  path. Layout refactors must not duplicate or bypass assembly rules.

```tsx
<aside aria-label="装配物料栏">
  <ul
    ref={equipmentRailRef}
    tabIndex={0}
    aria-label="装配物料，可左右滚动"
  >
    {inventory.map((part) => (
      <li key={part.id}>
        <MaterialSlot
          recommended={currentStep?.partId === part.id}
          selected={selectedPartId === part.id}
          onClick={() => selectPart(part.id)}
        />
      </li>
    ))}
  </ul>
</aside>
```

Required assertions cover eight directly reachable material buttons, textual
recommended/selected/installed state, the non-pointer install path, multi-target
progress, drawer focus restoration, and reset confirmation. Browser checks at
`1440x1000` and `390x844` must verify that the rail scrolls internally, the body
does not exceed viewport width, the mobile workbench remains within one screen,
and bottom drawers still end at the viewport edge.

Good: full-height scene, persistent horizontally scrollable equipment rail, and
overlay steps/logs. Base: compact material slots with visible text states and a
thin native scrollbar. Bad: reopening a material drawer for every step, a
permanent side inventory, or positioning scene controls underneath the rail.

## Pointer-first Flight Controls

Flight pages use one normalized `FlightControlInput` for keyboard, Gamepad,
training commands, and the `VirtualFlightControls` pointer surface. The
component contract is:

```tsx
interface VirtualFlightControlsProps {
  input: FlightControlInput;
  disabled: boolean;
  activeKeys: ReadonlySet<string>;
  onInputChange: (patch: Partial<FlightControlInput>) => void;
  variant?: 'panel' | 'hud';
  centerAccessory?: ReactNode;
}
```

- Mode 2 maps the left stick to `throttle` (vertical, `0..1`) and `yaw`
  (horizontal, `-1..1`); the right stick maps vertical to `pitch` and
  horizontal to `roll`.
- Keep one active `pointerId` per stick and use Pointer Capture. On
  `pointerup`, `pointercancel`, `lostpointercapture`, or window blur, release
  the pointer exactly once: left releases only `yaw`, while right releases
  both `pitch` and `roll`; throttle remains held.
- Apply `touch-action: none` only to the stick track. The surrounding page must
  remain scrollable, and each stick must expose `aria-disabled` plus a
  keyboard/button path (`activeKeys` and Space center command).
- Render knob positions from `input`, never from component-local axis state, so
  Gamepad and training transitions cannot drift from the visual control.
- `variant="hud"` changes only density, colors, spacing, and responsive track
  size. It must reuse the same pointer handlers, axis patches, `activeKeys`,
  disabled semantics, and `onInputChange` calls as the default `panel` variant.
- `centerAccessory` composes a page-owned secondary control beside the Space
  command. It may provide presentation and its own page state, but it must not
  receive or duplicate `FlightControlInput` axes.
- Keep progress and full stage navigation outside this input component. The
  game-style page uses the top monitor and mission drawer; controls must not
  widen the page or push the primary flight workspace below the first viewport.

Required assertions cover pointer coordinate clamping, left throttle hold /
yaw release, right attitude release, independent pointer IDs, keyboard focus
inside form controls, active key feedback, disabled state, and a 390px viewport
without page overflow.

Good: `onInputChange({ yaw: 0 })` on left-stick release and a knob derived from
`leftStickPosition(input)`, with `variant="hud"` supplied only as a presentation
choice. Bad: resetting the full input object on release, keeping a second axis
state inside the component, or branching input semantics by variant.

## Reference Models and Programmatic Reconstruction

An authoring model may be used as a visual reference without becoming a
runtime dependency when its topology, indices, materials, or groups are not
safe to maintain.

- Do not load a large or malformed OBJ merely because it exists in the repo.
  Inspect continuations, indices, materials, groups, and browser output first.
- If generated names such as `object_37` cannot provide stable semantics,
  prefer a programmatic reconstruction for selectable or labeled teaching
  parts. Anonymous groups are acceptable for a render-only whole-aircraft
  shell when interaction and motor feedback are owned by explicit overlay
  components instead of guessed source groups.
- A high-detail flight model should expose recognizable fuselage, arms,
  motors, propellers, landing gear, camera, battery/GPS details, navigation
  lights, and a nose-direction marker.
- Keep rotor stations and visual motor-response functions in one configuration
  module; rendering may visualize mixer output but must not alter physics.
- Verify primitive axes visually. `CylinderGeometry` is already Y-aligned; a
  90-degree X rotation turns a horizontal landing-pad cylinder on its side and
  can appear as a large dark semicircle obstructing the aircraft.
- Desktop and mobile use the same model components. Reduce DPR, shadow
  resolution, or distant environment density instead of removing model detail.

### Runtime OBJ Visual Models

Use a runtime OBJ only after recording its vertex/face/group counts, material
references, parsed bounds, parse result, and browser screenshots. Rhino line
continuations can make line-oriented shell statistics report incomplete bounds;
the final calibration bounds must come from the same Three.js parser used at
runtime.

The render contract is:

```tsx
const source = useLoader(OBJLoader, modelUrl);
const instance = useMemo(() => {
  const clone = source.clone(true);
  clone.traverse((child) => {
    if (child instanceof Mesh) child.material = sharedMaterial;
  });
  return clone;
}, [sharedMaterial, source]);

<group rotation={calibration.sourceRotation} scale={calibration.sourceUnitScale}>
  <primitive object={instance} dispose={null} />
</group>
```

- Clone before replacing materials or transforms because `useLoader` caches
  the source object. Set `dispose={null}` on the primitive so an unmount does
  not dispose cached geometry used by a later mount; dispose locally-created
  shared materials in an effect cleanup.
- Keep source bounds, unit scale, axis rotation, ground offset, rotor stations,
  and direction markers in one tested calibration module. A flight-state
  altitude of zero must map to the model's lowest point at ground level.
- OBJ/scene load failure must reach the existing scene error boundary and
  preserve the state-driven fallback. Do not catch the error with an empty
  model that silently removes the aircraft.
- Vertical ruler labels collapse onto one screen point in a top-down camera.
  Hide the fixed vertical ruler in that mode and keep a single current-altitude
  readout plus ground projection instead.

Required verification:

- Unit tests assert world dimensions after axis mapping, rotor symmetry, and
  altitude-tick generation.
- Production build emits the OBJ as an independent asset rather than embedding
  it in the application JavaScript chunk.
- Browser checks cover the source asset response, nonblank canvas pixels,
  ground and airborne states, every camera mode, mobile overflow, console
  errors, and the WebGL fallback.

Good: a validated render-only OBJ with shared material and explicit rotor/
direction overlays. Base: a programmatic model when no maintainable source
asset exists. Bad: guessing anonymous group numbers for interaction semantics,
mutating the cached loader object, or accepting a nonblank canvas without
checking model scale and camera framing.

## Teacher Management Workspace

Teacher pages use the shared `MainLayout` with role-aware navigation and build
their content from `components/teacher/TeacherPrimitives.tsx`. The visual
contract is Soft Structuralism with asymmetrical Bento composition: pale
silver canvas, graphite typography, restrained accent color, and Double-Bezel
management surfaces. The outer bezel and inner core use concentric radii;
ordinary page code must not recreate this shell with local hex colors.

- `TeacherShell` owns page texture and transform/opacity entry motion.
- `TeacherPageIntro` owns eyebrow, title, context, and primary action.
- `BentoGrid`, `MetricTile`, and `ManagementPanel` own desktop spans and reset
  every child to one column below `768px`.
- `FormDialog` moves focus inside, traps Tab, closes on Escape, restores focus,
  and locks body scroll while open.
- Data pages use React Query and render loading, error, empty, and success as
  mutually exclusive server-data states.
- Every control is at least `44px`; status includes text; reduced-motion makes
  animations effectively instant through the global media query.

At `1440x1000` and `390x844`, browser checks assert
`document.documentElement.scrollWidth === window.innerWidth`, the teacher
sidebar contains no student training links, the mobile drawer has full labels,
and the console has no errors. Good: one dense management surface plus compact
context tiles. Base: a single-column mobile list with wrapped actions. Bad: a
sparse marketing landing page, duplicated page-local dialog CSS, or a desktop
Bento span leaking into mobile overflow.

### Teacher Assignment Workspace

Teacher assignment pages extend the same management workspace with
`/teacher/tasks` and `/teacher/tasks/:id`. A task row always shows its server-
derived availability, module/mode, effective task deadline, and recipient count.
Publish, close, reopen, extension, explicit student sync, and recipient override
use `FormDialog`; errors remain in the active dialog and reasons are visible
form fields rather than placeholder-only inputs.

The student `/assignments/:assignmentId` page is a projection, not a training
workbench. While `trainingAvailable=false`, display `训练记录接入中` and do not
label a direct module launcher as formal start/save/submit. The authenticated
training center may show real tasks, but the guest page still has exactly one
contextual login action and performs no protected assignment query.

## Canvas and Simulation Components

Canvas-heavy training surfaces must have a non-WebGL/readable fallback. The
fallback keeps the status text and the equivalent keyboard/button controls
usable; it must not be an empty canvas or a color-only status indicator.

For large spatial state, prefer one batched visual representation (for example,
`InstancedMesh` for crop rows and a `DataTexture` backed by a `Float32Array`
for a dose grid) over creating or recoloring hundreds of React mesh nodes on
every simulation tick. Keep domain labels and thresholds in the domain module,
not in the renderer.

## Scenario Workbench Overlay Pattern

Flight-like scenario pages may use a full-viewport workbench, but the scenario's
own state machine remains the source of truth for actions and labels. Keep
scene rendering and interaction surfaces separate:

```tsx
<CropScene3D state={state} doseGrid={doseGrid} route={route} cameraMode={cameraMode} />
<CropTopMonitor state={state} onOpenSop={openSop} onOpenRecords={openRecords} />
<CropControlDeck state={state} onTogglePause={togglePause} onFinish={finish} />
<CropWorkbenchOverlay overlayView={overlayView} drawerView={drawerView} onClose={closePanels} />
```

- Render drawers and overlays as siblings of the Canvas so opening them does
  not unmount or recreate the scene.
- Keep `Escape`, a visible close button, and a keyboard/touch equivalent for
  pointer-first controls. Restore focus to the trigger after a panel closes.
- Canvas-heavy scenarios must retain a readable non-WebGL fallback with the
  same status information and equivalent HTML controls.
- Put domain transitions in the simulation hook/engine; workbench components
  only format state and dispatch callbacks.
