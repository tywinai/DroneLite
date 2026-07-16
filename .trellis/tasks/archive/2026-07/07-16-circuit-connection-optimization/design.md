# 电路连接教学模块技术设计

## 1. Architecture and Ownership

Data flow:

```text
backend/src/content/circuitCourse.ts
  -> /api/modules/circuit (ModuleSnapshot.content)
  -> parseCircuitCourse(unknown)
  -> typed course model
  -> CircuitPage stage state
  -> shared connection validator
  -> React Flow canvas + select form + progress/report
```

- `backend/src/content/circuitCourse.ts` owns the versioned course payload and backend TypeScript types.
- `backend/src/content/catalog.ts` imports the course instead of embedding a second circuit definition.
- `frontend/src/components/circuit/model.ts` owns the frontend boundary types, parser, reference validation, progress selectors, and pure connection-attempt validation.
- `frontend/src/pages/CircuitPage.tsx` owns query state and session-only interaction state; it does not cast raw payload fields.
- Page-local visual components may remain in `CircuitPage.tsx` unless extraction materially reduces the file. Course and validation logic must not remain in the page.

## 2. Course Contract

`CircuitCourseContent` contains:

- `version` and `profile`: generic Quad X, PX4 reference, estimated duration, and hardware-manual disclaimer.
- `stages`: three gated workflow phases: safety isolation, free wiring workbench, and final inspection.
- `groups`: power distribution, controller power, actuator signals, and avionics as parallel workbench filters with independent progress; groups are not ordered stages.
- `components`: device id/name/role/location and typed ports.
- `connections`: stable id, stage id, endpoint port ids, line type, instruction, verification, and incorrect-connection risk.
- `checklists`: preflight isolation and final inspection items with explicit safety intent.
- `legend` and `standards`: visible semantic labels and source scope.

Port types distinguish `vbat`, `regulated-5v`, `power-ground`, `signal-ground`, `pwm`, `uart-tx`, `uart-rx`, `i2c-sda`, and `i2c-scl`. Compatibility is rule-owned: for example UART TX correctly pairs with RX, while equal type alone is not sufficient.

The parser rejects duplicate ids, missing references, duplicate port endpoints within required connections, unsupported types, empty stages, or a rule referenced from a different stage. Invalid content produces an explicit page empty/configuration state.

## 3. Training State Machine

State remains local to the current browser session:

```text
safety isolation checklist
  -> free wiring workbench
       [power distribution | controller power | actuator signals | avionics]
       filters may be visited in any order
  -> final inspection + battery connection
  -> completed report
```

- A gated phase is complete when all its checklist items and connection rules are complete.
- Safety must complete before the workbench; all workbench connections must complete before final inspection.
- Workbench groups are always switchable after safety and never lock one another.
- Navigating backward never deletes completed work.
- Reset clears connections/checklists/stage selection; undo removes only the last valid connection.
- Final battery-to-PDB rules remain unavailable until every non-final connection and final inspection item is complete.

## 4. Validation Contract

Both React Flow and the select form call:

```ts
validateConnectionAttempt({ sourcePortId, targetPortId, activeStageId, connectedRuleIds, course })
```

The result is a discriminated union:

- `correct`: resolved rule and success/verification copy.
- `invalid`: reason code, title, explanation, and risk.

Validation order is deterministic: missing/same port, unknown port, same component, occupied port, locked/cross-stage rule, exact expected rule, polarity/type mismatch, then wrong functional mapping. Invalid attempts do not create edges.

React Flow accepts a drop onto any unused port visible in the active stage so incorrect attempts reach the validator. Only exact rule targets receive explicit positive highlighting; native green-valid styling is removed to avoid implying every droppable target is correct.

## 5. Stage-focused UI

- Safety isolation renders as an entry gate before the workbench. Final inspection opens from a dedicated command after all workbench connections are complete. No phase rail is shown on the wiring screen.
- The wiring screen uses one direct grid: a dominant canvas/tool surface and one 320px consolidated sidebar, without an enclosing `WorkPanel` or multiple stacked sidebar cards.
- A segmented control labeled `画布范围` switches among four parallel wiring groups. It does not show step numbers, locks, or ordered completion semantics.
- Safety and final-inspection phases render checklist gates; the wiring phase renders a React Flow board keyed by system group so `fitView` recalculates for the smaller active subset.
- Nodes show only ports referenced by the selected system group. Other groups remain accessible regardless of completion.
- The consolidated sidebar contains current-system tasks, one form-based connection tool, latest feedback, and a compact legend separated by dividers rather than nested panels.
- Phosphor icons are used for stage cues and icon controls, matching the installed icon library.

## 6. Layout and Visual System

- Ordinary surfaces, borders, text, status, and focus treatments use `theme.ts` tokens.
- Diagram colors encode electrical meaning only. Every color has a visible label and pin symbol.
- Cards use existing radii (`<= 12px`) and no nested decorative card hierarchy.
- Desktop canvas targets approximately 600-680px height; mobile uses a stable viewport-constrained height with readable nodes and no page-level overflow.
- Existing reduced-motion behavior is preserved for signal flow animation.

## 7. Compatibility, Rollback, and Risk

- The route and `ModuleSnapshot` envelope do not change. The content shape becomes versioned and is changed atomically with the frontend parser.
- Existing authenticated error/retry behavior remains.
- The old frontend fallback constants are removed only after the backend course and parser tests pass.
- Primary risk is regression in React Flow interactions. Mitigation: keep edge rendering/layout helpers, move only course/validation data out, test the pure validator, and retain the form path as an equivalent fallback.
- Rollback is file-scoped: revert the course import and page/parser together. There is no database migration or persisted state to roll back.

## 8. Verification

- Backend API test asserts version/profile/stage/rule/checklist shape and ESC port separation.
- Frontend model tests assert valid parsing, broken references, duplicate endpoints, stage progress, correct connection, polarity mismatch, wrong mapping, occupied port, and cross-stage rejection.
- Page tests assert safety gate, free system switching, final-inspection gate, incorrect form feedback, correct connection, configuration error, and query retry.
- Browser verification covers 1440x1000 and 390x844 screenshots, page overflow, stage navigation, console/page errors, and visible/readable canvas content.
