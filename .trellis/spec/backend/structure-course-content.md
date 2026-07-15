# Structure Course Content Contract

## 1. Scope / Trigger

This contract applies when changing the protected `structure` module payload.
The course is a versioned, read-only catalog for the Quad X structure-learning
page; it is not persisted in PostgreSQL and has no write API in this phase.

## 2. Signatures

```text
GET /api/modules/structure
```

The endpoint keeps the existing `ModuleSnapshot` envelope and returns the
course in `data.content`.

```typescript
interface StructureCourseContent {
  version: string;
  profile: {
    id: 'generic-quad-x-px4-reference';
    title: string;
    aircraftType: 'quad-x';
    referencePlatform: 'px4';
    estimatedMinutes: number;
  };
  stages: CourseStage[];
  systems: SystemDefinition[];
  components: StructureComponent[];
  relationships: SystemRelationship[];
  scenarios: StructureScenario[];
  assessment: AssessmentQuestion[];
  standards: StandardReference[];
}
```

## 3. Contracts

- `components[].systemId` must reference a system in `systems`.
- Relationship nodes, scenario answers, and assessment references must point
  to declared systems or components.
- `sourceType` is one of `general`, `px4`, or `teaching-derived`; UI labels are
  “通用原则”, “PX4 映射”, and “教学归纳”.
- Stage, component, scenario, and assessment counts are data-driven. Consumers
  must not assume six stages, 14 components, or eight questions forever.
- The current standard content targets 20–25 minutes and recommends 80% as the
  assessment pass line, but these values remain content fields.
- This endpoint does not report saved learning results. Results are computed in
  the current frontend session only.

## 4. Validation & Error Matrix

| Condition | Behavior |
|---|---|
| Missing/invalid required course fields | Frontend shows a configuration error empty state |
| Broken component/system/reference ID | Frontend rejects the course; no static fallback is shown |
| HTTP/API failure | Existing module error state with retry |
| Valid course payload | Render guided course and free exploration from the payload |

## 5. Good / Base / Bad Cases

- Good: add a component and its system ID, scene data, task references, and
  tests; the frontend updates progress from the new data.
- Base: change stage or question counts without changing frontend constants.
- Bad: put fallback teaching text in `StructurePage`, use an untracked ID, or
  claim that an in-session result has been saved.

## 6. Tests Required

- API test asserts the version, profile, seven systems, component collection,
  scenarios, assessment, and source fields.
- Backend type-check, lint, build, and Vitest suite must pass.
- Frontend runtime parsing tests cover valid data and broken references.
- Page tests cover API error/retry and valid course rendering without a static
  fallback.

## 7. Wrong vs Correct

### Wrong

```typescript
const components = [{ id: 'frame', name: '机架' }];
```

Hard-coded page content hides an API contract failure and cannot scale with a
new course version.

### Correct

```typescript
const course = parseStructureCourse(snapshot.content);
if (!course.ok) return <ConfigurationError />;
```

The backend owns the standardized catalog and the frontend validates it before
rendering.
