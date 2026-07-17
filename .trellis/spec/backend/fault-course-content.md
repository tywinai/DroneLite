# Fault Course Content Contract

## 1. Scope / Trigger

This contract applies when changing the protected `fault` module payload:
systems/probes/instruments/remedies catalogs, scenario library, or the
teaching IDs consumed by the future simulation kernel and workbench. The
course is a versioned, read-only Quad X fault lab; diagnosis state remains in
the current frontend session and is not persisted.

## 2. Signatures

```text
GET /api/modules/fault
```

The endpoint keeps the existing `ModuleSnapshot` envelope and returns the
course in `data.content`:

```typescript
interface FaultCourseContent {
  version: string; // e.g. '2026.07.1'
  profile: {
    id: 'generic-quad-x-fault-lab';
    title: string;
    aircraftType: 'quad-x';
    referencePlatform: 'px4';
    estimatedMinutes: number;
    passScore: number;
    disclaimer: string;
  };
  systems: FaultSystemNode[];
  probes: FaultProbe[];
  instruments: FaultInstrument[];
  remedies: FaultRemedy[];
  scenarios: FaultScenario[];
}
```

Current content targets 10 scenarios across five domains (`power`,
`propulsion`, `sensor`, `comms`, `assembly`) with one complete gold case
(`power-module-5v-loss`).

## 3. Contracts

- The backend course is the only teaching-content source for fault diagnosis.
  The frontend parses `unknown` once via `parseFaultCourse` and must not invent
  a local fallback case library after invalid configuration.
- Every system, probe, instrument, remedy, scenario, cause option, hypothesis
  option, and injected fault has a stable unique ID within its collection.
- Scenario `domain` values are controlled: `power | propulsion | sensor |
  comms | assembly`. Difficulty values are `basic | intermediate | advanced`.
- Injected fault types are controlled: `open | short | voltage-drop |
  reverse-polarity | high-resistance | sensor-bias | sensor-missing |
  signal-loss | wrong-orientation | miswired`.
- Probe kinds are controlled: `voltage-dc | continuity | usb-enum |
  prearm-flag | motor-spin | rf-link | sensor-status`.
- `correctCauseIds` must reference `causeOptions`. `requiredProbeIds` must be a
  subset of `visibleProbeIds`, and those probes must exist in the global probe
  catalog. `allowedRemedyIds` / `correctRemedyIds` must reference remedies.
- Injected faults and remedy targets must reference declared system node IDs.
- Optional `referenceMeasurements` is a stage-A transition map
  (`probeId → teaching string`) used before the simulation kernel lands. Keys
  must be visible probes. Stage B should prefer `measure()` and may keep this
  field only as a golden fixture.
- Increment `content.version` when field meanings, controlled discriminators,
  required IDs, or measurement interpretation change; update frontend parser
  tests in the same commit.

### ID alignment (semantic, not string equality)

| Fault concept | Aligns with |
|---|---|
| `node.power-module` | structure `power-module` / circuit power module |
| `node.flight-controller` | structure `flight-controller` |
| `node.battery` | structure `battery` / circuit battery |
| `node.pdb` | structure `power-distribution` |
| `node.esc1`–`node.esc4` | structure `esc-group` / circuit ESC channels |
| `node.gps` | structure `gps-compass` |
| `node.receiver` | structure `receiver` |
| `probe.esc1.vbat` | circuit ESC1 VBAT semantic (`esc1-vbat` class ports) |
| `probe.power-module.5v-out` | circuit regulated 5V / POWER path teaching point |
| `probe.fc.usb` | FC USB enumeration teaching point |

IDs do **not** need to be identical strings across modules. Consumers should
map through this table / `relatedPartIds` rather than assuming equality.

## 4. Validation & Error Matrix

| Condition | Behavior |
|---|---|
| HTTP/authentication failure | Existing module error state with retry |
| Missing version/profile/scenarios or invalid profile id | Configuration empty state; no fabricated course |
| Unknown domain/difficulty/fault type/probe kind | Reject complete payload |
| Duplicate system/probe/instrument/remedy/scenario IDs | Reject complete payload |
| `correctCauseIds` not in `causeOptions`, empty, or duplicate option IDs | Reject complete payload |
| `requiredProbeIds` not in `visibleProbeIds` or probe catalog | Reject complete payload |
| Empty `injectedFaults` / empty `correctRemedyIds`, or remedy/fault target missing | Reject complete payload |
| `referenceMeasurements` key outside visible probes | Reject complete payload |
| Valid course payload | Render symptoms/probes/causes from selected scenario |

## 5. Good / Base / Bad Cases

- Good: add a scenario with declared probes, causes, remedies, injected faults,
  verification, and tests; frontend indexes it without code changes.
- Base: fill skeleton scenario fields without `referenceMeasurements`; parser
  still accepts the course.
- Bad: hardcode findings/causes inside `FaultPage` as the only source of truth.
- Bad: reuse a probe ID across scenarios as the only identity without declaring
  it in the global probe catalog.
- Bad: claim a case is complete while omitting symptoms or correct causes.

## 6. Tests Required

- Frontend `parseFaultCourse` accepts a complete payload and rejects missing
  version/profile, broken cause refs, unknown domains, duplicate scenario IDs,
  and required probes outside the visible set.
- Gold case `power-module-5v-loss` remains present with stable teaching facts
  (battery OK, PM input OK, 5V 0V, ESC powered, USB enumerates).
- `FaultPage` progressive reveal + gated submit tests use faultCourse-shaped
  fixtures.
- Backend type-check must pass after catalog mount; other module snapshots must
  not regress.

## 7. Wrong vs Correct

### Wrong

```typescript
content: {
  findings: { battery: '11.4 V' },
  causes: [{ id: 'power-module', label: '...' }],
  correctCause: 'power-module',
}
```

Inline single-case findings hide systems/probes/remedies and block multi-case
simulation.

### Correct

```typescript
import { faultCourse } from './faultCourse.js';

content: faultCourse;
```

The versioned course owns catalogs and scenarios; the frontend validates once
and drives symptoms, probes, and causes from the selected scenario.
