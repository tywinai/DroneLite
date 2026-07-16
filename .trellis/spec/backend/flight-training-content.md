# Flight Training Content Contract

## 1. Scope / Trigger

This contract applies when changing the protected `flight` module payload or
the frontend simulation parameters derived from it. The payload configures a
session-only lightweight Quad X teaching simulator; it is not a saved result,
PX4 SITL configuration, or research-grade aerodynamic model.

## 2. Signatures

```text
GET /api/modules/flight
```

The endpoint keeps the `ModuleSnapshot` envelope and returns this versioned
object in `data.content`:

```typescript
interface FlightTrainingContent {
  version: string;
  profile: {
    id: 'basic-quad-x-hover';
    title: string;
    estimatedMinutes: number;
    recommendedMode: 'altitude-hold';
  };
  initialState: {
    battery: number;
    position: [number, number, number];
    yawDegrees: number;
  };
  physics: {
    gravity: number;
    hoverThrottle: number;
    maxVerticalAcceleration: number;
    maxHorizontalAcceleration: number;
    linearDrag: number;
    maxTiltDegrees: number;
    maxYawRateDegrees: number;
  };
  training: {
    targetAltitude: number;
    altitudeTolerance: number;
    hoverDurationSeconds: number;
    hoverRadius: number;
    targetYawDegrees: number;
    landingRadius: number;
    maxLandingSpeed: number;
  };
}
```

## 3. Contracts

- The backend owns all course thresholds and physical teaching parameters;
  pages must not maintain a second set of target values.
- The frontend validates `data.content` once, then passes the typed result to
  the simulation, scene, task state machine, telemetry, and scoring layers.
- Physics updates use a fixed step. React render rate, R3F frame rate, keyboard
  repeat rate, and Gamepad polling rate must not become the integration step.
- `hoverThrottle` is strictly between 0 and 1. Positive limits and tolerances
  must remain finite; `altitudeTolerance` must be below `targetAltitude`.
- Training results, trail, score, and metrics remain in the current browser
  session. No API may imply that they were persisted.
- Increment `content.version` when field meanings, units, required fields, or
  simulator interpretation changes; update backend and frontend contract tests
  in the same commit.

## 4. Validation & Error Matrix

| Condition | Behavior |
|---|---|
| HTTP or authentication failure | Existing error state with retry |
| Missing section or invalid numeric boundary | Configuration empty state; no fabricated fallback |
| Unknown profile or recommended mode | Reject the configuration |
| Valid configuration without WebGL | Run the same simulation with the accessible fallback view |
| Battery below the arming threshold | Block arming and explain the safety condition |

## 5. Good / Base / Bad Cases

- Good: add a training threshold to the backend, parser, pure simulation or
  state-machine consumer, and contract tests together.
- Base: tune a value while keeping its unit and semantics, then verify the
  complete training flow remains achievable.
- Bad: read raw payload fields directly inside the R3F scene or page.
- Bad: change altitude on a timer or input event instead of applying input to
  the fixed-step simulation state.
- Bad: show a static score after an invalid or failed API response.

## 6. Tests Required

- Backend API test asserts version, profile, initial state, physics, and
  training targets in the authenticated envelope.
- Frontend parser tests accept the complete payload and reject missing sections
  or invalid thresholds.
- Pure simulation tests cover deterministic fixed-step behavior, hover,
  attitude response, ground contact, motor mixing, and scoring.
- Page tests cover preflight blocking, low battery, invalid configuration, and
  API error retry while mocking the heavy 3D scene.
- Production build must keep `FlightScene3D` independently lazy-loaded.

## 7. Wrong vs Correct

### Wrong

```typescript
setAltitude((value) => value + throttle * 0.1);
```

This ties motion to UI event frequency and bypasses gravity, velocity, drag,
and the shared training configuration.

### Correct

```typescript
state = stepFlight(state, normalizedInput, content, assistMode, 1 / 60);
```

The pure fixed-step core owns state transitions; rendering consumes snapshots
without changing the flight model.
