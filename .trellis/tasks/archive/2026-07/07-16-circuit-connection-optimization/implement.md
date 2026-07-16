# 电路连接教学模块实施计划

## Implementation Checklist

- [x] Add `backend/src/content/circuitCourse.ts` with the versioned three-phase course, four parallel workbench groups, separated ESC power/signal ground ports, structured connection rules, checklists, legend, and standards.
- [x] Replace the embedded circuit payload in `backend/src/content/catalog.ts` with the course import and update circuit metrics.
- [x] Add backend API contract assertions for course version, stage count, rule references, final battery gate, and ESC port separation.
- [x] Add `frontend/src/components/circuit/model.ts` with payload types, full boundary validation, stage progress helpers, port indexing, and the shared connection-attempt validator.
- [x] Add focused model tests for valid/invalid payloads and all important validation outcomes.
- [x] Refactor `CircuitPage.tsx` to consume only the parsed course, remove fallback casts/constants, and implement the safety/workbench/final phase state machine with freely switchable wiring groups.
- [x] Rework the React Flow board to render only active-system components/ports, preserve readable semantic line styling, and send all drops through the shared validator.
- [x] Build the safety/final gates, freely switchable system filters, consolidated tool sidebar, form connection path, actionable feedback, undo/reset controls, compact legend, and completion report.
- [x] Update page tests for loading/error/configuration states, safety gating, free system switching, correct/incorrect selection feedback, and equivalent non-pointer flow.
- [x] Add the circuit course contract to `.trellis/spec/backend/` and link it from the backend index.
- [x] Run targeted backend/frontend tests, then lint, type-check, build, and full test suites for both packages.
- [x] Run `trellis-check`, resolve findings, and repeat quality commands if code changes.
- [x] Verify authenticated desktop and mobile flows in a browser, including screenshots, overflow, console errors, wrong/correct connection feedback, and final gating.
- [x] Update Trellis spec/journal as required, review the final diff, commit with a Chinese commit message, and archive the task.

## Validation Commands

```bash
cd backend && npm test -- --run src/tests/app.test.ts
cd frontend && npm test -- --run src/components/circuit/model.test.ts src/test/components/CircuitPage.test.tsx
cd backend && npm run lint && npm run type-check && npm run build && npm test -- --run
cd frontend && npm run lint && npm run type-check && npm run build && npm test -- --run
```

## Risk and Rollback Points

- Commit no database or authentication changes; the content rollout is code-only and atomic.
- Keep the `ModuleSnapshot` envelope and route stable so rollback only requires reverting the circuit course, parser, and page together.
- Do not delete the current canvas helpers until stage-scoped rendering is working and tested.
- If React Flow pointer behavior becomes unstable, preserve the shared validator and form workflow, then roll back only the pointer presentation changes.

## Review Gates

- Confirm every connection endpoint is unique within required rules and every referenced id exists.
- Confirm no frontend fallback fabricates course data after API/configuration failure.
- Confirm workbench groups never lock one another and battery connection cannot precede final inspection.
- Confirm ESC power ground and signal ground are distinct physical ports.
- Confirm both input modes produce the same validator result and invalid attempts never advance progress.
- Confirm 390px and desktop layouts remain readable without page-level overflow.
