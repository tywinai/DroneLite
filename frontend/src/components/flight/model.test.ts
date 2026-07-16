import { describe, expect, it } from 'vitest';
import { parseFlightTrainingContent } from './model';

const validContent = {
  version: '2026.07.1',
  profile: { id: 'basic-quad-x-hover', title: '基础训练', estimatedMinutes: 12, recommendedMode: 'altitude-hold' },
  initialState: { battery: 92, position: [0, 0, 0], yawDegrees: 0 },
  physics: { gravity: 9.81, hoverThrottle: 0.5, maxVerticalAcceleration: 7.5, maxHorizontalAcceleration: 5.2, linearDrag: 0.72, maxTiltDegrees: 28, maxYawRateDegrees: 100 },
  training: { targetAltitude: 2, altitudeTolerance: 0.3, hoverDurationSeconds: 8, hoverRadius: 1.2, targetYawDegrees: 90, landingRadius: 0.75, maxLandingSpeed: 1.2 },
};

describe('flight training content', () => {
  it('parses the versioned training configuration', () => {
    expect(parseFlightTrainingContent(validContent)).toMatchObject({ version: '2026.07.1' });
  });

  it('rejects invalid physical and training thresholds', () => {
    expect(parseFlightTrainingContent({ ...validContent, physics: { ...validContent.physics, hoverThrottle: 1.2 } })).toBeNull();
    expect(parseFlightTrainingContent({ ...validContent, training: { ...validContent.training, altitudeTolerance: 3 } })).toBeNull();
  });
});
