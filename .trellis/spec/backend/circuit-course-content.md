# Circuit Course Content Contract

## 1. Scope / Trigger

This contract applies when changing the protected `circuit` module payload,
port semantics, connection validation, workbench grouping, or safety/final
inspection gates. The course is a versioned, read-only Quad X teaching model;
training state remains in the current frontend session and is not persisted.

## 2. Signatures

```text
GET /api/modules/circuit
```

The endpoint keeps the `ModuleSnapshot` envelope and returns this object in
`data.content`:

```typescript
interface CircuitCourseContent {
  version: string;
  profile: {
    id: 'generic-quad-x-px4-wiring';
    aircraftType: 'quad-x';
    referencePlatform: 'px4';
    estimatedMinutes: number;
    disclaimer: string;
  };
  stages: CircuitStage[];
  groups: CircuitConnectionGroup[];
  components: CircuitComponent[];
  connections: CircuitConnectionRule[];
  checklists: CircuitChecklistItem[];
  legend: CircuitLegendItem[];
  standards: CircuitStandardReference[];
}
```

Current content has three internal gate phases (`safety`, `wiring`, and
`final-inspection`) and four parallel workbench groups (`power-distribution`,
`controller-power`, `actuator-signals`, and `avionics`).

## 3. Contracts

- The backend course is the only teaching-content source. The frontend parses
  `unknown` once and must not replace missing or invalid content with local
  fallback components or rules.
- `safety` must complete before the wiring workbench opens. All 29 wiring
  connections must complete before `final-inspection` opens. Final checklist
  items must complete before the two battery-to-PDB connections are accepted.
- Workbench groups are view filters, not ordered stages. Every wiring
  connection belongs to exactly one group, and no group locks another group.
  The wiring UI must not render a phase step rail; it labels group selection
  `画布范围` and keeps all groups switchable.
- Every component, port, stage, group, connection, checklist, and standard has
  a stable unique ID. Each required connection uses two declared ports on
  different components, and no required port endpoint is reused.
- Port types are controlled discriminators: `vbat`, `regulated-5v`,
  `power-ground`, `signal-ground`, `pwm`, `uart-tx`, `uart-rx`, `i2c-sda`, and
  `i2c-scl`.
- ESC动力地 and PWM signal ground are different physical ports
  (`escN-power-gnd` and `escN-signal-gnd`). They share an electrical reference
  but may not be modeled as one reusable terminal.
- The form and React Flow paths call the same pure connection validator.
  Invalid attempts never create an edge or advance progress.
- The current PX4 mapping is front-right M1, rear-left M2, front-left M3, and
  rear-right M4. The profile disclaimer must tell users to verify the exact
  manufacturer pinout before real assembly.
- Increment `content.version` when field meanings, port types, required IDs,
  or connection interpretation changes; update backend and frontend contract
  tests in the same commit.

## 4. Validation & Error Matrix

| Condition | Behavior |
|---|---|
| HTTP/authentication failure | Existing error state with retry |
| Missing field, unknown discriminator, duplicate ID, or broken reference | Configuration empty state; no fabricated course |
| A required endpoint is reused | Reject the complete payload |
| Group omits, duplicates, or references a non-wiring connection | Reject the complete payload |
| Same port or same-component attempt | Reject with a specific explanation |
| Occupied endpoint | Reject and require undo before reuse |
| Positive-to-ground attempt | Reject as polarity error and show short-circuit risk |
| Incompatible electrical types | Reject and identify the mismatched functions |
| Same type but wrong channel/device mapping | Reject as mapping error |
| Battery connection before final checklist | Reject as locked; keep battery disconnected |
| Valid connection | Add the stable rule ID once and render the typed edge |

## 5. Good / Base / Bad Cases

- Good: add a peripheral by updating its component/ports, one parallel group,
  connection rules, legend if needed, parser references, and tests together.
- Base: reorder or rename a workbench group without changing connection IDs;
  every group remains freely switchable.
- Bad: turn power, controller, actuator, and avionics groups into locked steps.
- Bad: expose only correct targets in the keyboard form; users must be able to
  select an incorrect visible port and receive the same validator feedback.
- Bad: reuse `esc1-power-gnd` for the MAIN1 signal-ground wire.
- Bad: restore local fallback course constants after an API/config error.

## 6. Tests Required

- Backend API test asserts version/profile, three phases, four groups, 31
  connections, seven checklist items, the two final battery rules, and
  separated ESC power/signal grounds.
- Frontend parser tests accept a complete payload and reject broken references,
  duplicate endpoints, missing group coverage, and unknown port types.
- Pure validator tests cover correct, polarity, incompatible-type,
  wrong-mapping, occupied, cross-phase, and final-checklist-locked results.
- Page tests cover safety gating, absence of a wiring step rail, free group
  switching, disabled final inspection, incorrect form feedback, correct
  connection progress, invalid configuration, and API retry.
- Browser checks cover 1440x1000 and 390x844 workbench views, no page-level
  horizontal overflow, readable nodes, current console errors, and both input
  paths.

## 7. Wrong vs Correct

### Wrong

```tsx
<StageRail>
  <LockedStep>主电</LockedStep>
  <LockedStep>飞控</LockedStep>
  <LockedStep>执行器</LockedStep>
</StageRail>
```

This invents a fixed assembly order that does not exist on a real de-energized
workbench and consumes space needed by the wiring canvas.

### Correct

```tsx
<GroupTabs aria-label="画布范围">
  {course.groups.map((group) => (
    <GroupTab key={group.id} onClick={() => setActiveGroupId(group.id)}>
      {group.shortTitle}
    </GroupTab>
  ))}
</GroupTabs>
```

Safety and final inspection remain real gates, while system selection only
filters the visible work surface and does not constrain completion order.
