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

## Reference Models and Programmatic Reconstruction

An authoring model may be used as a visual reference without becoming a
runtime dependency when its topology, indices, materials, or groups are not
safe to maintain.

- Do not load a large or malformed OBJ merely because it exists in the repo.
  Inspect continuations, indices, materials, groups, and browser output first.
- If generated names such as `object_37` cannot provide stable semantics,
  prefer a programmatic reconstruction with explicit component ownership over
  a growing exclusion list of guessed groups.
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
