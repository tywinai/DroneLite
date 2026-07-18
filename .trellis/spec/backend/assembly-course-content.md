# Assembly Course Content Contract

## 1. Scope / Trigger

This contract applies when `GET /api/modules/assembly` changes its course payload or when the assembly page adds a part, step, or station target. The backend owns the canonical eight-step course; the frontend owns interaction state and normalizes older payloads at the API boundary.

## 2. Signatures

```typescript
interface AssemblyPartDefinition {
  id: string;
  name: string;
  icon: string;
  spec: string;
  note: string;
}

interface AssemblyStepDefinition {
  id: string;
  title: string;
  slot: string;
  partId: string;
  instruction: string;
  inspection: string;
}

interface AssemblyCourseDefinition {
  version: string;
  parts: AssemblyPartDefinition[];
  steps: AssemblyStepDefinition[];
}
```

The authenticated API signature is `GET /api/modules/assembly -> ModuleSnapshot<AssemblyCourseDefinition>`.

## 3. Contracts

- Canonical part IDs, in order: `frame-kit`, `pdb-board`, `motor-set`, `esc-set`, `controller`, `power-module`, `receiver`, `gps-mast`.
- Canonical step IDs, in order: `frame`, `pdb`, `motors`, `esc`, `controller`, `power`, `receiver`, `gps`.
- Every step `partId` references one canonical part. Every step includes display-ready instructions and a post-installation inspection statement.
- `motors` and `esc` remain one top-level step each. The frontend expands each into M1-M4 slot targets, so station completion does not change the eight-step API progress contract.
- Frontend `resolveAssemblyCourse(unknown)` is the only decoder. Complete canonical payloads resolve as `remote`; known legacy IDs/fields resolve as `compatible`; missing `parts` or `steps` arrays resolve to the complete local standard course as `fallback`.
- Legacy aliases are `frame -> frame-kit`, `power -> power-module`, `gps -> gps-mast`, `motor-set -> motors`, and `esc-set -> esc`.

## 4. Validation & Error Matrix

| Condition | Required behavior |
|---|---|
| Missing or invalid bearer token | API returns `401` with the shared `UNAUTHORIZED` envelope |
| Complete versioned course | Frontend uses all remote fields and marks source `remote` |
| Known legacy ID or missing display field | Frontend maps the ID, fills the missing field from the standard course, and marks source `compatible` |
| Missing `parts` or `steps` array | Frontend uses the full local standard course and marks source `fallback` |
| Unknown part or step record | Decoder ignores that record; canonical defaults remain present |
| Wrong part, step, or slot during training | Page shows textual feedback and does not mutate station or step progress |

## 5. Good / Base / Bad Cases

- Good: backend returns version `2026.07.2`, eight complete parts, and eight complete steps; M1-M4 is derived from the shared frontend station configuration.
- Base: an older six-step payload is merged with canonical defaults and remains completable while visibly marked as a compatible course.
- Bad: a component casts `data.content.parts` locally or silently accepts arbitrary step IDs; this creates a second contract and can desynchronize API data, validation, and the 3D scene.

## 6. Tests Required

- Backend integration: authenticated `/api/modules/assembly` returns version `2026.07.2`, eight parts, eight steps, and the `motors -> motor-set` reference.
- Frontend unit: legacy IDs and missing display fields normalize without losing canonical entries.
- Frontend unit: motor and ESC slot order is M1, M2, M3, M4; partial station completion creates individual installed render items.
- Page interaction: non-pointer current-slot installation and fallback target clicks use the same validation path; four motor targets advance only one top-level step.
- Browser: desktop and 390px WebGL scenes are nonblank; the mobile Canvas width never exceeds its work panel.

## 7. Wrong vs Correct

### Wrong

```typescript
const parts = data.content.parts as PartDefinition[];
const steps = data.content.steps as AssemblyStep[];
```

### Correct

```typescript
const resolved = resolveAssemblyCourse(data.content);
const { parts, steps } = resolved.course;
```

The correct form keeps aliases, defaults, source status, page controls, fallback, and 3D targets on one validated contract.
